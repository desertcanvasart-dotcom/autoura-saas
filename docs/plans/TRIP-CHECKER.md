# Trip checker: find what will go wrong before the trip does

Status (2026-12-17): stage A built, with the recommended decisions of section 4. It needed no database change: "Not needed" is the dashboard's own dismissal (migration 397), shared by both screens. The time and pickup check covers cars only. Stage B built (migration 536): flights in their own table, one row per direction, and a small record of what each morning already told. Stage C built (migration 537): one seat per company gets a task for each trip with a supplier or traveller to write to, kept up to date and closed by the morning job. Its holder, an agent or a person, works it. Declined suppliers, double bookings, passports and traveller needs stay with people.

## 1. In short

Every booked trip gets one list of checks, from the day it is booked until it ends. Each check is either fine, not due yet, or a problem with a link to the screen that fixes it. The office sees what needs doing today; an AI agent can then do the chasing, through Approvals and Copilot as now.

**The checks are fixed rules, not AI.** A passport date is before the limit or it is not. AI is used only for the second half: writing to the supplier or the traveller.

## 2. What exists, and what it misses

| Exists | Where |
|---|---|
| Unpaid balance, traveller details, no guide, waiting extras and change requests | Dashboard, Needs attention (`lib/dashboard/attention.ts`) |
| Missing guides and vehicles by day, stale hotels, sailing days, low margin | The itinerary (`lib/itineraries/attention.ts`) |
| Each service's state with its supplier | The booking's Suppliers tab (`lib/bookings/service-coverage.ts`) |
| A bell to send tomorrow's details to the client | Daily job `client-day-reminders` |

Gaps found in the code:

1. **A booking with no travellers entered raises nothing.** The details check counts only travellers already on the list, so an empty list looks fine.
2. Passport expiry is collected and never compared with the trip dates.
3. Services no supplier has been asked about do not reach the dashboard.
4. A service with no time or pickup place does not either.
5. Arrival and departure flights have no place on a booking.
6. The dashboard looks 45 days ahead and stops when the trip starts.
7. The "no guide" check reads only the itinerary's single guide field, so a guide assigned under Operations or Suppliers may still be reported missing (to confirm with a test first).
8. The lists are separate and nobody is told when something becomes late.

## 3. The checks

Days are before the start of the trip. "Late" is red.

| Check | Shows from | Late from |
|---|---|---|
| Travellers entered: as many as the booking says | 60 | 30 |
| Passport number and birth date | 60 | 21 |
| Passport valid 6 months after the trip ends | as soon as the date is known | at once |
| Arrival and departure flight, with times | 30 | 7 |
| Balance unpaid | 14 before its deadline | the deadline |
| Hotel or cruise not asked yet | at once, when confirmed | 60 |
| Hotel or cruise not confirmed | 60 | 30 |
| Guide or car not asked yet | 30 | 14 |
| Guide or car not confirmed | 14 | 5 |
| Supplier declined or never replied | at once | at once |
| Service with no time or pickup place | 7 | 3 |
| Guide or driver on two trips the same day | at once | 14 |
| Traveller needs (diet, mobility, medical) not passed to suppliers | 30 | 7 |

Trips booked late start with the checks already due; a check never asks for something that cannot apply (no flight for a traveller already in Egypt: "Not needed" on each row, with who said so). During the trip, tomorrow's services are still checked.

## 4. Decisions

| # | Question | Recommended |
|---|---|---|
| 1 | Which trips? | Confirmed ones; a trip still waiting for its deposit only shows the deposit |
| 2 | The timings above | As in the table, changeable per company later |
| 3 | Where? | A "Trip check" card on the booking, and the dashboard's Needs attention, grouped by trip |
| 4 | Telling people | One bell each morning, only when something became late or new; never one per problem |
| 5 | Who is told? | The trip's person, else managers |
| 6 | What may the agent do? | Propose supplier requests and reminders (Approvals), and draft messages to the traveller (Copilot). Nothing is sent by itself |
| 7 | Flights | The traveller fills them in on their trip page, or the office on the booking |

## 5. Stages

| Stage | What | Database |
|---|---|---|
| A: the checks | Rules and tests; the card on the booking; the dashboard reads the same rules; gaps 1 to 4, 6 and 7 | "Not needed" marks |
| B: flights and the morning bell | Flight fields on the booking and trip page; the daily bell | Flight fields |
| C: the agent | A problem the agent can work becomes part of one task per trip, for the seat you choose; it proposes and drafts, then closes the task when the checks are fine | Link from task to trip check |

Stage A is useful without any agent. C uses the runs, seats and Approvals that already exist.

## 6. Risks

- **Too many warnings are ignored.** Hence the timings, one bell a day, and "Not needed".
- **Two lists that disagree.** The dashboard and the card use the same rules; the old ones are replaced, not copied.
- **Passport details are private.** Only the result ("expires too soon") appears outside the traveller's own record, and the agent never sees the number.
