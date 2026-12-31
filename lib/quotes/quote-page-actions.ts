// ============================================
// What the customer does on the quote page: view, accept, decline
// ============================================
// Called by the token routes under app/api/q/[token]. The quote's status
// moves through its usual values, so the existing trigger (migration 485)
// fires quote.viewed / quote.accepted / quote.rejected to the company's
// webhooks with no new event code. The team hears through the bell.

import { depositPayLink } from './deposit-pay'
import type { SupabaseClient } from '@supabase/supabase-js'
import { notifyTeam } from '@/lib/notifications'
import { quotePageState, VISIT_GAP_MS, type QuoteLinkRow } from './quote-link'
import { loadQuoteRow } from './quote-page-data'
import { otherVersionAccepted } from './quote-variants'
import { missingStay } from './quote-prices'
import { bookAccepted } from '@/lib/bookings/book-accepted'

type Result = { ok: true } | { ok: false; status: number; error: string }

const quoteLabel = (row: Record<string, unknown>) => {
  const client = (row.clients ?? null) as { full_name?: unknown } | null
  const who = typeof client?.full_name === 'string' && client.full_name.trim() ? client.full_name.trim() : 'The customer'
  return { who, number: String(row.quote_number ?? '') }
}

async function bell(tenantId: string, quoteId: string, kind: string, title: string, message: string, link = `/quotes/b2c/${quoteId}`) {
  try {
    await notifyTeam({
      tenant_id: tenantId,
      dedupe_key: `quote-page:${kind}:${quoteId}`,
      type: 'quote',
      title,
      message,
      link,
    })
  } catch (e) {
    console.error('quote page alert failed:', (e as Error).message)
  }
}

/** Whether the page has a deposit link to show: the quote's own, else the company's. */
async function payLinkFor(admin: SupabaseClient, tenantId: string, quoteId: string): Promise<boolean> {
  const [quote, tenant] = await Promise.all([
    admin.from('b2c_quotes').select('deposit_pay_link').eq('id', quoteId).eq('tenant_id', tenantId).maybeSingle(),
    admin.from('tenants').select('deposit_pay_link').eq('id', tenantId).maybeSingle(),
  ])
  return depositPayLink((quote.data as { deposit_pay_link?: unknown } | null)?.deposit_pay_link, (tenant.data as { deposit_pay_link?: unknown } | null)?.deposit_pay_link) != null
}

const noPriceMessage = (missing: string) =>
  `${missing} The page hides the total and they cannot accept it. Fix the price in the Quote Builder, save, and send the quote again.`

/** A page view, counted from the browser (ViewPing). Best-effort. */
export async function recordQuoteView(admin: SupabaseClient, link: QuoteLinkRow, now = new Date()): Promise<void> {
  const last = link.last_viewed_at ? new Date(link.last_viewed_at).getTime() : null
  const newVisit = last === null || now.getTime() - last > VISIT_GAP_MS

  await admin
    .from('quote_links')
    .update({
      view_count: (link.view_count ?? 0) + 1,
      last_viewed_at: now.toISOString(),
      ...(link.first_viewed_at ? {} : { first_viewed_at: now.toISOString() }),
    })
    .eq('id', link.id)

  // A link without the price is for a partner's customers: their visits are
  // counted on the link only, and say nothing about the client's quote.
  if (!newVisit || link.hide_price) return
  const row = await loadQuoteRow(admin, link)
  if (!row) return
  // sent → viewed (fires quote.viewed). A quote already further on keeps its status.
  if (row.status === 'sent') {
    await admin
      .from('b2c_quotes')
      .update({ status: 'viewed', viewed_at: now.toISOString() })
      .eq('id', link.quote_id)
      .eq('tenant_id', link.tenant_id)
      .eq('status', 'sent')
  }
  const { who, number } = quoteLabel(row)
  if (quotePageState(link, row, now) === 'open') {
    const { missing } = await missingStay(admin, link.tenant_id, row)
    if (missing) {
      await bell(link.tenant_id, link.quote_id, 'no-price', `${who} opened quote ${number}, but a price is missing`, noPriceMessage(missing))
      return
    }
  }
  await bell(link.tenant_id, link.quote_id, 'viewed', `${who} opened quote ${number}`,
    link.first_viewed_at ? 'They came back to look at it again.' : 'They are looking at it for the first time.')
}

