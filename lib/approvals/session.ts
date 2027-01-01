// The person deciding, and the store and actions they decide with (lib/approvals/decide.ts).
import { msg, resolveUiLanguage } from '@/lib/i18n/core'
import { NextResponse } from 'next/server'
import { createAdminClient, requireAuth } from '@/lib/supabase-server'
import { appRedirectBase } from '@/lib/oauth-config'
import { approvalExecutors, approvalStore } from './store'
import { clearApprovalsBellIfEmpty } from './tick'
import type { ApprovalStore, Executors, Outcome, Person } from './decide'

export async function approvalSession(request: Request): Promise<
  { ok: false; res: NextResponse } | { ok: true; person: Person; store: ApprovalStore; run: Executors; settled: () => Promise<void> }
> {
  const auth = await requireAuth()
  if (auth.error !== null || !auth.supabase || !auth.user || !auth.tenant_id) {
    return { ok: false, res: NextResponse.json({ success: false, error: auth.error ?? msg('Authentication failed') }, { status: auth.status ?? 401 }) }
  }
  const admin = createAdminClient()
  const { data: profile } = await admin.from('user_profiles').select('full_name').eq('id', auth.user.id).maybeSingle()
  const name = (profile?.full_name as string | null)?.trim() || auth.user.email || null
  const person: Person = { id: auth.user.id, name, role: auth.role, tenantId: auth.tenant_id }
  const actor = { tenantId: auth.tenant_id, userId: auth.user.id, userLabel: auth.user.email ?? null, language: resolveUiLanguage(auth.user.user_metadata?.ui_language, null) }
  const appBase = appRedirectBase(process.env.NEXT_PUBLIC_APP_URL, request.url)
  return {
    ok: true, person, store: approvalStore(admin), run: approvalExecutors(admin, auth.supabase, actor, appBase, auth.user),
    // Nothing left waiting: the Approvals bell goes read for everyone. Best-effort.
    settled: () => clearApprovalsBellIfEmpty(admin, auth.tenant_id).catch(() => {}),
  }
}

export const respond = (o: Outcome) => NextResponse.json(o.body, { status: o.status })
