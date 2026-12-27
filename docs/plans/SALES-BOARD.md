# Sales board: every enquiry, from first message to finished trip

Status: **stages A, B and C live, 2026-12-07** (migrations 506 and 507); on for every company and new sign-ups since migration 509; review request live (migration 508); D not started. The owner asked for this after comparing an outside company's demo dashboard with Autoura, and accepted every recommendation in section 7 on 2026-12-07.

## 1. Why

Travel2Egypt's live records, read on 6–7 December 2026:

| | |
|---|---|
| New leads | About 30 a week; 165 people are still at the Lead stage |
| Client quotes in Autoura | 5, of which 4 are drafts |
| Bookings | 2, both waiting for a deposit |
| WhatsApp leads since 12 November | 41 of 63 have a reply recorded; typical first reply about 40 minutes |
| Website leads | 23 of 34 have a reply after the enquiry; typical first reply 3.5 hours |
| Why people did not book | Not recorded, except when a customer gives a reason on the quote page |

We can see enquiries arrive, but not what happens to them. Leads, quotes and bookings are on three pages, and nobody can close an enquiry with a reason.

"Typical" is the median of the enquiries that got a reply. Some unanswered WhatsApp messages may be spam, or were answered outside Autoura.

## 2. What exists and is reused

- **Leads page** (`/concierge-briefs`, `GET /api/leads`): people from email, WhatsApp, the website and the AI concierge.
- **Client stage** (`lib/client-stage.ts`): Lead becomes Customer at the first booking. It describes the *person*, so it stays as it is.
- **Quote status** (`b2c_quotes`): draft, sent, viewed, accepted, rejected, expired. The quote page already records views, acceptance, and "Not for me" with an optional reason (`quote_links.decline_reason`).
- **Booking status** (`bookings`): pending deposit, confirmed, paid in full, in progress, completed, cancelled.
- **Who is waiting** (`unified_conversations.awaiting_reply_since`): already used by the dashboard.
- **Website enquiry details** (`publish_enquiries`): dates, travellers, message, page and campaign tags.

## 3. The board

A new page, **Sales board**, first in the **Sell** menu. One card is one trip request.

| Column | A card is here when | Source |
|---|---|---|
| **New** | Nobody has replied yet | No outgoing message since the enquiry |
| **In conversation** | We replied; no quote sent | First outgoing message |
| **Quoted** | A quote was sent | Quote sent, viewed or accepted, or "Quoted by message" (below) |
| **Waiting for deposit** | A booking exists, deposit not received | Booking `pending_deposit` |
| **Confirmed** | Deposit or full payment received | Booking `confirmed` or `paid_full` |
| **Travelling** | The trip is running | Booking `in_progress`, or today is within the trip dates |
| **Completed** | The trip is over | Booking `completed`, or the end date has passed |

**Lost** and **Not an enquiry** are closed lists behind a filter, not columns.

**Cards move by themselves.** The column is worked out from the records each time, never stored, so the board cannot disagree with the quote or booking. There is no dragging between columns: dragging to "Confirmed" would claim a deposit nobody received. Staff have three actions:

1. **Quoted by message:** for a price sent by WhatsApp or email without an Autoura quote. Asks for the amount and currency. This matters because few quotes are recorded today.
2. **Lost:** asks for a reason (§4).
3. **Not an enquiry:** spam, suppliers, job seekers. Left out of every figure.

**On a card:** name, source, trip or tour asked for, dates, travellers, value when known, the person responsible, and how long they have waited. A quote the customer opened or accepted is marked. Waiting too long turns the card amber, then red.

**Opening a card** shows the enquiry, latest messages and quotes, with links to the conversation, client, quote and booking, plus **Reply** and **Quote this tour**. These open the existing screens; the board does not copy them.

**At the top:** number of cards and total value per column, in one reporting currency (`lib/fx-report`; amounts that cannot be converted are named, not added). Filters: source, person responsible, travel month and period. On a phone, one column at a time.

## 4. Lost reasons

Too expensive · No reply from the customer · Booked elsewhere · Dates not available · Not travelling now · We don't offer it · Other, with an optional note.

- Each company can edit its list, using the existing tenant vocabulary system.
- "Not for me" on the quote page does **not** close the card. It shows the customer's own words and suggests Lost, because a changed quote may still win.
- A customer who writes again after a lost request gets a new card; the lost one stays closed with its reason. (Changed by the owner on 2026-12-27, migration 556. Before that, the lost card reopened.) A new quote for them still reopens it.
- Nothing is marked Lost automatically. Cards with no activity for 21 days go into a **Gone quiet** filter, where several can be closed together.

