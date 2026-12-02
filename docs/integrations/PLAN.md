# Outbound events and scoped agent seats — plan

2026-11-30 · Written as a plan.

**Status 2026-12-01:**
- **Phase 0:** done (local, then hosted Supabase).
- **Phase 1, outbound events:** live. desertcanvasart-dotcom/autoura-saas#858, migration 478; Settings › Webhooks.
- **Phase 2, read-only agent seats:** live for Travel2Egypt. #860 and #861, migrations 479 and 480; Settings › AI agents; reference in [`AGENT-API.md`](AGENT-API.md).
- **`rates:read` and `finance:read`:** live 2026-12-01 (#862). Tours with approved public prices, departures, and extras at sell price; trip P&L through the app's own P&L code; payables. A live per-group tour price: see agent quotes below.
- **Phase 3, agent writes:** live 2026-12-01 (#863, migration 481; live write check passed at Travel2Egypt for leads, notes, stages and a Copilot draft; service lines and payments not yet tried live, as there are no bookings there). Public docs: /docs/ai-agents. Drafts into Copilot, leads, notes and stages, client details, quote expiry or rejection, service-line moves, booking payments. All need an `Idempotency-Key`, have an hourly budget, are stamped with the agent, and never delete or send. Not built: assigning a resource.
- **Agent quotes (`quotes:create`):** built 2026-12-02 (migration 484). `POST /api/v1/quotes/price` and `POST /api/v1/quotes` price a tour variation through the app's own engine (priceVariation, run for the token's company; the margin is the company's or the partner's, never the agent's) and save a draft B2B quote marked with the agent.
- **Decided:** D1 (always-on worker), D3 (Travel2Egypt pilot), D7 (2 free agent seats per company, outside people seats), D8 (30 days, as built).
- **Phase 4, more events:** built 2026-12-02 (migration 485): quote created and viewed, messages in and out, service-line changes, supplier replies and missed deadlines, expenses, supplier documents.
- **Still open:** D6 (agent sending).
Revised 2026-11-30 after review: no JWT signing for agents; thin triggers with an off switch; each event's source named; idempotency keys and schema versions; company-scoped, light-on-personal-data events.

## Why

"My Company" (and any other system a company runs beside Autoura) can only **read** Autoura's database today. It can't react when something happens, and it can't act with less power than a person. Two things fix that:

1. **Outbound events:** Autoura tells a company's own systems when something happens (a new lead, a quote sent, a booking confirmed…), signed, retried and logged.
2. **Scoped agent seats:** an AI agent or integration holds its own seat in the company, with a token that allows only the actions it was given (for example "read rates, write leads, draft replies"). Every call is recorded, and the seat can be revoked at once.

They are one piece of work: events tell the agent something happened, and the seat lets it read the details and act within limits.

## What we already have (checked in code 2026-11-30)

**To reuse:**
- **Signing.** `lib/concierge-webhook-auth.ts` uses `x-autoura-signature: t=<unix>,v1=<hmac>` over `${t}.${body}`, with `x-request-id`, a 300 s tolerance and a current/previous secret pair. It's used inbound by `/api/webhooks/concierge` and `/api/webhooks/departures`. Outbound uses the same envelope, so anyone who has built against our inbound hooks already knows it.
- **Change log written by triggers.** `publish_change_log` (migration 439): database triggers record each change (the write and the log entry commit together, or neither does), and a worker reads, dispatches and marks rows processed, with `attempts`/`error`. `lib/publish/sync/events.ts` maps every event type exhaustively to its definition, and a contract test enforces it. That design came directly from the Sawa mirror failing silently (a handler looked up by the wrong name). It also has health rows and alerts that fire once (`health.ts`, `alerts.ts`).
- **Credential pattern.** The Publish feed key (`/api/publish/feed-key`) is stored hashed, shown once, revoked when replaced, and checked inside the handler. Agent tokens reuse this.
- **Small allowlisted views.** `lib/staff-link.ts` (`toStaffView`) and the share page already strip prices, costs and contact details before anything leaves. Agent responses follow the same rule.
- **Actor on history rows.** `service_booking_events` already records actor, channel and label, so an agent can appear there as itself.
- **Send limits.** `lib/send-guard.ts` caps sends per person and per company.
- **Routes open to the public.** The list in `middleware.ts` (webhooks, integrations, feed, cron…) is checked by `route-auth-sweep.test.ts`.

**Missing:**
- No outbound webhook, subscriptions table, delivery log or event catalogue.
- No non-person account. `requireAuth()` resolves only a signed-in user to `tenant_members.role`. Integrations use fixed shared secrets (`SAWA_SYNC_SECRET`, `CRON_SECRET`) that open whole endpoints.
- Permissions are three levels (`staff` / `manage` / `admin` in `lib/api-role-gate.ts`), not per resource. 483 route files; 205 check a role level.
- **Customer payments** are typed in by hand (`/api/payments`, `invoice_payments`). The only payment-provider webhook is Stripe for Autoura's own billing. So the honest event is "payment **recorded**", not "payment received".
- **Nothing records that a customer viewed a quote.** `viewed` is an allowed status (`lib/quotes/quote-status.ts`) and `b2c_quotes.viewed_at` exists, but no code sets either; only a staff edit through `PATCH /api/quotes/b2c/[id]` can. The customer-facing page that does count views is the itinerary share (`/api/share/[token]`, `itinerary_shares.view_count`).
- **The app has no direct Postgres connection.** Every route goes through supabase-js (PostgREST). `pg` is installed but only scripts use it, and no app code reads `DATABASE_URL`. Row-level security resolves the company through `auth.uid()` in `get_user_tenant_id()` (migration 414), and `auth.uid()` reads the `sub` of the `request.jwt.claims` setting.

## Decisions to settle before any code

| # | Decision | Recommendation |
|---|---|---|
| D1 | How fast events go out. Railway cron runs at most every 5 minutes (`docs/CRON-JOBS.md`), too slow for speed-to-lead. | **Decided 2026-11-30: always-on worker.** The `events-worker` service calls `/api/cron/events-tick` every 2 s; the 5-minute `cron:events` is the backup and the watchdog. Built in Phase 1 (PR #858). |
| D2 | Full records in the event, or just ids | **Ids and status only** (settled in review). No names, phones, emails, messages or costs. The receiver fetches details through the API under its own seat's permissions, so permission is checked in one place. |
| D3 | Pilot company | Travel2Egypt, with "My Company" as the first receiver |
| D4 | Agent identity | A **real Supabase user** with no login, plus a `tenant_members` row with a new role `agent`. **No JWT signing** (settled in review): `/api/v1` runs each request in a Postgres transaction under the `authenticated` role, with `request.jwt.claims` set for that transaction only, so row-level security sees the agent as that member. Never the service role. |
| D5 | Where agents call | A new **`/api/v1/`** area with fixed request and response shapes. Existing app routes refuse agent tokens. Our own app routes change too often to promise them to another system. |
| D6 | Can an agent send to customers? | Not in v1. Agents may **create Copilot drafts** that a person approves. A real `messages:send` permission comes later, off by default, with its own send limit. |
| D7 | Does an agent seat count toward the plan's seat limit? | Yes, but priced lower or included (for example 2 free per company). That's a billing call for you. |
| D8 | How long events are kept | 30 days in the log (enough to replay); delivery attempts 30 days |

## Part A — Outbound events

### Event catalogue v1

Events come from two places, and each type has exactly one:

- **Trigger-sourced:** a change to a stored row (`OLD.status IS DISTINCT FROM NEW.status`, or an insert). Statuses are written from many places (quote status alone from several routes, the WhatsApp agent and `quote-sent-update.ts`), so a trigger is the only way to catch every writer.
- **Code-sourced:** something that isn't a row change, such as a page view. The route writes the event itself, by calling one helper (`recordEvent()`, `lib/events/record.ts`) that inserts into the same queue table.

Triggers cover row changes, not everything. The table says which source each event uses.

| Event | Source | Where | Fires when |
|---|---|---|---|
| `lead.created` | trigger | `clients` | insert with stage `lead` (email sync, WhatsApp webhook, website form, manual) |
| `lead.converted` | trigger | `clients` | stage `lead` → `active` (set by the booking trigger, migration 352) |
| `quote.created` | trigger | `b2c_quotes`, `b2b_quotes` | insert (485) |
| `quote.sent` | trigger | `b2c_quotes`, `b2b_quotes` | status → `sent` |
| `quote.viewed` | trigger | both quote tables | status → `viewed` (485) |
| `quote.accepted` / `quote.rejected` / `quote.expired` | trigger | both quote tables | status → that value |
| `booking.confirmed` | trigger | `bookings` | insert or status → `confirmed` (statuses: `lib/bookings/booking-status.ts`) |
| `booking.cancelled` | trigger | `bookings` | status → `cancelled` |
| `payment.recorded` | trigger | `payments`, `invoice_payments` | insert with status `completed`, or status → `completed` |
| `invoice.paid` | trigger | `invoices` | status → `paid` |
| `message.received` / `message.sent` | trigger | `whatsapp_messages`, `email_messages` | insert, by direction; a message more than a day older than its arrival (mail sync catching up) makes no event (485) |
| `service_line.transitioned` | trigger | `service_booking_events` | every status change of a service line, including a new line (null → pending) (485) |
| `supplier.replied` | trigger | `service_booking_events` | the supplier itself moved the line (actor `supplier`) (485) |
| `supplier.deadline_missed` | trigger | `service_booking_events` | the deadline job moved a requested line to `expired` (485) |
| `expense.created` | trigger | `expenses` | insert (485) |
| `document.generated` | trigger | `supplier_documents` | insert (485) |
| `intent.proposed` / `intent.decided` | trigger | `action_intents` | insert; every status move (488) |
| `itinerary.viewed` | **code** | `/api/share/[token]` (where the view count goes up) | the customer opens a shared trip; at most one event per share per hour |

`quote.viewed` fires when a quote's status becomes `viewed` (485). Nothing marks a view automatically yet; a customer reads a proposal through the itinerary share, so `itinerary.viewed` is still the real signal.

Phase 4 (migration 485, 2026-12-02) added the rows marked 485 above, the events the My Company spec lists. `message.received` became a trigger rather than code, so every way a message is saved is caught. Still to come:
- `lead.classified`: nothing stores a classification as a change yet.
- `trip.checkpoint`: trigger on trip events (driver/guide taps).
- `departure.status_changed`: trigger on `tour_departures`.

A test keeps the catalogue honest: every type is marked `trigger` or `code`. Each trigger type must have a trigger in the migrations that writes it, and each code type must have a `recordEvent()` call site.

### What an event looks like

```json
{
  "id": "evt_000000000123456",
  "type": "quote.accepted",
  "schema_version": 1,
  "company_id": "…",
  "occurred_at": "2026-12-03T10:14:22.481Z",
  "sequence": 123456,
  "data": {
    "quote_id": "…", "quote_type": "b2c", "client_id": "…",
    "from": "sent", "to": "accepted"
  }
}
```

- **Ids and status only.** No customer names, phones, emails, message text, prices or costs. The receiver calls `GET /api/v1/quotes/{id}` under its own seat to get anything else, and gets only what that seat's permissions allow. Each type's zod schema lists every field it may carry. A test fails if a field name looks like personal data (`name`, `email`, `phone`, `whatsapp`, `body`, `cost`, `price`, `total`).
- **`schema_version` is on every event from the start.** It changes only for a breaking change; adding a field isn't one. A receiver is subscribed to one version per type, and when v2 is introduced both are sent for 90 days.
- Headers: `x-autoura-signature`, `x-autoura-timestamp`, `x-request-id` = event id, `x-autoura-event` = type, `x-autoura-schema-version`.
- **Delivered at least once.** The receiver skips ids it has already seen. Order isn't guaranteed, so `sequence` is there for receivers that care, and the advice is to fetch the record's current state.

### Tables (one migration, 478)

- **`outbound_event_log`**, the queue (outbox). Triggers stay thin; they write only:
  - `id BIGSERIAL`, `event_type`, `entity_id`, `company_id`, `occurred_at`;
  - `from_status` and `to_status`, nullable. This is the one addition to the bare minimum: a transition can only be seen inside the trigger. By the time the worker runs, the row may have moved again.

  **No payload is built in SQL.** There's one shared trigger function, `events_record_change()`, with per-table arguments (event map, status column). Triggers may only write to this table; `authenticated` can't read or write it.
- **Filled in later by the worker:** `payload JSONB`, `schema_version`, `built_at`, `build_error`. The payload is built **once**, so every receiver and every retry gets identical bytes.
- **When the trigger writes nothing:**
  - **Off switch:** the trigger function returns early when `current_setting('app.suppress_events', true) = 'on'`. Migrations, backfills, imports and manual fixes run `SET LOCAL app.suppress_events = 'on'`. `docs/OPERATIONS.md` and the migration template say so, and a test checks that a suppressed update writes nothing.
  - **Companies not using it:** it also writes nothing unless the company has at least one active subscription or agent seat (like `publish_is_watched`), so they pay nothing.
- **`event_subscriptions`**: `tenant_id`, `url` (https only, no private or localhost addresses), `event_types TEXT[]`, `secret_ciphertext` + `previous_secret_ciphertext` (AES-GCM under `EVENTS_SECRET_KEY`; we need the secret itself to sign, so it can't only be hashed), `status` (`active` / `paused` / `disabled_failing`), `consecutive_failures`, `created_by`. Only admins can read it; the secret is shown once.
- **`event_deliveries`**: `event_id`, `subscription_id`, `status` (`pending` / `delivered` / `failed` / `dead`), `attempts`, `next_attempt_at`, `last_http_status`, `last_error`, `last_duration_ms`. Unique on (`event_id`, `subscription_id`).

### The worker (`lib/events/`, shaped like `lib/publish/sync/`)

1. Build, then fan out:
   - Each unbuilt log row gets its payload from the type's TypeScript definition. It reads the record by id with the admin client and checks the result against the type's zod schema.
   - A row whose record is gone (deleted) still produces its event, from the queue columns alone.
   - Then it becomes one `pending` delivery for each active subscription **of the same company** that listens to its type.
2. Claim a batch with `FOR UPDATE SKIP LOCKED`, sign, POST with a 10 s timeout, and record the result. A 2xx counts as delivered; anything else is retried.
3. Retry delays: 1 m, 5 m, 30 m, 2 h, 6 h, 12 h, 24 h, then `dead`.
4. After 50 failures in a row (or none delivered for 24 h), set the subscription to `disabled_failing` and alert the company admins once (`notifyTeam`, the same pattern as `alerts.ts`).
5. `events.ts` has one exhaustive map, `satisfies Record<EventType, Definition>`: zod schema plus how the payload is built. Anything the trigger writes that isn't in the map is set aside with a reason, never retried forever. A contract test checks that every type a trigger can write has a definition. This is the guard against the Sawa failure.

### Fetching missed events

`GET /api/v1/events?after=<sequence>&types=…` (needs the agent permission `events:read`) returns built payloads from the same table, **only for the token's own company**. The filter `company_id = <the seat's company>` comes from the token, never from a query parameter, and row-level security enforces it as well (a policy on `outbound_event_log` for the `agent` role: `company_id = get_user_tenant_id()`). `sequence` is global, so a company sees gaps in the numbers. That's expected and documented, and it reveals nothing about other companies beyond event volume.

It lets "My Company" catch up after downtime, and serves receivers that can't accept webhooks.

### Screens

**Settings › Integrations › Webhooks** (admin only):
- Add an endpoint, choose events, and see the secret once.
- **Send test event.**
- Delivery log per endpoint (status, code, time) with **Resend**.
- Pause, rotate secret (the old one keeps working for 24 h).

## Part B — Scoped agent seats

### Identity and token

- **Creating an agent** (Settings › Team › Agents, admin only) makes:
  - a Supabase auth user with no password and `app_metadata.kind = 'agent'` (blocked from signing in by password or link);
  - a `tenant_members` row with role `agent`;
  - an `agent_tokens` row.
- **`agent_tokens`**: `tenant_id`, `agent_user_id`, `token_hash`, `prefix` (shown in lists), `scopes TEXT[]`, `expires_at` (default 90 days), `last_used_at`, `revoked_at`, `created_by`. The token looks like `aut_agent_<prefix>_<secret>` and is shown once.
- **Role checks:** `MembershipRole` gains `agent` (the DB CHECK, `lib/roles.ts`, and the test that keeps them matching). `toPermissionRole('agent')` → `viewer`, so if an agent somehow reached a page or role-checked route it could only read. `roleAllows` never allows `agent`, so existing routes refuse it.

### How a request runs as the agent

There is **no token signing**. The earlier idea of signing a 2-minute Supabase JWT depended on the project's legacy JWT secret. Supabase has moved to asymmetric signing keys, so a key rotation would break every agent. Instead:

- `/api/v1/*` joins the middleware's public list, and each `/api/v1/*` route checks the agent's bearer token itself, the same way `/api/publish/feed/` does.
- **A new database login role, `autoura_agent_api`.** It has `NOINHERIT` and no privileges of its own, `GRANT authenticated TO autoura_agent_api`, and nothing else. It can't bypass row-level security, can't touch `auth.*`, and isn't the service role. Its connection string lives only in the web service's environment (`AGENT_API_DATABASE_URL`, through the Supabase pooler in **transaction mode**).
- **`withAgent(scope, fn)`**, in `lib/agents/db.ts`, using `pg`:
  1. Hash the bearer token, look up `agent_tokens` (one indexed read), and reject it if revoked, expired, or missing `scope`.
  2. `BEGIN`.
  3. `SET LOCAL ROLE authenticated`.
  4. `SELECT set_config('request.jwt.claims', '{"sub":"<agent user id>","role":"authenticated"}', true)`. The `true` limits it to this transaction.
  5. Run `fn(tx)`, then `COMMIT`; any error means `ROLLBACK`.

  `auth.uid()` reads `sub`, so `get_user_tenant_id()` and every existing row-level security policy treat the agent exactly as a member of its company. Because the setting is local to the transaction, a pooled connection never carries one agent's identity into the next request.
- **Building cost.** Existing `lib/` code takes a `SupabaseClient` (PostgREST) and can't run inside this transaction, so `/v1` handlers query in SQL through `tx`. The pure logic stays shared (status checks, `service-booking-transition`'s stamps, `trip-pnl` arithmetic, the output views); the data access is new. This is why Phase 2 grew.
- **Tests:** a test opens two pooled transactions as agents of different companies and checks that neither sees the other's rows, and that a connection reused after `COMMIT` has no `request.jwt.claims`.

### Permissions (scopes) v1

Each is written `resource:action`. **Column limits are applied by the `/v1` handlers** through allowlisted output views (as in `toStaffView`), because row-level security limits rows, not fields.

| Scope | Allows |
|---|---|
| `leads:read` / `leads:write` | list and get leads; create a lead, add a note, change stage (not to `blocked`) |
| `clients:read` / `clients:write` | client records; contact details only with `clients:read` |
| `quotes:read` | quotes, versions, totals, status |
| `quotes:write` | create a draft quote, change status to `sent`/`expired`/`rejected` (not delete) |
| `bookings:read` | bookings, service lines, coverage |
| `operations:write` | move a service line through `service-booking-transition.ts` only (actor = the agent), assign a resource |
| `rates:read` | **sell** rates and the approved public rate only |
| `rates:cost:read` | net supplier costs and markup: separate and never part of a preset by default |
| `payments:read` / `payments:write` | payment records; record a payment (`payments:write` is `manage`-level for people too) |
| `finance:read` | per-trip P&L and payables (`lib/trip-pnl.ts`) |
| `messages:read` | conversations (WhatsApp and email) |
| `messages:draft` | create a Copilot draft into the existing approval queue (`copilot drafts`); a person sends it |
| `events:read` | `GET /v1/events` |

**Never available to an agent:** team and roles, billing, Settings, integrations or webhooks, deletes, bulk operations, other agents' tokens, sending to customers (until D6 changes).

**Ready-made sets** in the create form:
- **Customer Experience:** `leads:*`, `clients:read`, `quotes:read`, `rates:read`, `messages:read`, `messages:draft`, `events:read`.
- **Tour Operations:** `bookings:read`, `operations:write`, `events:read`.
- **Finance (read):** `bookings:read`, `payments:read`, `finance:read`, `rates:cost:read`, `events:read`.

### Idempotency keys on every write

- **Every `/v1` write** (POST, PATCH, status changes) **requires** an `Idempotency-Key` header. Without one the request is refused with `400`, never run.
- **`agent_idempotency` table:** `token_id`, `key`, `request_hash` (method + path + body), `status_code`, `response JSONB`, `created_at`, unique on (`token_id`, `key`). Rows expire after 24 h.
- **How a write runs:** the key row is inserted in the **same transaction** as the write. The outcomes:
  - a retry with the same key and the same body gets the stored response without running again;
  - the same key with a different body is refused with `409`;
  - a request still running holds the row's lock, so a concurrent duplicate waits, then gets the stored answer.
- **Inside Autoura:** `recordEvent()` calls and Copilot drafts created by an agent carry the key, so a retried `messages:draft` never makes two drafts.

### Accountability

- **`agent_activity`**: token, route, scope used, record ids touched, HTTP status, time. Shown per agent in Settings, kept 90 days.
- **Who did it:** writes are stamped with the agent as actor (`service_booking_events.actor`, notes, `created_by`). The bell and timelines name the agent ("CX agent marked lead contacted").
- **Limits:** a ceiling per token (requests per minute, writes per hour), counted in the database like `send-guard`.
- **Switching off:** revoke the token (immediate), suspend the seat (all its tokens), or turn off agents for the whole company.

### Tests

- The route-auth sweep gains a test that an agent token is **refused on every non-`/v1` route**, and that every `/v1` route declares a permission.
- Row-level security test: an agent in company A can't read company B, whether by id, list or `GET /v1/events?after=0`.
- Field test: without `rates:cost:read`, no response contains a cost field (snapshot on every `/v1` response shape).
- Idempotency test: replaying a write with the same key gives the same response and one row; the same key with a different body is refused; a write without a key is refused.
- Events tests:
  - the suppress flag writes nothing;
  - every catalogue type is marked trigger or code and has its source (above);
  - no payload field looks like personal data;
  - a company's subscription never receives another company's event.

## Phases

**Phase 0 — Decisions + transaction check (½ day).**
- D1, D3, D6, D7 and D8 answered.
- On a Supabase branch: create `autoura_agent_api`, then run `SET LOCAL ROLE authenticated` + `set_config('request.jwt.claims', …, true)` through the transaction-mode pooler. Confirm `get_user_tenant_id()` returns the agent's company and the setting is gone on the next transaction.

### Phase 0 results (2026-11-30)

**Where it ran.** The Supabase branch wasn't possible:
- Branching needs the Pro plan, and the Autoura organisation is on Free.
- A scratch Supabase project was refused because the Outboxly organisation has overdue invoices.

So the test ran on a **throwaway local PostgreSQL 17**, with:
- Supabase's roles (`anon`, `authenticated`, `service_role`) and Supabase's own `auth.uid()`;
- Autoura's `get_user_tenant_id()` copied verbatim from migration 414, plus `user_has_role(text[])` from 030 and the four `clients` policies;
- `autoura_agent_api` (`LOGIN NOINHERIT`, `GRANT authenticated … WITH INHERIT FALSE, SET TRUE`).

The files to reproduce it are in [`phase0/`](phase0/): `schema.sql` and `test.mjs`, run from the repo root with `node docs/integrations/phase0/test.mjs "$PWD"` against a database on port 54329.

**Result: 19/19 checks passed.** One connection was reused across transactions, as a transaction-mode pooler does, plus a 4-connection pool.

| Check | Result |
|---|---|
| The login role alone can't read `clients` | refused |
| Inside `withAgent`: `current_user` = `authenticated`, `auth.uid()` = the agent, `get_user_tenant_id()` = the agent's company | yes |
| Agent A sees only company A's rows; agent B, on the **same connection** next, sees only B's | yes |
| After `COMMIT`: back to `autoura_agent_api`, no `request.jwt.claims`, `auth.uid()` **not even callable**, `clients` refused | yes |
| After a failed transaction (`ROLLBACK`): connection equally clean | yes |
| Insert into own company allowed; insert into another company refused by row-level security | yes |
| Delete removes nothing: the `agent` role fails `user_has_role(manager)` | yes (0 rows) |
| `SET ROLE service_role` / `postgres` / `anon` inside the transaction | all refused |
| 40 interleaved requests from both agents on a 4-connection pool | 0 cross-company rows |
| **Control:** `set_config('request.jwt.claims', …, false)` (session-level) | **leaks into the next transaction**, which confirms the lint rule and test in the Risks section are needed |

### Phase 0 hosted checks (2026-12-01): all three pass

Run on the production project (PostgreSQL 17.6), with the owner's OK. Checks 1 and 3 ran in one transaction that was rolled back. Check 2 needed a real login, so it used a temporary role, `autoura_agent_api_p0`, with a random password that was never printed, and dropped it straight after (`pg_roles` count 0 afterwards). Scripts: [`phase0/hosted-grant-and-check.cjs`](phase0/hosted-grant-and-check.cjs) and [`phase0/hosted-pooler-login.cjs`](phase0/hosted-pooler-login.cjs), run as `node <script> "$PWD"` with `DATABASE_URL` set.

1. **Can hosted `postgres` create the grant? Yes.** `postgres` holds the admin option on `authenticated`, and `CREATE ROLE … LOGIN NOINHERIT` plus `GRANT authenticated … WITH INHERIT FALSE, SET TRUE` both succeed. No fallback is needed. One gotcha for the migration: since PostgreSQL 16, `postgres` can't `SET ROLE` into a role it just created unless it also grants that role to itself with `SET TRUE`. Phase 2 never needs to, since the API logs in as the role directly.
2. **Can the pooler log in a custom role? Yes, in both modes.** Supavisor logs in `autoura_agent_api_p0.<project-ref>` on port 6543 (transaction mode) and on 5432 (session mode), with the same results on each:

   | Check | Result |
   |---|---|
   | `session_user` / `current_user` | the agent role |
   | Read `clients` with no role switch | refused |
   | `SET ROLE postgres` / `service_role` / `anon` | all refused, outside and inside the transaction |
   | `SET LOCAL ROLE authenticated` and `set_config('request.jwt.claims', …, true)` | `auth.uid()` returns the claimed user; Travel2Egypt's 143 clients visible, one company only |
   | The next transaction | back to the agent role, no claims left, no access to `auth` or `clients` |
   | 10 back-to-back transactions, each claiming a different user | 0 claims leaked |

3. **Do the role and the migration match? The database side does.** Swapping `tenant_members_role_check` for one that also allows `agent` succeeds, and all existing rows pass it. `lib/roles.ts` (`MembershipRole`, `MEMBERSHIP_ROLES`) doesn't have `agent` yet: the Phase 2 migration and that file must change together.

So the Phase 2 identity design stands as written. The only change: the migration creates the login role with `NOINHERIT` and the `WITH INHERIT FALSE, SET TRUE` grant, and stores its password as a Railway secret on the web service only.

**Phase 1 — Events (5–7 days).**
- Migration 478:
  - the queue, subscriptions and deliveries tables;
  - one thin trigger function with the suppress flag;
  - triggers on `clients`, both quote tables, `bookings`, `payments`, `invoice_payments`, `invoices`.
- `lib/events/` (catalogue with each type's source, `recordEvent()`, payload builders, contract tests, worker), worker service + cron backup.
- `itinerary.viewed` from `/api/share/[token]`.
- Webhooks screen with test send and delivery log.

Done when:
- a Travel2Egypt test endpoint receives `lead.created` within 10 s of a website enquiry;
- a backfill run with the suppress flag sends nothing;
- a stopped endpoint catches up on its own when restarted;
- a broken endpoint is disabled with one alert.

**Phase 2 — Agent seats, read-only (7–9 days, up from 5–7 because `/v1` reads are written in SQL).**
- `agent` role, `autoura_agent_api` login role, `agent_tokens`, `withAgent`, `agent_activity`.
- `/v1` read endpoints for leads, clients, quotes, bookings, payments, rates (sell), finance, events (company-scoped).
- Agents screen with ready-made sets.

Done when: "My Company" reacts to `quote.accepted` by fetching the quote through its own seat, and every call shows in the activity log.

**Phase 3 — Agent writes (4–6 days).** `leads:write`, `quotes:write` (drafts and status), `operations:write`, `messages:draft`, with per-token limits and the `agent_idempotency` table (required `Idempotency-Key` on every write). Done when: the CX agent drafts a reply that appears in the Copilot queue, attributed to the agent, and a person sends it.

**Phase 4 — More events.** Built (485): service lines, supplier replies and deadlines, messages in and out, quote created and viewed, expenses, supplier documents. Left: trip checkpoints, departures, lead classification. Later: a customer payment provider so `payment.received` can be real; `messages:send` if D6 changes.

## Risks

- **Triggers cost something on busy tables.** They do nothing unless the company has a receiver, and each is a single insert. Watch `clients` during email sync.
- **Old status values.** Quote and booking statuses were once loose (see the comment in `lib/quotes/quote-status.ts`), so triggers must normalise values or ignore ones they don't know, never fail the write.
- **A full copy of a record could leak through an event.** Triggers write ids only. Payloads are built in TypeScript by each type's definition, limited to its zod schema and checked by the personal-data field test.
- **Event floods from bulk changes.** A migration or fix that forgets `app.suppress_events` would send a burst of real-looking events. Mitigations: the migration template sets it, the worker caps each company at N events a minute per type and alerts above that, and admins can pause a subscription.
- **Agents writing to the wrong company.** Mitigated by row-level security under the agent's own identity (a setting local to one transaction on a role that can't bypass row-level security) plus the tests above.
- **Pooled connections.** A `SET` without `LOCAL`, or a `set_config(…, false)`, would leak an identity across requests. Only `withAgent` may open `/v1` transactions (a lint rule bans `AGENT_API_DATABASE_URL` elsewhere), and a test checks that a reused connection is clean.
- **Stored webhook secrets.** Encrypted with a key held outside the database; rotated with an overlap period.
