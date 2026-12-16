import { describe, it, expect, vi, beforeEach } from 'vitest'
import fs from 'fs'

// Connecting, disconnecting and what goes wrong at Google; plus who may do it.

interface Row { [k: string]: unknown }
const state = vi.hoisted(() => ({
  tables: {} as Record<string, Array<Record<string, unknown>>>,
  revoked: [] as string[],
  tokens: {} as Record<string, unknown>,
  auth: {} as Record<string, unknown>,
}))

vi.mock('@/lib/supabase-server', () => {
  const query = (table: string) => {
    let rows = () => state.tables[table] ?? []
    let action: 'read' | 'delete' | 'update' = 'read'
    let patch: Row = {}
    const keep = (f: (r: Row) => boolean) => { const before = rows; rows = () => before().filter(f); return q }
    const run = () => {
      const hit = rows()
      if (action === 'delete') state.tables[table] = (state.tables[table] ?? []).filter(r => !hit.includes(r))
      if (action === 'update') hit.forEach(r => Object.assign(r, patch))
      return { data: hit, error: null }
    }
    const q = {
      select: () => q,
      eq: (k: string, v: unknown) => keep(r => r[k] === v),
      neq: (k: string, v: unknown) => keep(r => r[k] !== v),
      ilike: (k: string, v: string) => keep(r => String(r[k]).toLowerCase() === v.replace(/\\/g, '').toLowerCase()),
      limit: () => q,
      delete: () => { action = 'delete'; return q },
      update: (p: Row) => { action = 'update'; patch = p; return q },
      upsert: async (r: Row) => { state.tables[table] = [...(state.tables[table] ?? []).filter(x => x.tenant_id !== r.tenant_id), r]; return { error: null } },
      maybeSingle: async () => ({ data: run().data[0] ?? null, error: null }),
      then: (ok: (v: unknown) => unknown) => Promise.resolve(run()).then(ok),
    }
    return q
  }
  return { adminDb: () => ({ from: query }), createAdminClient: () => ({ from: query }), requireAuth: async () => state.auth }
})
vi.mock('@/lib/gmail', () => ({
  createOAuthClient: () => ({
    generateAuthUrl: (o: { scope: string[]; state: string }) => `https://google.test/?scope=${o.scope.join(' ')}&state=${o.state}`,
    revokeToken: async (t: string) => { state.revoked.push(t) },
    setCredentials: () => {},
  }),
  getTokensFromCode: async () => state.tokens,
  getUserEmail: async () => 'files@example.com',
}))

import { DRIVE_SCOPES, disconnectDrive, driveAuthUrl, driveProblem, finishConnect, readConnection, readDriveState } from '@/lib/google-drive/connection'
import { verifyState, signState } from '@/lib/oauth-state'
import { GET, POST, DELETE } from '@/app/api/google-drive/route'
import { POST as SAVE } from '@/app/api/google-drive/cost-sheet/route'

const connected = (tenant_id = 'a'): Row => ({ tenant_id, email: 'files@example.com', refresh_token: `secret-${tenant_id}`, root_folder_id: 'folder', needs_reconnect: false, connected_at: '2026-12-16' })
const as = (role: string) => { state.auth = { error: null, status: 200, user: { id: 'u1' }, tenant_id: 'a', role, supabase: {} } }

beforeEach(() => {
  process.env.OAUTH_STATE_SECRET = 'test-secret'
  process.env.GOOGLE_REDIRECT_URI = 'https://app.test/api/auth/google/callback'
  process.env.NEXT_PUBLIC_APP_URL = 'https://app.test'
  state.tables = {}; state.revoked = []
  state.tokens = { access_token: 'at', refresh_token: 'rt', scope: DRIVE_SCOPES.join(' ') }
  as('admin')
})

