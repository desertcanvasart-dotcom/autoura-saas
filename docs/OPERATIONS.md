# Operating an Autoura SaaS instance

How this application gets installed, upgraded and diagnosed. It is written for
whoever operates the instance — today that is us, on Railway, and this is the
runbook for that deployment.

**This product is not self-hosted by customers.** `autoura-saas` is the
multi-tenant SaaS: we run it, agencies sign up as tenants. Customer-installed
Autoura is a different product in a different repository —
`travel-ops-pro` — and its install story lives there, not here. See
`docs/plans/self-hosted-support.md` for how that came to be confused, and why
the procedures below are still the right ones for the instance we run.

## Prerequisites

- **Node 20+**
- **A Supabase project** (hosted supabase.com or a self-hosted Supabase
  stack). The app needs the URL, the anon key, the service-role key, and the
  Postgres connection string.
- API keys for the features you want — see `.env.example`. Only Supabase and
  (for AI features) Anthropic are required; every other integration disables
  itself cleanly when unset.

## First install

```bash
git clone <this repo>   # at a release tag — see Releases below
cd autoura-saas
npm ci
cp .env.example .env.local   # fill it in
```

Build the schema — every migration, in order, recorded in
`schema_migrations`:

```bash
DATABASE_URL=postgres://... node scripts/migrate.mjs
```

The runner applies `supabase/migrations/*.sql` alphabetically, records each
file, and stops loudly at the first failure without recording it (fix, rerun,
it retries from there). `--status` lists state, `--dry-run` previews.

The from-scratch replay is **tested in CI** (`scripts/__tests__/
migration-replay.test.ts` builds the entire schema against a real Postgres on
every run), with seven migrations exempted because they touch
Supabase-managed surfaces the test cannot stub — they apply fine on a real
Supabase project:

- `004`, `038` (storage buckets), `205` (pgvector), `261` (realtime
  publication), `273`, `277`, `283` (grant/RLS self-checks).

If one of those seven DOES fail on your project, its error message says
exactly what it checks — read the migration's header comment.

Then run the app:

```bash
npm run build
npm start          # serves on PORT (default 3000)
```

Create the first tenant through `/signup`, and put your own email in
`SUPER_ADMIN_EMAILS` for the super-admin console.

### Seed data

