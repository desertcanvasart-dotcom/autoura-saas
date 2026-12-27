import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient, requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { sendFollowUpsForApproval } from '@/lib/whatsapp-signup-templates'
import {
  PAYMENT_URL, SignupError, connectWhatsApp, connectionView, mayConnect, retryWhatsApp, signupConfig,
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
    return NextResponse.json({ success: false, error: 'Could not check your WhatsApp connection. Please reload the page.' }, { status: 500 })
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
  if (body.action !== 'connect' && body.action !== 'retry') return fail('Unknown action', 400)

  try {
    const db = createAdminClient()
    if (!(await mayConnect(db, auth.tenantId))) return fail('Connecting WhatsApp is not switched on for your company yet. Please ask Autoura support.', 403)
    if (!signupConfig()) return fail('Connecting WhatsApp is not set up yet. Please ask Autoura support.', 503)

    let done: { number: string }
    if (body.action === 'connect') {
      const code = typeof body.code === 'string' ? body.code.trim() : ''
      if (!code || code.length > 4000) return fail('Meta’s sign-in did not finish. Please connect again.', 400)
      const hint = /^\d{1,32}$/.test(String(body.phoneNumberId ?? '')) ? String(body.phoneNumberId) : null
      done = await connectWhatsApp(db, { tenantId: auth.tenantId, userId: auth.userId, code, phoneNumberIdHint: hint })
    } else {
      done = await retryWhatsApp(db, auth.tenantId)
    }
    const templates = await sendFollowUpsForApproval(db, auth.tenantId)
    return NextResponse.json({ success: true, data: { number: done.number, templates } })
  } catch (error) {
    if (error instanceof SignupError) return fail(error.message, error.status)
    console.error('WhatsApp connection:', (error as Error).message)
    return fail('Something went wrong on our side. Please try again.', 500)
  }
}
