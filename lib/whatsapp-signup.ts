// ============================================================================
// Connecting a company's own WhatsApp number (Meta's Embedded Signup) — server only
// ============================================================================
// docs/plans/CONNECT-WHATSAPP.md, stage B. The browser opens Meta's window and
// comes back with a code. Everything else happens here, in this order:
//
//   1. exchange the code for the company's token (it lasts 5 minutes)
//   2. ask META which WhatsApp accounts the token covers, and that the number
//      is in one of them. IDs sent by the browser are only a hint.
//   3. refuse a number that belongs to another company, or to Autoura
//   4. keep the row ('pending'), so a later failure can be tried again
//   5. subscribe Autoura to the account's messages, register the number
//   6. activate: the connection and tenants.whatsapp_number together (554)
//
// Until step 6 nothing uses the connection. Meta's own error texts are not
// shown or stored as they are: they name IDs and apps, not what to do.

import { msg } from '@/lib/i18n/core'
import { randomInt } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { GRAPH_BASE, graphVersion } from '@/lib/meta-graph'
import { openToken, sealToken, tokenKeyConfigured, tokenKeyRequired } from '@/lib/token-crypto'
import { metaBusinessAccountIds } from '@/lib/whatsapp-meta-numbers'
import { metaWhatsAppNumbers, sharedWhatsAppNumber, toWhatsAppE164 } from '@/lib/whatsapp-tenant'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = SupabaseClient<any, any, any>

/** Where a company adds its payment card: Meta's page, the last step of setting up. */
export const PAYMENT_URL = 'https://business.facebook.com/wa/manage/home/'

/** What the browser needs to open Meta's window; null when it is not set up. Neither value is a secret. */
export function signupConfig(): { appId: string; configId: string; graphVersion: string } | null {
  const appId = String(process.env.META_APP_ID ?? '').trim()
  const configId = String(process.env.META_EMBEDDED_SIGNUP_CONFIG_ID ?? '').trim()
  if (!/^\d+$/.test(appId) || !/^\d+$/.test(configId) || !process.env.META_WHATSAPP_APP_SECRET) return null
  // Its token could not be stored: better no button than a sign-up that ends in nothing.
  if (tokenKeyRequired() && !tokenKeyConfigured()) return null
  return { appId, configId, graphVersion: graphVersion() }
}

/** A failure in words for the admin. */
export class SignupError extends Error {
  constructor(message: string, readonly status: number = 422) {
    super(message)
    this.name = 'SignupError'
  }
}

class MetaError extends Error {
  constructor(readonly step: string, readonly code: number | null, readonly httpStatus: number | null) {
    super(`Meta refused "${step}" (HTTP ${httpStatus ?? 'none'}, code ${code ?? 'none'})`)
    this.name = 'MetaError'
  }
}

/** Registering a new number is slow at Meta: the first real one took more than 15 seconds (2026-12-27). */
const REGISTER_WAIT_MS = 60_000

