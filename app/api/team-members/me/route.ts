import { NextRequest, NextResponse } from 'next/server'
import { adminDb, requireAuth } from '@/lib/supabase-server'
import { roleAllows, roleDenied } from '@/lib/api-role-gate'
import { isUuid } from '@/lib/agents/queries'
import { teamMemberForUser } from '@/lib/inbox/who-replied'
import { linkLogin, peopleWithoutLogin } from '@/lib/team/login-link'
import { msg } from '@/lib/i18n/core'

// ============================================
// /api/team-members/me: who on the team list the signed-in person is
// ============================================
// GET   { person | null, canLink, people }: people only for who may choose.
// POST  { member: id | null }: I am that person; null adds me to the list.
//       Owners, admins and managers, the ones who run the team list: a login
//       sees the tasks of the person it is linked to.

export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const db = adminDb() as never
  const canLink = roleAllows(auth.role, 'manage')
  try {
    const person = await teamMemberForUser(db, auth.tenant_id, auth.user.id)
    const people = person || !canLink ? [] : await peopleWithoutLogin(db, auth.tenant_id)
    return NextResponse.json({ success: true, data: { person, canLink, people } })
  } catch (err) {
    console.error('Own team record not read:', err)
    return NextResponse.json({ success: false, error: msg('Could not read the team list') }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const body = await request.json().catch(() => null) as { member?: unknown } | null
  const member = body?.member ?? null
  if (!body || !('member' in body) || (member !== null && !isUuid(member))) {
    return NextResponse.json({ success: false, error: msg('Choose who you are.') }, { status: 400 })
  }
  const done = await linkLogin(adminDb() as never, { tenantId: auth.tenant_id, userId: auth.user.id, role: auth.role, memberId: member as string | null })
  if ('error' in done) return NextResponse.json({ success: false, error: done.error }, { status: 409 })
  return NextResponse.json({ success: true, data: done })
}
