import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { whatsappRecipient } from '@/lib/communication-utils'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { appRedirectBase } from '@/lib/oauth-config'
import { bookingOf } from '@/lib/trip-cash-server'
import { isHolderRole } from '@/lib/trip-cash'
import { cashLinkUrl, generateCashToken, holderKey } from '@/lib/trip-cash-link'

// ============================================
// /api/bookings/[id]/trip-cash/link — a cash holder's own link (stage B)
// ============================================
// POST   { holder_role, holder_name } — the person's link: the one that
//        exists, or a new one. Returns { url, phone } so the office can
//        hand it over on its own WhatsApp (Autoura never sends it).
// DELETE { holder_role, holder_name } — stop it; the next POST makes a new one.

async function person(request: NextRequest) {
  const body = await request.json().catch(() => null) as { holder_role?: unknown; holder_name?: unknown } | null
  const role = body?.holder_role
  const name = typeof body?.holder_name === 'string' ? body.holder_name.trim() : ''
  return isHolderRole(role) && name ? { role, name } : null
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { id } = await params
  const who = await person(request)
  if (!who) return NextResponse.json({ success: false, error: msg('Say whose link.') }, { status: 400 })
  const db = adminDb()
  try {
    const booking = await bookingOf(db, auth.tenant_id, id)
    if (!booking) return NextResponse.json({ success: false, error: msg('Booking not found') }, { status: 404 })
    const { data: floats, error } = await db.from('trip_cash_floats').select('holder_role, holder_name, holder_phone')
      .eq('tenant_id', auth.tenant_id).eq('booking_id', id).eq('holder_role', who.role)
    if (error) throw new Error(error.message)
    const theirs = (floats ?? []).filter(f => holderKey(f.holder_role, f.holder_name) === holderKey(who.role, who.name))
    if (!theirs.length) return NextResponse.json({ success: false, error: msg('Give them cash on this booking first.') }, { status: 400 })

    const active = async () => {
      const { data, error: e } = await db.from('trip_cash_links').select('token, holder_name').eq('tenant_id', auth.tenant_id)
        .eq('booking_id', id).eq('holder_role', who.role).is('revoked_at', null)
      if (e) throw new Error(e.message)
      return (data ?? []).find(l => holderKey(who.role, l.holder_name) === holderKey(who.role, who.name))?.token as string | undefined
    }
    let token = await active()
    if (!token) {
      const fresh = generateCashToken()
      const { error: insErr } = await db.from('trip_cash_links').insert({
        tenant_id: auth.tenant_id, booking_id: id, holder_role: who.role, holder_name: theirs[0].holder_name, token: fresh, created_by: auth.user.id,
      })
      // Only a token the database kept may be handed out.
      if (insErr && insErr.code !== '23505') throw new Error(insErr.message)
      token = insErr ? await active() : fresh
      if (!token) throw new Error('the link was not kept')
    }
    const base = appRedirectBase(process.env.NEXT_PUBLIC_APP_URL, request.url)
    // As wa.me wants it: a local number (010…) takes the company's country code.
    const { data: tenant } = await db.from('tenants').select('operating_country').eq('id', auth.tenant_id).maybeSingle()
    const { phone } = whatsappRecipient(theirs.find(f => f.holder_phone)?.holder_phone ?? null, (tenant?.operating_country as string | null) ?? null)
    return NextResponse.json({ success: true, data: { url: cashLinkUrl(base, token), phone } })
  } catch (e) {
    console.error('trip cash link POST:', e)
    return NextResponse.json({ success: false, error: msg('The link could not be made.') }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { id } = await params
  const who = await person(request)
  if (!who) return NextResponse.json({ success: false, error: msg('Say whose link.') }, { status: 400 })
  const db = adminDb()
  try {
    const { data, error } = await db.from('trip_cash_links').select('id, holder_name').eq('tenant_id', auth.tenant_id)
      .eq('booking_id', id).eq('holder_role', who.role).is('revoked_at', null)
    if (error) throw new Error(error.message)
    const ids = (data ?? []).filter(l => holderKey(who.role, l.holder_name) === holderKey(who.role, who.name)).map(l => l.id)
    if (ids.length) {
      const up = await db.from('trip_cash_links').update({ revoked_at: new Date().toISOString() }).in('id', ids).eq('tenant_id', auth.tenant_id)
      if (up.error) throw new Error(up.error.message)
    }
    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('trip cash link DELETE:', e)
    return NextResponse.json({ success: false, error: msg('The link could not be stopped.') }, { status: 500 })
  }
}