/** One call to Meta. The error carries a code and never the URL: the first call's holds the app secret. */
async function meta<T>(step: string, path: string, opts: { token?: string; method?: 'POST' | 'DELETE'; body?: unknown; waitMs?: number } = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${GRAPH_BASE}/${graphVersion()}/${path}`, {
      method: opts.method ?? 'GET',
      headers: {
        ...(opts.token && { Authorization: `Bearer ${opts.token}` }),
        ...(opts.body !== undefined && { 'Content-Type': 'application/json' }),
      },
      ...(opts.body !== undefined && { body: JSON.stringify(opts.body) }),
      cache: 'no-store',
      signal: AbortSignal.timeout(opts.waitMs ?? 15_000),
    })
  } catch {
    throw new MetaError(step, null, null)
  }
  const json = (await res.json().catch(() => null)) as (T & { error?: { code?: number } }) | null
  if (!res.ok || !json || json.error) throw new MetaError(step, json?.error?.code ?? null, res.status)
  return json
}

/** Meta answered that this access is over (the token, or its permission for this account). Slow, busy or down is not that. */
const accessIsOver = (e: unknown) =>
  e instanceof MetaError && e.httpStatus !== null && e.httpStatus < 500 && [3, 10, 190, 200].includes(e.code ?? 0)

/** What an admin can do about it. */
function explain(error: unknown): string {
  if (error instanceof SignupError) return error.message
  if (!(error instanceof MetaError)) return msg('Something went wrong on our side. Please try again.')
  if (error.httpStatus === null) return msg('Meta did not answer. Please try again in a minute.')
  if (error.code === 190) return msg('Meta no longer accepts this sign-in. Please connect again.')
  switch (error.code) {
    case 133005:
    case 131031:
      return msg('This number already has a two-step verification PIN. Turn it off in WhatsApp Manager (Phone numbers → the number → Two-step verification), then try again.')
    case 133006:
      return msg('Meta has not confirmed this number with a code yet. Please connect again and enter the code Meta sends.')
    case 133008:
    case 133009:
    case 133016:
      return msg('Meta has had too many attempts for this number. Please wait a few hours, then try again.')
    case 133015:
      return msg('This number was deleted from WhatsApp a moment ago. Please wait five minutes, then try again.')
  }
  if (error.step === 'code') return msg('Meta’s sign-in has run out: it lasts five minutes. Please connect again.')
  return msg('Meta did not accept this step. Please try again; if it happens twice, contact Autoura support.')
}

/** Logged for us: the step and Meta's code. No number, token or name. */
function report(tenantId: string, error: unknown): void {
  console.error('WhatsApp connection not finished:', { tenantId, reason: error instanceof SignupError ? 'refused' : (error as Error).message })
}

// ---------------------------------------------------------------------------
// The row
// ---------------------------------------------------------------------------

interface Row {
  state: 'pending' | 'active' | 'needs_attention'
  waba_id: string | null
  phone_number_id: string | null
  number: string | null
  access_token_sealed: string | null
  pin_sealed: string | null
  problem: string | null
}

async function readRow(db: Admin, tenantId: string): Promise<Row | null> {
  const { data, error } = await db.from('whatsapp_connections')
    .select('state, waba_id, phone_number_id, number, access_token_sealed, pin_sealed, problem').eq('tenant_id', tenantId).maybeSingle()
  if (error) throw new Error(`WhatsApp connection read: ${error.message}`)
  return data as Row | null
}

async function updateRow(db: Admin, tenantId: string, phoneNumberId: string, patch: Partial<Row>): Promise<void> {
  const { error } = await db.from('whatsapp_connections').update({ ...patch, updated_at: new Date().toISOString() })
    .eq('tenant_id', tenantId).eq('phone_number_id', phoneNumberId)
  if (error) throw new Error(`WhatsApp connection save: ${error.message}`)
}

async function tenantNumber(db: Admin, tenantId: string): Promise<string | null> {
  const { data, error } = await db.from('tenants').select('whatsapp_number').eq('id', tenantId).maybeSingle()
  if (error) throw new Error(`Company read: ${error.message}`)
  return toWhatsAppE164((data as { whatsapp_number?: string | null } | null)?.whatsapp_number)
}

/** May this company use the button? The Autoura team's switch (554). */
export async function connectAllowed(db: Admin, tenantId: string): Promise<boolean> {
  const { data, error } = await db.from('whatsapp_connect_access').select('tenant_id').eq('tenant_id', tenantId).maybeSingle()
  if (error) {
    // Code deployed ahead of migration 554: nobody has it yet.
    if (error.code === '42P01' || error.code === 'PGRST205') return false
    throw new Error(`WhatsApp switch read: ${error.message}`)
  }
  return !!data
}

/** The switch, or a connection that already works or worked: that one may always be repaired. */
export async function mayConnect(db: Admin, tenantId: string): Promise<boolean> {
  if (await connectAllowed(db, tenantId)) return true
  const row = await readRow(db, tenantId)
  return !!row && row.state !== 'pending'
}

// ---------------------------------------------------------------------------
// Steps 1 and 2: Meta's word for what was connected
// ---------------------------------------------------------------------------

async function exchangeCode(code: string): Promise<string> {
  const query = new URLSearchParams({
    client_id: String(process.env.META_APP_ID), client_secret: String(process.env.META_WHATSAPP_APP_SECRET), code,
  })
  const { access_token: token } = await meta<{ access_token?: string }>('code', `oauth/access_token?${query}`)
  if (!token) throw new MetaError('code', null, 200)
  return token
}

const NEEDED_SCOPES = ['whatsapp_business_management', 'whatsapp_business_messaging'] as const

interface TokenInfo {
  data?: { app_id?: string; is_valid?: boolean; expires_at?: number; scopes?: string[]; granular_scopes?: Array<{ scope?: string; target_ids?: string[] }> }
}

/** The WhatsApp accounts the token may manage AND message for, as Meta tells it. */
async function coveredAccounts(token: string): Promise<{ wabaIds: string[]; expiresAt: string | null }> {
  const { data } = await meta<TokenInfo>('token check', `debug_token?${new URLSearchParams({ input_token: token })}`, {
    token: `${process.env.META_APP_ID}|${process.env.META_WHATSAPP_APP_SECRET}`,
  })
  if (!data?.is_valid || String(data.app_id) !== String(process.env.META_APP_ID).trim()) throw new MetaError('token check', 190, 200)
  const [manage, message] = NEEDED_SCOPES.map(scope => data.granular_scopes?.find(g => g.scope === scope)?.target_ids ?? [])
  const wabaIds = manage.map(String).filter(id => /^\d+$/.test(id) && message.map(String).includes(id))
  if (wabaIds.length === 0) {
    throw new SignupError(msg('Meta did not give Autoura access to a WhatsApp account. Please connect again and leave both WhatsApp permissions switched on.'))
  }
  return { wabaIds, expiresAt: data.expires_at ? new Date(data.expires_at * 1000).toISOString() : null }
}

interface Found { wabaId: string; phoneNumberId: string; number: string }

async function findNumber(token: string, wabaIds: string[], hint: string | null): Promise<Found> {
  const found: Found[] = []
  for (const wabaId of wabaIds) {
    const { data } = await meta<{ data?: Array<{ id?: string; display_phone_number?: string }> }>(
      'number list', `${wabaId}/phone_numbers?fields=id,display_phone_number&limit=100`, { token })
    for (const row of data ?? []) {
      const number = toWhatsAppE164(row.display_phone_number)
      if (row.id && number) found.push({ wabaId, phoneNumberId: String(row.id), number })
    }
  }
  // The hint only chooses among what Meta lists. One that is not there is refused, never replaced by another.
  if (hint) {
    const match = found.find(f => f.phoneNumberId === hint)
    if (match) return match
    throw new SignupError(msg('Meta does not list the number you chose in this WhatsApp account. Please connect again.'))
  }
  if (found.length === 1) return found[0]
  throw new SignupError(found.length === 0
    ? msg('No phone number was added in Meta’s window. Please connect again and add one.')
    : msg('This WhatsApp account has more than one number, and Meta did not say which one you chose. Please connect again.'))
}

/** Step 3: a number may not be taken from another company, nor from Autoura. */
async function refuseTaken(db: Admin, tenantId: string, found: Found): Promise<void> {
  const taken = new SignupError(msg('This number is already used in Autoura. Please contact Autoura support.'), 409)
  if (metaBusinessAccountIds().includes(found.wabaId) || found.number === sharedWhatsAppNumber() || metaWhatsAppNumbers().has(found.number)) throw taken
  const [company, connection] = await Promise.all([
    db.from('tenants').select('id').eq('whatsapp_number', found.number).neq('id', tenantId).limit(1),
    db.from('whatsapp_connections').select('tenant_id').eq('number', found.number).neq('tenant_id', tenantId).limit(1),
  ])
  if (company.error || connection.error) throw new Error(`Number check: ${(company.error ?? connection.error)?.message}`)
  if (company.data?.length || connection.data?.length) throw taken
}

/** On a phone's WhatsApp Business app: not in this version (plan, D3). The window has that choice switched off; this is for when it comes back anyway. */
async function refuseBusinessApp(token: string, phoneNumberId: string): Promise<void> {
  const { is_on_biz_app: onApp } = await meta<{ is_on_biz_app?: boolean }>('number check', `${phoneNumberId}?fields=is_on_biz_app,platform_type`, { token })
  if (onApp) throw new SignupError(msg('This number is used in the WhatsApp Business app on a phone. Autoura cannot connect those yet: please use a new number.'))
}

// ---------------------------------------------------------------------------
// Steps 5 and 6
// ---------------------------------------------------------------------------

async function finish(db: Admin, tenantId: string): Promise<{ number: string }> {
  const row = await readRow(db, tenantId)
  if (!row?.waba_id || !row.phone_number_id || !row.number || !row.access_token_sealed) {
    throw new SignupError(msg('There is no connection to finish. Please connect again.'), 409)
  }
  const token = openToken(row.access_token_sealed)
  const id = row.phone_number_id
  try {
    await meta('subscribe', `${row.waba_id}/subscribed_apps`, { token, method: 'POST' })

    // A connection that has worked is registered already; registering again
    // is only for a number Meta no longer shows as connected.
    const registered = row.state !== 'pending'
      && String((await meta<{ status?: string }>('number status', `${id}?fields=status`, { token })).status).toUpperCase() === 'CONNECTED'
    if (!registered) {
      // The same PIN on every try: Meta keeps the first and refuses another.
      // Saved before it is sent, so an answer that never arrives loses nothing.
      let pin = openToken(row.pin_sealed)
      if (!pin) {
        pin = String(randomInt(0, 1_000_000)).padStart(6, '0')
        await updateRow(db, tenantId, id, { pin_sealed: sealToken(pin) })
      }
      await meta('register', `${id}/register`, { token, method: 'POST', body: { messaging_product: 'whatsapp', pin }, waitMs: REGISTER_WAIT_MS })
    }

    const { error } = await db.rpc('activate_whatsapp_connection', { p_tenant_id: tenantId, p_phone_number_id: id })
    if (error) {
      if (/whatsapp_other_number/.test(error.message)) throw new SignupError(msg('Your company already has another WhatsApp number in Autoura. Please contact Autoura support.'), 409)
      if (error.code === '23505') throw new SignupError(msg('This number is already used in Autoura. Please contact Autoura support.'), 409)
      throw new Error(`WhatsApp activation: ${error.message}`)
    }
    return { number: row.number }
  } catch (error) {
    report(tenantId, error)
    const problem = explain(error)
    // The reason stays on the card. Failing to save it must not hide it.
    await updateRow(db, tenantId, id, { problem }).catch(e => console.error((e as Error).message))
    throw new SignupError(problem, error instanceof SignupError ? error.status : 502)
  }
}

/** The PIN of a number this company disconnected earlier (561): Meta asks for the same one. */
async function pinFromBefore(db: Admin, tenantId: string, number: string): Promise<string | null> {
  const { data, error } = await db.from('whatsapp_old_numbers').select('pin_sealed').eq('number', number).eq('tenant_id', tenantId).maybeSingle()
  // Not known is not fatal: Meta then says the number has a PIN, and the card says where to turn it off.
  if (error) console.error('WhatsApp PIN from before not read:', error.message)
  return (data as { pin_sealed?: string | null } | null)?.pin_sealed ?? null
}

/** After Meta's window: the whole way from the code to a working number. */
export async function connectWhatsApp(
  db: Admin,
  p: { tenantId: string; userId: string; code: string; phoneNumberIdHint: string | null },
): Promise<{ number: string }> {
  const before = await readRow(db, p.tenantId)
  const working = !!before && before.state !== 'pending'
  const current = await tenantNumber(db, p.tenantId)
  if (current && !working) {
    throw new SignupError(msg('Your company already has a WhatsApp number in Autoura. Please ask Autoura support to move it.'), 409)
  }

  let found: Found, token: string, expiresAt: string | null
  try {
    token = await exchangeCode(p.code)
    const covered = await coveredAccounts(token)
    expiresAt = covered.expiresAt
    found = await findNumber(token, covered.wabaIds, p.phoneNumberIdHint)
    await refuseBusinessApp(token, found.phoneNumberId)
    await refuseTaken(db, p.tenantId, found)
  } catch (error) {
    report(p.tenantId, error)
    throw new SignupError(explain(error), error instanceof SignupError ? error.status : 502)
  }
  if (working && before.number !== found.number) {
    throw new SignupError(`Your company is connected with ${before.number}. Please choose that number when you reconnect.`, 409)
  }

  const pin = before?.phone_number_id === found.phoneNumberId ? before.pin_sealed : await pinFromBefore(db, p.tenantId, found.number)
  const { error } = await db.from('whatsapp_connections').upsert({
    tenant_id: p.tenantId,
    // A connection that worked stays the company's while it is repaired:
    // 'pending' would send its messages down the old path meanwhile.
    state: working ? before.state : 'pending',
    waba_id: found.wabaId,
    phone_number_id: found.phoneNumberId,
    number: found.number,
    access_token_sealed: sealToken(token),
    token_expires_at: expiresAt,
    pin_sealed: pin,
    problem: null,
    connected_by: p.userId,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'tenant_id' })
  if (error) {
    if (error.code === '23505') throw new SignupError(msg('This number is already used in Autoura. Please contact Autoura support.'), 409)
    throw new Error(`WhatsApp connection save: ${error.message}`)
  }
  return finish(db, p.tenantId)
}

/** "Try again": from the first unfinished step, without Meta's window. */
export async function retryWhatsApp(db: Admin, tenantId: string): Promise<{ number: string }> {
  return finish(db, tenantId)
}

// ---------------------------------------------------------------------------
// Disconnecting (stage C)
// ---------------------------------------------------------------------------

/**
 * The company stops using its number in Autoura: the connection and its token
 * are deleted (561), then Autoura stops listening to the account. In that
 * order: the other way round, a failure would leave a number that looks
 * connected and hears nothing. The number stays the company's at Meta.
 *
 * `number` is the one the admin saw on the page.
 */
export async function disconnectWhatsApp(db: Admin, tenantId: string, number: string): Promise<{ number: string }> {
  const row = await readRow(db, tenantId)
  if (!row || row.state === 'pending' || !row.phone_number_id) throw new SignupError(msg('There is no WhatsApp number to disconnect.'), 409)
  const changed = new SignupError(msg('Your WhatsApp connection changed a moment ago. Please reload the page and look again.'), 409)
  if (row.number !== number) throw changed

  const { error } = await db.rpc('disconnect_whatsapp_connection', { p_tenant_id: tenantId, p_phone_number_id: row.phone_number_id })
  if (error) {
    if (/whatsapp_connection_changed/.test(error.message)) throw changed
    throw new Error(`WhatsApp disconnection: ${error.message}`)
  }

  // Best effort: a message that still comes is ignored, as no company has the number.
  try {
    const { data, error: failed } = await db.from('whatsapp_connections').select('tenant_id').eq('waba_id', row.waba_id).limit(1)
    if (failed) throw new Error(failed.message)
    // Another number of the same WhatsApp account may be connected to another company.
    if (!data?.length) await meta('unsubscribe', `${row.waba_id}/subscribed_apps`, { token: openToken(row.access_token_sealed) ?? '', method: 'DELETE' })
  } catch (e) {
    console.warn('WhatsApp disconnected; Meta still sends its messages:', { tenantId, reason: (e as Error).message })
  }
  return { number }
}

/**
 * Does Meta still give Autoura this company's number? Asked when Meta says
 * access was removed, so that news about something else never stops a working
 * number. Throws when Meta cannot say.
 */
export async function connectionStillWorks(c: { phone_number_id: string | null; access_token_sealed: string | null }): Promise<boolean> {
  let token: string | null
  try { token = openToken(c.access_token_sealed) } catch { return false }
  if (!token || !c.phone_number_id) return false
  try {
    await meta('access check', `${c.phone_number_id}?fields=id`, { token })
    return true
  } catch (error) {
    // 100: for a lone ID it means Meta no longer shows us this number.
    if (accessIsOver(error) || (error instanceof MetaError && error.code === 100)) return false
    throw error
  }
}

// ---------------------------------------------------------------------------
// What the card shows
// ---------------------------------------------------------------------------

export interface ConnectionView {
  state: 'pending' | 'active' | 'needs_attention'
  number: string | null
  /** The display name, and Meta's verdict on it. Null when Meta could not be asked. */
  name: string | null
  nameStatus: string | null
  quality: string | null
  /** Meta says messages are limited or blocked now. */
  limited: 'LIMITED' | 'BLOCKED' | null
  problem: string | null
}

/** Meta's word on whether the number can send now; null when it is fine or Meta did not say. */
async function sendingLimit(phoneNumberId: string, token: string): Promise<ConnectionView['limited']> {
  try {
    const { health_status: health } = await meta<{ health_status?: { can_send_message?: string } }>('health', `${phoneNumberId}?fields=health_status`, { token })
    const can = String(health?.can_send_message ?? '').toUpperCase()
    return can === 'LIMITED' || can === 'BLOCKED' ? can : null
  } catch {
    return null
  }
}

/** The connection with Meta's live word on it. Never holds a token, a PIN or an ID. */
export async function connectionView(db: Admin, tenantId: string): Promise<ConnectionView | null> {
  const row = await readRow(db, tenantId)
  if (!row) return null
  const view: ConnectionView = { state: row.state, number: row.number, name: null, nameStatus: null, quality: null, limited: null, problem: row.problem }
  if (row.state !== 'active' || !row.phone_number_id) return view
  try {
    const token = openToken(row.access_token_sealed) ?? ''
    const [live, limited] = await Promise.all([
      meta<{ verified_name?: string; name_status?: string; quality_rating?: string }>(
        'number details', `${row.phone_number_id}?fields=verified_name,name_status,quality_rating`, { token }),
      sendingLimit(row.phone_number_id, token),
    ])
    return { ...view, limited, name: live.verified_name ?? null, nameStatus: live.name_status?.toUpperCase() ?? null, quality: live.quality_rating?.toUpperCase() ?? null }
  } catch (error) {
    // Meta being slow is not a broken connection; access that is over is.
    return error instanceof MetaError && !accessIsOver(error)
      ? view
      : { ...view, state: 'needs_attention', problem: msg('Meta no longer accepts this connection. Please reconnect.') }
  }
}
