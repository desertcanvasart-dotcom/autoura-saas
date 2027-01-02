import { bearerMatches } from '@/lib/support/probe-auth'
import { formatMoney } from '@/lib/currency-totals'
import { NextRequest, NextResponse } from 'next/server'
import { daysOverdueOn, isFirstReminderDue, REMINDABLE_INVOICE_STATUSES } from '@/lib/invoice-dates'
import { shiftDateISO, todayInTimeZone } from '@/lib/today'
import { resolveTimeZone } from '@/lib/tenant-today'
import { escapeHtml } from '@/lib/html-escape'
import { createAdminClient } from '@/lib/supabase-server'
import { sendMail } from '@/lib/email-send'
import { resolveSender } from '@/lib/tenant-email-domain'
import { withJobRun } from '@/lib/support/job-runs'
import { emailIdentity, emailHeaderRow, emailFooterRow, emailSignOff } from '@/lib/email/letterhead-html'
import { recentReminderSentAt, nextReminderAfter } from '@/lib/invoice-reminder-guard'
import { bookingMessageWords, type ReminderKind } from '@/lib/customer-language/booking-message-words'
import { contractLanguage, type ContractLanguage } from '@/lib/customer-language/contract-words'
import { documentLanguage } from '@/lib/customer-language/document-language-server'
import { LOCALES } from '@/lib/customer-language/locales'
import { moneyIn } from '@/lib/customer-language/money'
import { documentText } from '@/lib/customer-language/document-words'

// Verify cron secret for security
const CRON_SECRET = process.env.CRON_SECRET

// Email sending function — sends directly via the shared mail helper.
async function sendReminderEmail(params: {
  to: string
  subject: string
  html: string
  /** The operator this invoice belongs to — replies must reach them, not the platform. */
  from?: string
  replyTo?: string
}): Promise<{ success: boolean; error?: string; suppressed?: boolean }> {
  const result = await sendMail({
    to: params.to,
    subject: params.subject,
    html: params.html,
    ...(params.from ? { from: params.from } : {}),
    ...(params.replyTo ? { replyTo: params.replyTo } : {}),
  })
  return { success: result.success, error: result.error, suppressed: result.suppressed }
}

function generateReminderEmail(invoice: any, reminderType: string, daysOverdueToday?: number, language: ContractLanguage = 'en'): { subject: string; html: string } {
  // The agency the invoice belongs to (joined as `tenant`), never a fixed brand.
  const R = bookingMessageWords(language)?.reminder
  const identity = emailIdentity(invoice.tenant)
  // The footer's licence and tax labels in the same language as the email.
  const company = R ? { ...identity, footerLabels: { license: documentText(language).w.licenseNo, tax: documentText(language).w.taxNo } } : identity
  // The currency's own decimals and separators: "JPY120000.00" was how a
  // yen balance read (JPY has no symbol of its own here).
  const balanceDue = R ? moneyIn(language)(invoice.balance_due, invoice.currency) : formatMoney(invoice.balance_due, invoice.currency)
  const dueDate = new Date(invoice.due_date).toLocaleDateString(LOCALES[language], { 
    day: 'numeric', month: 'long', year: 'numeric' 
  })
  // The count the ladder used — the company's own day — when given.
  const daysOverdue = daysOverdueToday ?? Math.floor((Date.now() - new Date(invoice.due_date).getTime()) / (1000 * 60 * 60 * 24))

  let subject: string
  let urgencyMessage: string
  let urgencyColor: string

  if (daysOverdue <= -7) {
    subject = `Upcoming Payment Due: Invoice ${invoice.invoice_number}`
    urgencyMessage = `Your invoice is due in ${Math.abs(daysOverdue)} days.`
    urgencyColor = '#3b82f6'
  } else if (daysOverdue <= 0) {
    subject = `Payment Due: Invoice ${invoice.invoice_number}`
    urgencyMessage = daysOverdue === 0 ? 'Your invoice payment is due today.' : `Your invoice is due in ${Math.abs(daysOverdue)} days.`
    urgencyColor = '#f59e0b'
  } else if (daysOverdue <= 14) {
    subject = `Payment Overdue: Invoice ${invoice.invoice_number}`
    urgencyMessage = `Your payment is ${daysOverdue} days overdue.`
    urgencyColor = '#ef4444'
  } else {
    subject = `Urgent: Invoice ${invoice.invoice_number} - ${daysOverdue} Days Overdue`
    urgencyMessage = `Your payment is ${daysOverdue} days overdue. Please arrange immediate payment.`
    urgencyColor = '#dc2626'
  }
  if (R) {
    const kind: ReminderKind = daysOverdue <= -7 ? 'upcoming' : daysOverdue <= 0 ? 'due' : daysOverdue <= 14 ? 'overdue' : 'final'
    subject = R.subject(kind, invoice.invoice_number, daysOverdue)
    urgencyMessage = R.banner(kind, daysOverdue)
  }

  const html = `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;font-family:Arial,sans-serif;background:#f3f4f6;">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 20px;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:8px;overflow:hidden;">
${emailHeaderRow(company)}
<tr><td style="background:${urgencyColor};padding:15px 40px;">
<p style="margin:0;color:#fff;text-align:center;font-size:14px;">${urgencyMessage}</p>
</td></tr>
<tr><td style="padding:40px;">
<p style="color:#374151;font-size:16px;">${R ? R.dear(escapeHtml(invoice.client_name)) : `Dear ${escapeHtml(invoice.client_name)},`}</p>
<table width="100%" style="background:#f9fafb;border-radius:8px;margin:20px 0;">
<tr><td style="padding:20px;">
<p style="margin:5px 0;"><strong>${R ? R.invoice : 'Invoice:'}</strong> ${escapeHtml(invoice.invoice_number)}</p>
<p style="margin:5px 0;"><strong>${R ? R.dueDate : 'Due Date:'}</strong> ${dueDate}</p>
<p style="margin:15px 0 0;font-size:18px;"><strong>${R ? R.balanceDue : 'Balance Due:'} <span style="color:#ef4444;">${balanceDue}</span></strong></p>
</td></tr>
</table>
<p style="color:#374151;">${R ? R.pleaseArrangeShort : 'Please arrange payment at your earliest convenience.'}</p>
<p style="color:#374151;margin-top:30px;">${emailSignOff(company, R ? 'Un cordial saludo' : undefined)}</p>
</td></tr>
${emailFooterRow(company, R ? R.automatedNote : 'This is an automated payment reminder.')}
</table>
</td></tr>
</table>
</body>
</html>`

  return { subject, html }
}

