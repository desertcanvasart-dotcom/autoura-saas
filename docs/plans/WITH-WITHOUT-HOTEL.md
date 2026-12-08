# One trip, two prices: with hotels and without

Status: **stage A built** (2026-12-07, migration 514), with the recommended answer to every decision in section 5. Stage B is not started.

## 1. In short

Some customers want to book their own hotel, or to compare. Today a quote has one price. After this, one button makes the "without hotels" version of a quote, and both prices can be sent together.

**The main choice:** the two prices are **two linked quotes**, not one quote with two prices. Each has its own trip, so if the customer takes "without hotels", the booking has no hotels in it: nothing to reserve, pay or print by mistake.

## 2. Example

A trip with five hotel nights and four cruise nights: the version without hotels takes out the five hotel nights and the hotel check-in and check-out help (decision 4). The cruise stays in both prices (decision 2).

## 3. How it works today

- **Duplicate** (on the trip) makes a full copy, which can be priced and sent as its own quote.
- **Tours Only** (in the Quote Builder) removes the hotels after asking. It also removes **cruise nights, airport services and airport transfers**, so the price can come out too low for a customer who only wants their own hotel.
- **Land Package and Full Package** expect a hotel or ship each night, and warn when one is missing.
- The two quotes know nothing of each other. The customer gets two separate links, and accepting one leaves the other open.

## 4. What would be built

### Stage A: the second quote, in one click
- **"Make a version without hotels"** on a saved customer quote. It copies the trip, removes the hotel nights and hotel services, and keeps everything else. The result opens for staff to check before anything is sent.
- **Both quotes show the link between them:** "With hotels €1,000 · Without hotels €700".
- **Sending:** the email or WhatsApp text can give both prices, each with its own link.
- **When one is accepted,** the other closes, so only one can be booked.
- **When the main quote changes,** the other says it is out of date and offers to be made again. It never changes by itself.
- **The sales board** counts the pair as one sale.

### Stage B: one page for the customer
- One link with a choice at the top: "With hotels" or "Without hotels". The days, what is included, the price and the deposit follow the choice, and the customer accepts the one shown.
- The PDF shows the chosen version and mentions the other price.

### Size
| Stage | Size | Database change |
|---|---|---|
| A | Medium: 1 or 2 pull requests | Yes, small |
| B | Medium: 1 or 2 pull requests | Perhaps |

## 5. Decisions for the owner

| # | Question | Recommendation |
|---|---|---|
| 1 | Two linked quotes, or one quote with two prices? | **Two linked quotes.** One quote with two prices would need changes in bookings, tasks, supplier requests, costs and documents, and a hotel could be reserved by mistake |
| 2 | Do cruise nights stay in "without hotels"? | **Yes.** The ship is part of the tour. The same goes for sleeper trains and desert camps |
| 3 | Do airport transfers stay? | **Yes.** The customer still lands and needs a car |
| 4 | What about breakfast and hotel porters? | **Both go with the hotel.** Breakfast is in the room price. Lunches and dinners priced separately stay |
| 5 | The customer's hotel may be in another area, which can change the car price. What then? | **Keep the same cars and remind staff to check.** The quote says: "Pick-up from your hotel in [city]. The price may change if it is outside the usual area" |
| 6 | If a guide travels with the group, who pays for the guide's hotel? | **It stays in the price.** The guide still needs a room |
| 7 | Is a second price made for every quote? | **No, only when staff press the button** |
| 8 | Which price comes first? | **With hotels,** then without |
| 9 | Partner quotes too? | **Not now.** Customer quotes only |
| 10 | What to build first? | **Stage A.** Stage B once the button is being used |

Children need no decision: each version works out its own child prices from the same ages and rules.

## 6. Technical notes

- **Removal rule:** a new function beside `applyPackageToDays` (`app/pricing-grid/lib/package-apply.ts`) that clears only `accommodation` and `hotel_services`, typed amounts included. `applyPackageToDays` skips slots with a typed amount and no item, so it cannot be reused as it is.
- **Ship or hotel:** the grid has separate `cruise` and `accommodation` slots, but the save writes both as `service_type = 'accommodation'` (`getServiceType` in the save route). Removing by service type would remove the ship. Work from the slots, and test with a cruise trip. Desert camps must be checked by hand if they are saved as hotels.
- **Own hotels:** `overnight` must stay true for the programme, but `nightsWithoutStay` must not warn. Add a trip-level "own hotels" flag, not a new package type and not `tours-only`, whose mask also drops airport transfers.
- **Copy:** build on `lib/itineraries/duplicate.ts`, including child ages and rules, markup by type and pinned rates. Re-price through the normal save, so there is no second calculation. The copy counts towards the plan's yearly itineraries; decide whether it should.
- **Throughout guide:** `computeThroughoutGuideExtras` takes the guide's bed from the chosen hotel. With the hotel removed the bed disappears, so decision 6 needs the amount carried over.
- **Day text:** remove hotel names from the copied days, or the customer reads about a hotel that is not included.
- **Link:** a nullable column on `b2c_quotes` pointing to the main quote, same tenant only. Accepting closes the other in one transaction, so two quick taps cannot accept both. `from-quote` refuses a booking when the other quote is already booked: its current check is per itinerary, and these are two.
- **Out of date:** compare the main quote's `priceFingerprint` with the one stored when the copy was made.
- **Also check:** quote versions, follow-up reminders (one per pair), reports that add up open quotes, the agent API and webhooks (`quote.rejected` should not fire for the closed one).

**Proof for stage A:** the ship and airport transfers stay; a booking from "without hotels" has no hotel line, task or supplier request; every existing quote keeps its price.

## 7. Not included
Several dates, group sizes or hotel levels in one quote, and choosing a hotel on the quote page. If those are wanted later, linked quotes can be extended to more than two.
