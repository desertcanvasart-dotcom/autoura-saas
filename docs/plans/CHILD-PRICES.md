# Child prices in quotes

Status: **plan, waiting for the owner's decisions** (2026-12-07). Nothing is built. The owner chose this from the Toogo comparison and put the rest of that list on hold.

## 1. In short

Today every traveller in the Quote Builder pays the adult price. After this, you enter the adults and each child's age, and Autoura works out a price for each child.

**Who needs it.** Since 12 November, 8 of Travel2Egypt's 41 website requests (1 in 5) had children. Six gave ages: 9, 1, 7 and 1, 12, 13, and 7. The other companies' requests show no children so far.

## 2. An example

Two adults and a child of 7, for 3 nights, at a 30% markup. The prices are made up.

| Cost | Each adult | Child of 7 |
|---|---|---|
| Hotel, 3 nights | €150 | €75 |
| Entrance tickets | €40 | €20 |
| Meals | €30 | €15 |
| Car and guide, €360 shared by three | €120 | €120 |
| **Cost** | **€340** | **€230** |
| **Price with markup** | **€442** | **€299** |

The family pays **€1,183**. Today the Quote Builder would say €1,326, as for three adults: €143 more.

## 3. How it works today

- **The Quote Builder has one number of travellers** (`config.pax`), and all per person costs are multiplied by it.
- **Website request → quote:** adults and children are added together (`lib/publish/quote-from-enquiry.ts`). The ages arrive, but only as text in the client's note.
- **Saved trip:** every traveller is saved as an adult (`app/api/pricing-grid/save/route.ts` writes `num_children: 0`).
- **Fault:** a trip made elsewhere with, say, 2 adults and 1 child opens in the Quote Builder as 2 travellers, so saving it there leaves the child out of the price. None of the saved trips has children today, so none is affected. Stage A fixes it.
- **Entrance fees** already hold a child discount (50% on most), but no price uses it.
- **Hotel and cruise rates** have no place for child rules.

## 4. What suppliers do

From the sheets read for the rate sheet reader:

| Supplier | Free | Reduced | Adult price |
|---|---|---|---|
| Mövenpick Hamees (cruise) | Under 5 | 5 to 11: half, one child per cabin | From 12 |
| M/S Farah (cruise) | Under 4 | 4 to 11: half, one child per cabin | From 12 |
| M/S Miriam (cruise) | Under 6 | 6 to 12: half | |
| Steigenberger Nile Palace (hotel) | Under 6 | 6 to 11: meals only, breakfast $8 | From 12 |
| Jaz Aquaviva (hotel) | First child under 13; second child under 6 | Second child 6 to 12: half | |

The usual pattern is **free when small, half price until 11, adult price from 12**, for a child who shares the parents' room. The exact ages differ, so a company rule comes first and a supplier's own rule can replace it.

## 5. What would be built

### Stage A: the company's child rules, in quotes
- **Settings → Pricing defaults → Children:** the table in decision 1. Each company has its own.
- **Quote Builder:** "Adults" and "Children" with an age for each. A website request fills them in, with the ages when they were given. A child without an age counts as an adult, and the quote says so.
- **Price summary:** price per adult, price per child, and the total. A child's price can be typed over by hand for this quote.
- **Saved trip and everything the customer sees** (quote page, PDF, email, WhatsApp, booking): "2 adults, 1 child (7)", with a price for each and the total.
- **Trips without children keep exactly the same price.**

### Stage B: a hotel's or ship's own rule
- On a hotel or cruise rate: free until age, share of the adult price after that, and adult price from age. When filled in, it replaces the company's rule for that stay.
- The rate sheet reader fills these in from the sheet, for you to check. Today it only lists them as notes.

### Stage C: only if wanted
Child prices in the partner tour calculator, partner price lists, AI agents' quotes and website prices. Until then these show adult prices, and quotes made by AI agents leave families to staff.

### Size
| Stage | Size | Database change |
|---|---|---|
| A | Large: 3 pull requests (the calculation and saving; the screens; what the customer sees) | Yes |
| B | Medium: 2 pull requests | Yes |
| C | Not estimated | |

## 6. Decisions

| # | Question | Recommendation |
|---|---|---|
| 1 | What does a child pay? | The table below, to start with. Each company can change it |
| 2 | How are the car, guide and other shared costs split? | **Equally between everyone, children included.** The family's total is the same either way; only the split changes |
| 3 | Does a small child count as a seat in the car? | **Yes, every child,** so there is room for a child seat |
| 4 | One adult with children: who pays for the second bed? | **The first child pays the adult price for the room.** Hamees charges the full double cabin. Jaz charges only the single room price, which is less, so staff can type that over |
| 5 | More than one child for two adults? | **Warn, don't guess.** The price uses the table, and the quote asks staff to check the room, because many suppliers allow one child per room |
| 6 | Does the customer see a price per child? | **Yes:** per adult, per child and the total |
| 7 | Is the markup on a child's costs the same? | **Yes,** the same percentages as for adults |
| 8 | What to build now? | **Stage A, then B.** Not C |

**Decision 1, share of the adult price:**

| | Under 6 | 6 to 11 | 12 and over |
|---|---|---|---|
| Hotels and cruises, in the parents' room | Free | 50% | 100% |
| Meals | Free | 50% | 100% |
| Entrance tickets | Free | The discount saved on each ticket (50% on most) | 100% |
| Activities | 100% | 100% | 100% |
| Flights and trains | 100% | 100% | 100% |
| Everything else per person | 100% | 100% | 100% |

Activities, flights and trains start at the full price because no child fare is saved for them. Too high is safer than too low, and staff can type the real fare. **Please check the entrance ticket row against the ticket offices' own rules:** it is the one row with no supplier sheet behind it.

## 7. Technical notes

- **One function:** `lib/pricing/child-price.ts` takes the rules, a type of service and an age and returns the share. The calculator and the save both call it. No second copy.
- **Config:** `pax` stays the total number of people, so vehicles, per-unit items and group costs do not change. `childAges: number[]` is added; adults = `pax` − children. Empty = today's sums, to the cent.
- **Saved lines:** per person lines keep the adult quantity and price; each reduced age gets its own line, tagged like the throughout guide's, so a reload rebuilds it instead of reading it twice. `total_cost` keeps adding up to the trip's cost, so suppliers' amounts, profit and markup by type need no change.
- **Columns:** `tenants.child_rules`, `itineraries.child_ages`, and on `b2c_quotes` the ages and the price of each child. `price_per_person` becomes the adult price when there are children. Every place that divides or multiplies by `num_travelers` must be checked, with a test that finds new ones.
- **Old quotes keep their price:** the rules used are saved with the trip, as markup by type does.
- **Single supplement:** `supplementSold(pax === 1)` stays right, because with decision 4 one adult and one child fill a double room.
- **Entrance discount:** empty means no discount, and 0 means full price. Neither becomes 50%.
- **Ages** are the age on the first day of the trip.
- **Website requests:** store `child_ages` as its own field; today it is only written into the note.

**Proof for stage A:** every existing pricing test and the saved trips give the same price to the cent without children. With children, the example in section 2 gives €1,183 in the Quote Builder, the saved trip, the quote page, the PDF and the booking.

## 8. Not included
Student prices, family rooms as their own room type, cots and extra beds (add them as a typed amount), and group discounts.
