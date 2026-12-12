# Partner pricing: markup by type of service, commission, and rules per partner

Status: **decisions made, stages A to C not started** (2026-12-07). The owner asked for this after the Toogo comparison of 4 December, and accepted every recommendation in section 6. Starting stage A needs the owner's OK. Fault 1 in section 3 is fixed in PR #969.

## 1. In short

| | Today | After |
|---|---|---|
| **Markup** | One percentage for the whole quote | A percentage per type of service, if you want one |
| **Commission** | Not part of a quote; added by hand under Commissions | Its own line: what the partner earns, what you keep |
| **Choosing a partner** | Fills in one margin | Fills in their markups, commission and currency |

**Who needs it.** On 7 December the live records held **one partner** (Travel2Egypt's, at 20%), **no saved partner quotes and no commissions**, across all companies. So:

- **Markup by type of service** helps your own companies now, because it also works for direct customers. Build it first.
- **Commission and partner currency** mostly help sell Autoura to agencies that work with partners. Build them when you, or an agency you are talking to, will use them.

## 2. An example

Two travellers. Your costs: hotels €600, car and guide €300, tickets €100. Total €1,000.

| Type | Cost | Markup | Price |
|---|---|---|---|
| Hotels | €600 | 15% | €690 |
| Car and guide | €300 | 30% | €390 |
| Tickets | €100 | 0% | €100 |
| **Before commission** | **€1,000** | **18% overall** | **€1,180** |

The partner earns 10% of the selling price:

| | |
|---|---|
| Selling price (€1,180 ÷ 0.90) | **€1,311.11** |
| Partner's commission (10%) | €131.11 |
| You receive | €1,180.00 |
| **You keep** | **€180.00** |

Your €180 stays the same whatever the commission is. If the 10% were taken out of €1,180 instead, you would keep €62 (decision 1).

## 3. How it works today

| Part | Where | What happens |
|---|---|---|
| Quote Builder | `app/pricing-grid/lib/calculator.ts` | Adds every cost, then applies one `marginPercent` |
| Partner price list by group size | `lib/pricing/pax-range.ts`, `app/pricing-grid/lib/b2b-rate-sheet.ts` | The same, for each group size |
| Tours, website prices, AI agents' quotes | `lib/auto-pricing-service.ts`, `lib/b2b/price-variation.ts`, `lib/publish/public-rate.ts` | One margin: the partner's, else the company's |
| Saved trip | `lib/itinerary-client-total.ts` | Each line is its own `client_price`, if one was set, else cost plus the trip's margin. Invoices, contracts, emails and the share page follow this |
| Partner record | `b2b_partners` | `default_margin_percent` is used. `commission_percent` exists, but no screen sets it and no price uses it |
| Commissions | `lib/commission-generation.ts` | Covers suppliers and guides only. There is a "partner" category, but nothing creates one |

### Faults found while reading the code
Read in the code, not tried on screen. Worth fixing whatever is decided about the rest:

1. **The Quote Builder often started at 25% instead of the company's own markup. Fixed in PR #969** (`app/pricing-grid/lib/starting-config.ts`). The company's markup was read once, when the page opened untouched. These then put 25% back: **New Quote** (clear all), switching from B2B to B2C, and, in a browser that already holds a priced quote, opening from a website request, from a client, or from the quotes list. Travel2Egypt's markup is 30%. Of its 6 saved quotes, 5 are at 30% and one, **Q-2026-0028**, is at 25%: €294.46, already opened by the customer. At 30% it would be about €306. Whether this fault caused it, or someone chose 25%, is not known.
2. **A partner with no margin gets a different one in each place:** 10% in the Quote Builder; 25% on the server when no margin is sent.
3. **The partner's currency is saved but not used** when a quote is made.
4. **The seasonal premium** is added to partner quotes from the tour calculator, but not to those from the Quote Builder. (Decision 7.)

## 4. What would be built

### Stage 0: the faults above
Fault 1 is fixed in PR #969. Fault 2 remains: the Quote Builder and the server must use the same margin for a partner who has none. Small, no database change; do it at the start of stage A.

### Stage A: markup by type of service
- **Settings → Pricing defaults:** beside the general markup, an optional one for each type: hotels and cruises, transport, guides, tickets, activities, meals, flights, everything else. Empty means "use the general markup". With all of them empty, every price stays exactly as it is now.
- **Quote Builder:** the markup box shows the overall percentage. Opening it shows the types, which can be changed for this quote only.
- **Everywhere else that prices a tour:** the same rule, so a tour costs the same on the website, in a quote and from an AI agent. Website prices that are already approved do not change until someone approves the new ones.
- **Saved with the quote:** the percentages used, so changing Settings later never changes an old quote.

### Stage B: commission as its own line
- **Partner record:** commission %, and how it is settled (decision 2).
- **Quote Builder and tour calculator, in B2B:** a commission box, filled from the partner. The summary shows cost, markup, commission, selling price, what you receive and what you keep.
- **Partner's PDF and email:** selling price, their commission, and the amount they pay. Never your costs or markup.
- **Booking and invoice:** follow how it is settled, so the commission is counted **once**:

| Settlement | Booking and invoice | Commissions page | Profit |
|---|---|---|---|
| Partner keeps it | The amount after commission (€1,180) | Nothing to pay | €1,180 − €1,000 |
| You pay it later | The full price (€1,311.11) | One "to pay" entry of €131.11, created when the booking is confirmed and cancelled if it is cancelled | €1,311.11 − €131.11 − €1,000 |

### Stage C: rules per partner
- **Partner record:** their own markups by type, as in Settings, and a currency that is really used.
- **Choosing the partner fills everything in.** Anything changed afterwards on the quote is kept.
- **Currency:** the quote is made in the partner's currency. The exchange rate, including the company's conversion buffer (decision 8), is fixed on the quote and shown to staff, and the booking and invoice use the same one. With no exchange rate available, the quote is refused, never guessed.
- **Which markup wins:**
  1. what was typed on this quote;
  2. the partner's markup for that type;
  3. the partner's general margin;
  4. the company's markup for that type;
  5. the company's general markup.

  So a partner agreed at 20% pays 20% on everything, unless you gave that partner their own types.

### Size
| Stage | Size | Database change |
|---|---|---|
| 0 | Small, one pull request | No |
| A | Large: 2–3 pull requests, because every price passes through it | Yes |
| B | Medium: 2 pull requests | Yes |
| C | Medium: 2 pull requests, mostly for the currency | Yes |

## 5. Technical notes

- **One function decides the price.** A new `lib/pricing/markup.ts` takes costs by type and the rules, and returns price, overall percentage, commission and what is kept. The Quote Builder, `priceAcrossPax`, the tour engine and the server all call it. No second copy of the sum.
- **`margin_percent` keeps its meaning:** profit on cost, now the overall figure, so reports, the minimum-margin warning and old screens still work. Commission is stored apart and is never part of it.
- **Trip lines:** add `itinerary_services.markup_percent`. `serviceClientPrice` uses `client_price`, then the line's markup, then the trip's. Filling in `client_price` would be simpler, but the price would then stay still when a cost is corrected. Every query that reads `total_cost, client_price` must read the new column too, with a test that finds any that do not.
- **Group sizes:** the vehicle and other group costs change with the size, so the overall percentage does too. Work out each size by type; never apply one size's overall percentage to another.
- **Single supplement:** uses the hotel markup (`lib/quotes/partner-rate-sheet.ts` uses the quote's single margin today).
- **Prices set by hand:** extras with a fixed price never get a markup. That stays.
- **Commission entries:** `commissions` needs `partner_id` and `booking_id`, with at most one partner entry per booking.
- **Rounding:** round the selling price in its currency, then take commission as price minus the amount received, so the lines always add up.
- **Website sync:** Travel2Egypt's site takes its prices from a script in its own repository that runs this engine. It needs the same version before new prices are sent.

**Proof for stage A:** with no types set, every existing pricing test and a saved set of real quotes give the same prices to the cent. With types set, the example in section 2 gives €1,180 in the Quote Builder, the saved trip, the PDF, the invoice and the tour engine.

## 6. Decisions (owner, 2026-12-07: all as recommended)

| # | Question | Decision |
|---|---|---|
| 1 | Is commission added on top, or taken from your margin? | **Added on top**, as a share of the selling price. You keep what you planned |
| 2 | How does the partner get it? | **Set per partner:** "keeps it" (pays you the amount after commission) or "we pay it later". Start with "keeps it" |
| 3 | Which types of service? | **The eight in stage A.** Everything else (tips, water, airport and hotel services) is one group |
| 4 | Does markup by type also apply to direct customers and the website? | **Yes, the same rule everywhere.** Approved website prices wait for a new approval |
| 5 | A partner has one general margin, and the company has markups by type. Which wins? | **The partner's margin, on everything** |
| 6 | Does the partner see the commission on their quote? | **Yes:** price, commission, amount to pay. Never costs or markup |
| 7 | Does the seasonal premium apply to partner quotes? | **Yes, in both places**, with a switch on the partner for those whose contract excludes it |
| 8 | Add a safety percentage to the exchange rate for other currencies? | **Yes, the one already in Settings → Currencies** (`tenants.conversion_buffer_percent`). Today it only changes the price shown on screen; it must also apply to the price a partner pays. At 0% it adds nothing |
| 9 | What to build, and when? | **Stage 0, then A. B and C when a partner or an interested agency will use them** |

## 7. Not included

- A login for partners (that project is parked).
- Child prices, and several options in one quote: the other two ideas from the Toogo comparison. Child prices should come after stage A, because they use the same calculation.
- VAT on commission, commission paid to your own staff, and different commission by type of service.
- Discounts and coupons (`TOUR-DISCOUNTS-ASSESSMENT.md`): direct customers only, as already decided.

## 8. Risks

- **A wrong price everywhere.** Stage A touches every price. The "same to the cent" proof comes before anything is switched on.
- **Commission counted twice.** The settlement table in stage B is the rule, with a test for each row.
- **Too many settings.** Everything is optional. A company that sets nothing sees one markup box, as today.
