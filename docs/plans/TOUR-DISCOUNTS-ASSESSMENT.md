# Discounts, flash sales and coupon codes on selected tours: assessment and plan

Status: **Stage 1 built** (2026-12-09, migration 518); stages 2–4 not started. §0.4 says what was built and where it differs from the plan below; where they disagree, §0.4 is right.
Scope: discounts or flash sales on particular tours, plus coupon codes, for the **website (B2C) only**.

## Owner decisions (2026-12-03)

| # | Question | Decision |
|---|---|---|
| 1 | Which option | **Option B (promotions in Autoura, applied by the engine) plus coupon codes (Option C) on top.** |
| 2 | Percentage or fixed | **Both**: a percentage, or a fixed amount off per person. |
| 3 | Windows | **Both**: a sale (booking) window, and a travel-date window. |
| 4 | Margin floor | **No fixed floor (owner, 2026-12-05).** The discount is set freely per promotion; it varies by season and by kind (package or day tour). See §0.1. |
| 5 | After the sale ends | **The sale price does not hold.** A quote made after `ends_at` is at the regular price. |
| 6 | Honest "was" price | **Fair — the system enforces it** (owner, 2026-12-05). See §0.2. |
| 7 | B2B partners | **Not affected.** Website / direct B2C clients only. Partner prices and B2B quotes never see a promotion or a code. |
| 8 | Seasonal premium | **No stacking: the sale does not apply on peak-season dates** (owner, 2026-12-05). The client pays the peak price. |
| 9 | Countdown, approver, tiers/languages | Not discussed; defaults in §6 apply unless the owner says otherwise. |

### 0.1 Decided: a flexible discount, no fixed floor (2026-12-05)
The owner sets each promotion's discount to whatever fits; it will differ by season and between packages and day tours. So:
- no `min_margin_percent` check blocks a promotion;
- the create/preview screen shows, per tour and band, the price after the discount and **the margin left** (markup on cost), so the owner sees the effect before approving;
- the one hard stop proposed is **below cost** (a negative margin): the preview flags it in red and the promotion cannot be approved for that tour. To be confirmed when Stage 1 starts.
- Promotions can be filtered by tour kind (package / day tour) when picking tours, so one promotion can cover "all day tours in Luxor" quickly.

### 0.2 Decided: the "was" price is always a real price (2026-12-05)
The owner chose the fair rule, enforced by the system. When the site shows **"was €100, now €80"**, the €100 must be a price the tour really sold at, not one raised just before the sale to make the discount look bigger (misleading under EU consumer rules; Google can also drop the strike-through).
- The "was" price is the tour's **approved public rate**, and that rate must have been live for the **30 days** before the sale starts.
- If the tour's public price changed in those 30 days, the promotion cannot be approved for that tour; the preview says why and from what date it can.
- A price *lowered* in those 30 days is fine: the "was" shown is the lowest price of the 30 days, never higher.
- Needs a record of when each public rate was approved and replaced (the approvals already carry `approvedAt`; Stage 1 keeps the history).

### 0.3 Decided: no stacking on peak dates (2026-12-05)
On a departure date inside a peak season the sale **does not apply**; the client pays the peak price. A travel-date window should therefore normally avoid peak seasons; the preview warns when it overlaps one. Between a sale and a coupon the same rule holds: **never both**; the client gets the better of the two. (Travel2Egypt has no seasonal premiums set today.)

