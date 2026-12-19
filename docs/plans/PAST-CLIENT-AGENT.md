# Past-client agent: who to write to again for a new trip

Status (2026-12-18): all 10 choices settled by the owner as recommended. Stage A built (migration 544): Clients → Past clients, the upload, "Don't contact again". Stage B built (migration 545): the seat tick "Writes to past clients", 5 tasks a day, the agent drafts one email per client into Approvals (kind client.past_trip), a signed "stop these emails" link (/stop/<token>, the page's button changes it, not opening it). The email names no price: tours have no shown "from" price, and the engine needs dates and travellers. Stage C built 2026-12-19 (no migration): Reports › Analytics, "Past clients written to": answered within 30 days, asked for a trip, booked (up to 6 months), asked to stop, with the agent's emails apart.

## 1. What exists, and what is missing

| | Today | Missing |
|---|---|---|
| After the trip | The review request (Bookings, "Ask for a review") | Nothing |
| A year later | Nothing | **Somebody who remembers them and writes once, personally** |
| An enquiry lost because "not this year" | The card is closed with its reason | **Somebody who writes when the time comes** |
| Clients from before Autoura | Not in Autoura at all | **A way to bring them in** |

The last row matters most. On the live data (18 Dec) only a handful of trips booked in Autoura have finished, and some of those travellers have no email address. An agent that only reads trips booked in Autoura would have almost nobody to write to for a year. The travellers the companies already have, from before Autoura, are the real list.

## 2. How it works

The same way as the enquiry agent (`ENQUIRY-AGENT.md`):

- A seat is ticked **Writes to past clients**. Off until somebody ticks it. An agent or a person holds it.
- Once a day a job picks who is due (section 3), up to a daily limit, and opens one task for each.
- The agent reads what we know about them (their trip, the places, the guide, what they said in messages), picks something they have not done from the company's saved tours, and drafts **one personal email** into Approvals.
- **Nothing is sent without a person's approval.** The person can edit, approve, or close the task ("not this one").
- When they answer, the message lands in the Inbox as a new enquiry on the sales board, and the enquiry agent takes it from there.

## 3. Who is due

1. **Travellers, about a year on:** their last trip ended 11 months ago (the season they liked is coming again).
2. **Enquiries lost for timing:** closed as lost with a reason like "next year" or "dates", about 10 months after closing.
3. **Clients brought in from before Autoura:** by the last-trip date written in the file.

Each person: **at most once in 12 months**, and never a second message if they don't answer.

### Never

- Somebody who asked us to stop, unsubscribed, or is blocked on WhatsApp.
- Somebody with an open enquiry or a booking that is not finished (that is the enquiry agent or the trip check).
- Partners and travel agents (they are written to differently).
- A price that is not from the pricing engine, or a discount the company has not set up as a live promotion.

## 4. What is new

- **Don't contact again:** a tick on the client, and a link at the foot of each email that sets it. It is checked before every draft and again before sending.
- **Bring in past clients:** a CSV upload on Clients: name, email, phone, country, language, last trip date, and a few words on the trip. It matches people already in Autoura by email or phone, so nobody is duplicated. Nothing is sent to them on upload.
- **Past clients** list on Clients: who is due and when, so a person can do it by hand without the agent.

## 5. Stages

**A. The list, by hand.** "Don't contact again", the CSV upload, and the "Past clients" list. No AI. Useful alone: a person can write to them. One migration.

**B. The agent.** The seat setting, the daily job, what the agent reads (`GET /api/v1/tasks/<id>/past-client`), and the email draft in Approvals.

**C. Results.** In Reports: written to, answered, enquired, booked.

## 6. Choices for the owner

| # | Question | Recommendation |
|---|---|---|
| 1 | When to write to a traveller? | **11 months after their trip ended.** Once; nothing more if they don't answer |
| 2 | Lost enquiries too? | **Yes, those lost for timing**, 10 months after closing. Not those lost on price or to a competitor |
| 3 | How often per person? | **At most once in 12 months** |
| 4 | Email or WhatsApp? | **Email only.** WhatsApp needs a separate Meta-approved marketing template, is paid per message, and complaints there can harm the number. Maybe later |
| 5 | Consent | **Past travellers and enquirers may get one personal email** about a similar trip, with a "don't write again" link in it. The "marketing consent" tick is not needed for that (it is for newsletters). Clients from the CSV only if the company already wrote to them before |
| 6 | Bring in old clients? | **Yes, a CSV upload in stage A**, matched by email or phone |
| 7 | How many a day? | **5**, oldest due first |
| 8 | What may the email offer? | **A saved tour they have not done**, its price from the engine. **A discount only if a promotion is live** in the company's Promotions |
| 9 | Same agent as enquiries? | **Yes, the enquiry agent's seat gets the new tick.** It already reads messages, clients and tours, and companies may have only 2 agents |
| 10 | May it send by itself? | **No.** Every email waits for approval |

## 7. Risks

- **Spam complaints** hurt the company's email sender. One email a year, personal, with a way out; the daily limit keeps it slow.
- **A traveller who had a bad trip.** The agent reads the trip's notes and messages; a complaint, a refund or a bad review sends the task to a person without a draft.
- **Wrong language.** The email is written in the client's language when we know it, otherwise English.
- **Old file data** may be wrong (dead addresses). A bounced address is marked and skipped next time.
- **AI cost:** at most the daily limit of drafts a day, inside the company's monthly allowance.
