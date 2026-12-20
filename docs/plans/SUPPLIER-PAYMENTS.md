# Supplier payments: what to pay, to whom, by when

Status: plan, waiting for the owner's choices (18 Dec 2026).

## The problem

A trip is sold weeks or months ahead. The hotels, cruises, guides, cars and restaurants on it are each paid on their own terms:
- a hotel wants the money before arrival;
- a Nile cruise wants a deposit when it confirms and the rest a month before sailing;
- a guide or driver is paid after the trip, or at the end of the month;
- a restaurant is paid on the day.

Today Autoura cannot answer "what do I have to pay this week?"

- Suppliers have a free-text `payment_terms` field that nobody has filled in. On T2E it is empty for all 169 suppliers.
- A supplier line on a booking (`booking_supplier_status`) has a quoted and a confirmed cost, but no due date and no "paid".
- Supplier bills → **Payables** lists only expenses that are still pending, aged by how old they are. An expense is created only when a line is confirmed, so on T2E the list is empty today, although 44 supplier lines are waiting.
- The Money page dates supplier money by the **service date**, not by when it must be paid.

## What it does

1. **Payment terms per supplier, with company defaults per type.** Each term is one rule, picked from a list and not typed in free text:
   - **Before the service:** N days before the first night or the service day (hotels, cruises).
   - **On the day:** cash or card at the place (restaurants, some activities).
   - **After the service:** N days after the last day of the service (guides, cars).
   - **Monthly:** by day N of the month after the service (guides and drivers paid by statement).
   - **When booked:** at confirmation (flights, some cruises).

   A term can also have a **deposit**: a share (for example 25%) due at confirmation, and the rest on the rule above.

   The company sets one default per type of service in Settings. A supplier can have its own term, which wins over the default. A single line on a booking can be given its own date by hand.

2. **Due dates on each supplier line.** They are worked out from the term and the line's dates: one date, or two when there is a deposit. The amount comes from the confirmed cost, or else the quoted cost. A due date on a quoted-only line is marked "estimate", the same as on the Money page. The supplier's own currency is kept, never converted.

3. **"To pay" list**, in Finance → Supplier bills, as a new first tab:
   - overdue, then this week, the next 30 days, and later;
   - per supplier, with totals per currency;
   - each line shows the booking, the service, the due date and the amount, and opens the booking's Suppliers tab.
   - **Mark paid:** amount (the full due amount filled in), date, method (transfer, cash, card, InstaPay), reference, and an optional proof photo or PDF.

     It creates the **paid expense** linked to the line (`booking_supplier_status_id`), so profit, the Money page and the P&L stay right.

     A **part payment** is allowed (the deposit, then the rest).

     **One payment can cover several lines** of the same supplier and currency, for example one bank transfer to a hotel for three bookings.

4. **On the booking's Suppliers tab:** each line shows when it is due and whether it is paid, part-paid or overdue.

5. **Reminders:** Needs attention lists payments that are overdue or due in the next 3 days. The morning notification (the trip checker's) adds "N supplier payments due this week".

6. **Money page:** "You owe suppliers" uses the due dates instead of the service dates, so "next 30 days" means money that has to leave in the next 30 days.

Nothing is paid by Autoura: it only says what is due and records what you paid. No message goes to a supplier by itself.

## Stages

- **A:** terms (company defaults and per supplier), due dates on lines, the "To pay" list, Mark paid (one line or several, part payments, proof), and the booking's Suppliers tab.
- **B:** reminders in Needs attention and the morning notification, and the Money page by due date.
- **C:** a monthly statement per guide or driver (all their services in a month, what is paid and what is left) to print or copy to WhatsApp. Also, optionally, link a supplier bill (Supplier bills tab) to the lines it charges.

## Choices for the owner

1. **Default terms per type.** What T2E really does. Recommended starting defaults, to be corrected:
   - Hotels: 14 days before arrival.
   - Nile cruises: 25% deposit at confirmation, the rest 30 days before sailing.
   - Guides and drivers: monthly, by the 5th of the next month.
   - Transport companies: 7 days after the service.
   - Restaurants and activities: on the day.
   - Flights: when booked.
2. **Which amount is due** while a line has only a quoted cost. Recommended: the quoted cost, marked "estimate", replaced by the confirmed cost once it is entered.
3. **One payment for several lines** of the same supplier and currency. Recommended: yes.
4. **Proof of payment.** Recommended: optional, never required.
5. **Who gets the reminders.** Recommended: managers and admins, and the person looking after the booking for its own lines.
6. **Lines for things paid from trip cash**, such as tickets the guide pays. They are not supplier payments and stay out of this list. Recommended: as is (trip cash already covers them).
7. **Pending expenses made on confirm.** Today confirming a line creates a pending expense. Recommended: keep this; "Mark paid" turns that expense into paid instead of making a second one.

## Data (stage A, one migration)

- `supplier_payment_terms`: tenant, `supplier_type` or `supplier_id`, rule, days, deposit percent.
- On `booking_supplier_status`: `due_date`, `deposit_due_date`, `deposit_amount`, `due_by_hand` (boolean), and `paid_amount` (kept in step with the payments).
- `supplier_payments`: tenant, supplier, currency, amount, paid on, method, reference, proof path, created by.
- `supplier_payment_lines`: a payment split over lines, as (payment, line, amount, expense). Each split is a paid expense of the line's trip.
- Proof files go in a private bucket, opened through a short signed link (as trip cash receipts are).