### 0.4 Stage 1 as built (2026-12-09)
Settings → Sales and discounts, the quote's Sale card, and the sale on the customer's quote page, PDF, email and WhatsApp. Code: `lib/promotions/`. What differs from §3 and §5, and why:
- **The discount goes on the customer's quote, not in the pricing engine.** The engine also feeds partner prices, and a sale must never reach them.
- **`b2c_quotes.sale` (one jsonb column)** keeps the sale and the regular price, instead of five `promotion_*` columns: taking the sale off gives back exactly the price there was. `itineraries.sale` follows it by trigger, so invoices, contracts and bookings match the quote.
- **A sale runs in whole days**, first and last included, not to the hour. The quote's `valid_until` is capped at the last day, which is what ends the sale price.
- **No approval queue:** a manager or an admin starts the sale. It can be changed until its first day; after that only stopped. Quotes that already have the sale keep it until the promised day.
- **Not narrowed by tier or language.** Two sales may cover the same tour: the customer gets the better one.
- **Never below cost** is the one hard stop. It is checked on each quote against that trip's cost: the sale is left off and staff are told. The Settings page warns at the company's usual markup; there is no per-tour preview.
- **Which tour a trip is** comes from "Quote this tour", or staff pick it on the Sale card (few website enquiries are linked to a tour).
- **The 30-day "was" price check (§0.2) moves to stage 2**, where the website first shows a "was" price, with the 14-day gap between sales (§6). On a quote, the regular price is that quote's own price without the sale.

### 0.5 Stage 4 as built: coupon codes (2026-12-09)
Owner decisions (12-09, all as recommended): a coupon is for chosen tours **or all tours**; an **optional total limit** and **once per customer**, a use counting when a booking is confirmed (given back if cancelled); the customer types the code on the **website's form**, and staff can enter one on the quote's **Sale card**; **not on peak dates**, like a sale.
- **Same table** (migration 519): `code` (upper case, unique in the company), `all_tours`, `max_uses`. A coupon is made from Settings → Sales and discounts → New coupon.
- **The code is on the trip** (`itineraries.coupon_code`), beside its tour: every place that prices a customer quote (Quote Builder, quote from an itinerary, edit, Sale card) puts the better of the tour's sale and the trip's coupon on it, never both. `b2c_quotes.sale.code` says when it was the coupon. The customer sees "Name (code X)".
- **Uses:** `tour_promotion_uses`, one row per confirmed booking whose quote had the coupon, written by a trigger on bookings. Once per customer is by the trip's client.
- **Website:** the site's server asks `GET /api/publish/feed/v1/coupon?code=&tours=&date=` with its feed key (not a public endpoint, as planned in §5): it answers that code only, with a reason when it does not work; a code below cost at the lowest markup is "unknown". 30 checks per 10 minutes per site. The code reaches Autoura in the enquiry (`coupon`), as a note line; staff enter it on the quote.
- Never shown as a "was" price: the sales feed leaves coupons out.

---

## 1. How a tour price is made and shown today

