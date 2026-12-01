# Autoura agent API (`/api/v1`) — read-only, version 1

For the developers of a company's own AI agent ("My Company"). The design is in [`PLAN.md`](PLAN.md), Part B; this page is the reference.

## Getting a token

An owner or admin opens **Settings › AI agents**, adds an agent, and picks its permissions (or one of the ready-made sets). The token is shown **once**:

```
aut_agent_k3v9q2Xa_4mJ…(43 characters)
```

It expires after 90 days. Make a new one from the same screen before then (an agent may hold up to 3 live tokens, so you can rotate without a gap), then revoke the old one. A company may have up to 2 agents; they don't use the plan's people seats.

Every call is logged and shown on the agent's **Activity** list.

## Calling

```
GET https://getautoura.net/api/v1/quotes/<id>
Authorization: Bearer aut_agent_…
```

- Everything is scoped to the agent's own company. An id from another company answers `404`, exactly as a missing id does.
- Version 1 is **read-only**. Nothing here changes data.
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
3. Act on it in your own system. Writing back to Autoura (drafting a reply, moving a lead on) comes in version 2.
