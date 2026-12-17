# Approval queue: plan

**Status:** decided 2026-12-02 (all five decisions as recommended: quotes and supplier requests first; agent reply drafts shown in Approvals too; anyone allowed to do it may approve; the channel is the only edit; 7 days). Stage A built (migration 487, `/api/v1/intents`); stage B built (approve / reject / sent routes, no migration); stage C built (the Approvals page, sidebar count, bell and expiry on the events worker's tick, `intent.proposed` / `intent.decided`, migration 488). This is step 4 of the My Company spec, "action intents".

## In one line

An AI agent can **propose** an action that reaches a customer or supplier, such as "send this quote". The proposal waits in one queue. A person approves, edits or rejects it, and approving **runs exactly what is shown**, not something generated again.

## What already exists, and what this adds

| Piece | Today | After this |
|---|---|---|
| Agent reply drafts | `communication_drafts`. Reviewed in Copilot. WhatsApp sends on approve; email opens the reply box for a person. | Unchanged, and shown in the same queue too (decision 2). |
| Sending a quote | People only: `POST /api/quotes/[type]/[id]/send` (email + PDF) and `/send-whatsapp` (PDF link). The server writes the text. | An agent can propose sending a quote. A person approves it, and the **same send code** runs, counted against the approver's send limit. |
| Asking a supplier | People only: `/api/bookings/[id]/suppliers/[lineId]/request`. Email sends now; WhatsApp opens the person's own WhatsApp (`wa.me`). | An agent can propose a supplier request. On approval, email sends; WhatsApp gives the approver the ready `wa.me` link, as today. |
| Agents and "sent" | Never (D6). `lib/agents/writes.ts` says so. | Still never directly. The **person's** approval sends. D6 is answered by this queue, not by a send permission. |

## The table: `action_intents`

| Column | Meaning |
|---|---|
| `id`, `tenant_id` | |
| `agent_id`, `agent_name` | Who proposed (kept after the agent is removed, as with notes and quotes) |
| `kind` | `quote.send`, `supplier.request`; since migration 533 also `rate.request`, `rate.remind`, `rate.reply`, `supplier.message`, `supplier.cancel` (email only) |
| `target_key` | Which stay of which trip a `rate.request` is for, so one hotel can be asked for two stays at once |
| `target_table`, `target_id` | The quote, or the service line |
| `payload` jsonb | What will run, exactly: channel, recipient, `allow_incomplete`… |
| `preview` jsonb | What the approver sees: recipient, channel, quote number and total, the message text |
| `target_fingerprint` | The target's state when proposed (for a quote: `updated_at` and price; for a line: status). If it changed, approval is refused: "changed since the agent proposed it". |
| `reason` | The agent's one-line note to the approver (shown as the agent's words, never trusted) |
| `status` | `proposed` → `approved` → `executed` / `failed`; or `rejected`, `expired`, `cancelled` |
| `decided_by`, `decided_at`, `edited`, `edit_diff` | The approval record (decision 4: what may be edited) |
| `executed_at`, `result`, `error` | The outcome (message id, or the error) |
| `expires_at` | 7 days after proposing (decision 5) |

Writes go only through SQL functions or the API routes. An agent can insert a `proposed` row for its own company and nothing else: it can never approve, edit or execute one.

## How a proposal is checked (in code, never by the model)

1. **Permission:** the token holds the propose permission for this kind: `quotes:propose_send` or `suppliers:propose_request`.
2. **Target:** the quote or line exists in the company and is in a state that can be sent or requested (a `draft` or `sent` quote; a `pending` line). The recipient exists and hasn't bounced before.
3. **One at a time:** a second open proposal for the same target and kind is refused with the first one's id.
4. **Budget:** proposals count toward the agent's 300 writes an hour. There is also a cap of 50 open proposals per company, so a runaway agent can't flood the queue.
5. **Off switch:** the company's agents switch, a suspended agent, or a revoked token stops it, as today.

Text in a customer's or supplier's message can never change any of this. The check reads the permission, the target and the payload, never the agent's reasoning.

## Approving