/** "Accept this quote". Marks it accepted, makes the booking where the company has that on, and tells the team. No payment. */
export async function acceptQuote(admin: SupabaseClient, link: QuoteLinkRow, name: string, now = new Date()): Promise<Result> {
  const row = await loadQuoteRow(admin, link)
  if (!row) return { ok: false, status: 404, error: 'Not found' }
  const state = quotePageState(link, row, now)
  if (state !== 'open') {
    return { ok: false, status: 409, error: state === 'accepted' ? 'You have already accepted this quote.' : 'This quote can no longer be accepted. Please contact us.' }
  }

  // A hotel or ship with no price: nothing is agreed at a price that leaves it out.
  const { missing, unread } = await missingStay(admin, link.tenant_id, row)
  if (unread) return { ok: false, status: 503, error: 'Something went wrong. Please try again.' }
  if (missing) {
    const { number: of } = quoteLabel(row)
    await bell(link.tenant_id, link.quote_id, 'no-price', `${name} tried to accept quote ${of}, but a price is missing`, noPriceMessage(missing))
    return { ok: false, status: 409, error: 'We are confirming the price of this trip. We will write to you shortly.' }
  }

  // Only once, even if two taps race: the row must still be unanswered.
  const { data: marked, error } = await admin
    .from('quote_links')
    .update({ accepted_at: now.toISOString(), accepted_name: name })
    .eq('id', link.id)
    .is('accepted_at', null)
    .is('declined_at', null)
    .is('revoked_at', null)
    .select('id')
  if (error) return { ok: false, status: 500, error: 'Something went wrong. Please try again.' }
  if (!marked?.length) return { ok: false, status: 409, error: 'This quote has already been answered.' }

  // The database closes the same trip's other version, with or without hotels,
  // and refuses this one if that was accepted first (migration 514).
  const { error: statusError } = await admin
    .from('b2c_quotes')
    .update({ status: 'accepted' })
    .eq('id', link.quote_id)
    .eq('tenant_id', link.tenant_id)
  if (statusError) {
    console.error('Accepting a quote failed:', statusError.message)
    await admin.from('quote_links').update({ accepted_at: null, accepted_name: null }).eq('id', link.id)
    return await otherVersionAccepted(admin, link.tenant_id, link.quote_id)
      ? { ok: false, status: 409, error: 'You have already accepted another version of this trip. Contact us if you would like to change.' }
      : { ok: false, status: 500, error: 'Something went wrong. Please try again.' }
  }

  const { number } = quoteLabel(row)
  // The page shows "Pay the deposit" at once (migration 548); without a link
  // it says one is coming, so the team is asked to add it.
  const hasPayLink = await payLinkFor(admin, link.tenant_id, link.quote_id).catch(() => true)
  const pay = hasPayLink
    ? 'Their deposit link is showing there.'
    : 'Add their deposit payment link on the quote (Quote web page card): the page tells them it is coming.'
  const booked = await bookAccepted(admin, link.tenant_id, link.quote_id)
  const accepted = `${name} accepted quote ${number}`
  const tell = (title: string, message: string, to?: string) => bell(link.tenant_id, link.quote_id, 'accepted', title, message, to)
  switch (booked.kind) {
    case 'booked':
      await tell(`${accepted}: booked as ${booked.number}`,
        `The booking was made by itself. Check that the hotels and guides are free, then send the supplier requests.${booked.deposit ? ` ${pay}` : ''}`,
        `/bookings/${booked.bookingId}`)
      break
    case 'already':
      await tell(accepted, `The trip was already booked${booked.number ? ` as ${booked.number}` : ''}, so no second booking was made.`, `/bookings/${booked.bookingId}`)
      break
    case 'not_booked':
      await tell(`${accepted}, but it is not booked yet`, `${booked.reason} The customer reads that you are confirming their booking. Open the quote and press Convert to Booking.`)
      break
    default:
      await tell(accepted, `Accepted on the quote page. ${pay} Then confirm availability and convert it to a booking.`)
  }
  return { ok: true }
}

/** "Not for me", with an optional reason. */
export async function declineQuote(admin: SupabaseClient, link: QuoteLinkRow, reason: string | null, now = new Date()): Promise<Result> {
  const row = await loadQuoteRow(admin, link)
  if (!row) return { ok: false, status: 404, error: 'Not found' }
  if (quotePageState(link, row, now) !== 'open') {
    return { ok: false, status: 409, error: 'This quote has already been answered.' }
  }
  const { data: marked, error } = await admin
    .from('quote_links')
    .update({ declined_at: now.toISOString(), decline_reason: reason })
    .eq('id', link.id)
    .is('accepted_at', null)
    .is('declined_at', null)
    .is('revoked_at', null)
    .select('id')
  if (error) return { ok: false, status: 500, error: 'Something went wrong. Please try again.' }
  if (!marked?.length) return { ok: false, status: 409, error: 'This quote has already been answered.' }

  await admin
    .from('b2c_quotes')
    .update({ status: 'rejected' })
    .eq('id', link.quote_id)
    .eq('tenant_id', link.tenant_id)
    .in('status', ['sent', 'viewed'])

  const { who, number } = quoteLabel(row)
  await bell(link.tenant_id, link.quote_id, 'declined', `${who} said quote ${number} is not for them`,
    reason ? `What they would change: ${reason.slice(0, 200)}` : 'They gave no reason. A follow-up message may help.')
  return { ok: true }
}
