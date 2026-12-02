# Autoura agent API (`/api/v1`) — version 1

For the developers of a company's own AI agent ("My Company"). The design is in [`PLAN.md`](PLAN.md), Part B; this page is the reference.

## Getting a token

An owner or admin opens **Settings › AI agents**, adds an agent, and picks its permissions (or one of the ready-made sets). The token is shown **once**:

```
aut_agent_k3v9q2Xa_4mJ…(43 characters)
```

It expires after 90 days. Make a new one from the same screen before then (an agent may hold up to 3 live tokens, so you can rotate without a gap), then revoke the old one. A company may have up to 2 agents; they don't use the plan's people seats.

Removing an agent (Settings › AI agents › **Remove**) revokes its tokens, ends its membership and deletes its login, but keeps its row marked `removed` (migration 483), so its Activity stays readable until it ages out after 90 days. A removed agent doesn't count toward the two per company.

To change an agent's permissions later, use **Permissions** on its card (`PATCH /api/settings/agents/<id>` with `{"scopes": [...], "preset"?}`, admins only). Every live token of the agent is rewritten, and `agent_authenticate` reads the scopes on every call, so the change holds from the agent's next call. Revoked and expired tokens keep their old scopes. With no live token the call answers 409: make a new token instead, which takes its own scopes.

Every call is logged and shown on the agent's **Activity** list.

## Calling

```
GET https://getautoura.net/api/v1/quotes/<id>
Authorization: Bearer aut_agent_…
```

