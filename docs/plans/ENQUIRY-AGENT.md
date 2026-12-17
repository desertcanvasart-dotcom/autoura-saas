# Enquiry agent: no request forgotten after the first reply

Status: **stage A built 2026-12-17 (migration 538)**, with the recommended choices in section 5 (owner, 2026-12-17). **Stage B built 2026-12-17 (migration 539)**. **Stage C built 2026-12-17** (no migration).

## 1. What exists, and what is missing

| Step | Today | Missing |
|---|---|---|
| An enquiry arrives | Lead, sales board card and bell | Nothing |
| First reply | Copilot drafts it; a person edits and sends | Nothing. The agent must not write a second draft |
| The customer goes silent | "Gone quiet" lists the card after 21 days, for closing | **Somebody who writes again after a few days** |
| The customer waits for us | Amber, then red, on the board | **Somebody who picks it up when nobody does** |
| Price | A person builds the quote | **A draft quote when the request matches a saved tour** |

So the agent is not a second Copilot. It looks after a request between the first reply and the booking.

## 2. How it works

The same way as the trip check (`TRIP-CHECKER.md`, stage C):

- One seat per company is ticked **Follows up enquiries**. Off until somebody ticks it. An agent or a person holds it.
- A job opens one task for a request with something to do, keeps it up to date, and closes it when the customer answers, books, or the card is closed.
- The agent writes drafts (Copilot) and proposals (Approvals). **Nothing is sent without a person's approval.**
- It never moves, closes or assigns a card (`SALES-BOARD.md`, section 8).

### When a task opens

1. **They wait for us:** red on the board (8 working hours). If Copilot has an unused draft, the task points to it. Otherwise the agent drafts the reply.
2. **We wait for them:** no answer 3 days after our last message. One follow-up; a second 7 days after the first. Then it stops, and the card goes to Gone quiet as today.
3. **Ready to price** (stage B).

### Never

- A customer who said no, asked us to stop, is blocked, or is closed as Lost or Not an enquiry.
- A customer with a booking: that is the trip check.
- A discount, a promise that a date is free, or a price that is not from the pricing engine.

### WhatsApp's 24-hour rule

Three days later, WhatsApp refuses a free message. Only the approved follow-up template goes through (English, Spanish, Japanese). So:

- The customer has an email address: a personal email about their own request, as a Copilot draft.
- Only WhatsApp: the agent proposes the approved template, in the customer's language. This is a new kind of proposal in Approvals. When the customer answers, the window opens again.

### As built (stage A)

- `lib/enquiries/step.ts` decides, from the board's own facts; `/api/cron/enquiries` runs every 5 minutes with the mail alerts, so a task closes soon after somebody writes.
- "We wrote" counts WhatsApp messages that arrived, emails, and quotes and plans sent. Messages less than 20 hours apart are one time.
- An email conversation the customer never wrote in has nothing to reply to, so it goes to a person. So does WhatsApp without an approved template.
- The proposal is `whatsapp.follow_up`, with the **Draft replies** permission; any staff member may approve it. If the customer or a colleague writes before it is approved, nothing is sent.
- One task per customer. Customers who wait for us come first within the 10 a day.

### As built (stage B)

- `POST /api/v1/tasks/<id>/enquiry/quote` (`lib/agents/enquiry-quote.ts`): the agent gives the tour, the day and the number of adults. The customer comes from the task, the price from the engine. It saves the trip, its day and priced lines, and a draft client quote, in one transaction.
- **Day tours only.** A longer trip has hotels to choose, and children need the Quote Builder's prices. Those go to a person, and so do a missing rate and a second quote.
- When nobody said which passport the customer has, it is priced both ways and refused only if the price differs.
- A website request that names a saved day tour, one day and the adults opens a "Quote" task within 7 days. In other conversations the agent may quote while it answers or follows up.
- Sending is the existing `quote.send` proposal.

### As built (stage C)

- Reports > Analytics, **When customers go silent** (`lib/sales/follow-ups.ts`). Counted from the messages, whoever wrote them, so it also shows the time before the agent.
- A request counts once: the first time the customer did not answer for 3 days. Then: did we write again, did they answer within 14 days, did they book.
- "Quoted" was left out: a price often comes before the silence, so it says nothing about the follow-up.
- It compares, it does not prove: people write again to the likeliest customers. The report says so.

## 3. Stages

**A. Follow-up.** The seat setting, the job, the two timings, what the agent reads for a request (`GET /api/v1/tasks/<id>/enquiry`), and the template proposal. One migration.

**B. Draft quotes.** When dates, number of travellers and a saved tour are known, the agent prices it with the app's engine, saves a draft, and proposes sending it. If one is missing, it asks the customer for it in one message. Today an agent's draft is saved in the partner quote book; for a direct customer it must be a client quote, attached to the card. A trip with no matching tour goes to a person, with the dates, travellers and wishes written on the task.

**C. Results.** In Reports: follow-ups sent, answered, quoted and booked, against requests that got none.

A is useful alone.

## 4. Risks

- **Replies sent from a phone** are not in Autoura, so the customer may look unanswered. A person sees the conversation before approving. "Handled outside Autoura" on the task closes it until something new comes.
- **A last "thank you"** looks like a message waiting for us. The agent reads it and closes the task with a note.
- **Too many at once.** Only requests active in the last 21 days, newest first, and a daily limit.
- **AI cost.** A request is read only when a task opens or something changes. The company's monthly allowance still applies.

## 5. Choices for the owner

| # | Question | Recommendation |
|---|---|---|
| 1 | When to follow up? | **After 3 days, then 7 more. Never a third** |
| 2 | Old silent requests? | **Those active in the last 21 days.** Older ones stay in Gone quiet |
| 3 | How many new tasks a day? | **10**, newest first |
| 4 | Email or WhatsApp? | **The channel they wrote on.** If WhatsApp's 24 hours have passed: email when we have it, else the template |
| 5 | May it send by itself? | **No.** Every message waits for approval |
| 6 | May it price? | **Yes, in stage B, saved tours only**, as a draft for a person |
| 7 | Same agent as reservations? | **A separate one**: it needs messages, leads and quotes, not suppliers |
