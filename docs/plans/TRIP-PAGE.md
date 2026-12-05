# One trip page, from quote to the end of the trip

Status: **plan, 2026-12-04. No code yet.** Builds on PR #907, which adds the branded quote page `/q/…`, the company look settings and the Web page / PDF / Both send choice.

## 1. What the owner decided (2026-12-04)

| # | Decision |
|---|---|
| 1 | **Design and function both matter.** The page should look as good as the hand-made Travel2Egypt trip page on Hostinger and keep Accept, tracking, live updates and chat. No standalone HTML file. |
| 2 | **Own address:** `trips.travel2egypt.org`. The owner wrote "traveltoegypt.org"; the website is travel2egypt.org. *Confirm before DNS.* |
| 3 | **The writing depends on the trip's length.** It must follow what the system already holds for its tours and packages, never invent beyond it. "Beautiful and informative, without ignoring any functionality needed." |
| 4 | **The price is always on the page** for client quotes. (The Hostinger page had no price only because it was made for a B2B partner, who wanted to show it to their own customers.) |
| 5 | **One link from quote to the end of the trip.** |

## 2. What exists today

| Page | Who it's for | What it does | Look |
|---|---|---|---|
| `/q/<token>` (PR #907, not merged) | Lead | Price, Accept, Ask a question, PDF, "Not for me", view tracking | Company look (T2E saved) |
| `/share/<token>` (live) | Anyone with the link | Route map, day-by-day, guide & driver with WhatsApp, total, **chat** (`trip_messages`), Report a problem, always the latest itinerary | Plain (restyled in #907) |
| `/portal/<token>` (live) | Booked customer | Door check (booking number or family name), traveller details, passports and documents, extras offers, add-traveller request, private link per traveller | Plain grey |

Also already built, and reused here:
- **Approved narrative** (`lib/publish/narrative.ts`): AI-written text for a tour (overview, highlights, day narratives). Staff approve each part. Every part carries a *fingerprint* of the facts it was written from: when those facts change, the text stops showing until it's redrafted. Facts such as price and inclusions always render live.
- **Tour facts:** `tour_templates` (short and long description, highlights, main attractions, inclusions, exclusions, meals, best for, physical level, photos), `tour_days` (title, description per day), `land_packages` (description, covered attractions, meals) and the sites list.
- **Company look:** `tenants.customer_page`, from #907.
- **Own-domain plumbing** (`lib/publish/domains`): register a hostname, tell the company which DNS records to add, check it.
- **Payments and invoices:** `booking_payments`, `invoices` (amount paid, balance due, due dates). Paying is manual; the payment-gateway work is parked.

The problem is that the customer gets three links with two looks, and staff have to send the right one at the right time.

## 3. The page

One address per trip: `trips.travel2egypt.org/<token>`. What it shows depends on where the trip is.

### Stage "Your proposal" (lead)
In the Hostinger layout, top to bottom:
1. **Opening:** dark full-width hero, large italic display type, eyebrow ("Private travel programme · ref"), cities line, one-paragraph lede. Tour photo behind it when there is one; otherwise typography alone, as on Hostinger.
2. **At a glance:** four facts (days, guests, language, style).
3. **Welcome letter:** "Welcome, Karanikolaou family." with a drop-cap paragraph.
4. **Chapters (longer trips):** I, II, III, each with a title, days span and two lines.
5. **Day by day:** a large day number, date, title, italic subtitle and facts line, a pull quote, then a **timeline** (Morning / Afternoon / Evening, or Arrival / Transfer…) with a heading and short text per stop. Hotel and cruise names appear wherever the PDF shows them (#907 rule).
6. **Your price:** a section of its own, in the page's style. Total, per person, valid until, then **Accept this proposal**, **Ask a question**, **Download PDF** and a quiet "Not for me".
7. **What is included / What is not included:** each line with an explanation (tips per night, visa amount…).
8. **Closing:** "We look forward to welcoming you…", optional extras invitation, then the **chat box** and the WhatsApp / email links in the dark footer.

Tracking happens without the customer seeing it. Live updates: facts always render from the records; for text see §4.

### Stage "Your trip" (after Accept, or once the booking exists)
Same link, same design. Because it now holds passports, it sits **behind the door check** (portal rules: booking number or family name; rate-limited; cookie). The sections are:
- **Itinerary:** the same day-by-day, always current.
- **Travellers:** details and passports (portal forms, restyled); private link per traveller.
- **Payments:** total, paid, balance, next due date, invoices to download. It shows payments; it does not take them.
- **Documents:** vouchers, tickets, confirmation.
- **Your guide & driver:** shown from a few days before.
- **Extras and changes:** offers and the add-traveller request.
- **Chat** and **Report a problem.**

After the trip, the page stays readable (a thank-you and a review link later). It closes some weeks after the end date.

The old `/q`, `/share` and `/portal` links keep working: they redirect to the trip page, so nothing already sent breaks.

## 4. The writing

**Source order. The AI may only use what is here, never outside facts:**
1. The tour's **approved narrative** (publish), when the trip comes from a tour with one.
2. `tour_templates`: long description, highlights, main attractions, inclusions and exclusions, best for, physical level.
3. `tour_days` / `land_packages`: day titles, descriptions, covered attractions.
4. The trip's own `itinerary_days`: dates, cities, hotels and cruise, meals, flights, transfers, free days. These always win on facts.
5. The sites list, for one-line facts about a place.

**Length decides the shape:**

| Trip | What is written |
|---|---|
| Day tour (1 day) | Lede + one day with a timeline. No letter, no chapters. |
| Short (2–4 days) | Lede, short welcome, days with timelines. |
| Long (5+ days) | Everything: letter, chapters, days with timelines and pull quotes. |

**How it is made:** "Write the trip page" on the quote drafts it. Staff read it, edit it and approve it. It is stored with the itinerary, with a fingerprint per part, the same as the publish narrative. The PDF can use the same text later.

**Live updates without wrong text:** prices, dates, hotels and inclusions always render live. When the itinerary changes a day, only that day's written part stops showing (the plain facts show instead) until it is redrafted, and staff get a note. A slot is never left blank.

Prices, inclusions and fees are never written by the AI. They come from the records (§1 decision 4, and the entrance-fee rule: ask before adding any fee).

## 5. The address

- `trips.travel2egypt.org` is added to the **main app** on Railway. The website service (`sites/`) has no database access by design, so it can't serve this page.
- Travel2Egypt adds one CNAME record (plus the verify record Railway asks for) at its DNS provider.
- On that hostname the app serves **only** customer pages for that company. Every other path returns not found. Staff never log in there.
- The domain is stored per company (as in `publish_domains`), so Sawa, Sillage and Afford can get the same later.
- Limit: Railway allows 20 custom domains per service. That's fine for our own brands. For many companies, the plan's next provider (Cloudflare for SaaS) sits behind the same interface.
- Until DNS is ready, the page works at `getautoura.net/t/<token>`.

## 6. Stages

| Stage | What | Live writes |
|---|---|---|
| **0** | Merge PR #907 as the base (look settings, send choice, quote links, tracking). | none (mig 498 already applied) |
| **A** | New design for the proposal stage, made from facts only (no AI text yet): hero, at a glance, days with timelines from the data, price section, included / not included, closing + chat. | none |
| **B** | The writing: source order, length shapes, draft, edit and approve on the quote, fingerprints. | migration (trip text table) |
| **C** | One link: the "Your trip" stage behind the door check, with travellers, payments, documents, guide and driver, extras, chat and problems; old links redirect. | migration (link → booking) |
| **D** | `trips.travel2egypt.org`: hostname to company, customer paths only, DNS steps. | Railway domain + DNS, with owner OK |
| **E** | Later: thank-you and review after the trip; the PDF uses the approved text; other companies' looks and domains. | — |

A and D can run side by side. B needs A. C can start after A.

## 7. Answered (2026-12-04)

1. **Address:** `trips.travel2egypt.org`.
2. **B2B partners:** B2C first. The B2B version is built with it if small: when creating the link the sender picks "without price", which hides the price, Accept and payment parts and keeps the design, days and chat. Showing the partner's own logo and colours instead of Travel2Egypt's is bigger and comes later.
3. **Who approves the writing:** the person who sends the quote.
4. **Guide and driver:** shown the moment operations adds them as resources on the booking. No waiting period.
5. **After the trip:** the page stays open 30 days after the last day, then shows the closed page (§8).

## 8. Crawling and indexing

These pages carry a customer's name, dates and price. None may ever appear in a search engine, and none may send error signals that count against the company's own site.

1. **Every response on a customer page says `noindex, nofollow`** in an `X-Robots-Tag` header and in the page's meta tag. robots.txt does **not** block these paths: a search engine that may not fetch a page never sees its noindex, and can still list the bare address if a link leaks.
2. **The bare address** (`trips.travel2egypt.org/`) and any path that is not a customer page redirect permanently (301) to the company's site. No empty home page, no 404 to find.
3. **An expired or closed link** shows a short page ("This trip page has ended. Contact us") and answers **410 Gone**, so it is dropped quickly.
4. **Only customer paths are served** on the trip address: the page, its PDF and its chat. Login, dashboard and the rest of the app get the redirect, so no app page ever appears under the company's name.
5. **No link from the public site** and no entry in any sitemap.
6. **Link previews** (WhatsApp, email) show the trip name, company and photo. They never show the price or the customer's full name.
7. **`Referrer-Policy: no-referrer`** on customer pages, so map tiles, images and other outside services never receive the page address.
8. The same rules apply now to the existing `/q`, `/share` and `/portal` pages on getautoura.net. Before this, `/share` and `/portal` had no noindex and relied on the robots.txt block only.
