# Trip cash (money carried on a trip)

Owner, 2026-12-18: on each booking the guide holds cash, and sometimes the
hotel representative and the airport representative too, each their own
amount; the driver too when the company runs its own cars. Mostly Egyptian pounds, sometimes dollars. Receipts come as photos on
WhatsApp and on paper.

## What it does

1. **Plan:** for each booking, Autoura suggests how much cash each person
   needs. It reads the services paid on the spot (entrance tickets, tips,
   lunches, boats, water, porters) and gives each to the person who pays
   it: sights, meals and guide tips to the guide, hotel porters and hotel
   tips to the hotel representative, airport fees and porters to the
   airport representative, fuel, tolls and parking to the driver of the
   company's own car. You change any amount before handing it over.
2. **Hand over:** you record who received how much, in which currency, and
   when. Autoura makes a cash sheet listing what the money is for, day by day,
   to print or send on WhatsApp.
3. **Spend:** each payment is a line (what, amount, currency, photo of the
   receipt). The office enters it from a WhatsApp photo or a paper receipt,
   or the holder enters it on their own booking link.
4. **Settle:** after the trip, per person and per currency: given, spent, and
   what comes back (or what you owe them). You mark it settled and how
   (returned, kept for the next trip, paid to them).
5. **Costs:** every spending line becomes a cost of that trip, so the trip's
   profit and Reports › Finance show what was really spent. A line for a
   service already priced on the booking replaces its estimate, never adds
   to it.
6. **Watch:** a trip that ended and is not settled, or cash spent well above
   the plan, shows in Needs attention and on the booking.

## Choices for the owner (recommended first)

1. **Who can hold cash:** guide, hotel representative and airport
   representative; and the driver when the company runs its own car on that
   booking (fuel, tolls, parking). One amount each per booking.
2. **Suggested amounts:** Autoura suggests from the booking, you edit.
   (Or: you type every amount.)
3. **Currencies:** each person can hold Egyptian pounds and dollars side by
   side, settled separately, never converted into each other.
4. **Entering spending:** both the office and the holder (on their booking
   link). The holder's lines wait for the office to accept them.
5. **Receipts:** a photo is optional on each line; a line over an amount you
   set (say EGP 1,000) needs one.
6. **Leftover cash:** returned or kept for the person's next trip, recorded
   either way. A person who spent more than given is owed the difference.
7. **Trip costs:** each accepted spending line is a paid cost of the trip
   (paid in cash), linked to the priced service it pays for when there is one.

## Stages

- **A:** plan, hand over, spending entered by the office, settle, costs into
  the trip. On the booking page, with a "Trip cash" list across bookings.
- **B:** the holder enters spending with a receipt photo on their own link;
  the office accepts. *Built 2026-12-19 (migration 546, trip_cash_links):*
  `/cash/<token>`, one link per person per booking, stoppable; their lines
  wait (not counted) until accepted, then become trip costs; settling waits
  for every decision; waiting lines show in Needs attention.
- **C:** a receipt photo sent on WhatsApp is read by AI into a spending line
  for the office to accept. *Built 2026-12-19 (migration 547), choices as recommended:*
  automatic, for photos from the number saved on someone's cash, from the
  day before their trip to 3 days after it, on one trip only; one waiting
  payment for the total, the photo kept as its receipt; nothing when it is
  not a receipt, the total is unclear or the currency is not one they carry;
  no reply sent.

Nothing here sends money or messages by itself.