| Step | Where | What happens |
|---|---|---|
| Cost → selling price | `lib/auto-pricing-service.ts` `calculateAutoPricing` / `calculateMultiTierPricing` | Supplier cost for every traveller count (1–40) per tier, then **markup on cost** at `tenants.default_margin_percent` (resolved by `lib/pricing/resolve-margin.ts`). Then, if a travel date is given, the operator's **seasonal premium** goes on *after* margin (`computeUplift`, Settings → Seasonal Premiums). |
| Public rate (Autoura-published sites) | `lib/publish/public-rate.ts` | Engine runs at house margin, lowest season, both passport bases. Each count takes the higher of the two, and the bands are worked out. A manager **approves** the bands per guide language and they are stored in `publish_pages.public_rates`. The website shows the approved snapshot, never a live engine figure. |
| Site renderer | `sites/` (`PriceStepper`, `BookingCard`, `TourFinder`, `sites/lib/seo.ts`) | Shows "From X per person" and a per-traveller stepper from the bands. JSON-LD `offers.price` = `fromPrice`. Pages are cached (`revalidate = 3600`) and refreshed by the sync worker's tag revalidation. |
| Data feed | `lib/publish/feed.ts` (`/api/publish/feed/v1/...`) | The same facts and bands for an agency's own developer, plus the peak-season calendar so the site can price a chosen date the way a quote would. |
| **Travel2Egypt's site** | **separate repo `travel2egypt-next` (Sanity + Next.js)** | Does **not** read the feed. `scripts/autoura/compute-template-prices.mjs` runs Autoura's engine read-only (same rule as `public-rate.ts`). `sync-group-prices.mjs` then writes the results into Sanity fields: `priceFrom`, `guideLanguagePrices`, group prices and `priceTiers`. The site converts EUR to the page currency (USD/EUR/JPY) and emits a TouristTrip `offer` (`src/lib/productOffer.ts`, `src/lib/structured-data.ts`). ISR is `revalidate = 3600`. |
| Website → Autoura | `POST /api/webhooks/website-lead` (`lib/publish/external-enquiry.ts`) | The enquiry or "Book now" becomes a lead, with the tour title/URL, dates, pax and a free-text `estimate`. **No machine-readable price or offer ID travels with it.** |
| Lead → quote/booking | Quote Builder, Pricing Grid (`app/api/pricing-grid/save`), `quotes/b2c/from-itinerary`, agent quotes (`lib/agents/quotes.ts`) | Every route **re-prices from cost** at the resolved margin plus the seasonal premium. The premium is recorded as its own line on `b2c_quotes` (`season_name`, `season_percent`, `season_premium`, migration 416). The website's price is never read back. |
| Margin floor | `tenants.min_margin_percent` (migration 399, nullable) | Only a **warning** today: the itinerary page and the attention list compare the quoted markup against it. Nothing in pricing or publishing enforces it. |

**Existing discount fields:**
- `invoices.discount_amount`: a flat amount on an invoice, subtotal + tax − discount (`lib/invoices/invoice-money.ts`).
- `lib/validation.ts` has a `discount` number on one schema. The itinerary page writes `discount_amount: 0` when it creates an invoice.
- Activity rates carry tiered volume prices (a cost-side rule, not a promotion).

There is no promo, coupon, sale or "compare at" concept anywhere: not in the engine, the public rate, the feed contract (`price` is `.strict()`), the site, the quote tables or the events.

**What this means:** a "sale" written only on the website would be **lost at the quote step**. The client would see €Y on the page and then get a quote at €X. The sale has to live in Autoura and be applied by the engine, the same way the seasonal premium is.

---

## 2. The precedent to copy: the seasonal premium

The seasonal premium already does almost everything a promotion needs, in reverse:
- it is applied **after margin, on the selling price**, never on cost;
- it is matched to a **date window** (`pricing_seasons` + `pricing_season_dates`);
- it is stored on the quote **as its own line**, so the PDF and later edits show it;
- the feed publishes the calendar so a site can show the right price for a chosen date.

A promotion is a **negative** adjustment with the same shape, plus two things a season doesn't have: it is **per tour**, and it has a **booking window** (when the client books) as well as an optional **travel window** (when they travel).

---

## 3. Answers to the questions

### Where does a discount live?
- **Per tour (template) is the unit.** The owner wants "particular tours". Optionally limit it to some tiers or guide languages; by default it applies to all, because the public rate is already per language.
- **Two windows:**
  - *Sale window* (`starts_at`, `ends_at`, timestamps with time zone): when a booking or quote gets the price. This is the flash-sale clock.
  - *Travel window* (optional `travel_from`, `travel_to`, dates): which departures it applies to, for example "Nov–Feb departures".
- **Percentage or fixed?** Owner decision: **both**. A fixed amount is **per person**, in the tenant's run currency (EUR for T2E), converted for display like the price itself. On per-car products it is per car. Because a fixed amount weighs more on cheap bands, the floor check runs **per band**: a band where the amount would break the floor is capped at the floor (and the admin preview shows which bands are capped).
- **Not per departure.** Day tours have no departures table. A travel-date window covers the "this date only" case.

