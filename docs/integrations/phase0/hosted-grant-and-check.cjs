/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script, run by hand; pg is loaded from the repo given on the command line */
// Phase 0 hosted checks 1 and 3 — one transaction, ALWAYS rolled back.
const { Client } = require(process.argv[2] + '/node_modules/pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const out = (k, v) => console.log(k.padEnd(48), typeof v === 'string' ? v : JSON.stringify(v));
  const step = async (name, sql, params) => {
    await c.query('SAVEPOINT s');
    try { const r = await c.query(sql, params); await c.query('RELEASE SAVEPOINT s'); return { ok: true, rows: r.rows }; }
    catch (e) { await c.query('ROLLBACK TO SAVEPOINT s'); return { ok: false, err: e.message }; }
  };
  try {
    out('server', (await c.query('show server_version')).rows[0].server_version);
    out('current_user', (await c.query('select current_user')).rows[0].current_user);
    const adm = await c.query(`select m.admin_option, m.inherit_option, m.set_option from pg_auth_members m
      join pg_roles r on r.oid=m.roleid join pg_roles u on u.oid=m.member
      where r.rolname='authenticated' and u.rolname=current_user`);
    out('postgres membership in authenticated', adm.rows);
    out('existing role autoura_agent_api?', (await c.query(`select count(*) n from pg_roles where rolname='autoura_agent_api'`)).rows[0].n);
    const con = await c.query(`select pg_get_constraintdef(oid) d from pg_constraint where conrelid='public.tenant_members'::regclass and contype='c' and pg_get_constraintdef(oid) ilike '%role%'`);
    out('tenant_members role CHECK', con.rows.map(r => r.d));
    const member = (await c.query(`select tm.user_id, tm.tenant_id, tm.role from tenant_members tm
      where tm.tenant_id='11271ceb-709a-40ef-ba14-81cac60953a9' and tm.role in ('owner','admin') limit 1`)).rows[0];
    const expected = (await c.query(`select count(*)::int n from clients where tenant_id=$1`, [member.tenant_id])).rows[0].n;

    await c.query('BEGIN');
    await c.query(`SET LOCAL lock_timeout = '2s'`);
    // ---- Check 1
    out('1a CREATE ROLE ... LOGIN NOINHERIT', await step('', `CREATE ROLE autoura_agent_api_p0 LOGIN NOINHERIT`));
    const g1 = await step('', `GRANT authenticated TO autoura_agent_api_p0 WITH INHERIT FALSE, SET TRUE`);
    out('1b GRANT ... WITH INHERIT FALSE, SET TRUE', g1);
    if (!g1.ok) out('1b fallback plain GRANT', await step('', `GRANT authenticated TO autoura_agent_api_p0`));
    out('1c membership as created', (await c.query(`select m.inherit_option, m.set_option from pg_auth_members m join pg_roles r on r.oid=m.roleid join pg_roles u on u.oid=m.member where r.rolname='authenticated' and u.rolname='autoura_agent_api_p0'`)).rows);
    out('1c2 GRANT role TO postgres WITH SET TRUE', await step('', `GRANT autoura_agent_api_p0 TO postgres WITH INHERIT FALSE, SET TRUE`));
    // act as the agent login role
    out('whoami before', (await c.query('select current_user')).rows[0]);
    out('1d SET ROLE autoura_agent_api_p0', await step('', `SET LOCAL ROLE autoura_agent_api_p0`));
    out('1e read clients directly (expect denied)', await step('', `select count(*) from public.clients`));
    out('1e2 current_user', (await c.query('select current_user')).rows[0]);
    out('1f SET LOCAL ROLE authenticated', await step('', `SET LOCAL ROLE authenticated`));
    out('1g set_config claims', await step('', `select set_config('request.jwt.claims', $1, true) is not null ok`, [JSON.stringify({ sub: member.user_id, role: 'authenticated' })]));
    out('1h auth.uid() = member', await step('', `select auth.uid() = $1::uuid ok`, [member.user_id]));
    const seen = await step('', `select count(*)::int n, count(distinct tenant_id)::int tenants from public.clients`);
    out('1i clients visible (RLS)', { ...seen, expected_own_company: expected });
    out('1j escape to postgres (expect denied)', await step('', `SET LOCAL ROLE postgres`));
    out('1k escape to service_role (expect denied)', await step('', `SET LOCAL ROLE service_role`));
    await c.query('RESET ROLE').catch(() => {});
    // ---- Check 3
    const cname = (await c.query(`select conname from pg_constraint where conrelid='public.tenant_members'::regclass and contype='c' and pg_get_constraintdef(oid) ilike '%role%'`)).rows.map(r => r.conname);
    out('3a role CHECK name(s)', cname);
    if (cname.length === 1) {
      const def = (await c.query(`select pg_get_constraintdef(oid) d from pg_constraint where conname=$1 and conrelid='public.tenant_members'::regclass`, [cname[0]])).rows[0].d;
      const newDef = def.replace(/'viewer'::character varying/, `'viewer'::character varying, 'agent'::character varying`).replace(/'viewer'::text/, `'viewer'::text, 'agent'::text`);
      out('3b swap CHECK to include agent', await step('', `ALTER TABLE public.tenant_members DROP CONSTRAINT ${cname[0]}, ADD CONSTRAINT ${cname[0]} ${newDef}`));
      out('3c new CHECK', (await c.query(`select pg_get_constraintdef(oid) d from pg_constraint where conname=$1 and conrelid='public.tenant_members'::regclass`, [cname[0]])).rows[0].d);
    }
  } finally {
    await c.query('ROLLBACK').catch(() => {});
    out('ROLLED BACK; role left behind?', (await c.query(`select count(*) n from pg_roles where rolname='autoura_agent_api_p0'`)).rows[0].n);
    await c.end();
  }
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