- Everything is scoped to the agent's own company. An id from another company answers `404`, exactly as a missing id does.
- **Reads** use `GET`. **Writes** use `POST` or `PATCH`, and each needs its own write permission (see [Writes](#writes)). Nothing in the API deletes anything or sends a message to a customer.
- Limit: 120 calls a minute per token. Over that you get `429` with `Retry-After: 60`.
- Every answer carries `X-Request-Id`; quote it when reporting a problem.

### Answers

```jsonc
// a list
{ "data": [ { … }, … ], "next_cursor": "MjAyNi0xMi0w…" }   // null on the last page
// one record
{ "data": { … } }
// an error
{ "error": { "code": "missing_scope", "message": "This token does not have the permission this call needs." } }
```

| Status | `code` | Meaning |
|---|---|---|
| 401 | `missing_token`, `unknown_token`, `revoked`, `expired` | No usable token. |
| 403 | `missing_scope` | The token lacks the permission this call needs. |
| 403 | `agent_suspended`, `agents_disabled`, `membership` | The agent, or agents for the whole company, are switched off. |
| 400 | `bad_id`, `bad_filter`, `bad_cursor`, `bad_type`, `bad_kind`, `bad_after`, `bad_types` | A parameter is malformed. |
| 404 | `not_found` | No such record in this company. |
| 429 | `rate_limited` | Slow down. |
| 429 | `write_limited` | This token used its 300 writes for the hour (`Retry-After: 3600`). |
| 400 | `missing_idempotency_key`, `bad_json`, `unknown_field`, `invalid` | A write is missing its key, isn't a JSON object, sets a field an agent can't set, or has a bad value. |
| 409 | `idempotency_key_reused`, `already_a_client`, `not_allowed`, `blocked`, `conflict`, `nothing_to_reply_to` | The write can't be made as asked; the message says why. |
| 413 | `too_large` | A write body is over 64 KB. |
| 503 | `not_configured` | The API isn't switched on for this server yet. |

### Lists

Newest first. `?limit=` from 1 to 100 (default 25). Pass the `next_cursor` you were given as `?cursor=` for the next page. Each list also takes the exact-match filters listed below.

## Endpoints and permissions

| Call | Permission | Filters | Notes |
|---|---|---|---|
| `GET /api/v1/me` | any | | The agent's id, company id and permissions. |
| `GET /api/v1/events?after=<id>&types=a,b` | `events:read` | | Catch up on events, oldest first. See below. |
| `GET /api/v1/leads`, `/leads/<id>` | `leads:read` | `lead_source` | Clients still at the lead stage. Contact details only if the token also has `clients:read`. |
| `GET /api/v1/clients`, `/clients/<id>` | `clients:read` | `lead_source` | Every client, with email, phone and WhatsApp. |
| `GET /api/v1/quotes?type=b2c\|b2b`, `/quotes/<id>` | `quotes:read` | `status`, `client_id` (b2c), `partner_id` (b2b), `itinerary_id` | `/quotes/<id>` finds the quote in either book; `quote_type` says which. |
| `GET /api/v1/bookings`, `/bookings/<id>` | `bookings:read` | `status`, `client_id`, `quote_id` | |
| `GET /api/v1/payments?kind=booking\|itinerary\|invoice`, `/payments/<id>` | `payments:read` | `status`, `booking_id`, `client_id`, `itinerary_id`, `invoice_id` (by kind) | `/payments/<id>` finds it in any ledger; `payment_kind` says which. |
| `GET /api/v1/rates/tours`, `/rates/tours/<id>` | `rates:read` | `tour_type`, `is_active` | The company's tours: name, length, cities, inclusions, departure days, and `public_rate`, the price(s) approved for its website (null if none). |
| `GET /api/v1/rates/departures`, `/rates/departures/<id>` | `rates:read` | `template_id`, `status` | Scheduled group departures, with `price_per_person` and seats booked. |
| `GET /api/v1/rates/extras`, `/rates/extras/<id>` | `rates:read` | `category`, `is_active` | The extras catalogue at selling price (`supplier_cost` only with `rates:cost:read`). |
| `GET /api/v1/finance/trips` | `finance:read` | `start_date`, `end_date` (YYYY-MM-DD), `status`, `itinerary_id`, `reporting_currency` | Per-trip profit and loss plus a `summary`, computed by the same code as the app's P&L report. Not paged; up to 500 trips (`meta.truncated`). |
| `GET /api/v1/finance/trips/<itinerary_id>` | `finance:read` | `reporting_currency` | One trip's profit and loss. |
| `GET /api/v1/finance/payables` | `finance:read` | `status` (`pending`/`approved`), `supplier_type` | Unpaid supplier costs, oldest first, with `due_date`, `days_past_due`, `aging_bucket` and `totals_by_currency`, by the Accounts Payable report's rules. |

**Costs and margins** (net cost, margin, cost breakdowns on quotes, bookings and extras) are added only when the token also has `rates:cost:read`. `finance:read` is about costs and margins by nature. Only the *Finance (read)* set includes either.

**Prices of a tour for a given group, date and tier** aren't here yet. Autoura's pricing engine computes them live, and `/v1/rates` returns only prices that are stored: approved website prices, departures and extras.

**About trip P&L:**
- Revenue is what was invoiced, and costs are what was recorded.
- Each amount is converted at the rate of the day its money moved.
- A cost that can't be converted is left out and listed under the trip's `holes`, with `complete: false`. It is never guessed.

**Never returned:** passport details, dates of birth, internal notes, bank details, transaction references.

| `GET /api/v1/conversations`, `/conversations/<id>` | `messages:read` | `status`, `client_id` | Inbox conversations (WhatsApp and email together). |
| `GET /api/v1/conversations/<id>/messages?before=&limit=` | `messages:read` | | The conversation's messages, newest first: channel, direction, text, subject, sent time. Never media paths, BCC lists or Twilio metadata. |
| `GET /api/v1/bookings/<id>/services` | `bookings:read` | `status` | The booking's service lines and their status (costs only with `rates:cost:read`). |

## Writes

Every write:
- needs an **`Idempotency-Key`** header (1 to 200 characters), unique per change you mean to make. Retrying with the same key and the same body returns the first answer, marked `Idempotent-Replayed: true`, and changes nothing again. The same key with a different body is refused with `409 idempotency_key_reused`. Keys are kept for 24 hours.
- takes a JSON object body (up to 64 KB). A field an agent may not set is refused (`400 unknown_field`), never ignored.
- runs as one transaction. If it's refused, nothing it touched is kept.
- is **stamped with the agent** (who created the client, wrote the note, moved the service line, recorded the payment) and listed in its Activity.
- counts toward **300 writes per token per hour**.

| Call | Permission | Body | Notes |
|---|---|---|---|
| `POST /api/v1/conversations/<id>/drafts` | `messages:draft` | `body` (text, up to 4000 characters), `subject` (email only, optional) | The reply goes into the **Copilot queue**, labelled *Drafted by &lt;agent&gt;*. A person approves, edits or rejects it, and sends it. The agent never sends. It answers the conversation's latest inbound message, on WhatsApp if the conversation has WhatsApp, else by email. |
| `POST /api/v1/leads` | `leads:write` | `first_name` (required), `last_name`, `email`, `phone`, `whatsapp`, `nationality`, `preferred_language`, `lead_source`, … , `note` | A new lead. If the email, phone or WhatsApp number is already a client, the answer is `409 already_a_client` with that `client_id`. `note` becomes an internal note. |
| `POST /api/v1/leads/<id>/notes` | `leads:write` | `note`, `note_type` (`general`, `call`, `email`, `meeting`, `complaint`, `praise`) | An internal note on any client. |
| `POST /api/v1/leads/<id>/stage` | `leads:write` | `stage`: `lead`, `active` or `inactive` | Never to `blocked`, and never out of it. |
| `PATCH /api/v1/clients/<id>` | `clients:write` | contact details and preferences only | Not notes, passport details, birth dates, VIP status or consent. |
| `POST /api/v1/quotes/<id>/status` | `quotes:write` | `status`: `expired` (from draft, sent or viewed) or `rejected` (from sent or viewed) | A quote becomes *sent* only by sending it, and *accepted* only by the customer or a person. |
| `POST /api/v1/bookings/<booking>/services/<service>/transition` | `operations:write` | `to` (e.g. `requested`, `accepted`, `done`, `cancelled`), `note` | The app's own rules decide which moves are allowed (`409 conflict` otherwise). The supplier cost follows as it does for people. |
| `POST /api/v1/bookings/<id>/payments` | `payments:write` | `amount` (in the booking's currency), `payment_type` (`deposit`, `installment`, `balance`, `full_payment`, `refund`, `penalty`), `payment_method`, `payment_date`, `reference`, `notes` | Recorded by the same function the app uses. The booking's paid, balance and status update. Overpaying is refused (`409`). |

## Events

Webhooks (Settings › Webhooks) push events to you. `GET /api/v1/events` is the same events, pulled, for catching up after downtime or for agents that can't take webhooks:

```
GET /api/v1/events?after=0&types=quote.accepted,booking.confirmed&limit=100
→ { "data": [ <event>, … ], "next_after": "1842", "has_more": false }
```

Each `<event>` is byte-for-byte the webhook body (`id`, `type`, `schema_version`, `company_id`, `occurred_at`, `sequence`, `data`). Keep the last `next_after` and pass it next time. Ids are global, so you'll see gaps. That's expected. Events are kept for 30 days.

A company's events are recorded only while it has a webhook endpoint **or** a live agent token with `events:read`. Events from before that aren't there.

## The typical loop

1. A webhook (or `/events`) says `quote.accepted` with `data.quote_id`.
2. `GET /api/v1/quotes/<quote_id>` with the agent's token for the current state.
3. Act on it, in your own system or back in Autoura: draft a reply for a person to send, add a note, or move the lead on. Use a fresh `Idempotency-Key` for each change, and reuse it when you retry that change.
