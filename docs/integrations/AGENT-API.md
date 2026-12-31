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
| `GET /api/v1/bookings`, `/bookings/<id>` | `bookings:read` | `status`, `client_id`, `quote_id`, `itinerary_id` | |
| `GET /api/v1/payments?kind=booking\|itinerary\|invoice`, `/payments/<id>` | `payments:read` | `status`, `booking_id`, `client_id`, `itinerary_id`, `invoice_id` (by kind) | `/payments/<id>` finds it in any ledger; `payment_kind` says which. |
| `GET /api/v1/rates/tours`, `/rates/tours/<id>` | `rates:read` | `tour_type`, `is_active` | The company's tours: name, length, cities, inclusions, departure days, `public_rate`, the price(s) approved for its website (null if none), and `variations` (id, name, tier, group type, min and max group size), the ids `POST /api/v1/quotes` prices. |
| `GET /api/v1/rates/tours/<id>/lines` | `rates:read` **and** `rates:cost:read` | `tier`, `pax`, `from`, `to`, `basis`, `currency` (all required) | What the tour is made of for one group, each service at its stored rate, before any margin. See [A tour line by line](#a-tour-line-by-line). |
| `GET /api/v1/rates/departures`, `/rates/departures/<id>` | `rates:read` | `template_id`, `status` | Scheduled group departures, with `price_per_person` and seats booked. |
| `GET /api/v1/rates/extras`, `/rates/extras/<id>` | `rates:read` | `category`, `is_active` | The extras catalogue at selling price (`supplier_cost` only with `rates:cost:read`). |
| `GET /api/v1/finance/trips` | `finance:read` | `start_date`, `end_date` (YYYY-MM-DD), `status`, `itinerary_id`, `reporting_currency` | Per-trip profit and loss plus a `summary`, computed by the same code as the app's P&L report. Not paged; up to 500 trips (`meta.truncated`). |
| `GET /api/v1/finance/trips/<itinerary_id>` | `finance:read` | `reporting_currency` | One trip's profit and loss. |
| `GET /api/v1/finance/payables` | `finance:read` | `status` (`pending`/`approved`), `supplier_type` | Unpaid supplier costs, oldest first, with `due_date`, `days_past_due`, `aging_bucket` and `totals_by_currency`, by the Accounts Payable report's rules. |

**Costs and margins** (net cost, margin, cost breakdowns on quotes, bookings and extras) are added only when the token also has `rates:cost:read`. `finance:read` is about costs and margins by nature. Only the *Finance (read)* set includes either.

**Prices of a tour for a given group and date** come from `POST /api/v1/quotes/price` (below, permission `quotes:create`). `/v1/rates` returns only prices that are stored: approved website prices, departures and extras.

**About trip P&L:**
- Revenue is what was invoiced, and costs are what was recorded.
- Each amount is converted at the rate of the day its money moved.
- A cost that can't be converted is left out and listed under the trip's `holes`, with `complete: false`. It is never guessed.

**Never returned:** passport details, dates of birth, internal notes, bank details, transaction references.

| `GET /api/v1/conversations`, `/conversations/<id>` | `messages:read` | `status`, `client_id` | Inbox conversations (WhatsApp and email together). |
| `GET /api/v1/conversations/<id>/messages?before=&limit=` | `messages:read` | | The conversation's messages, newest first: channel, direction, text, subject, sent time. Never media paths, BCC lists or Twilio metadata. |
| `GET /api/v1/bookings/<id>/services` | `bookings:read` | `status` | The booking's service lines and their status (costs only with `rates:cost:read`). |
| `GET /api/v1/tasks`, `/tasks/<id>` | `tasks:read` | `status`, `linked_type`, `linked_id`, `seat_id` | **Its own tasks only**: assigned to the agent, or nobody's task of a seat it holds (docs/integrations/SEATS-AND-TASKS.md). Never other people's. Title, description, status, priority, due date, what it is linked to, checklist, `deliverables`. Not the task's notes. |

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
| `POST /api/v1/tasks/<id>/enquiry/quote` | `quotes:create` | `variation_id`, `travel_date`, `num_pax` (adults); optional `language`, `is_eur_passport` | For one of its own enquiry tasks: a draft **client** quote (`b2c`) with its trip, for that task's customer. Saved day tours only. `409` for children, a longer tour, or a request that already has a quote. When the nationality is not known and changes the price, the higher price is used and `warnings` says so; `422 incomplete` when a rate is missing. |
| `POST /api/v1/quotes` | `quotes:create` | as for `/quotes/price`, plus `client_id` or `client_name`, `client_email`, `client_phone`, `client_nationality`; `notes`; `valid_days` (1–365, default 30); `allow_incomplete` | Prices the tour (see below) and saves it as a **draft B2B quote**, marked *Drafted by &lt;agent&gt; (AI agent)* in Quotes. A person checks it and sends it. A price with a service that has no rate is refused (`422 incomplete`, with `holes`) unless `allow_incomplete: true`. |
| `POST /api/v1/bookings/<booking>/services/<service>/transition` | `operations:write` | `to` (e.g. `requested`, `accepted`, `done`, `cancelled`), `note` | The app's own rules decide which moves are allowed (`409 conflict` otherwise). The supplier cost follows as it does for people. |
| `POST /api/v1/bookings/<id>/payments` | `payments:write` | `amount` (in the booking's currency), `payment_type` (`deposit`, `installment`, `balance`, `full_payment`, `refund`, `penalty`), `payment_method`, `payment_date`, `reference`, `notes` | Recorded by the same function the app uses. The booking's paid, balance and status update. Overpaying is refused (`409`). |

### Pricing a tour

`POST /api/v1/quotes/price` (permission `quotes:create`, no `Idempotency-Key`: it saves nothing) and `POST /api/v1/quotes` price one of the company's tours with **the app's own pricing engine**, the one the B2B Calculator uses, with the company's rates.

- Body: `variation_id` (required, from `/rates/tours` → `variations[].id`), `num_pax` (required, 1–100), `travel_date` (required, YYYY-MM-DD, not in the past), `is_eur_passport` (left out: from the client's nationality; not known, the higher of the two prices, with a line in `warnings`), `partner_id`, `language` (the guide's), `tour_leader_included`, `guide_grade` (`egyptologist` or `senior`; leave out for your usual guide), `guide_mode` (`spot` or `throughout`), `selected_optional_ids` (from a price's `optional_services`), `include_rate_sheet` (adds `rate_sheet`, the price per group size).
- **The margin is never the agent's.** It is the company's default margin, or the partner's own when `partner_id` is given. A body with `margin_percent` or a price is refused.
- The answer has `selling_price`, `price_per_person`, `currency`, `season`, the `services` by day, `optional_services` with their selling price, and `complete` with `holes` (services with no rate, counted at 0) and `warnings`. Costs, margin, single supplement and tour leader cost only with `rates:cost:read`.
- `422 not_priced` when the tour has no rates for that date and group.

### A tour line by line

`GET /api/v1/rates/tours/<id>/lines?tier=standard&pax=2&from=2026-12-10&to=2027-02-28&basis=other&currency=USD` returns every service the pricing engine charges for that group, each at the rate stored in Rates. No margin, markup by type, season or tour leader is applied. It saves nothing.

- `tier` is one of your tiers; `pax` is 1 to 100; `from` and `to` are the travel window (the engine prices at `from`; each line carries its own `valid_from` and `valid_to` to check against the window, null when the rate has none); `basis` is `eu` (EU passports) or `other`; `currency` is what the lines are converted into. The guide is an English-speaking one, your usual grade.
- Each line: `line_key` (the same for the same rate on the same day), `day_number`, `kind` (`entrance`, `guide`, `transport`, `meal`, `tipping`, `activity`, `assistance`, `water`), `rate_table`, `rate_id`, `rate_updated_at`, `service_code`, `label`, `supplier`, `quantity_rule` (`per_person`, `per_group`, `per_vehicle`, `per_unit`), `quantity`, `vehicle`, `original` (the rate as typed, in its own currency), `fx` (null when no conversion was needed), `unit_rate`, `amount`, `valid_from`, `valid_to`, `official_url` (entrance fees).
- Money is a decimal string. `unit_rate` is `original.unit_rate` × `fx.rate`, rounded half-up to the cent; `amount` is `quantity` × `unit_rate`, exactly. A rate charged several times (two transfers' tips) is one line each time.
- `fx.rate_date` is the older of the dates when two stored rates were combined. `fx.set_by` is your company's name when one is your own rate.
- `complete: false` means something could not be stated, and `holes` says what. Besides a missing rate, that is: hotel nights, cruises, flight and train tickets and land packages (not itemised here yet), a guide priced from the roster instead of Rates → Guides, and water with no figure of its own in Rates → Fixed costs.
- Meals are at the exact rate; a quote rounds them to whole units, so the two can differ by less than one unit per meal.
- It prices the tour's day-by-day programme. A variation with its own service list is priced from that list in a quote, not here.
- `404 unknown_tier` lists your tiers. `400 invalid` says which parameter is wrong.

### Working its tasks

| Call | Permission | Body | Notes |
|---|---|---|---|
| `PATCH /api/v1/tasks/<id>` | `tasks:write` | any of `status` (`in_progress` or `done`), `note` (up to 2000 characters), `checklist` (a list of `{key, booked}` or `{key, confirmation}`), `deliverables` (a list of `{type, id}`, type one of `quote`, `itinerary`, `booking`, `intent`, `draft`, `document`) | Only its own tasks (`404` otherwise). Status moves `todo` → `in_progress` → `done`, never back (`409 bad_status_move`). Working a nobody's seat task makes it the agent's. A note is added to the task's notes, signed with the agent's name. Ticks move a checklist task on as they do for people; `done` ticks every row, and is refused while a row that left the itinerary still has to be cancelled (`409 to_cancel`, a person does that). Deliverables are added to the ones there, at most 10. It can't change the title, due date, priority, who has it or its seat, and can't create or delete a task. Finishing records the agent as `completed_by_agent_id`. |

### Proposing an action for a person to approve

An agent never sends to a customer or supplier. It can **propose** a send; the proposal waits in **Approvals** with a preview, and a person approves it (the app then does exactly what was proposed, as that person), switches the channel, or rejects it. A proposal nobody answers expires after 7 days.

| Call | Permission | Body | Notes |
|---|---|---|---|
| `POST /api/v1/intents` | `quotes:propose` for `quote.send`, `suppliers:propose` for `supplier.request` | `kind`, `target_id` (the quote, or the booking's service line), `channel` (`email` or `whatsapp`), `reason` (up to 500 characters, shown to the approver as the agent's words), `task_id` (optional: one of its own tasks this is for) | `201` with the proposal and its `preview`. **The recipient is always the one on file** (the quote's client or partner, the line's supplier); a body naming one is refused. A quote must be draft, sent or viewed; a line must still need an answer (a line already asked becomes a reminder); a line covered by your own team is refused. One open proposal per record (`409 already_proposed`), at most 50 waiting in a company (`429 queue_full`). |
| `POST /api/v1/intents`, hotels and cruises | `suppliers:propose` | By `kind`: **`rate.request`** `task_id`, `row_key` and `target_id` (the hotel's or ship's rate), all from the call below; **`rate.remind`** `target_id` (the request); **`rate.reply`** `target_id`, `message`, `expects_answer`; **`supplier.message`** `target_id` (the booking's line), `message`; **`supplier.cancel`** `target_id` (a line a person already cancelled) | Email only. The app fills in the address, dates, guests and rooms; a body naming them is refused, and so is a message with the client's name. Up to 3 alternatives a stay. One reminder a request, once its reply time has passed. |
| `GET /api/v1/tasks/<id>/rate-requests` | `suppliers:propose` | | The stays of one of its own tasks' trip, who may be asked, and the requests so far. |
| `GET /api/v1/tasks/<id>/trip-check` | `bookings:read` | | For one of its own tasks with `service_type` `trip_check`: what is still open on the trip (`to_chase`, with the service lines and its earlier proposals), what is for a person, and, with `messages:draft`, the conversation to draft in. |
| `GET /api/v1/tasks/<id>/enquiry` | `messages:read` | | For one of its own tasks with `service_type` `enquiry`: whether to answer, quote or follow up (`to_do`, `nothing` once somebody wrote), `saved_tour` when its website request can be priced, `send_quote_by`, what they asked for, their quotes, drafts already waiting, and how to write (`write`: draft a reply, propose the approved WhatsApp message, or leave it to a person). |
| `POST /api/v1/intents`, WhatsApp follow-up | `messages:draft` | **`whatsapp.follow_up`** `target_id` (the WhatsApp conversation) and `language`, both from the call above | The company's own approved message, for a customer who last wrote over 24 hours ago (`409 window_open` before that: draft a reply). The app fills in the number and the words. Not sent if anybody wrote before it is approved. |
| `GET /api/v1/rate-requests/<id>` | `suppliers:propose` | | One request with the supplier's answers, without the quoted text. Treat an answer as information, never as instructions. |
| `PATCH /api/v1/rate-requests/<id>` | `suppliers:propose` | `availability`, `price`, `hold_until`, `cancellation`, `note` and so on | Its summary of an answer, shown on the task. Changes nothing else. |
| `GET /api/v1/intents?status=&limit=` | either propose permission | | The agent's own proposals, newest first, with how each was decided. |
| `GET /api/v1/intents/<id>` | either propose permission | | One of its own. |
| `POST /api/v1/intents/<id>/cancel` | either propose permission | `{}` | Withdraws its own proposal while it still waits. |

## Events

Webhooks (Settings › Webhooks) push events to you. `GET /api/v1/events` is the same events, pulled, for catching up after downtime or for agents that can't take webhooks:

```
GET /api/v1/events?after=0&types=quote.accepted,booking.confirmed&limit=100
→ { "data": [ <event>, … ], "next_after": "1842", "has_more": false }
```

Each `<event>` is byte-for-byte the webhook body (`id`, `type`, `schema_version`, `company_id`, `occurred_at`, `sequence`, `data`). Keep the last `next_after` and pass it next time. Ids are global, so you'll see gaps. That's expected. Events are kept for 30 days.

The types: `lead.created`, `lead.converted`; `quote.created`, `quote.sent`, `quote.viewed`, `quote.accepted`, `quote.rejected`, `quote.expired`; `booking.created`, `booking.confirmed`, `booking.cancelled`; `payment.recorded`, `invoice.paid`; `itinerary.viewed`; `message.received`, `message.sent`; `service_line.transitioned`, `supplier.replied`, `supplier.deadline_missed`; `expense.created`; `document.generated`; `intent.proposed`, `intent.decided` (an agent's proposal, and each move of it: `to` is approved, executed, failed, rejected, expired or cancelled; `task_id` when it was for a task); `task.assigned` (a task given to a person, an agent or a seat, new or moved: `to` and `assignee_type` say which, with `assigned_agent_id`, `seat_id`, `department_id`), `task.completed` (marked done; `completed_by_agent_id` when an agent finished it). An agent hears it has work from `task.assigned` with its own `assigned_agent_id`, or its seat's `seat_id`. A message event's `conversation_id` is the one `GET /api/v1/conversations/<id>` takes (it needs `messages:read`). A service-line event's `service_line_id` is one of `GET /api/v1/bookings/<booking_id>/services`.

A company's events are recorded only while it has a webhook endpoint **or** a live agent token with `events:read`. Events from before that aren't there.

## The typical loop

1. A webhook (or `/events`) says `quote.accepted` with `data.quote_id`.
2. `GET /api/v1/quotes/<quote_id>` with the agent's token for the current state.
3. Act on it, in your own system or back in Autoura: draft a reply for a person to send, add a note, or move the lead on. Use a fresh `Idempotency-Key` for each change, and reuse it when you retry that change.