- **Who:** anyone who could do it themselves today. A quote send needs `staff` (`manage` for B2B quotes); a supplier request needs `manage` (decision 3). Rate requests, reminders and replies need `staff`, like **Ask for rates**; `supplier.message` and `supplier.cancel` need `manage`.
- **What runs:** the stored `payload`, through the **existing send code**, refactored from the two routes into `lib/` functions so the route and the queue share one path. The approver's send limits apply (`sendGuard`). The approver is the sender of record; the agent is named as the proposer.
- **Checked again on approval:** the fingerprint, bounced addresses, completeness (a quote with gaps needs "send anyway", as today), and that the person may do it.
- **Claimed before sending:** `proposed` → `approved` in one update, so a double click can't send twice (the pattern Copilot's WhatsApp send already uses).
- **Failure:** `failed`, with the error shown. A failed proposal is finished; the agent proposes again if it's still wanted. A quote with unpriced services is refused *before* it's claimed, so the person can approve it again with "send anyway".
- **WhatsApp to a supplier** goes from the person's own phone, as the Ask button does: approving returns the chat ready to send (`approved`), and **Mark sent** finishes it (`executed`) and moves the line to Requested.
- **Preview:** `PUT /api/approvals/<id>/approve` returns the email as it would go and sends nothing. `PUT`/`POST /api/approvals/approve-all` `{task_id, ids}` previews and sends one task's rate requests and reminders together. The approver may edit the words of `rate.reply` and `supplier.message` (`{message}`), recorded in `edit_diff`.
- **Routes (people):** `POST /api/approvals/<id>/approve` `{channel?, allow_incomplete?, note?}`, `POST /api/approvals/<id>/reject` `{note?}`, `POST /api/approvals/<id>/sent`. The code is `lib/approvals/decide.ts`; the send code it shares with the buttons is `lib/quotes/send-quote.ts` and `lib/bookings/supplier-request.ts`.

## The screen

- **Location:** **Approvals**, in the sidebar next to Copilot, with a count of what's waiting.
- **List:** newest first. Each row shows the agent's name, what it wants to do, the preview, the agent's reason and how long ago it was proposed.
- **Actions:** **Approve**, **Edit then approve** (decision 4), **Reject** (with an optional reason the agent can read back).
- **History tab:** what was approved, edited, rejected or failed, by whom, and when. This is the evidence step 7 (recommendations) needs.
- **Bell:** one team notification when a proposal arrives, updated rather than repeated (`notifyTeam` with a per-kind dedupe key). It clears when the queue is empty.

## The agent's side

- `POST /api/v1/intents` with `{kind, target_id, channel, reason?}` (the recipient is always the one on file; an agent can't name one), and an `Idempotency-Key` like every write. The answer is `201 {id, status:'proposed', preview}`.
- `GET /api/v1/intents?status=` and `/intents/<id>`: the agent's own proposals and how each was decided.
- `POST /api/v1/intents/<id>/cancel`: the agent withdraws its own open proposal.
- **Events:** `intent.proposed` and `intent.decided` join the catalogue (no text in the payload).

## Not in this step

- **The `execute` tier** (an agent acting without a person, within limits). The spec puts this after step 7, once the approval history shows it's safe.
- **Per-agent amount caps and template allow-lists.** These come with `execute`.
- **Proposals for payments, refunds, cancelling a booking, or a free-text message to a new contact.**
- **A second approver when the owner is away.** The queue waits; anyone allowed can approve.

## Build order

| Stage | Work | Size |
|---|---|---|
| A | Migration: `action_intents`, row security, SQL functions to propose / claim / finish; the two propose permissions; the agent API; tests | ~2 days |
| B | Refactor quote send (email and WhatsApp) and supplier request into shared `lib/` functions; the approve, edit and reject routes; re-checks on approval; tests | ~2 days |
| C | Approvals screen, sidebar count, bell, history; the two events; docs and site | ~2 days |

Each stage is its own PR, with a migration applied only on your OK.

## Decisions for you

1. **Which actions first?** Recommended: quote sending (email and WhatsApp) and supplier requests.
2. **Copilot reply drafts:** keep them only in Copilot, or show the agents' drafts in Approvals too? Recommended: show them in both, with one set of buttons, so there's one place to look.
3. **Who may approve:** anyone who could do it themselves (recommended), or managers and up only?
4. **Editing:** what may the approver change before approving? Today a quote's email or WhatsApp text and a supplier request's text are written by the app, the same for everyone, and people can't change them either. Recommended for the first release: the approver may switch the **channel** (email or WhatsApp) only, never the recipient. To change anything else, reject the proposal and send it yourself. Custom text can come later, for people and agents alike.
5. **How long a proposal waits:** 7 days, then it expires (recommended).