async function getHandler(request: NextRequest) {
  // Verify authorization. Fail closed: if no secret is configured, or the
  // header doesn't match, reject. Never run unauthenticated.
  const authHeader = request.headers.get('authorization')
  if (!bearerMatches(authHeader, CRON_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    // Service role, deliberately: this sweep spans EVERY tenant, and the
    // route authenticates by CRON_SECRET above rather than by session.
    // It previously used the browser (anon-key) client, so `invoices` RLS —
    // tenant_id = get_user_tenant_id(), NULL without a JWT — matched nothing.
    // Every run reported "No reminders to send" and no dunning email has
    // ever gone out.
    const supabase = createAdminClient()
    // Each invoice is judged on its own company's "today" (tenants.timezone,
    // lib/tenant-today). The query takes everything due by tomorrow in UTC —
    // the furthest-ahead timezone's today — and the loop narrows it.
    const latestToday = shiftDateISO(new Date().toISOString().slice(0, 10), 1)

    // Get invoices due for reminders today — the whole due list first (up to
    // MAX_DUE), then send within a time budget. One page of 50 a day across
    // every company left reminders days behind as companies were added.
    const dueQuery = (from: number, to: number) => supabase
      .from('invoices')
      // The tenant is joined so each reminder can be sent AS that operator with
      // replies routed to them. This cron spans every tenant, so a single
      // platform reply-to would send every client's answer to the wrong place.
      .select('*, tenant:tenants(company_name, contact_email, company_phone, company_website, logo_url, primary_color, tagline, company_address, license_number, tax_number, document_footer_text, email_domain, email_from_local, email_domain_status, timezone)')
      .in('status', [...REMINDABLE_INVOICE_STATUSES])
      .not('due_date', 'is', null)
      .gt('balance_due', 0)
      .eq('reminder_paused', false)
      // No next date yet = never reminded. Only the reminder senders set the
      // column, so `lte` alone meant the cron never sent a FIRST reminder
      // (the manual bulk route already reads it this way).
      .or(`next_reminder_date.lte.${latestToday},next_reminder_date.is.null`)
      .not('client_email', 'is', null)
      // Longest-waiting first, never-reminded first of all. Ordered by due
      // date, the same overdue rows came back every run — and a failed send
      // left its row due — so 50 invoices of one company whose sends fail
      // starved every other company's reminders.
      .order('next_reminder_date', { ascending: true, nullsFirst: true })
      .order('id', { ascending: true })
      .range(from, to)

    // A company that has asked to close (tenant_closures, 433) does not go
    // on chasing its clients for payment in its last 30 days.
    const { data: closing } = await supabase.from('tenant_closures').select('tenant_id')
    const closingTenants = new Set((closing ?? []).map(c => c.tenant_id))

    const invoices: Awaited<ReturnType<typeof dueQuery>>['data'] = []
    for (let from = 0; from < MAX_DUE; from += PAGE) {
      const { data: page, error } = await dueQuery(from, from + PAGE - 1)
      if (error) throw error
      invoices!.push(...(page ?? []).filter(inv => !closingTenants.has(inv.tenant_id)))
      if (!page || page.length < PAGE) break
    }
    const startedAt = Date.now()

    if (!invoices || invoices.length === 0) {

      return NextResponse.json({
        success: true,
        message: 'No reminders to send',
        processed: 0
      })
    }



    let sent = 0
    let failed = 0
    let skipped = 0

    let deferred = 0
    for (const invoice of invoices) {
      // Leave the rest for the next run (they are first in line then) rather
      // than outlive the scheduler's request.
      if (Date.now() - startedAt > TIME_BUDGET_MS) { deferred++; continue }
      const today = todayInTimeZone(resolveTimeZone(invoice.tenant?.timezone))
      if (invoice.next_reminder_date && String(invoice.next_reminder_date) > today) {
        // Due tomorrow in this company's timezone, not yet today.
        skipped++
        continue
      }

      // due_date is nullable. new Date(null).getTime() is NaN, every
      // comparison below is false, and the ladder falls through to the
      // harshest rung — the client receives "Final Notice ... now NaN days
      // overdue". Skip instead: no due date means nothing is owed *yet*.
      const daysOverdue = daysOverdueOn(invoice.due_date, today)
      if (daysOverdue === null) {
        skipped++
        continue
      }

      // A first reminder starts a week before the due date — not the day an
      // invoice due in two months is raised.
      if (!isFirstReminderDue(invoice.next_reminder_date, daysOverdue)) {
        // Too early: looked at again a week before it falls due, rather than
        // taking a place in every run until then.
        await supabase
          .from('invoices')
          .update({ next_reminder_date: shiftDateISO(String(invoice.due_date).slice(0, 10), -7) })
          .eq('id', invoice.id)
        skipped++
        continue
      }

      // The query filters `client_email not is null`, but the column is
      // nullable so re-check before addressing an email to it.
      if (!invoice.client_email) {
        skipped++
        continue
      }

      let reminderType = 'reminder'
      if (daysOverdue <= -7) reminderType = 'before_due_7'
      else if (daysOverdue <= 0) reminderType = 'on_due'
      else if (daysOverdue <= 14) reminderType = 'overdue_14'
      else reminderType = 'overdue_30'

      // Already reminded this week (its next date failed to save after the
      // send): repair the date, do not send a second demand.
      const recent = await recentReminderSentAt(supabase, invoice.id)
      if (recent) {
        await supabase.from('invoices').update({ next_reminder_date: nextReminderAfter(recent) }).eq('id', invoice.id)
        skipped++
        continue
      }

      const language = contractLanguage(await documentLanguage(supabase, invoice.tenant_id, { clientId: invoice.client_id, itineraryId: invoice.itinerary_id }))
      const { subject, html } = generateReminderEmail(invoice, reminderType, daysOverdue, language)

      const result = await sendReminderEmail({
        to: invoice.client_email,
        subject,
        html,
        // Sent as the operator's own verified domain when they have one;
        // resolveSender falls back to the platform sender otherwise.
        from: resolveSender(invoice.tenant, process.env.RESEND_FROM_EMAIL || '').from,
        replyTo: invoice.tenant?.contact_email ?? undefined,
      })

      // The client's address bounced or complained before (migration 437):
      // reminders for this invoice stop until someone fixes the address,
      // rather than failing — and turning this job red — every day.
      if (result.suppressed) {
        await supabase.from('invoices').update({ reminder_paused: true }).eq('id', invoice.id)
        skipped++
        continue
      }

      if (result.success) {
        const { error: dateError } = await supabase
          .from('invoices')
          .update({
            last_reminder_sent: new Date().toISOString(),
            reminder_count: (invoice.reminder_count || 0) + 1,
            next_reminder_date: shiftDateISO(today, 7)
          })
          .eq('id', invoice.id)
        // The log row below is what stops a repeat (recentReminderSentAt);
        // say so loudly rather than losing the failure.
        if (dateError) console.error('reminder sent but next date not saved:', invoice.id, dateError.message)

        await supabase
          .from('invoice_reminders')
          .insert({
            tenant_id: invoice.tenant_id,
            invoice_id: invoice.id,
            reminder_type: reminderType,
            recipient_email: invoice.client_email,
            subject,
            status: 'sent'
          })

        sent++

      } else {
        // Retried tomorrow, behind everything that has waited longer. Left
        // due, it came back first in every run.
        await supabase
          .from('invoices')
          .update({ next_reminder_date: shiftDateISO(today, 1) })
          .eq('id', invoice.id)

        await supabase
          .from('invoice_reminders')
          .insert({
            tenant_id: invoice.tenant_id,
            invoice_id: invoice.id,
            reminder_type: reminderType,
            recipient_email: invoice.client_email,
            subject,
            status: 'failed',
            error_message: result.error
          })

        failed++

      }
    }



    return NextResponse.json({
      success: true,
      message: `Processed ${invoices.length - deferred} reminders`,
      sent,
      failed,
      skipped,
      deferred,
      timestamp: new Date().toISOString()
    })

  } catch (error: any) {
    console.error('❌ Cron error:', error)
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    )
  }
}

// ============================================
// Recorded, so the support bundle can answer "has this job ever run here?"
// ============================================
// Nothing in this app schedules itself — the scheduler is external, so the job
// saying so is the only evidence it ever ran. Fail-open: if the recording cannot
// happen, the job still runs (lib/support/job-runs.ts).
export const GET = withJobRun('reminders', () => createAdminClient(), getHandler)

const PAGE = 200
/** Most invoices read in one run; the rest are next in line tomorrow. */
const MAX_DUE = 2000
/** Stop starting new sends after this, well inside the scheduler's timeout. */
const TIME_BUDGET_MS = 4 * 60 * 1000