describe('connecting', () => {
  it('asks for the files Autoura makes only, never the whole Drive or Gmail', () => {
    expect(DRIVE_SCOPES.map(s => s.split('/').pop())).toEqual(['drive.file', 'userinfo.email'])
  })
  it('the state names the person and company, and is told apart from a Gmail one', () => {
    const s = decodeURIComponent(driveAuthUrl('u1', 'a').split('state=')[1])
    expect(readDriveState(verifyState(s))).toEqual({ userId: 'u1', tenantId: 'a' })
    expect(readDriveState(verifyState(signState('u1:a')))).toBeNull()
    expect(readDriveState(verifyState(`${s}x`))).toBeNull()
  })
  it('saves nothing when the Drive box was unticked', async () => {
    state.tokens.scope = DRIVE_SCOPES[1]
    expect(await finishConnect('c', 'u1', 'a')).toBe('missing_scopes')
    expect(await readConnection('a')).toBeNull()
  })
  it('keeps the folder for the same account, forgets it for another', async () => {
    state.tables.google_drive_connections = [{ ...connected(), needs_reconnect: true }]
    expect(await finishConnect('c', 'u1', 'a')).toBeNull()
    expect(await readConnection('a')).toMatchObject({ root_folder_id: 'folder', needs_reconnect: false })
    state.tables.google_drive_connections = [{ ...connected(), email: 'old@example.com' }]
    await finishConnect('c', 'u1', 'a')
    expect((await readConnection('a'))?.root_folder_id).toBeNull()
  })
})

describe('disconnecting', () => {
  it('revokes at Google when nothing else uses the account', async () => {
    state.tables.google_drive_connections = [connected()]
    expect(await disconnectDrive('a')).toEqual({ revoked: true })
    expect(await readConnection('a')).toBeNull()
  })
  it('never cuts a Gmail inbox on the same account', async () => {
    state.tables = { google_drive_connections: [connected()], gmail_tokens: [{ user_id: 'u2', email: 'Files@example.com' }] }
    await disconnectDrive('a')
    expect(state.revoked).toEqual([])
    expect(await readConnection('a')).toBeNull()
  })
  it('never cuts another company on the same account', async () => {
    state.tables.google_drive_connections = [connected('a'), connected('b')]
    await disconnectDrive('a')
    expect(state.revoked).toEqual([])
    expect(await readConnection('b')).not.toBeNull()
  })
})

describe('who may do what', () => {
  it('only admins connect or disconnect', async () => {
    for (const role of ['manager', 'member', 'viewer']) {
      as(role)
      expect((await POST()).status, role).toBe(403)
      expect((await DELETE()).status, role).toBe(403)
    }
    as('admin')
    expect((await POST()).status).toBe(200)
  })
  it('the answer never carries the token, and the address is for admins', async () => {
    state.tables.google_drive_connections = [connected()]
    expect(await (await GET()).text()).not.toContain('secret')
    as('member')
    expect((await (await GET()).json()).data).toMatchObject({ connected: true, email: null })
  })
  it('viewers cannot save a sheet; a file that is not Excel is refused; not connected says so', async () => {
    const req = (body: string) => { const f = new FormData(); f.set('file', new Blob([body]), 'x.xlsx'); return new Request('https://app.test', { method: 'POST', body: f }) as never }
    as('viewer')
    expect((await SAVE(req('PK'))).status).toBe(403)
    as('member')
    expect((await SAVE(req('hello'))).status).toBe(400)
    expect((await SAVE(req('PK'))).status).toBe(409)
  })
})

describe('what went wrong', () => {
  it('in words', () => {
    expect(driveProblem(new Error('invalid_grant'))).toMatchObject({ status: 409, reconnect: true })
    expect(driveProblem({ message: 'The user has exceeded', response: { data: { error: { errors: [{ reason: 'storageQuotaExceeded' }] } } } }).error).toContain('full')
    expect(driveProblem(new Error('Google Drive API has not been used in project 1 before')).error).toContain('switched on')
    expect(driveProblem(null).status).toBe(502)
  })
})

describe('migration 531', () => {
  const sql = fs.readFileSync('supabase/migrations/531_google_drive_connections.sql', 'utf8')
  it('keeps the token from signed-in users', () => {
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY')
    expect(sql).toContain('REVOKE ALL ON public.google_drive_connections FROM anon, authenticated')
    expect(sql).not.toMatch(/TO authenticated/)
  })
})
