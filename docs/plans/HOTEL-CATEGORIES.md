# Hotel and cruise categories until the deposit is paid

Status: APPROVED 2026-12-12 — owner's answers in §6. Building in 3 PRs (§4).

## 1. The ask

When a priced trip is sent, the customer sees the exact hotel and Nile cruise
names from the rates. At quoting time the agency may not get that exact
property when it confirms, so until the customer has accepted AND paid the
deposit, the customer should see only the category ("4-star hotel in Cairo",
"5-star Nile cruise"). From the deposit on, the exact names show everywhere
the customer sees the trip.

The team always sees the names (itinerary page, Pricing Grid, bookings,
supplier documents). Only what reaches the customer changes.

## 2. Where a customer can see a hotel or ship name today

| # | Place | What it shows | Source |
|---|---|---|---|
| 1 | Share page `/share/<token>` | "Overnight: *hotel*, *city*" on every day | `app/share/[token]/page.tsx` via `overnightProperty()` (service lines) |
| 2 | Share page | Day text (title + description), word for word | `itinerary_days.description` — the parser, the Content Library and the grid's "fix names" button all write hotel names into it |
| 3 | Share page | Map pins: each hotel by name, at its exact spot | `lib/maps/trip-pins.ts` |
| 4 | Quote page `/q/<token>` | Day text when no written story is approved (falls back to the day description) | `lib/customer-language/page-text.ts` |
| 5 | Quote page | The approved written story ("Your Journey"). The AI draft only says "Hotel in Cairo", but the sender can type names in when editing | `lib/trip-page/writing.ts` |
| 6 | Quote page | Map pins, as in 3 | `lib/quotes/quote-page-data.ts` |
| 7 | Quote PDF (customer) | "Your Journey" story, as in 5 | `components/pdf/B2CQuotePDF.tsx`, `lib/trip-page/pdf-story.ts` |
| 8 | Itinerary PDF (downloaded from the itinerary page, often sent on) | "Overnight" column with hotel/ship; day text; price breakdown lists hotel lines by name | `lib/pdf-generator.ts` |
| 9 | A ship's name inside the overnight city ("On board MS …") | Story subtitle/"Overnight" heading and the written-story facts | `lib/trip-page/story.ts`, `writing.ts` |

Checked and clean today (no names; tests will keep them clean):
quote email and WhatsApp text (`lib/quotes/send-quote.ts`), the quote
page's price section and "Included" list (`coverIncluded` says "Hotels: 9
nights"), the partner (B2B) quote PDF, page metadata/preview card.

Not in scope: Copilot / AI reply drafts (staff read them before sending;
the owner may want a rule there too — question 7), and booking documents
such as hotel vouchers (only made after booking).

## 3. The proposal

**One rule, in one place.** A new helper decides "names or categories" for a
trip: `propertyNamesVisible(trip)` → true once the trip has a booking with a
payment recorded (deposit), or when the sender chose to show names (below).
Every customer place in §2 asks it; none decides on its own.

**The category wording** comes from the rate each night was priced from.
The star field on hotel rates is not filled in; the TIER (budget / standard /
deluxe / luxury) is filled on every hotel and ship. So the wording is built
from the tier — exact words in question 1.

**Day text is not changed in the database.** It is rewritten as it is shown:
the name finder the Pricing Grid already has (`lib/pricing/night-text.ts`,
finds any hotel or ship in the agency's rates in a day's text) swaps each
name for its category. A name it cannot know (a hotel typed by hand that is
not in Rates) is caught at send time: the send dialog warns "Day 3 names a
hotel the system does not know — check the text".

**Map pins:** before the deposit, hotel pins are left off the customer's map
(the spot alone gives the hotel away). The route between cities and the site
pins stay.

**Switch:** Settings → Customer pages → "Show hotel and cruise names only
after the deposit is paid" — per company. In the Share / Send dialog a tick
box "Show hotel names on this quote" overrides it for one quote (e.g. a
repeat client who asked for a named hotel).

**The itinerary PDF** download from the itinerary page follows the same rule,
with the same tick box in its download options.

## 4. Steps (small PRs, each with tests)

- **A. The rule and the wording** — helper, tier → wording, the text
  rewriter, tests that feed a real-shaped trip through every customer
  builder (share page data, `/q` text, PDF story, itinerary PDF, map pins,
  send message) and fail if any rate name comes out before the deposit.
  No screen change yet.
- **B. Customer pages** — share page, `/q`, quote PDF, map pins use the rule.
  Setting stored on the company (one migration, needs a fresh OK to apply live).
- **C. Switches** — Settings toggle, Share/Send tick box (stored on the
  quote / share link, same migration), itinerary PDF option, send-time
  warning for unknown names. Browser check with demo data only.

## 5. Questions for the owner

1. **Wording.** The rates hold a tier, not stars. Which do you want?
   a) "Deluxe hotel in Cairo" / "Luxury Nile cruise" (the tier word as it is), or
   b) stars from the tier: budget = 3-star, standard = 4-star, deluxe = 5-star,
      luxury = "5-star luxury" — e.g. "4-star hotel in Cairo", "5-star Nile cruise", or
   c) we fill in the stars on each hotel in Rates and use those.
2. **"Or similar"?** Some agencies show "Steigenberger Nile Palace or similar"
   instead of hiding the name. Categories only, or offer this as a second style?
3. **When names appear.** Recommended: when the first payment on the booking
   is recorded (deposit). Or earlier, when the customer presses Accept?
4. **Who it is on for.** Recommended: ON for all your four companies, OFF by
   default for any other company (they switch it on in Settings). Or ON for everyone?
5. **Day text.** OK to swap hotel names in the day text for the category as
   it is shown (stored text stays as typed, the team still sees names)?
6. **Partners.** Quotes sent to a partner agency (B2B) and the no-price
   partner link: hide names there too, or partners always see names?
7. **AI reply drafts** (Copilot) sometimes name a hotel from the rates. Leave
   as is (the team reads before sending), or tell it to use categories too?
8. **Already-sent quotes.** When this goes live, open quote links without a
   deposit switch to categories at once. OK, or only for quotes sent from now on?

## 6. The owner's answers (2026-12-12)

"Stars from the tier; names on deposit; yes to the rest."

1. Wording: stars from the tier — budget = "3-star", standard = "4-star",
   deluxe = "5-star", luxury = "5-star luxury". "4-star hotel in Cairo",
   "5-star Nile cruise".
2. "Or similar": not built for now — categories only. Can be added later as a
   second style.
3. Names appear when the first payment on the booking is recorded (deposit).
4. ON for the owner's four companies, OFF by default for any other company.
5. Yes: names in day text are swapped for the category as shown.
6. Yes: partner quotes and the no-price partner link hide names too.
7. Yes: Copilot drafts use categories.
8. Yes: open links without a deposit switch to categories at once.

The migration is applied live only on a separate, fresh OK.