### Start/end time and countdown
- Store UTC timestamps. Show them in the tenant's time zone (Africa/Cairo for T2E).
- The **server decides** whether a sale is live. The countdown is client-side decoration that reads `ends_at`. When it hits zero, the page hides the sale and the price falls back without a reload.
- Caching: both renderers cache for an hour. Without help, a sale could appear up to an hour late or linger up to an hour after it ends.
  - *Autoura sites:* the sync worker already revalidates by tag. Add a small scheduled job that revalidates a tenant's tour tags at each sale's `starts_at`/`ends_at`.
  - *T2E site:* the price script writes to Sanity, and a Sanity publish triggers the site's revalidation. Write the sale fields ahead of time (with their window) and have the page decide by the clock. Revalidate the affected pages at start and end, either via the T2E site's revalidate hook or by lowering ISR on priced pages.
  - The **quote** side is never stale: it re-prices at the moment the quote is made.

### "Was €X, now €Y" on the site, and SEO / structured data
- Display: strikethrough on the approved public rate, the sale price in bold, and a "−15%" badge and/or "Ends in 2d 4h". Apply it to every band in the stepper and the "From" on cards and finder, and convert it into the page currency the same way as today.
- **Structured data:** `offers.price` becomes the **sale** price. Add `priceValidUntil` = `ends_at`, and put the regular price in `priceSpecification` with `priceType: https://schema.org/StrikethroughPrice` (Google's documented pattern for a strike-through price). Keep `validFrom`.
  - When the sale ends, the JSON-LD returns to the regular price at the next revalidation. That is another reason to revalidate at the boundaries.
- **Honest reference price:** the "was" price must be a price really charged. Rule proposed: the "was" price is the **approved public rate**, and it must have been live for some minimum period before the sale (30 days is the common EU practice for reference prices). A rate approved yesterday cannot be the "was" price.
- **No fake urgency:** a countdown must end when it says. A sale that restarts every day as "ends tonight" is a misleading practice. Recommendation: block a new sale on the same tour within N days of the last one ending.

### How it reaches quotes so the client pays the sale price
Two pieces are needed:
1. **The engine applies it.** In `calculateAutoPricing`, right after the seasonal premium, look up an active promotion for (tenant, template, quote/booking time, travel date, tier, language). Apply `−percent` to the selling price and to every `paxPricingTable` row, as `withSeason` does today. Return `promotion { id, name, percent, amount }`. Every quote route already calls the engine, so Quote Builder, the Pricing Grid, from-itinerary and agent quotes all pick it up.
2. **The quote records it.** Add `promotion_id`, `promotion_name`, `promotion_percent` and `promotion_discount` to `b2c_quotes` only (B2B is out of scope, owner 2026-12-03), in the same shape as migration 416. Show it on the quote PDF and the share page as its own line ("Winter flash sale −15%").
- **Quote validity (owner decision: the sale price does not hold):** a quote's `valid_until` is capped at the promotion's `ends_at`. A quote re-priced or re-issued after the sale ends comes out at the regular price, and the quote page says why ("the Winter sale ended on …").
- **Website lead attribution:** add an optional `promotion` (code or ID) and the shown price to the website-lead payload (`external-enquiry.ts`, and the T2E site's `/api/lead`). The lead then says "came from the Winter sale, saw €Y", and the agent's quote is checked against it. The engine applies the sale anyway if it is still live. If the sale ended between the enquiry and the quote, the lead shows a notice so the agent can honour it deliberately.
- **Booking/invoice:** these take the quote's selling price, so no change is needed there. The invoice's own `discount_amount` stays for one-off manual discounts and is unrelated.

### Margin floor so a sale never sells below cost
- The markup is on cost: selling = cost × (1 + M). After a discount d, the markup is (1 + M)(1 − d) − 1. For the markup to stay at or above the floor F, the discount must satisfy **d ≤ 1 − (1 + F)/(1 + M)**.
  - Example, generic figures: with M = 25% and F = 10%, the largest discount is 12%. With F = 0 (break-even), it is 20%.
- **Enforce it at two places:**
  1. **On creating a promotion:** compute the largest allowed discount from the tenant's margin and floor, and refuse more. A per-tour check is not needed for a percentage, because every tour carries the same house markup. Seasonal premiums only add on top, and the engine's own minimums (no negative cost) already hold.
  2. **In the engine:** clamp the discount so the selling price for each traveller count stays at or above cost × (1 + F). This protects quotes where an operator typed a lower explicit margin, and per-car lines. When it clamps, record a warning on the result.
- `min_margin_percent` is **nullable** today, meaning "no minimum". Proposed: a promotion requires a floor. If none is set, it uses **0% (never below cost)**, and the create form says so.

### Do events and AI agents need to know?
- **Events (outbound webhooks, `lib/events/catalogue.ts`):** add `promotion.started` and `promotion.ended` (tour IDs, percent, window). These are useful to the agency's own tools (newsletter, ads) and to the T2E site as a revalidation trigger. Also add `promotion` to the existing `quote.created`/`quote.sent` payloads. Small, and it follows the Phase 4 pattern.
- **AI agents and copilot:**
  - *Agent seats / agent API quotes* (`lib/agents/quotes.ts`): they go through the engine, so they get the sale price automatically. Return the promotion line in the result so the agent can say it.
  - *Copilot lead replies / WhatsApp drafts:* the system prompt includes live **RATES** (memory: copilot rates block). It should list active promotions (tour, percent, ends_at), so drafts quote the sale price and the deadline correctly. Without this, the AI would quote the full price to someone who just clicked a sale page. Also add a guard so the AI never offers a discount that does not exist.
  - *T2E site concierge:* same. It reads prices from the site's data, so it gets the sale once the Sanity fields carry it.

---

## 4. Options considered

| Option | What | Size | Verdict |
|---|---|---|---|
| A. Website-only badge | A sale price typed into Sanity; Autoura unchanged | ~1 day | **Rejected**: quote comes out at full price; no floor, no record. |
| B. Promotions in Autoura | Engine applies the sale; quotes record it; sites show was/now | ~6–9 days | **Chosen.** |
| C. Coupon codes | Same engine hook, applied only when a code is given | +2–3 days on B | **Chosen, built on top of B.** |

---

## 5. Build plan

Total: roughly **9–12 working days**, in four stages. Each stage ships on its own, through a normal PR; every live database write and every migration applied to production needs the owner's OK at the time.

### Stage 1 — Promotions in Autoura (built; see §0.4)
1. **Migration `tour_promotions`** (tenant-scoped, RLS like every pricing table — white-label rule):
   `id, tenant_id, name, kind ('percent'|'fixed'), value, currency (for fixed), starts_at, ends_at, travel_from, travel_to (nullable), tiers text[] (null = all), languages text[] (null = all), code text (null = a public sale; set = a coupon, Stage 4), status ('draft'|'scheduled'|'live'|'ended'|'cancelled'), created_by, approved_by, approved_at, created_at`, plus `tour_promotion_templates (promotion_id, template_id)`.
   Constraints: `ends_at > starts_at`; percent in (0, 100); fixed > 0; one **public** promotion per tour at a time (no overlapping windows on the same template).
2. **Settings → Promotions** page: list, create, edit while draft/scheduled, cancel early. Pick tours from the published tours. A **preview** shows, per tour and language, the approved public bands next to the sale bands, with the margin left per band and any band below cost marked (§0.1). Creating checks the 30-day price history (§0.2).
3. **Approval:** a promotion becomes `scheduled` only when an owner/manager approves it, through the approval queue (migs 487/488) — the same people who approve public rates.
4. **Engine** (`calculateAutoPricing`): after the seasonal step, find the promotion that is live **now** (sale window) and covers the **travel date** (travel window, if set), the tier and the guide language, and is **B2C** (skip when the call carries a partner / B2B context). Apply the no-stacking rule (§0.3). Apply percent or fixed to the selling price and to each `paxPricingTable` row; never below cost (§0.1). Return `promotion { id, name, kind, value, discount, capped }`.
5. **Quotes:** migration adding `promotion_id, promotion_name, promotion_kind, promotion_value, promotion_discount, coupon_code` to `b2c_quotes` (shape of migration 416); `valid_until` capped at `ends_at`. The quote, its PDF and the share page show the line. Pricing Grid shows it on B2C saves only.
6. **Tests:** engine (percent, fixed, per-band cap, windows, no stacking, B2B ignored), quote columns, floor refusal at creation.

### Stage 2 — Travel2Egypt site (1.5–2 days, `travel2egypt-next`)
1. `compute-template-prices.mjs` also reads scheduled/live **public** promotions (read-only, as today) and writes per tour, per language: `sale { name, kind, value, startsAt, endsAt, travelFrom, travelTo, priceFrom, groupPrices }`. `sync-group-prices.mjs` writes them to Sanity, with rollback snapshots as for prices.
2. Product page, cards, hub dialog and calculator: the page decides by the clock whether the sale is live; was/now with strikethrough, "−15%" or "−€20" badge, countdown from `endsAt`; when a travel window is set, the sale price applies only to dates inside it (the date picker shows which dates).
3. `productOffer` / structured data: sale price as `price`, `priceValidUntil` = `endsAt`, regular price as `StrikethroughPrice`.
4. `/api/lead` sends `promotion` (id/name) and the price shown; Autoura's `website-lead` webhook stores it on the lead.
5. Revalidation of the affected pages at each sale's start and end.

### Stage 3 — Events, AI, Autoura-hosted sites (1–1.5 days)
1. Events `promotion.started`, `promotion.ended`; `promotion` added to `quote.created` / `quote.sent` payloads.
2. Copilot / WhatsApp drafts: the RATES block lists live promotions (tour, discount, end time, travel window) and states that no other discount may be offered. Agent quotes return the promotion line.
3. Publish contract (optional `price.promotion`, version bump), `sites/` renderer was/now + countdown, `seo.ts`, the feed, and a scheduled tag revalidate at start/end — for tenants on Autoura-hosted sites.

### Stage 4 — Coupon codes (2–3 days)
1. Same table: a promotion with `code` set is a coupon. Extra columns: `max_uses` (null = unlimited), `max_uses_per_client` (default 1), `uses` counter, `min_pax` (optional).
2. A coupon never shows on the site as was/now; it changes the price only when the code is entered.
3. **Website:** a "Have a code?" field on the enquiry / Book now form. The site checks the code against a new **public, rate-limited** endpoint (`/api/public/promotions/check?tenant=…&code=…&tour=…&date=…`) that answers valid/invalid and the discount only — never other codes or figures. The code travels in the lead payload.
4. **Quote:** the agent's quote applies the code (engine param `couponCode`); the quote records `coupon_code`. Uses are counted when a booking is **confirmed**, not when quoted.
5. **Never stacks:** a coupon on a tour that is on sale gives the better of the two, not both. Same floor cap.
6. Codes are case-insensitive, unique per tenant, and can be ended early from the Promotions page.

---

## 6. Defaults for what was not discussed (change any)
- **Countdown:** shown only when the sale ends within 7 days; before that the badge shows "until 15 Jan".
- **Approver:** owner or manager, via the approval queue.
- **Tiers and languages:** a promotion covers all tiers and guide languages unless narrowed.
- **Minimum gap between two public sales on one tour:** 14 days (stops "ends tonight" every day).
- **Rounding:** sale prices to the whole unit, as T2E prices are today.

## 7. Before starting stage 2
Stage 2 starts with the history of each tour's public price (§0.2): without 30 days of it, no "was" price can be shown.
