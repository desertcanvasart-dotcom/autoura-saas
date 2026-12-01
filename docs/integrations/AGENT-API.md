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

**Costs and margins** (net cost, margin, cost breakdowns on quotes and bookings) are added only when the token also has `rates:cost:read`. Only the *Finance (read)* set includes it.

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