## 5. How it is stored

New table `sales_cases`, one row per trip request, with the usual company isolation (RLS):

| Field | Purpose |
|---|---|
| `tenant_id`, `client_id` | Whose request |
| `opened_at`, `source`, `publish_enquiry_id`, `concierge_brief_id` | When and how it came in |
| `itinerary_id`, `booking_id` | The trip it became |
| `assigned_to` | Person responsible |
| `manual_quote_amount`, `manual_quote_currency`, `manual_quoted_at` | "Quoted by message" |
| `first_reply_at` | Kept once found, for reply times |
| `closed_as` (`lost` / `not_enquiry`), `closed_at`, `closed_by`, `lost_reason`, `lost_note` | Closing |

A second table, `sales_case_history`, records closing, reopening and reassignment.

**Why not use the client record?** A returning customer asks for a second trip. One status per person cannot show "completed in March" and "new request in October".

**Rules**
- A client has at most one case without a booking. A further message or form joins it.
- After a booking, ordinary messages belong to that trip. A new website form, a new concierge brief or staff pressing **New request** opens a new case.
- A new quote, itinerary or booking attaches to the client's open case. If there is none, one is created.
- Cases are opened in one shared function, called by every route a lead comes in by (website, email, WhatsApp, concierge, manual client, quote). A nightly check reports any lead without a case.
- Partner (B2B) quotes stay off the board at first.

The column rules are one pure function, `stageOf(case, quotes, booking, messages, today)`, with a test per row of the table in §3.

## 6. Stages

Each stage is its own PR and is useful alone.

### Stage A: link conversations to clients, and measure replies
**The fault:** email sync creates a conversation without looking up the client (`app/api/email/sync/route.ts`, the `unified_conversations` insert). The lead step then skips people who are already clients (`lib/email/create-leads.ts`). So a website lead's email conversation is never linked: 25 of 34 website leads are affected.

- Done in the database (two triggers), so every route that opens a conversation or files a client is covered.
- Link on creation, and when an existing conversation has no client. Match the email address ignoring capitals.
- When a lead is filed, link a conversation that already exists.
- Never replace a link that names a different client. Link only when exactly one client matches.
- Link the past ones: 31 Travel2Egypt conversations have exactly one matching client. Report the count for each company before changing anything.
- Add **first reply time** to Reports: typical time, share answered within 2 hours, and unanswered, by source and week. Website enquiries count from when the form was sent.

*Done when* a new website enquiry answered by email shows its conversation on the client, and the report matches a hand count of ten leads.

### Stage B: the board
- `sales_cases`, its history, the opening rules and `stageOf`.
- The page, card panel, filters, the three actions and the person responsible.
- Past leads: create cases for the last 60 days, plus anyone with a live quote or booking. Older leads stay on the Leads page. Otherwise the board opens full of old cards.
- The **Leads page stays** during this stage.

*Done when* one test enquiry goes from New to Waiting for deposit without anyone moving it, and a second is closed as Lost and reopened by a new message (since migration 556, a new message opens a new card). Test records are removed afterwards.

**As built** (where the plan left a choice):
- Cases open, join and reopen in the database (triggers in migration 507), so no route can be missed. A fault there only warns; `/api/cron/sales-cases-check` opens what is missing every night and reports the number.
- Every company gets cases. Those with `tenants.sales_board_enabled` see the board: everyone, since migration 509.
- Someone staff added themselves starts in **In conversation**, not New, until they write.
- A cancelled booking goes to its own closed list, **Booking cancelled**. It is not counted as Lost.
- "Not an enquiry" stays closed when they write again. A form, quote or booking reopens it.
- A case with a booking cannot be closed by hand: cancel the booking.
- Working hours are set on the board by an admin, in the company's time zone. Until set: every day, 09:00 to 18:00.
- To switch it off for one company: `UPDATE tenants SET sales_board_enabled = false WHERE id = …`.

### Stage C: lost reasons report and quiet cards
- Reports: reasons for lost enquiries, and how many cases pass from each column to the next.
- **Gone quiet** with closing in bulk.
- Dashboard: "N enquiries not answered" links to the board.
- Decide whether the Leads page is still needed.

