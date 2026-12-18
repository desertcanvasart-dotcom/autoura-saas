# Rate requests for transport and guides

Status (2026-12-18): all 7 decisions settled by the owner as recommended; built (migration 542).

Follows `docs/plans/AGENT-RATE-REQUESTS.md`, which did hotels and Nile cruises (decision 2 there left "transport, guides and others later").

## 1. In short

On an itinerary's **Transport** task and **Guides** task, **Ask for rates** works the way it does for hotels:
- tick the transport companies and guides;
- check what is asked;
- send the emails, each with its `RQ-` reference so the reply is matched.

The AI agent can propose the same requests, and a person approves them in Approvals. Replies, the No-reply bell, Remind, and the agent's summary all work as they do for hotels.

## 2. What is different from hotels

| | Hotels and cruises | Transport | Guides |
|---|---|---|---|
| What one request covers | One stay | **All of that company's lines on the trip** (decision 1) | **All of that guide's days on the trip** |
| What is asked | Dates, guests, rooms, meal plan | For each line: date, route or programme ("Airport → hotel", "Luxor full day"), pick-up time if known, number of people, vehicle size | For each day: date, city, language, full or half day, the sites |
| Who is asked | The rate's own address | The route's transport supplier | The guide's address (guide record, then supplier) |
| Alternatives | Same city and tier | Other companies with a rate for the same route | Other guides with the same city and language |
| How people usually reach them | Email | Email, sometimes WhatsApp | **Mostly WhatsApp** (decision 3) |

## 3. Decisions

| # | Question | Recommended |
|---|---|---|
| 1 | One request per line, or one per supplier per trip? | **One per supplier per trip**, listing every line or day for them. A transport company doing 6 transfers gets one email, not 6 |
| 2 | Ask for price, availability, or both? | **Both.** For guides, availability on those days matters most |
| 3 | Guides and drivers with no email, only a phone | **Copy for WhatsApp**: the same text with the reference, sent by a person from their phone. The request is marked Sent, and the person marks it Answered and pastes the reply. Nothing is sent to WhatsApp automatically |
| 4 | Alternatives | **Yes, at most 3 per row**, only from your own rates: same route for transport, same city and language for guides |
| 5 | Can the agent do it too? | **Yes, by email only**, through Approvals, as for hotels. WhatsApp copies stay with people |
| 6 | Read a reply into rates | **Not now.** The rate sheet reader reads hotel and cruise prices only. The agent's summary shows the price, and a person updates the rate |
| 7 | The client's name | **Never in the message**, as for hotels |

## 4. Build

One stage, one PR, with a small migration (542):
- `rate_requests.kind` also accepts `transport` and `guide`;
- `rate_table` also accepts `transportation_rates` and `guide_rates`;
- `channel` (`email` or `whatsapp`);
- the starter templates "Transport: rate and availability request" and "Guide: availability and rate request", which each company can edit in Message templates.

Code:
- the rows from the itinerary's transport and guide lines, grouped per supplier;
- the email text;
- the dialog on both tasks;
- Copy for WhatsApp and "Mark answered";
- the agent's tool accepting the new kinds;
- the help page.

## 5. Risks

- **Lines without a supplier chosen:** listed greyed with "Choose a supplier", as hotels with no email are now.
- **Guides who are people, not companies:** their phone may be personal. Copy for WhatsApp leaves sending to a person.
