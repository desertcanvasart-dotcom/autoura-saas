// Phase 0: does a transaction-local identity give an agent exactly a
// member's row-level security, and nothing leaks between transactions on a
// reused (pooled) connection?
import { createRequire } from 'module'
const require = createRequire(process.argv[2] + '/package.json')
const pg = require('pg')

const A_USER = 'a0000000-0000-0000-0000-0000000000a1'
const B_USER = 'b0000000-0000-0000-0000-0000000000b1'
const A_CO = 'aaaaaaaa-0000-0000-0000-000000000001'
const B_CO = 'bbbbbbbb-0000-0000-0000-000000000002'
const conn = { host: '127.0.0.1', port: 54329, database: 'postgres', user: 'autoura_agent_api', password: 'phase0-local-only' }

const results = []
function check(name, ok, detail = '') {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`)
}

// The proposed helper, as the plan describes it.
async function withAgent(client, userId, fn) {
  await client.query('BEGIN')
  try {
    await client.query('SET LOCAL ROLE authenticated')
    await client.query(`SELECT set_config('request.jwt.claims', $1, true)`,
      [JSON.stringify({ sub: userId, role: 'authenticated' })])
    const out = await fn(client)
    await client.query('COMMIT')
    return out
  } catch (e) {
    await client.query('ROLLBACK')
    throw e
  }
}

async function errorOf(p) { try { await p; return null } catch (e) { return e.message } }

// auth.uid() is only callable by the Supabase roles; on the bare login role
// it is refused, which is itself the safe outcome (uid reported as 'denied').
const state = async (c) => {
  const r = (await c.query(
    `SELECT current_user AS who, nullif(current_setting('request.jwt.claims', true), '') AS claims`)).rows[0]
  const e = await errorOf(c.query('SELECT auth.uid() AS uid'))
  r.uid = e ? 'denied' : (await c.query('SELECT auth.uid() AS uid')).rows[0].uid
  return r
}

// One connection, reused across transactions: what a transaction-mode pooler does.
const c = new pg.Client(conn)
await c.connect()

// 1. The login role alone can read nothing.
check('login role alone cannot read clients',
  /permission denied/.test(await errorOf(c.query('SELECT * FROM clients')) || ''))

// 2. Agent A sees exactly company A.
const a = await withAgent(c, A_USER, async (t) => ({
  s: await state(t),
  tenant: (await t.query('SELECT get_user_tenant_id() AS t')).rows[0].t,
  rows: (await t.query('SELECT tenant_id FROM clients')).rows,
}))
check('inside withAgent: runs as authenticated', a.s.who === 'authenticated', a.s.who)
check('auth.uid() is the agent', a.s.uid === A_USER)
check('get_user_tenant_id() is the agent\'s company', a.tenant === A_CO)
check('agent A sees only company A rows', a.rows.length === 2 && a.rows.every(r => r.tenant_id === A_CO), `${a.rows.length} rows`)

// 3. Next transaction on the SAME connection: nothing carried over.
const after = await state(c)
check('after COMMIT: back to the login role', after.who === 'autoura_agent_api', after.who)
check('after COMMIT: no claims on the connection', after.claims === null, String(after.claims))
check('after COMMIT: auth.uid() refused (no identity at all)', after.uid === 'denied', String(after.uid))
check('after COMMIT: cannot read clients',
  /permission denied/.test(await errorOf(c.query('SELECT * FROM clients')) || ''))

// 4. Agent B on the same connection sees only B.
const b = await withAgent(c, B_USER, async (t) => (await t.query('SELECT tenant_id FROM clients')).rows)
check('agent B (same connection) sees only company B', b.length === 1 && b[0].tenant_id === B_CO)

// 5. Writes: insert into own company OK; into another company refused; delete refused (agent < manager).
const insOwn = await errorOf(withAgent(c, A_USER, t => t.query(`INSERT INTO clients (tenant_id, name) VALUES ($1, 'by agent')`, [A_CO])))
check('agent can insert into its own company', insOwn === null, insOwn || '')
const insOther = await errorOf(withAgent(c, A_USER, t => t.query(`INSERT INTO clients (tenant_id, name) VALUES ($1, 'cross')`, [B_CO])))
check('agent cannot insert into another company', /row-level security/.test(insOther || ''), insOther || 'no error')
const del = await withAgent(c, A_USER, t => t.query('DELETE FROM clients'))
check('agent delete removes nothing (user_has_role needs manager)', del.rowCount === 0, `${del.rowCount} rows`)

// 6. An error inside the transaction rolls back and leaves the connection clean.
await errorOf(withAgent(c, A_USER, t => t.query('SELECT 1/0')))
const afterErr = await state(c)
check('after a failed transaction: clean connection', afterErr.who === 'autoura_agent_api' && afterErr.claims === null && afterErr.uid === 'denied')

// 7. Escalation attempts inside the transaction are refused.
for (const r of ['service_role', 'postgres', 'anon']) {
  const e = await errorOf(withAgent(c, A_USER, t => t.query(`SET LOCAL ROLE ${r}`)))
  check(`cannot SET ROLE ${r}`, /permission denied/.test(e || ''), e || 'allowed!')
}

// 8. The danger the lint rule exists for: a session-level set_config DOES leak.
await withAgent(c, A_USER, t => t.query(`SELECT set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub: A_USER })]))
const leaked = await state(c)
check('control: set_config(..., false) leaks into the next transaction (must be banned)', leaked.claims !== null, String(leaked.claims))
await c.query('RESET ALL')

// 9. Concurrent agents on separate pooled connections never see each other.
const pool = new pg.Pool({ ...conn, max: 4 })
const runs = await Promise.all(Array.from({ length: 40 }, async (_, i) => {
  const user = i % 2 ? B_USER : A_USER
  const cl = await pool.connect()
  try {
    return { user, rows: await withAgent(cl, user, async t => { await t.query('SELECT pg_sleep(0.005)'); return (await t.query('SELECT tenant_id FROM clients')).rows }) }
  } finally { cl.release() }
}))
const bad = runs.filter(r => r.rows.some(x => x.tenant_id !== (r.user === A_USER ? A_CO : B_CO)))
check('40 interleaved requests on a 4-connection pool: no cross-company rows', bad.length === 0, `${bad.length} bad`)
await pool.end()
await c.end()

const failed = results.filter(r => !r.ok).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
