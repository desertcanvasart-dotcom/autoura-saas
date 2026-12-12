# Traveller account: one sign-in for all of a traveller's trips

2026-12-09 · Status: **PLAN ONLY.** Nothing is built. **All 8 decisions in §5 settled by the owner on 2026-12-09, as recommended.**

## 1. Why

Today a traveller gets **one private link per trip**: the quote link, which becomes the trip page once booked (docs/plans/TRIP-PAGE.md), or the booking's portal link. A returning traveller, common for Egypt and for the companies' repeat markets, has nowhere to see everything together: what's coming up, what they did before, their saved details. They ask the company to resend links instead.

The owner's idea (2026-12-09): a traveller signs in and sees their current, past and future trips.

## 2. What exists and is reused

| Piece | Where | Used for |
|---|---|---|
| Phone + one-time code sign-in, 30-day session, rate limits, hashed codes and sessions | `lib/supplier-accounts.ts`, `app/api/supplier-auth/*`, migration 450 | The same sign-in for travellers (copied, not shared: a separate table and cookie) |
| WhatsApp code template; email sending (Resend) | `lib/whatsapp.ts` `sendWhatsAppTemplate`, `META_SUPPLIER_CODE_TEMPLATE` | Sending the code |
| The trip page with stages, documents, payments, map and trip chat | `app/q/[token]`, `lib/trip-page/*` | Opening one trip from the list |
| Each company's own trip address and look | `lib/customer-page/hosts.ts`, Settings › Customer pages | Signing in on `trips.travel2egypt.org` in Travel2Egypt's look |
| Client record, bookings by `client_id`, travellers in `booking_passengers` (email, phone, passport, `is_lead_passenger`) | migrations 000, 100 | Finding a traveller's trips |
| Portal forms (traveller details, documents, extras, change requests) | `app/portal/[token]/*` | Inside each trip, unchanged |
| Traveller Memory (planned, not built) | `docs/traveller-memory/PLAN.md` | Later: the preferences a traveller sees and corrects |

## 3. What the traveller sees

**Sign-in** at the company's trip address, e.g. `trips.travel2egypt.org/account`. They type an email address or a WhatsApp number and get a 6-digit code. **No password** (decision 1).

**My trips**
- **Coming up:** trips that start in the future. Each card shows dates, destination, the trip's stage (proposal, booked, paid) and what's waiting for them ("2 travellers' details missing", "balance due 12 March").
- **On the trip now:** the current trip, shown first, with today's day and the company's contact for the trip.
- **Open quotes:** proposals not yet accepted, until their link expires.
- **Past trips:** dates, itinerary, documents (invoices, receipts) and the review link. This view stays available after the trip page's 30 days are over (decision 4).

Opening a trip shows the trip page as today, with the door check already passed because they're signed in.

**My details** (stage B)
- The traveller's own details, and those of people they travel with: name, date of birth, nationality, passport and expiry, diet. Saved once and offered when a new booking needs them.
- A warning when a passport expires within 6 months of a coming trip.

**Plan my next trip** (stage C)
- A short form that arrives in the company's Inbox as an enquiry, already linked to the client and their past trips.
- Returning-traveller offers from Settings › Sales and discounts (an offer or coupon only for clients who have travelled before).

## 4. How trips are found (the core rule)

A signed-in traveller holds **a confirmed email address or phone number in one company**. Their trips are:
1. bookings and quotes of **clients** in that company whose email, phone or WhatsApp matches, and
2. bookings where a **traveller in `booking_passengers`** has that email or phone.

Rules:
- **Matching only after the code is confirmed**, and only on exact matches (phones in E.164, emails lower-cased). Nothing is shown before.
- **One company only.** A Travel2Egypt account never shows Sawa's trips, even for the same email (white-label rule). The account belongs to the company whose address it was opened on.
- **Shared numbers and family emails:** a family often uses one email. Anyone holding it sees the trips under it, as with today's links. A traveller listed only as a passenger (not the lead) sees the trip but not its payments (decision 6).
- **Staff can see** which travellers have an account and their last sign-in on the client page, and can **sign a traveller out** everywhere.

## 5. Decisions (settled 2026-12-09, all as recommended)

| # | Decision | Recommendation |
|---|---|---|
| 1 | Password or one-time code | **Code by email or WhatsApp, no password.** Travellers sign in once or twice a year, and forgotten passwords mean support work. The supplier sign-in already works this way. A password can be added later as an option. |
| 2 | Account per company or one Autoura-wide account | **Per company, in its own look and address.** Travellers never see "Autoura" (white-label rule). |
| 3 | Who it's on for | **A setting per company, off by default.** Pilot with Travel2Egypt. |
| 4 | Past trips after the trip page ends | **A simpler past-trip view in the account, kept as long as the booking exists.** The trip page's own link still ends 30 days after the trip, as decided on 2026-12-04. |
| 5 | Session length | **30 days on the same device**, like suppliers. Signing in again needs a new code. |
| 6 | What a non-lead traveller sees | **The trip and their own details only. Payments and other travellers' details are for the lead traveller.** |
| 7 | Where travellers find the sign-in | **A "My trips" link on every trip page and in booking emails; the company adds it to its own website.** No link from Autoura's site. |
| 8 | Codes by WhatsApp before Meta's review | **Email codes first.** WhatsApp codes once the GetAutoura number is on Meta and the code template is approved; until then they come from the company's Twilio number, like supplier codes. |

## 6. Stages

**Stage A: sign in and see my trips (about 1–1.5 weeks)**
- **Migration:** `traveller_accounts` (tenant, confirmed email or phone, created, last seen), `traveller_codes` and `traveller_sessions` (hashed, as for suppliers), with row-level security and per-company scoping.
- Sign-in page, code by email (WhatsApp per decision 8), sign-out, rate limits.
- The trip list (coming up, now, open quotes, past) by the rule in §4. Opening a trip lets them past the door check.
- The past-trip view (decision 4).
- Staff side: "Has an account · last signed in" on the client page, and a sign-out-everywhere button.
- Settings › Customer pages: the on/off switch and the My trips link.
- Tests for the matching rule, above all that another company's trips or another person's never appear.

**Stage B: my details (about 1 week)**
- The saved details, kept per traveller in the company, offered when a booking's portal asks for them. The traveller confirms before anything is copied into a booking.
- Passport expiry warning.
- Delete my account and my data; export my data. Privacy page updated.

**Stage C: coming back (about 1 week)**
- Plan my next trip into the Inbox, linked to the client.
- Returning-traveller offers and coupons, with Settings › Sales and discounts gaining "only for travellers who have been with us before".
- Later, with Traveller Memory: the traveller sees and corrects what the company remembers about them.

## 7. Risks

- **The wrong person sees a trip:** the main risk. Mitigations: exact matches after a confirmed code only, one company per account, non-lead travellers see less, and a staff sign-out button. A test checks every list query is limited to the company and the matched person.
- **Duplicate client records:** the same person under two clients. The account shows both clients' trips when the email or phone matches. Duplicates are not merged; that stays a staff task.
- **Email codes in spam:** send from the company's own sending address with its name; the sign-in page says "check spam" after 1 minute.
- **Cost:** WhatsApp codes cost a few cents each on Meta. Email codes are almost free.

## 8. Not in this plan

- An app in the App Store (the pages work on phones).
- Paying online (payments are manual; card payments are parked).
- Booking a new trip without the company (travellers ask; the company quotes).
