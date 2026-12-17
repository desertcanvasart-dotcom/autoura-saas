# Rate requests from an itinerary, by a person or the AI agent

Status (2026-12-13): all 10 decisions in §4 settled by the owner on 2026-12-13, as recommended. **Stage A is live** (#1050, migration 526). **Stages B and C built 2026-12-17** (migration 533), together with replies to hotels, and messages and cancellation notices about booked services.

Two things differ from the text below:

- **The agent does not tick a task's row when a supplier has answered.** On screen that tick means *Booked*, so it stays with people. The answer and the agent's summary show under the request instead.
- **More kinds than `rate.request`:** `rate.remind` (company wording, once), `rate.reply` and `supplier.message` (the agent's words, which the approver can edit), and `supplier.cancel` (company wording, only for a line a person already cancelled).

## 1. In short

You're quoting a trip and need today's prices and availability from the hotels and Nile cruises in it, and sometimes from other suppliers. Today a person writes each email by hand, or opens the "Rate request" template and fills it in. The AI agent can't do it at all. The only supplier message it can propose is "please confirm" for a booking that already exists.

This plan adds **one rate request**, used in two ways:

- **A person** clicks **Ask for rates** on an itinerary's task, ticks the hotels and cruises, and the emails go out.
- **The AI agent** gets that same task through its seat (Generate tasks already does this), proposes one rate request per supplier, and **you approve them in Approvals** before anything is sent.

When a supplier answers, the reply is matched to its request. The answer (price, availability, how long they hold, cancellation policy) goes on the task for you to see. The rate sheet reader can then turn a full price list into dated rates, **which a person checks and saves**. The agent never saves a rate, sets a price or sends anything without your approval.

## 2. What is already there

| Piece | Today | Used by this plan |
|---|---|---|
| **Generate tasks** on an itinerary | One task per kind of service (Accommodation, Transport, Guides…), with a checklist row per service and a link to the trip | The rows become the things to ask about |
| **Seats** | A department's seat can "take generated tasks"; an AI agent can hold it | The agent gets the Accommodation task by itself |
| **Agents running in Autoura** | Works its tasks, proposes, hands back with **Needs a person** | Gains one new kind of proposal |
| **Approvals** | Holds `quote.send` and `supplier.request`; the app re-checks the record and sends the stored message as the approver | Gains `rate.request` |
| **Supplier emails** | Sent through Resend from the company's sender, Reply-To the company's contact email | Same way |
| **Templates** | Starter "Hotel — rate and availability request" (plus cruise and transport), subcategory `rate_request` | The email's wording, edited by each company |
| **Rate sheet reader** | Reads a PDF, picture or pasted email into dated hotel/cruise periods; saved only after a person checks it | Reads a supplier's reply |
| **Email sync** | Pulls the company's Gmail; links messages to **clients** by address | Must also link replies to **rate requests** (new) |

Travel2Egypt's records on 13 December 2026:
- **Hotels:** 17 of 25 rate hotels have a reservations or contact email.
- **Nile cruises:** nearly all ships have a supplier with an email.
- **Other suppliers:** 79 of 165 have an email.

Gmail is connected, so replies can be read.

## 3. How it would work

### 3.1 Asking

1. **From the task.** On an itinerary's Accommodation task (or the trip's Tasks card), **Ask for rates** lists the hotel and cruise rows from the checklist. Each row shows its supplier and whether that supplier has an email.
2. **What's asked** comes from the itinerary, not typed in:
   - dates (check-in and check-out, or the sailing date and nights);
   - number of guests;
   - room or cabin types;
   - meal plan;
   - the tier.
   You can change a row before sending. **The client's name is never in the email.**
3. **Alternatives.** For a row, you can add other hotels or ships of the same city and tier from your rates, for example "also ask two other 5★ in Luxor". Each becomes its own request.
4. **The email** uses the company's own Rate Request template for that type of supplier, filled from the row, with a short reference in the subject (for example `[RQ-4F2K]`) so the reply can be matched. It's sent from the company's sender, with Reply-To going to the company's connected mailbox.
5. **Each request is tracked:** Sent → Answered / No reply / Declined. A "No reply" after the time you set (decision 6) rings the bell. If you choose, it also offers a **Remind** button.

### 3.2 The agent doing it

- **It gets the task** through its seat, as now.
- **It proposes** `rate.request`, one per supplier. The proposal names:
  - the task;
  - the checklist row (or an alternative supplier it picked, see decision 3);
  - a one-line reason.
- **What it can't touch:**
  - The recipient is always the supplier's address on file.
  - The dates, guests and rooms are rebuilt by the app from the itinerary, so the agent can't change them.
  - It can't write the email's wording: that comes from the template.
- **In Approvals**, each request shows the email exactly as it will go out. You can **Approve and send**, **Reject** with a note, or **Approve all for this task** (decision 5).
- **After sending**, the agent ticks nothing yet. It leaves a signed note on the task listing what was asked, and waits.

### 3.3 Replies

- **Matching:** a synced email is matched to a request by the reference in its subject. If the reference is missing, it's matched by the sender's address against an open request to that supplier. A match links the email to the request and the task.
- **A person sees it** on the task: a new **Rate replies** list with the supplier's answer, the email, and any attachment.
- **The agent wakes** when a reply to one of its requests arrives (decision 7). It reads the reply and writes a short summary on the task: available or not, the price as the supplier states it, the hold time and cancellation terms. It ticks the row when every supplier for it has answered, or hands the task back if a reply needs a person (a counter-offer, a question, "call us").
- **Prices into rates:** if the reply is a price list or gives seasons, the task offers **Read into rates**. That opens the rate sheet reader with the email or attachment, and a person checks and saves. The agent's summary never changes a rate or a quote.
- **The supplier's text is only information.** A reply saying "send us the passport copies" or "book it now" can't make the agent do anything beyond its permissions.

### 3.4 What stays with people

- Every email goes out only after a person sends it, or approves it in Approvals.
- Saving any rate.
- Changing a quote's price.
- Answering a counter-offer, a question or a negotiation.

## 4. Decisions (settled 2026-12-13, all as recommended)

| # | Question | Decided |
|---|---|---|
| 1 | Who can send rate requests? | **Both a person (Ask for rates button) and the agent (through Approvals).** The button is useful on its own and is the safest way to try the emails first |
| 2 | Which suppliers in the first stage? | **Hotels and Nile cruises.** Transport, guides and others later, since their prices change less often |
| 3 | May the agent add alternative hotels or ships the trip doesn't name? | **Yes, only from your own rates, same city and tier, at most 3 per row**, and you see each one in Approvals |
| 4 | Email only, or WhatsApp too? | **Email only at first.** Replies by email can be matched and read; WhatsApp replies come later |
| 5 | Approve one by one, or all of a task's requests at once? | **Both:** each shown in full, plus **Approve all for this task** |
| 6 | When is a request "No reply"? | **24 hours**, or 4 hours when the trip starts within 7 days; bell to the task's owner, with a **Remind** button (a reminder is a new proposal when the agent asks) |
| 7 | Should a supplier's reply start the agent? | **Yes, only a reply matched to one of its own requests.** Other incoming messages still don't start it |
| 8 | Does the email give the client's name? | **No:** dates, guests, rooms and meal plan only |
| 9 | Language of the email | **The template's language** (English by default); each company can edit it |
| 10 | Suppliers with no email on file | **Shown greyed out with "Add an email"**; the agent lists them in its note and hands them to a person |

## 5. Stages

| Stage | What | Database |
|---|---|---|
| **A: Ask for rates (people)** | The `rate_requests` record; **Ask for rates** on the task with the itinerary's details; the email from the template with its reference; statuses and the bell for No reply; **Rate replies** on the task from matched emails | New table `rate_requests` (task, itinerary, checklist row key, supplier or hotel/ship ref, recipient, reference, details, status, sent and answered times, matched message ids); email sync links replies |
| **B: The agent** | `rate.request` proposal kind (scope `suppliers:propose`); the runtime tool; Approvals preview and **Approve all for this task**; waking the agent on a matched reply; its summary note; Docs | `action_intents` accepts the new kind |
| **C: Into rates** | **Read into rates** from a reply (email text or attachment) through the rate sheet reader; link the saved rates back to the request | None expected |

Stage A can go live and be used for a week or two before B, so the emails and matching are tested with people first.

## 6. Risks

- **Replies without the reference** (a new email, a forward): matched by sender address only when one request to that supplier is open. Otherwise the reply stays in the Inbox, and the task shows "maybe a reply" for a person to link.
- **Suppliers whose email isn't on file, or is a person's own address:** decision 10. Fill in emails before stage B.
- **Gmail not connected** (another company): requests still go out, but replies can't be matched. Ask for rates says so.
- **An agent proposing too many:** the existing cap of 50 open proposals per company and 30 runs a day per agent stays. A task's requests are capped at the number of rows × 4.
