# Trip cost sheet: download a quote's net costs to Excel

Status: decisions accepted as recommended (10 Dec 2026), built. One change in building: see decision 2.

## Why

A customer asked for "all these rates in a table (Excel or other format) so I can get the net rates of the whole trip package and add a different percentage to each item".

Autoura already has the numbers. The Quote Builder knows every line's cost, how it is charged (per group, per person, per unit), the child discounts and the markup for each type of service. The markup per type can already be changed for each quote in the header. What is missing is a way to take that table away and work on it: send it to a partner, check it beside a hotel's reply, or try a different percentage on one line.

## What the operator gets

A **Download costs (Excel)** button in the Quote Builder, beside the price summary. One click downloads an `.xlsx` file, named after the trip, for example `Cairo-Aswan-Nile-costs-2026-12-10.xlsx`.

### Sheet 1: Costs, one row per line of the trip

| Column | Example |
|---|---|
| Day | 2 |
| Date | 15 Mar 2027 |
| City | Cairo |
| Type of service | Hotels / Nile cruises / Cars and trains / Guides / Entrance tickets / Activities and boat rides / Meals / Flights / Everything else (the same types as the markup settings; cruises split from hotels 2026-12-12) |
| Item | Marriott Mena House, deluxe double |
| Charged | per person / per group / per unit (4 seats) |
| Unit cost | 120.00 |
| Quantity | 2 people |
| Net cost | 240.00 |
| Markup % | 15 (filled in from the quote's markup for that type; the operator can change it in Excel) |
| Selling price | a formula: Net cost × (1 + Markup %) |
| Profit | a formula: Selling price − Net cost |

Then:
- one row for each child discount (a negative net cost), so the totals match what Autoura shows;
- one row for a travelling guide's bed, meals and seats, when the trip has one;
- a **Total** row that adds up Net cost, Selling price and Profit with formulas, plus price per person (total ÷ guests).

Because the selling price and totals are formulas, changing any line's percentage in Excel updates the whole trip. That gives the operator "a different percentage for each item" without Autoura needing a per-line markup.

### The top of the sheet

Trip name, quote number (if saved), client, dates, guests (adults and children with ages), passport type, guide language, currency, the exchange rate used, and the date and time it was downloaded.

### Sheet 2: By type

One row per type of service: net cost, markup %, selling price and profit, using formulas that read sheet 1. This answers "how much of this trip is hotels, how much is transport" at a glance.

## Rules

- **The numbers must match the app.** With the percentages unchanged, the sheet's net total, selling total and price per person equal what the Quote Builder shows (rounded the same way). The export uses the calculator's own per-line split (`app/pricing-grid/lib/calculator.ts`), never a second calculation, and a test checks the totals on several trips: children, a travelling guide, per-unit items, typed "Other" amounts, mixed markups.
- **Costs stay with people who may see costs.** The button only shows for roles that can see costs; viewers never get it. The file is made in the browser from what is already on screen, so nothing new leaves the server.
- **One way only.** Changes made in Excel do not come back into Autoura. The sheet says so in a note at the top.
- **Nothing for the customer.** This is an internal sheet; it is never attached to a quote email or shown on the quote page.

## Decisions for the owner

1. **Format.** `.xlsx` with live formulas (recommended), or a plain CSV (simpler, but no formulas, formatting or second sheet).
2. **Library.** Add `exceljs` (MIT licence, maintained) to write the file. It is loaded only when the button is pressed, so pages stay as fast as now. Recommended. The alternative is writing the file format by hand, which is more code to maintain.
   *In building:* `exceljs` 4.4 pulls in packages with open security advisories (among them `unzipper`, high) and no fixed release. Instead, `lib/xlsx/write-xlsx.ts` writes the file itself, with no library: about 220 lines for the sheets, text, numbers, formulas, styles, column widths, a frozen header and the zip (files stored uncompressed). The whole export is a 5.7 KB script loaded on click (jszip would have added about 58 KB to the app's script budget). Checked by opening the file in LibreOffice, which computed every formula.
3. **Currency.** The currency the Quote Builder is showing, with the exchange rate written at the top (recommended), or always the currency the rates are saved in.
4. **Where, at first.** The Quote Builder only (recommended). Later, if wanted: the same button on a saved quote and on a booking (where actual supplier costs can differ from the quote).
5. **B2B quotes.** A B2B quote prices several group sizes (2, 4, 6 … 30). Recommended: in B2B mode, add a third sheet with the cost and price at each group size; sheet 1 shows the trip's own group size.

## Size and order

One pull request, about a day of work:
1. The table builder: a pure function from the Quote Builder's days and settings to rows and totals, with the tests that the totals match.
2. The file writer (exceljs): formats, formulas, column widths, frozen header, the two sheets (three for B2B).
3. The button, the role check and the file name.
4. A docs paragraph under Quote Builder, and a picture made on demo data only.

## Later, not in this plan

- Excel export on a saved quote and on a booking.
- Bringing changed percentages back from Excel into the quote.
- Live hotel prices from RateHawk, once built, would show up as normal hotel lines in this sheet.
