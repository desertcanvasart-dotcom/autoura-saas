// ============================================
// The company a person is working in — one answer, from the database
// ============================================
// A person can belong to several companies. Which one is current is decided
// in ONE place, get_user_tenant_id() (migration 414): their chosen company
// (user_profiles.active_tenant_id, set by the company switcher) while they
// are an active member of it, otherwise the oldest active membership. Every
// RLS policy uses that function, so the app asks it too instead of repeating
// the rule — the page, the API and the database cannot disagree about which
// company's data is on screen.

interface MembershipQuery<T> {
  select: (cols: string) => MembershipQuery<T>
  eq: (col: string, value: string) => MembershipQuery<T>
  maybeSingle: () => PromiseLike<{ data: T | null; error: { message?: string } | null }>
}

export interface MembershipDb {
  rpc: (fn: 'get_user_tenant_id') => PromiseLike<{ data: unknown; error: { message?: string } | null }>
  from: (table: 'tenant_members') => unknown
}

/** The current company's id for the signed-in user, or null (no active membership). */
export async function currentTenantId(db: MembershipDb): Promise<{ tenantId: string | null; error: { message?: string } | null }> {
  const { data, error } = await db.rpc('get_user_tenant_id')
  if (error) return { tenantId: null, error }
  return { tenantId: typeof data === 'string' && data ? data : null, error: null }
}

/**
 * The signed-in user's ACTIVE membership in their current company, with the
 * columns asked for. Null when they have none.
 */
export async function currentMembership<T = Record<string, unknown>>(
  db: MembershipDb,
  userId: string,
  columns: string,
): Promise<{ data: T | null; error: { message?: string } | null }> {
  const { tenantId, error } = await currentTenantId(db)
  if (error) return { data: null, error }
  if (!tenantId) return { data: null, error: null }
  const q = db.from('tenant_members') as MembershipQuery<T>
  return await q
    .select(columns)
    .eq('user_id', userId)
    .eq('tenant_id', tenantId)
    .eq('status', 'active')
    .maybeSingle()
}

interface MembershipListQuery<T> {
  select: (cols: string) => MembershipListQuery<T>
  eq: (col: string, value: string) => MembershipListQuery<T>
  then: PromiseLike<{ data: T[] | null; error: { message?: string } | null }>['then']
}

/**
 * The same answer as currentMembership, in ONE wait instead of two: the
 * database's choice of company and the user's active memberships are asked
 * for side by side, and the row for the chosen company is picked here.
 * get_user_tenant_id() still decides — this never chooses a company itself.
 * `columns` must include tenant_id (or be '*').
 *
 * For the browser's start-up, where each wait is a full trip from the user's
 * device (measured 0.2–0.4 s each on the live site, 2026-12-30).
 */
export async function currentMembershipSideBySide<T extends { tenant_id: string }>(
  db: MembershipDb,
  userId: string,
  columns: string,
): Promise<{ data: T | null; error: { message?: string } | null }> {
  const list = (db.from('tenant_members') as MembershipListQuery<T>)
    .select(columns)
    .eq('user_id', userId)
    .eq('status', 'active')
  const [current, rows] = await Promise.all([currentTenantId(db), list])
  if (current.error) return { data: null, error: current.error }
  if (!current.tenantId) return { data: null, error: null }
  if (rows.error) return { data: null, error: rows.error }
  return { data: (rows.data ?? []).find(r => r.tenant_id === current.tenantId) ?? null, error: null }
}
