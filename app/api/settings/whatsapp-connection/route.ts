import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient, requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { markTeamNotificationsRead, notifyTeam } from '@/lib/notifications'
import { sendFollowUpsForApproval } from '@/lib/whatsapp-signup-templates'
import {
  PAYMENT_URL, SignupError, connectWhatsApp, connectionView, disconnectWhatsApp, mayConnect, retryWhatsApp, signupConfig,
} from '@/lib/whatsapp-signup'

// ============================================
// Settings › WhatsApp › Connect WhatsApp (docs/plans/CONNECT-WHATSAPP.md)
// ============================================
// Owners and admins only. The company is always the session's, never the
// request's.
// GET  → may the company connect, what the browser needs to open Meta's
//        window, and the connection as it is now.
// POST { action: 'connect', code, phoneNumberId? } — after Meta's window
//      { action: 'retry' }                          — finish what stopped
//      { action: 'disconnect', number }             — stop using the number shown
//      { action: 'report', outcome, step?, errorCode?, sessionId? }
//        — the window was closed or failed; logged for us, nothing saved.

async function admin() {
  const auth = await requireAuth()
  if (auth.error !== null) return { denied: NextResponse.json({ success: false, error: auth.error }, { status: auth.status }) }
  const denied = roleDenied(auth.role, 'admin')
  if (denied) return { denied }
  return { denied: null, tenantId: auth.tenant_id, userId: auth.user.id }
}

export async function GET() {
  const auth = await admin()
  if (auth.denied) return auth.denied
  try {
    const db = createAdminClient()
    const [allowed, connection] = await Promise.all([mayConnect(db, auth.tenantId), connectionView(db, auth.tenantId)])
    return NextResponse.json({
      success: true,
      data: { allowed, signup: allowed ? signupConfig() : null, connection, paymentUrl: PAYMENT_URL },
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('WhatsApp connection status:', (error as Error).message)
    return NextResponse.json({ success: false, error: msg('Could not check your WhatsApp connection. Please reload the page.') }, { status: 500 })
  }
}

/** A short word or number from Meta's window, safe to log; anything else is dropped. */
const plain = (v: unknown) => (/^[A-Za-z0-9_-]{1,80}$/.test(String(v ?? '')) ? String(v) : null)

export async function POST(request: NextRequest) {
  const auth = await admin()
  if (auth.denied) return auth.denied
  const body = await request.json().catch(() => ({})) as Record<string, unknown>
  const fail = (error: string, status: number) => NextResponse.json({ success: false, error }, { status })

  if (body.action === 'report') {
    console.warn('WhatsApp sign-up window:', {
      tenantId: auth.tenantId, outcome: plain(body.outcome), step: plain(body.step), errorCode: plain(body.errorCode), sessionId: plain(body.sessionId),
    })
    return NextResponse.json({ success: true })
  }
  if (body.action === 'disconnect') {
    // Also when the button is switched off: whoever has a connection may end it.
    try {
      const done = await disconnectWhatsApp(createAdminClient(), auth.tenantId, String(body.number ?? ''))
      await notifyTeam({
        tenant_id: auth.tenantId, dedupe_key: `wa-account:${auth.tenantId}:removed`, type: 'whatsapp_account', roles: ['owner', 'admin'],
        title: 'WhatsApp was disconnected', message: `${done.number} was disconnected in Settings → WhatsApp. Your chats are kept.`, link: '/settings/whatsapp',
      }).catch(e => console.error('WhatsApp disconnection not told:', (e as Error).message))
      return NextResponse.json({ success: true, data: { number: done.number } })
    } catch (error) {
      if (error instanceof SignupError) return fail(error.message, error.status)
      console.error('WhatsApp disconnection:', (error as Error).message)
      return fail(msg('Something went wrong on our side. Your number is still connected. Please try again.'), 500)
    }
  }
  if (body.action !== 'connect' && body.action !== 'retry') return fail(msg('Unknown action'), 400)

  try {
    const db = createAdminClient()
    if (!(await mayConnect(db, auth.tenantId))) return fail(msg('Connecting WhatsApp is not switched on for your company yet. Please ask Autoura support.'), 403)
    if (!signupConfig()) return fail(msg('Connecting WhatsApp is not set up yet. Please ask Autoura support.'), 503)

    let done: { number: string }
    if (body.action === 'connect') {
      const code = typeof body.code === 'string' ? body.code.trim() : ''
      if (!code || code.length > 4000) return fail(msg('Meta’s sign-in did not finish. Please connect again.'), 400)
      const hint = /^\d{1,32}$/.test(String(body.phoneNumberId ?? '')) ? String(body.phoneNumberId) : null
      done = await connectWhatsApp(db, { tenantId: auth.tenantId, userId: auth.userId, code, phoneNumberIdHint: hint })
    } else {
      done = await retryWhatsApp(db, auth.tenantId)
    }
    await markTeamNotificationsRead(`wa-account:${auth.tenantId}:removed`).catch(() => {})
    const templates = await sendFollowUpsForApproval(db, auth.tenantId)
    return NextResponse.json({ success: true, data: { number: done.number, templates } })
  } catch (error) {
    if (error instanceof SignupError) return fail(error.message, error.status)
    console.error('WhatsApp connection:', (error as Error).message)
    return fail(msg('Something went wrong on our side. Please try again.'), 500)
  }
}
