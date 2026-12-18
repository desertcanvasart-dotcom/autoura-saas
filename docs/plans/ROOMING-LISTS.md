# Rooming lists

Status (2026-12-18): all 8 decisions settled by the owner as recommended; built (migration 543). The lists sit on the Travellers tab under Rooms and again on the Suppliers tab, rather than on each hotel line.

## 1. In short

On a booking's **Travellers** tab, a new **Rooms** section puts the travellers into rooms (who sleeps with whom, and the room type). From that, each hotel and Nile cruise on the booking gets its own **rooming list**:
- its own check-in and check-out dates;
- the rooms, with each guest's name as on the passport;
- the guests' requests (meals, mobility, a cot).

The list can be printed, copied for WhatsApp, or emailed to the hotel or cruise from the booking's Suppliers tab. The app remembers when it was sent, and says when the rooms or names changed after that.

## 2. What is already there

| Piece | Today |
|---|---|
| **Travellers** on a booking (`booking_passengers`) | Name, title, date of birth, nationality, passport, adult/child/infant, lead traveller, meal preference, mobility, medical, special requests. The traveller portal lets guests fill their own details. |
| **Room fields** | `room_type` and `roommate_id` exist, but no screen uses them. A single roommate can't describe a triple or a family room. |
| **Hotel and cruise lines** on the booking (Suppliers tab) | Each has its supplier, dates and status, and supplier emails (request, voucher) go from there with a preview before sending. |
| **Statement / copy for WhatsApp / print** | The same pattern as the supplier statement. |

## 3. Decisions

| # | Question | Recommended |
|---|---|---|
| 1 | How rooms are recorded | **A room number per traveller on the booking** (room 1, 2, 3…), plus the room's type (double, twin, single, triple, family). One room plan for the whole trip; the old `roommate_id` is no longer used |
| 2 | One plan for the trip, or one per hotel? | **One plan for the trip**, printed per hotel or cruise with that hotel's own dates. Most trips keep the same rooms throughout; a change for one hotel can go in that list's note |
| 3 | A first suggestion | **Yes.** Autoura suggests rooms when there is no plan yet: couples sharing a last name together, the rest in pairs, one single when the number is odd, children with their parents. You change it before saving |
| 4 | Passport numbers in the list | **Off by default**, with a tick to include them, plus nationality and date of birth, for hotels that ask |
| 5 | How it reaches the hotel | **Print, Copy for WhatsApp, and Email** from the hotel's or cruise's line on the Suppliers tab, with a preview before sending (as supplier emails work now). The AI agent doesn't send rooming lists |
| 6 | Changes after sending | **The line remembers when the list was sent.** If a name or room changes later, it shows **Changed since sent** with **Send again** |
| 7 | Group departures (many bookings on one tour) | **Not now.** Bookings only. A departure's combined list can come later |
| 8 | Travellers without names yet | **Shown as "Guest 3 (name to come)"** so the list can go early. Sending is allowed, with a warning |

## 4. Build

One stage, one PR, with a small migration (543):
- `booking_passengers.room_no` (whole number) and `room_kind` (double, twin, single, triple, family), replacing the unused `room_type` / `roommate_id` on screen (the old columns stay);
- `booking_supplier_status.rooming_sent_at` and `rooming_sent_hash` (what was sent, to spot changes).

Code:
- the room suggestion and the list text, pure and tested;
- the Rooms section on Travellers;
- Rooming list on each hotel and cruise line (print, copy, email with a preview);
- Changed since sent;
- the help page.

## 5. Risks

- **Passport data leaving the company:** only when ticked, only to that hotel's address on file, and only after the preview.
- **Travellers added by the portal:** they land without a room. The Rooms section lists them as "Not in a room yet", and the list warns until they are placed.
