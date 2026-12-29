import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

// ============================================================================
// The whole schema (every migration replayed) with invented companies and
// logins, asked as those logins: `as(user, sql)` runs as Supabase runs a
// browser's request — the `authenticated` role, the user's id in the token.
// ============================================================================

export const MIGRATIONS = path.join(process.cwd(), 'supabase/migrations')
export const migration = (file: string) => readFileSync(path.join(MIGRATIONS, file), 'utf8')

const STUBS = `
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
-- What Supabase gives every new table and function: row rules decide the rest.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
CREATE TABLE auth.users (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), email TEXT, raw_user_meta_data JSONB, banned_until TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT NOW());
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$SELECT current_user::text$$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$SELECT jsonb_build_object('sub', current_setting('request.jwt.claim.sub', true))$$;
CREATE SCHEMA storage;
CREATE TABLE storage.buckets (id TEXT PRIMARY KEY, name TEXT, public BOOLEAN DEFAULT false);
CREATE TABLE storage.objects (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id TEXT, name TEXT, owner UUID);
CREATE SCHEMA extensions;
`

/** The schema as it stands before `before` (a file name prefix, e.g. '567'). */
export async function schemaBefore(before: string): Promise<PGlite> {
  const db = new PGlite()
  await db.exec(STUBS)
  for (const file of readdirSync(MIGRATIONS).filter(f => f.endsWith('.sql') && f < before).sort()) {
    try { await db.exec(migration(file)) } catch { await db.exec('ROLLBACK').catch(() => undefined) }
  }
  return db
}

export type Role = 'owner' | 'admin' | 'manager' | 'member' | 'viewer' | 'agent'

export function people(db: PGlite) {
  let n = 0
  const one = async <R>(q: string, p: unknown[] = []) => (await db.query<R>(q, p)).rows[0]
  return {
    one,
    company: async (name: string) => (await one<{ id: string }>('insert into tenants (company_name) values ($1) returning id', [name])).id,
    login: async (tenantId: string, role: Role) => {
      const email = `person${++n}@example.test`
      const { id } = await one<{ id: string }>('insert into auth.users (email) values ($1) returning id', [email])
      await db.query('insert into user_profiles (id, email) values ($1, $2) on conflict (id) do nothing', [id, email]).catch(() => undefined)
      // Signing up opens a company of one's own; these people joined one instead.
      await db.query('delete from tenant_members where user_id = $1', [id])
      await db.query(`insert into tenant_members (tenant_id, user_id, role, status, joined_at) values ($1,$2,$3,'active',now())
        on conflict (tenant_id, user_id) do update set role = excluded.role, status = 'active'`, [tenantId, id, role])
      return id
    },
    /** As this login, from the browser. Returns the rows, or the refusal's code. */
    as: async <R = Record<string, unknown>>(userId: string | null, q: string, p: unknown[] = []): Promise<{ rows: R[]; count: number; code: string | null }> => {
      await db.exec(`select set_config('request.jwt.claim.sub', '${userId ?? ''}', false); SET ROLE ${userId ? 'authenticated' : 'anon'}`)
      try {
        const r = await db.query<R>(q, p)
        return { rows: r.rows, count: r.affectedRows ?? r.rows.length, code: null }
      } catch (e) {
        return { rows: [], count: 0, code: (e as { code?: string }).code ?? 'error' }
      } finally {
        await db.exec(`RESET ROLE; select set_config('request.jwt.claim.sub', '', false)`)
      }
    },
  }
}
