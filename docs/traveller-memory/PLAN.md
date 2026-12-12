# Traveller Memory — plan

2026-11-25 · Status: **decisions D1–D7 settled by the owner on 2026-12-07, all as recommended. Nothing built; the start is not yet approved.** Suggested start: after about two weeks of sales board use, phase 1 only, for Travel2Egypt.

## What it is

A **Traveller Card** on each client: preferences, occasions, complaints and intents, assembled from what the client has said in the inbox, WhatsApp and the website concierge. Every fact links back to the message it came from. Staff see it on the client page and, later, inside the copilot. It suggests; it never sends anything by itself.

## What we already have (checked 2026-11-25)

- **Messages:** 1,432 in `unified_messages` since September (email 955, WhatsApp 477). Travel2Egypt holds 933; Sillage only 45.
- **Linking:** `unified_conversations.client_id` exists, but only 76 of 173 Travel2Egypt conversations are linked. Sillage 5 of 19; the other companies almost none.
- **Reusable pieces:** `client_preferences` (14 rows), `client_notes` (133), `client_followups`, `agent_memory` (3 rows, with a nightly cron endpoint), the copilot's conversation assembly (`lib/copilot-suggest.ts`), the Anthropic client with retries and timeouts, the Railway cron pattern, and `publish_enquiries` (website form: page, dates, party, message).
- **Sell and Operate** need no change for the first version.

## Decisions (owner, 2026-12-07: all as recommended)

| # | Question | Decision |
|---|---|---|
| D1 | Pilot company | Travel2Egypt (volume), not Sillage |
| D2 | Where facts are kept | New `card_fact` table, each fact with its source message; `client_preferences` stays as the summary staff already use |
| D3 | Sensitive facts | Only the diet and mobility needs a client states for the trip, marked sensitive. Never infer. Nothing about religion or other health matters |
| D4 | Staff confirmation | Facts start unconfirmed. Any staff member who can edit clients confirms or rejects. Only confirmed facts feed suggestions or reply drafts |
| D5 | Privacy | Privacy page names AI processing and Anthropic as processor; delete and export per client; on/off switch per company; facts deleted 24 months after the last contact with the client |
| D6 | Languages | English, Spanish, Japanese; the fact in English with the original quote. French when Sillage joins |
| D7 | Model and cost | Cheapest model that gets at least 9 in 10 facts right on real Travel2Egypt messages; alert per company, starting at $20 a month for Travel2Egypt, adjusted once the real cost is known |

**Before staff use it:** a privacy adviser should check the new privacy text and the 24-month limit (European customers, GDPR).

## Phases

**Phase 0 — Linking (mostly done by sales board stage A, migration 506, 2026-12-07; still to add: a list of unlinked conversations for staff to link by hand).** Without a client there is no card. Link WhatsApp numbers and email addresses to clients automatically, and show the unlinked conversations so staff can link them. Measure: share of Travel2Egypt conversations linked, before and after.

**Phase 1 — Read-only card (6–9 days).**
- Migration: `card_fact` (client, text, category, channel, source message, confidence, status unconfirmed/confirmed/rejected, extracted_at); per-company scoping like every table.
- Nightly job (Railway cron, same pattern as the others) extracts facts from new messages and from website enquiries.
- "Traveller" tab on the client page: facts with source links, confirm / reject, a visible "last updated" date, and a visible failure notice when the job could not run.
- Delete and export per client; privacy text.
- Tune on 100+ real Travel2Egypt messages before turning it on for staff. Pass mark: 9 in 10 shown facts correct (D7).

**Phase 2 — Prompts (1.5–2 weeks).**
- Rules, no AI: quote open and silent for N days; a returning client enquires again; an enquiry about a page they asked about before.
- AI: an occasion mentioned in passing (anniversary, birthday).
- Shown in the copilot as a suggestion next to a draft, with accept / dismiss; dismissals are kept to improve it.

**Phase 3 — Later.** Backfill older history; a demand report once volume justifies it (today ~130 messages a week across all companies is too thin); marketing feed; per-company switch for other tenants.

## Risks and how the plan answers them

| Risk | Answer |
|---|---|
| Few conversations linked to clients | Phase 0 comes first and is measured |
| Wrong fact on a client card | Source link and confidence on every fact; unconfirmed by default (D4); pass mark before launch |
| Job fails silently (as the concierge did 4 Oct–12 Nov) | "Last updated" on the card; failure alert; run log |
| Sensitive data, EU travellers | D3 and D5 settled before building |
| Instructions hidden in a customer message | Message text passed to the model as quoted data; output only ever shown to staff, never sent |
| Cross-company leakage | Company scoping on every new table; tests that prove it |
| Scope creep into a CRM rebuild | Read-only until Phase 2; nothing writes to rates, quotes or itineraries |

## Effort (estimate, with Claude building)

Phase 0 2–3 days · Phase 1 6–9 days · Phase 2 1.5–2 weeks. First staff-visible card in about 2–3 weeks elapsed. AI cost is small (a few dollars to process what exists, cents a week after); measured during Phase 1, not assumed.

## Out of scope

Automatic sends, writing to Sell/Operate, inferring sensitive traits, the demand report, and a public client-facing view of the card.

## Next step

When the owner approves the start: measure how many Travel2Egypt conversations are linked now, finish what is left of Phase 0, then Phase 1.