**As built:**
- **Gone quiet** is a third view beside Board and Closed; the cards also stay in their columns. A message either way, a quote step, work on the itinerary, or somebody assigning or reopening the request starts the 21 days again.
- People still waiting for *our* answer are listed apart, and choosing "No reply from the customer" for them shows a warning. Closing checks again on the server, and leaves open anything that came back to life.
- The report (Reports > Analytics) counts requests by when they asked, and lost ones by when they were closed. It starts no earlier than the 60 days the board began with: of older requests only those with a live quote or booking are on it, which would flatter the figures.
- **Leads page: keep it for now (recommendation).** It still does what the board cannot: handling AI Concierge briefs (review status, promised reply time, archive, turning a brief into an itinerary), leads older than 60 days, and companies without the board. Once the brief's actions are on the card and every company has the board, remove it from the menu.

### Stage D: where bookings come from (after 1–2 months of use)
- Enquiries, quotes, bookings and revenue by source, page, language and country. Built from `sales_cases`.
- **Do now, alongside stage A:** the website records the first page visited and the referring site but does not send them. Add both to the website's message and to `publish_enquiries`, so history builds up. This needs a small PR in the website repo too.
- ChatGPT should be its own source: 6 of the 40 website enquiries so far came from it.
- Country is unknown for almost every client. Suggest it from the phone's country code, marked as a guess.

### Stage E: keeping the board clean (owner, 2026-12-08)

- From a card's menu, or for several ticked cards: assign, not an enquiry, lost, block (managers and admins; blocks the WhatsApp number and closes as spam).
- "Not an enquiry" says what it was: supplier, job seeker, spam, other (migration 515, kept in `lost_reason`).
- Undo within 10 minutes, for the person who closed it. It also removes the closing from the history.
- Search by name, phone, email or trip.
- No Delete (closing is the archive), no dragging, and closing never touches the conversation. Nothing closes by itself.

### Separate small job: review request after the trip
From two to thirty days after a trip ends, the dashboard's Needs attention offers "ask for a review". It opens the booking with the message ready in English, Spanish or Japanese. A person reads it, changes it if they like and sends the email. Nothing goes by itself, and each customer is asked once (`bookings.review_requested_at`, migration 508).

- **WhatsApp:** copy the message and send it from the inbox, which already handles the 24-hour rule and approved templates; then **Mark as asked**. A review template of its own can come later, if customers without an email address need it.
- **Not offered** for partner bookings and cancelled trips, or where the company has no review link (Settings → Customer pages).
- The old `whatsapp/send-thankyou` route, which nothing called and which marked the itinerary completed, is removed.

## 7. Decisions (owner, 2026-12-07: all as recommended)

| # | Question | Recommendation |
|---|---|---|
| 1 | Can staff drag cards between columns? | **No.** Cards follow the records; staff use the three actions |
| 2 | When is a waiting customer late? | **Amber after 2 hours, red after 8**, counted in working hours each company sets |
| 3 | Who sees the board? | **All staff see every card**; only managers and admins see total values |
| 4 | Is the list of lost reasons right? | **Start with §4** and edit after a month |
| 5 | How far back should it start? | **60 days**, plus live quotes and bookings |
| 6 | Which companies get it? | **Travel2Egypt first**, behind a switch, then everyone |

## 8. Not included

Ads, social media, trends, creators and newsletters. AI agents moving or closing cards. Partner (B2B) sales. Automatic messages to customers.

## 9. How this fits with Traveller Memory

`docs/traveller-memory/PLAN.md` (25 November, inspired by SayTrip, parked) is about *who the customer is*. This plan is about *where their request stands*. They stay separate, and share three things:

- **Linking conversations to clients:** stage A here covers most of that plan's phase 0. Still to add there: a list of unlinked conversations for staff to link by hand.
- **Quiet quotes and returning customers:** that plan's phase 2 prompts. The board finds both by rule, so build them here once.
- **The card panel:** Traveller Memory facts can later appear on the sales card.

Order: stages A and B here, then Traveller Memory phase 1.

## 10. Risks

- **The team keeps quoting outside Autoura.** The board would then stop at "In conversation". "Quoted by message" must take a few seconds, and its use should be checked after two weeks.
- **Spam fills New.** "Not an enquiry" is one click, and numbers already blocked never open a case.
- **Two people share an email address or phone.** Linking happens only on a single match; the rest stays for staff to link.
- **Speed.** The board reads messages, quotes and bookings together. Load open cases first, and completed and closed ones only when asked.
