/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script, run by hand; pg is loaded from the repo given on the command line */
// Phase 0 hosted check 2 — temporary login role through Supavisor; dropped in finally.
const { Client } = require(process.argv[2] + '/node_modules/pg');
const crypto = require('crypto');
const ROLE = 'autoura_agent_api_p0';
const out = (k, v) => console.log(k.padEnd(52), typeof v === 'string' ? v : JSON.stringify(v));
(async () => {
  const adminUrl = new URL(process.env.DATABASE_URL);
  const ref = adminUrl.username.split('.')[1];
  const admin = new Client({ connectionString: process.env.DATABASE_URL });
  await admin.connect();
  const member = (await admin.query(`select user_id, tenant_id from tenant_members where tenant_id='11271ceb-709a-40ef-ba14-81cac60953a9' and role in ('owner','admin') limit 1`)).rows[0];
  const expected = (await admin.query(`select count(*)::int n from clients where tenant_id=$1`, [member.tenant_id])).rows[0].n;
  const pw = crypto.randomBytes(24).toString('hex'); // never printed
  try {
    await admin.query(`CREATE ROLE ${ROLE} LOGIN NOINHERIT PASSWORD '${pw}'`);
    await admin.query(`GRANT authenticated TO ${ROLE} WITH INHERIT FALSE, SET TRUE`);
    out('role created', 'ok');
    for (const [label, port] of [['TRANSACTION pooler :6543', 6543], ['SESSION pooler :5432', 5432]]) {
      console.log(`\n== ${label}`);
      const a = new Client({ host: adminUrl.hostname, port, database: adminUrl.pathname.slice(1) || 'postgres', user: `${ROLE}.${ref}`, password: pw, ssl: { rejectUnauthorized: false } });
      let ok = false;
      for (let i = 0; i < 5 && !ok; i++) { try { await a.connect(); ok = true; } catch (e) { out(`login attempt ${i + 1}`, e.message); await new Promise(s => setTimeout(s, 3000)); } }
      if (!ok) continue;
      const q = async (sql, p) => { try { return { ok: true, rows: (await a.query(sql, p)).rows } } catch (e) { return { ok: false, err: e.message } } };
      out('login', 'ok');
      out('session_user / current_user', await q(`select session_user, current_user`));
      out('read clients with no role (expect denied)', await q(`select count(*) from public.clients`));
      out('SET ROLE postgres (expect denied)', await q(`SET ROLE postgres`));
      out('SET ROLE service_role (expect denied)', await q(`SET ROLE service_role`));
      out('SET ROLE anon (expect denied)', await q(`SET ROLE anon`));
      // the Phase 2 pattern: one transaction per request
      await q('BEGIN');
      out('tx1 SET LOCAL ROLE authenticated', await q(`SET LOCAL ROLE authenticated`));
      out('tx1 set_config claims (local)', await q(`select set_config('request.jwt.claims', $1, true) is not null ok`, [JSON.stringify({ sub: member.user_id, role: 'authenticated' })]));
      out('tx1 auth.uid() = member', await q(`select auth.uid() = $1::uuid ok`, [member.user_id]));
      const v = await q(`select count(*)::int n, count(distinct tenant_id)::int tenants from public.clients`);
      out('tx1 clients visible', { ...v, expected_own_company: expected });
      out('tx1 escape to service_role inside (expect denied)', await q(`SET LOCAL ROLE service_role`));
      await q('ROLLBACK');
      await q('BEGIN');
      out('tx2 current_user (expect agent role again)', await q(`select current_user`));
      out('tx2 claims left over (expect empty)', await q(`select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '(none)') c`));
      out('tx2 auth.uid() (expect null)', await q(`select auth.uid()`));
      out('tx2 read clients (expect denied)', await q(`select count(*) from public.clients`));
      await q('ROLLBACK');
      // a few transactions in a row, each claiming a DIFFERENT (fake) user: none must see the previous one's
      let leaks = 0;
      for (let i = 0; i < 10; i++) {
        await q('BEGIN'); await q(`SET LOCAL ROLE authenticated`);
        const before = await q(`select current_setting('request.jwt.claims', true) c`);
        if (before.ok && before.rows[0].c) leaks++;
        await q(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: crypto.randomUUID(), role: 'authenticated' })]);
        await q('COMMIT');
      }
      out('10 back-to-back transactions: leaked claims', leaks);
      await a.end();
    }
  } finally {
    await admin.query(`DROP ROLE IF EXISTS ${ROLE}`).catch(e => out('DROP failed', e.message));
    out('\nrole dropped; still exists?', (await admin.query(`select count(*) n from pg_roles where rolname=$1`, [ROLE])).rows[0].n);
    await admin.end();
  }
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