The **destination catalog** (countries + cities that power every city
dropdown and the AI's vocabulary) ships inside migration
`294_destination_catalog.sql` — a fresh install has Egypt fully populated
plus MEA country shells, and tenants add more through
**Settings → Destinations**. No separate seed step.

Optional starter rates: `scripts/seed-rates.mjs` (see `scripts/
rates.example.json`) and `scripts/seed-message-templates.mjs`.

## Adopting the runner on an EXISTING database

If your database was built by hand-applying migrations (the pre-runner
convention), record everything as applied without re-running any SQL:

```bash
DATABASE_URL=postgres://... node scripts/migrate.mjs --baseline
```

`--baseline` asserts "the schema already matches the repo" — only do this on
a database that is actually up to date. From then on, plain `migrate.mjs`
applies just the new files.

## Upgrading

Read the release notes first: they list new environment variables and anything
that needs a decision. Then, in order:

```bash
git fetch --tags && git checkout <new release tag>
npm ci
DATABASE_URL=postgres://... node scripts/migrate.mjs --dry-run   # read this
DATABASE_URL=postgres://... node scripts/migrate.mjs
npm run build && restart
npm run doctor                                                    # prove it
```

The `--dry-run` step is not ceremony: it lists exactly which files are about to
run, which is your last chance to notice you are further behind than you thought.
The `doctor` step at the end is what tells you the upgrade actually took.

Migration doctrine (enforced by the replay test in CI): files are
**append-only** — a released migration's meaning never changes — and every
new migration must apply cleanly to BOTH a fresh database and one at the
previous release. Deploy order is free in either direction for exactly that
reason.

### When a migration fails

**Do not restore a database snapshot.** The runner applies files one at a time
and records each only after it succeeds, so a failure leaves the database at the
last good migration and nothing half-applied. Restoring a snapshot would throw
away every booking taken since it was made, to fix a problem that has already
stopped by itself.

What to do instead:

1. Read the error. The runner stops on the first failure and prints the file and
   the message.
2. Fix the cause — usually a permission, an extension the project does not have,
   or a Supabase-managed surface ("First install" above lists the seven
   migrations that touch those).
3. Re-run `node scripts/migrate.mjs`. It resumes from the file that failed,
   because that one was never recorded.

If you cannot get past it, run `npm run doctor -- --bundle` and send the file —
`support-bundle.json` names the pending migration, which is usually the whole
diagnosis.

## Scheduled jobs

Eight jobs run on a schedule. **This app does not schedule anything itself**, so
arranging them belongs to whoever runs the instance. Point the scheduler
(cron, systemd timers, your platform's job runner) at these, each authenticated
with `CRON_SECRET`. Our own Railway setup is in `docs/CRON-JOBS.md`.

| Job | Endpoint | Suggested schedule | Driver |
|---|---|---|---|
| Exchange rates | `POST /api/cron/refresh-exchange-rates` | daily, 01:00 | `npm run cron:exchange-rates` |
| Agent memory | `POST /api/cron/process-agent-memory` | daily, 02:00 | `npm run cron:agent-memory` |
| Reminders | `GET /api/cron/send-reminders` | daily, 06:00 | `npm run cron:reminders` (runs all four) |
| Task reminders | `GET /api/cron/task-reminders` | daily, 06:00 | ↑ |
| Document retention | `GET /api/cron/purge-traveller-documents` | daily | ↑ |
| Closed companies | `GET /api/cron/purge-closed-companies` | daily | ↑ (deletes companies 30 days after an owner closed them) |
| Gmail sync | `GET /api/cron/gmail-sync` | every 10 minutes | `npm run cron:gmail-sync` |
| Mail alerts | `GET /api/cron/mail-alerts` | every 5 minutes | `npm run cron:mail-alerts` |
| Supplier reply deadlines | `GET /api/cron/service-booking-deadlines` | every 5 minutes | `npm run cron:mail-alerts` (same service) |
| Service lines done after their date | `GET /api/cron/service-booking-done` | daily 06:00 UTC | `npm run cron:reminders` (same service) |
| Send tomorrow's clients their details (bell) | `GET /api/cron/client-day-reminders` | daily 06:00 UTC | `npm run cron:reminders` (same service) |
| Remind network suppliers to send their papers (email) | `GET /api/cron/network-paper-reminders` | daily 06:00 UTC | `npm run cron:reminders` (same service) |
| Trip check: what is new or late on each trip (bell) | `GET /api/cron/trip-check` | daily 06:00 UTC | `npm run cron:reminders` (same service) |
| Open any sales case that is missing (Sales board) | `GET /api/cron/sales-cases-check` | daily 06:00 UTC | `npm run cron:reminders` (same service) |
| Scheduled send | `GET /api/cron/scheduled-send` | every 5 minutes | `npm run cron:scheduled-send` |
| Publish sync | `GET /api/cron/publish-sync` | every 5 minutes | `npm run cron:publish-sync` (keeps Publish sites in step with records; does nothing until a company is enrolled) |
| Outbound events (backup) | `GET /api/cron/events` | every 5 minutes | `npm run cron:events` (delivers webhooks if the worker is down, prunes events after 30 days, alerts once when the worker stopped) |
| Outbound events (worker) | `POST /api/cron/events-tick` | **always on**, every 2 s | `npm run events:worker` — a long-running process, not a cron job; restart it if it exits |

Each driver calls its endpoint(s) and exits with the right code, so the
scheduler records success or failure. **Scheduled send** is the one users
notice: an email someone scheduled simply does not go out while it is stopped.

**Exchange rates is the one to get right.** Without it, every historical
conversion in the P&L and the financial reports silently falls back to today's
rate. Nothing errors; the numbers just stop being true.

Each run records itself in `job_runs`, so `npm run doctor` can tell you whether
your scheduler is actually working — including a job that ran for months and
then quietly stopped.

### Bulk changes must not notify anyone

Companies can subscribe to webhooks (Settings › Webhooks) that fire when a lead
arrives, a quote is accepted, a booking is confirmed, a payment is recorded
(migration 478, `docs/integrations/PLAN.md`). A migration, backfill, import or
manual fix that changes those rows would send every one of them to every
receiver. Run such changes with the switch on, inside the transaction:

```sql
BEGIN;
SET LOCAL app.suppress_events = 'on';
-- … the bulk change …
COMMIT;
```

`SET LOCAL` ends with the transaction, so normal writes are never silenced.

### AI agent seats (/api/v1)

A company's own AI agent can have a seat (Settings › AI agents, migration 479,
`docs/integrations/AGENT-API.md`). Agent calls never use the service role:
the web service connects as the database login role `autoura_agent_api`,
which can only switch to `authenticated`, so row-level security applies to
every call. Setting it up, once per environment:

1. Apply migration 479. It creates the role **without a password**.
2. Give it one (never commit it):

   ```sql
   ALTER ROLE autoura_agent_api PASSWORD '<a long random string>';
   ```

3. On the web service only, set `AGENT_API_DATABASE_URL` to the pooler in
   transaction mode:
   `postgresql://autoura_agent_api.<project-ref>:<password>@<pooler-host>:6543/postgres`.
4. Switch agents on for a company (pilot: Travel2Egypt):

   ```sql
   UPDATE tenants SET agents_enabled = true WHERE id = '<company id>';
   ```

Until step 3, `/api/v1` answers 503; until step 4, that company's Settings ›
AI agents page says agents aren't switched on. To switch every agent of a
company off at once, set `agents_enabled = false`. To rotate the database
password, run step 2 again and update the variable.

## When something goes wrong

Run the doctor. It talks to Postgres directly and reads the migration files off
disk, so it works whether or not the app is running — which matters, because
the app not running is the case you most need it for.

```bash
npm run doctor                            # check, print findings
npm run doctor -- --bundle                # also write support-bundle.json
npm run doctor -- --logs /var/log/app.log # include that log, scrubbed
npm run doctor -- --url https://your-app  # also probe the running app
```

It prints a pass/fail line per check and then plain-language findings — most
problems are a missing environment variable or an unapplied migration, and it
names both along with the command that fixes them.

A running install can produce the same thing from the app: sign in as a
super-admin and fetch `/api/support-bundle`. The script sees one thing the
endpoint cannot — which migrations are PENDING, because that needs the
migration files and those are not in a built image.

### A running install's own monitoring

`GET /api/health` is public and answers one question: is the process up and can
it reach the database. Point an uptime monitor at it.

`GET /api/health/deep` answers the more useful question — is anything degraded —
and is therefore gated. Two ways in, because a monitor cannot hold a session:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://your-app/api/health/deep
```

or a super-admin session in a browser. It returns 503 when a dependency is
actually down, so a monitor pages; a scheduler that has stopped is REPORTED but
does not page, because it is a real problem and it is not an outage, and a
monitor that cries wolf gets muted.

Add `?strict=1` for a second, lower-urgency monitor that SHOULD hear about the
scheduler: it also answers 503 when any job has gone quiet for longer than its
own limit (1 hour for scheduled send and mail alerts, 2 hours for Gmail sync,
48 hours for the daily jobs), failed, or started and never finished. The body's
`jobsNeedingAttention` names them.

### Error alerts

Every uncaught server error is written to the log as one JSON line
(`"event":"server_error"`, scrubbed of addresses, keys and tokens) by
`instrumentation.ts`. Set `ALERT_WEBHOOK_URL` to a Slack or Discord incoming
webhook (anything that accepts `POST {"text": …}`) and each **distinct** error is
also posted there — at most once per 10 minutes, so a hot loop sends one
message, not thousands. A failed Stripe webhook alerts the same way.

### Deploys only go live when healthy

The web service has a Railway healthcheck on `/api/health`
(`.railway/railway.ts`, 120-second window). A new deployment takes traffic only
once that answers 200 — a build that cannot start, or cannot reach Supabase,
never replaces the running one; the deploy fails and the old version keeps
serving.

### Content-Security-Policy

`lib/security/csp.js` sets two headers. The safe directives (no plugins, no
`<base>` hijack, no framing by other sites) are **enforced**. The full
allowlist of what pages may load is **report-only**: browsers report anything
it would have blocked to `/api/csp-report`, which logs one line per distinct
violation per hour (`"event":"csp_violation"`, the blocked origin and the
page path — never a query string).

To switch it on: after a week of normal traffic, search the logs for
`csp_violation`. Add any legitimate origin (for example a pixel that Google Tag
Manager loads) to the matching directive in `lib/security/csp.js`, then send
the full policy as `Content-Security-Policy` instead of `-Report-Only` in
`next.config.js`.

### Sending it to support

`support-bundle.json` is written for you to read before you send it. It
contains:

- environment variable **names** only — no value ever, not even a prefix
- table **counts** only — no client names, emails, passports or any row content
- error lines scrubbed of addresses, keys, tokens, ids and document numbers
- only variables this product defines; your own are not reported at all

Hostnames can appear, deliberately: a failure like `ENOTFOUND db.internal` keeps
the host, because which host failed is the useful half of the message.

**Nothing is sent anywhere by the script or the endpoint.** They print and write
a file; emailing it is your decision.

### On the escalation ladder that used to be here

This section described a vendor-to-customer support ladder — send the bundle,
then a screen share, then time-boxed access. That was written for a
customer-install model this repository does not have. The design is not lost:
it is preserved in `docs/plans/self-hosted-support.md` §5, and it carries over
to `travel-ops-pro` (T4), which is the product customers actually install.

One rule from it applies to any instance, including ours, and is worth keeping
in front of whoever operates this: **never send a service-role key or a database
password by email or chat.** That key bypasses row-level security entirely; once
it is in a mailbox it is in that mailbox forever, and in every backup of it.

## Backups and restore

**What Supabase keeps.** The database is backed up by Supabase on the paid
plans — daily, kept for 7 days on Pro (longer on higher tiers); Point-in-Time
Recovery is an add-on that lets you restore to any second. Check what your
project has under Database → Backups. The free plan has **no** backups.

**What it does not keep.** Database backups do **not** include files in
Storage: company logos, quote PDFs, supplier contracts, sent documents and
traveller passport scans live in buckets, outside those backups. Deleting a
bucket, or a file in one, cannot be undone from a database backup.

**Your own copy, independent of Supabase** — worth doing weekly and before any
risky migration:

```bash
# Schema + data, as a compressed custom-format dump
pg_dump "$DATABASE_URL" --format=custom --no-owner --no-privileges \
  --schema=public --file="autoura-$(date +%F).dump"
```

Keep it somewhere that is not the same account (encrypted — it holds client
and passport data). For the buckets, the Supabase CLI or any S3 client can copy
them (Storage → Settings gives the S3 endpoint and keys).

**Restoring** into a fresh project (never over the live one):

1. Create a new Supabase project.
2. `pg_restore --no-owner --no-privileges --dbname="$NEW_DATABASE_URL" autoura-YYYY-MM-DD.dump`
3. `DATABASE_URL=$NEW_DATABASE_URL node scripts/migrate.mjs` — applies any
   migration newer than the dump.
4. Copy the buckets back, point a staging deploy at the new project, check it,
   then switch the production environment variables over.

**Test a restore** at least once a quarter. A backup nobody has restored is a
hope, not a backup.

**Secrets** are not in either backup. They live in Railway's variables (and
`.railway/railway.ts` lists their names); keep a copy of the values in your
password manager so a lost Railway project is not also a lost Stripe webhook
secret.

## Releases

- Tags: `vYYYY.MM.DD` (or semver if the cadence formalises). A release =
  everything on `main` at that commit, with CI green (tests, type-check,
  lint ratchet, migration replay).
- Upgrade notes live in the release description: new env vars, new
  migrations, anything operational. A migration that needs operator
  attention says so in its own header comment — the release notes point at
  it.
- Deployments should track release tags, not `main`.

## Website webhook secrets

The websites send concierge briefs (`/api/webhooks/concierge`), enquiry forms (`/api/webhooks/website-lead`) and the website chat (`/api/webhooks/website-chat`, see `docs/integrations/WEBSITE-CHAT.md`) to the app, signed. Each brand signs with **its own secret**, and the app files the request for the brand whose secret verified it. A request that names another brand is refused (`403 brand_mismatch`).

- **Where they live.** Table `website_webhook_secrets` (migration 551), one row per brand, sealed with AES-256-GCM under `EVENTS_SECRET_KEY`. Service role only. Managed in **Super admin → Concierge brand routing** (the key button).
- **`EVENTS_SECRET_KEY` must be set** on the web service. Without it no brand secret can be created (the screen says so) and existing ones cannot be opened.
- **Shown once.** A secret is displayed when created and never again. Lost it: press the key button again to replace it.
- **The old shared secret** (`CONCIERGE_WEBHOOK_SECRET`) still works for a brand until you press **Stop accepting** for that brand. After that a request for that brand signed with it is refused (`401 shared_secret_retired`).

### Moving a website to its own secret (no enquiry lost)

Do one brand at a time, the quietest first.

1. Super admin → Concierge brand routing → key button on the brand. Copy the secret.
2. Put it in that website's hosting settings as its webhook secret (the Travel2Egypt and Sawa sites call it `AUTOURA_WEBHOOK_SECRET`) and redeploy the website. Until the redeploy the site keeps signing with the shared secret, which still works.
3. Send a test enquiry from the site (or its dry run). Back on the screen, **Own secret last used** shows the time.
4. Only then press **Stop accepting** on the shared secret for that brand.
5. When every brand shows "Shared secret refused", remove `CONCIERGE_WEBHOOK_SECRET` and `CONCIERGE_WEBHOOK_SECRET_PREVIOUS` from the web service.

Undo at any step: **Accept again** puts the shared secret back for that brand at once; putting the old value back in the website undoes step 2.

A website that sends for **more than one brand** needs each brand's secret and must sign each request with the secret of the brand it names.

### Replacing a secret

Press the key button again. The secret before it keeps working for 24 hours; update the website within that time.

### If `EVENTS_SECRET_KEY` is lost or changed

Brand secrets can no longer be opened: requests signed with them are refused (the log says "a brand secret could not be opened"). Nothing is accepted in their place. Fix: set the new key, press **Accept again** where needed so sites fall back to the shared secret, then create each brand's secret again and update the websites. The same key seals the outbound event subscription secrets, which would also need re-creating.

### What is logged

Each accepted request logs `secret_used`: `brand:current`, `brand:previous`, `shared:current` or `shared:previous`. Never a value.

## Sawa sync secrets

The Sawa website talks to the app in two more ways: it sends its departures (`POST /api/webhooks/departures`) and it reads the company's closed dates (`GET /api/integrations/capacity`). Both now follow the same rule as the website webhooks above, with the **same secrets**: the request is verified with the brand's own secret, and the company is that brand's. A request that names another brand is refused (`403 brand_mismatch`).

- **No new secret and no new table.** The secret is the brand's row in `website_webhook_secrets`, the one its website already signs enquiries with (Super admin → Concierge brand routing).
- **The old secret** (`SAWA_SYNC_SECRET`, and `SAWA_SYNC_SECRET_PREVIOUS`) still works for as long as it is set on the web service, with the brand taken from the request as before. Only the Sawa site holds it, so there is no per-brand switch: it stops when the variable is removed.
- The capacity feed presents its secret in the `x-sync-secret` header (not a signature). It is compared in constant time and never logged.

### Moving the Sawa site to its own secret (no sync lost)

**Done on production on 27 December 2026**, all four steps. The steps stay here for the next time a site has to be moved.

1. Deploy the app with this change. Nothing changes for the site: the old secret still works.
2. On the **Sawa** site's hosting (Railway, repo "Sawa"): check `AUTOURA_BRAND_KEY` is `sawa`. Set `AUTOURA_SYNC_SECRET` to the same value as that site's `AUTOURA_WEBHOOK_SECRET` (its own brand secret). Redeploy the site. No code change on the site.
3. Check: the app's log lines `[departure-mirror] sync` and `[capacity-feed] read` show `secret_used: brand:current` (before the change they show `sync:current`). Neither line appears for a plain visit to the site. The capacity line appears when a traveller sends a booking or a date request (the site then reuses the answer for 10 minutes); a departure line appears when a departure next changes. A public booking changes its departure only after the traveller clicks the link in the confirmation email. Super admin → Concierge brand routing shows a fresh **Own secret last used** for `sawa`.
4. Only then remove `SAWA_SYNC_SECRET` (and `SAWA_SYNC_SECRET_PREVIOUS`) from the app's web service, and **redeploy it**: removing the variable does not restart the app, and the old secret is accepted until it restarts. Check: `GET /api/webhooks/departures` shows `old_sync_secrets_configured: 0`. From then on the old secret is refused for every brand.

Undo: step 4, put the variable back with its old value and redeploy. Step 2, put the old value back in the Sawa site's `AUTOURA_SYNC_SECRET` (it is the app's `SAWA_SYNC_SECRET`, as long as step 4 has not been done).

If the site is moved (step 2) **before** the app is deployed (step 1), both calls are refused until the app is deployed: departures are retried three times and then wait for the next change, and the site keeps taking requests without the closed dates. So keep the order.

### What is logged

Each accepted sync request logs `secret_used`: `brand:current`, `brand:previous`, `sync:current` or `sync:previous`. Never a value.

## Google token encryption

Connecting Gmail or Google Drive stores a Google token. It is encrypted with
`TOKEN_ENCRYPTION_KEY` (AES-256-GCM, `lib/token-crypto.ts`).

- **Production needs the key.** Without it `/api/health` answers 503 (check
  `tokenKey`), so a deployment does not go live, and any attempt to store a
  token fails with an error naming the variable. A token is never saved as
  plain text. Local development and tests run without a key.
- **Create it once:** `openssl rand -base64 32`. Put it on the web service
  only (the cron services call the web service and hold no tokens). Keep a
  second copy outside the hosting account, with the database backups' key.
- **Existing plain tokens** (written before the key was set) are still read.
  To encrypt them:

  ```bash
  node scripts/seal-google-tokens.mjs            # dry run: counts only
  node scripts/seal-google-tokens.mjs --apply    # encrypt
  ```

  The script needs the same key the server runs with. It prints counts only
  and can be run again at any time; the 10-minute mail sync also seals any
  plain token it meets.
- **Never change or remove the key** while tokens are stored. If the script
  reports tokens "unreadable with this key", the server and the script hold
  different keys: stop and find out which is right.
- **If the key is lost,** the stored tokens cannot be read by anyone. No mail
  or file is lost (they are in Google and in the database), but every mailbox
  and Drive must be connected again: set a new key, then each person clicks
  Connect in Settings. Until they do, their mail does not sync or send.
- **Backups** taken before the tokens were encrypted still contain the plain
  tokens. A token stays valid at Google until it is revoked, so reconnecting
  a mailbox (Disconnect, then Connect) is what makes an old copy useless.

## Optional integrations

- **Stripe billing.** Leave `STRIPE_*` unset to manage tenants by hand in the
  super-admin console; set it to charge subscriptions.
- **Cron wiring** is described under "Scheduled jobs" above, and in
  `docs/CRON-JOBS.md` for the Railway deployment specifically.
- **Email bounces (Resend).** In Resend → Webhooks, add the endpoint
  `<APP_URL>/api/webhooks/resend` with the `email.bounced` and
  `email.complained` events, and put its signing secret in
  `RESEND_WEBHOOK_SECRET`. Bounced and complaining addresses are then not
  mailed again (migration 437) and their invoice reminders pause.

## Auth emails

Supabase sends the sign-up confirmation and password-reset emails. Two
settings in the Supabase dashboard make them work from any device:

- **URL configuration:** Site URL = `<APP_URL>`; add `<APP_URL>/login` and
  `<APP_URL>/reset-password` to the redirect allow-list.
- **Email templates → Reset password:** link to
  `{{ .SiteURL }}/reset-password?token_hash={{ .TokenHash }}&type=recovery`.
  The default `{{ .ConfirmationURL }}` link only works in the browser that
  asked for the reset (PKCE); the token-hash link works anywhere. The reset
  page accepts both.

## Connect WhatsApp (a company's own number)

Plan: `docs/plans/CONNECT-WHATSAPP.md`. Settings needed on the web service, or the button says it is not set up:

| Setting | What it is |
|---|---|
| `META_APP_ID` | The Autoura Connect app's ID. Not a secret |
| `META_EMBEDDED_SIGNUP_CONFIG_ID` | The ID of its Embedded Signup configuration. Not a secret |
| `META_WHATSAPP_APP_SECRET` | The app's secret; also checks incoming messages |
| `TOKEN_ENCRYPTION_KEY` | Seals each company's token. If it is lost, every company must reconnect |

Switch it on for one company in Super Admin → the company → Connect WhatsApp button. Its admins then see the card in Settings → WhatsApp. Switching it off hides the button; a connected company stays connected.

When a sign-up stops, the log has `WhatsApp connection not finished` with the step and Meta's code, and `WhatsApp sign-up window` when the window was closed or failed (with Meta's session ID, which their support asks for). Neither holds a number or a token.

**Disconnect** (migration 561) is in the same card, for the company's admins. It deletes the connection and its token, and the company then has no number, not the shared one either. The number stays at Meta. Its PIN is kept sealed in `whatsapp_old_numbers`, because Meta asks for the same one on reconnecting.

**Meta's warnings.** In the Meta app's dashboard, WhatsApp → Configuration → Webhook fields, subscribe to `account_update`, `phone_number_name_update` and `phone_number_quality_update`. The company's owners and admins get them in the bell. Only a removal changes the connection (to "Not working"), and only after Meta confirms that the number no longer answers. The log has `WhatsApp account notice from Meta` with the kind.

## WhatsApp's rules (migration 557)

- **Template news.** In the Meta app's dashboard, WhatsApp → Configuration → Webhook fields, subscribe to `message_template_status_update` as well as `messages`. Without it a template's verdict is read only when somebody opens Settings → WhatsApp.
- **Who said STOP.** `whatsapp_consent_events` holds every opt-in and opt-out with its date and message; the latest one for a phone counts. Rows are only added. It is lifted by the customer writing again, never by hand.
- **"Autoura could not check WhatsApp's rules".** A send stops when `whatsapp_send_state` cannot be read. The log has `WhatsApp rules not read`. Nothing was sent; it can be tried again.
