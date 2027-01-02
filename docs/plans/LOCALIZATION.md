# Autoura in Spanish, then French and Japanese

Status: **2027-01-01. Stages 1 and 2 are live; stage 3 (the daily selling screens) is merged. Of stage 5, invoices, unpaid, payment reminders, payments and receipts are live; supplier bills, expenses and commissions are live too, which completes Finance's daily screens. The client screens are live too, and the supplier screens are too. The team screens are live, which completes Contacts. Tasks, follow-ups and departures are live. Documents, the booking calendar and today's trips are live, which completes Operate. The Finance reports (profit & loss, and the Reports page) are live, which completes Finance. Resources, restaurants and airport staff are live. Products (tours, inventory, extras) are live. Rates, part 1 (overview, check, hotels, cruises, land packages, fixed costs, the rate-sheet reader, Import / Export) is live; part 2 (transport, flights, trains, sleeping trains, airport and hotel services, guides, meals, attractions, activities, tipping) is built, which completes Rates. The owner's choices are in section 6.**

Goal: a travel company in Spain can use Autoura, and its travellers can read what it sends, in Spanish. French and Japanese follow on the same structure.

## 1. What already exists

| Area | Today |
|---|---|
| Quote PDF, quote web page, booked trip page, quote email and WhatsApp text | **Already in Spanish and 9 other languages**, chosen per client. The sender reads and approves the translated trip text first. See `CUSTOMER-LANGUAGE.md`. The fixed wording has **not been checked by a speaker**. |
| Company websites (`sites/`) | Fixed wording exists in English, French and Spanish (`sites/i18n/`). |
| AI reply drafts (Copilot) | Follow the client's language. |
| Staff screens | **English only.** |
| Autoura's own public site and help pages (`app/(public)`) | **English only.** |
| Settings already saved | A company language (`tenants.locale`, asked at sign-up: English, French, Spanish) that nothing reads yet. A per-person language route with a different list that no screen uses. |
| Translation tool | None installed. |

The sign-up screen already tells companies: "your workspace and documents will switch automatically when those languages launch."

### What travellers still get in English only

About **600** phrases.

| What | Note |
|---|---|
| Invoice, receipt and contract: PDF, on-screen copy, WhatsApp message | The biggest gap (about 300 phrases). Includes the contract terms, which need a legal reader. |
| Payment reminders | Email, scheduled and manual |
| Booking confirmation, status, pickup and "your car tomorrow" messages | |
| Trip-plan email, its web page and PDF | Sent before there is a price |
| Review request | Only English, Spanish and Japanese exist |
| My trips and its sign-in, unsubscribe page | |
| Older share and traveller-form links that have no trip page | Newer ones already follow the language |
| Itinerary PDF downloaded by staff | Often forwarded to the client |

Smaller points: the client's language is saved as a word ("Spanish") in a list that offers Arabic and lacks Portuguese, Dutch and Korean; the website chat records only English or Spanish; the AI agents' drafts have no rule forcing the client's language.

## 2. Size of the job

Counted by script on the code of 2026-12-30. Treat the figures as within about 20%: some are not really screen text, and some text built in unusual ways is missed. "Phrases" means different phrases; a repeated "Save" counts once.

### Staff screens

| Sidebar area | Phrases |
|---|---|
| Sidebar, top bar, shared pop-ups; sign-in and sign-up | 360 |
| Home and Reports | 220 |
| Communicate (inbox, WhatsApp, leads, Copilot) | 740 |
| Sell (Quote Builder, quotes, bookings, itineraries, trip plans, sales board) | 1,060 |
| Contacts (clients, partners, suppliers, team) | 880 |
| Operate (tasks, departures, documents) | 490 |
| Finance | 390 |
| Products (tours, extras) | 310 |
| Rates | 760 |
| Settings and Publish | 1,150 |
| Smaller leftovers, and traveller pages inside the app | 210 |
| Platform admin (only the owner sees it: **leave in English**) | 200 |

About **6,600** phrases to translate. On top of that:

- **Messages from the server** (errors and confirmations): about 1,400.
- **Shared wording in `lib/`** (status names, notices): up to 1,300. Part of this is instructions to the AI, which stay English.

So the app is roughly **8,000 to 9,000 phrases**.

### Public site

- Marketing pages (home, pricing, demo, contact): about **400**.
- Help pages: about **5,200**, long paragraphs, with screenshots of English screens.

### Things that are more than translation

- **Dates and numbers.** About 300 places format a date or number, many fixed to British or American style. Spain writes `30/12/2026` and `1.250,50 €`.
- **Typing numbers.** A Spanish user types `12,50`. There are about 160 number boxes and 90 places that read a typed value. Each needs checking, so a price is never read wrongly.
- **Spreadsheets.** Spanish Excel writes decimals with a comma. The rate imports read only `12.50` today.
- **Plurals.** About 190 places build "1 day / 2 days" by adding an "s". They need proper plural rules.
- **Longer text.** Spanish runs about 20–30% longer. About 580 table headings and 400 spots that cut or forbid line breaks need a visual check.
- **Page weight.** The browser code has a fixed size limit (2720 KB since 2026-12-31). The translation files will be loaded as data, only the active language, so they do not count against it. The translation tool itself adds a little; if it does not fit, the owner is asked first.
- **New English keeps arriving.** Other work adds screens every day. An automatic check must fail when a translated area gets English text with no translation.

## 3. How it would work

- **No outside translation tool** (changed while building stage 1; the first draft said `next-intl`). The English stays in the screens and is the key: `t('Sign out')`. Each other language is one plain list per area in `public/locales/<code>/`, loaded only when used. English users see no change, the page code does not grow with each language, and a missing phrase shows in English. Code: `lib/i18n/`, `components/i18n/`.
- `lib/__tests__/i18n.test.ts` fails when a translated screen has a phrase with no translation, or English typed straight into it. Each stage adds its screens to the list there.
- A person's choice is saved with their login, so no database change was needed. A language still being built (French, Japanese) shows only to platform staff and at `/settings/profile?languages=preview`.
- Web addresses of the app stay the same. Public pages get their own Spanish addresses (`/es/...`) so Google can find them.
- **Who sees which language**
  - A **company** has a default language for its staff.
  - Each **person** can change their own in Profile.
  - Each **client** has their own language for everything they receive (already works for quotes).
  - AI instructions, and supplier documents, stay in English for now.
- What the company typed itself (tour names, notes, rate names) is never translated on staff screens.
- Spanish stays switched off for companies until the daily screens are complete, so nobody sees a half-translated app. A test company gets it from the first stage.

## 4. Stages

Each line is one or a few small pull requests. Nothing is merged, deployed or changed in the database without the owner's yes.

| Stage | What | Pull requests |
|---|---|---|
| 1 | **Built.** Foundation, language choice for each person, date and money formats, the missing-translation check, sidebar, top bar, settings menu, search box and sign-in in Spanish. The notification bell waits for other work on it to land; the company-default setting comes with stage 7 | 1 |
| 2 | What travellers receive: close the gaps in section 1; make customer and website Spanish use one tone | 2–3 |
| 3 | **Built.** Daily selling: Quote Builder, quotes, bookings, itineraries, trip plans, sales board (with their server messages) | 4–5 |
| 4 | Communicate, Home, Reports | 3 |
| 5 | Contacts, Operate, Finance. **Built:** invoices, unpaid invoices, payment reminders, payments, receipts, supplier bills, expenses, commissions. Contacts: clients (list, one client, new, edit, past clients, duplicates), partners, suppliers (list, one supplier, properties, documents, days off, network, sign-in requests), team (users and invitations, staff directory, departments). Operate: tasks (with the rate requests to suppliers), client follow-ups, departures and the capacity calendar, documents (the hub, supplier documents, one voucher and its edit page; the voucher itself stays in English), the booking calendar, today's trips. Reports: profit & loss (the list and one trip), the Reports page (Analytics, Finance, Copilot). Resources, restaurants, airport staff | 4 |
| 6 | **Built:** Products (the tour manager and its day editor, the tour inventory, one tour, a variation's options, extras); Rates part 1 (overview, rates check, hotels, cruises, land packages, fixed costs, the rate-sheet reader, the Import / Export menu). Rates part 2 (transport, guides, meals, attractions, flights, trains, services, tipping, activities), and the ready-made choices every new company starts with (`lib/i18n/ready-made-choices.ts`). Settings part 1: profile, email and signatures, notifications, company, customer pages, billing, approvals, seats, AI agents. Settings part 2: pricing, currencies, seasons, sales, supplier network, trip building, messaging, content and AI. Publish: the overview, look, own-website code, address, Google reviews and each tour's page. Home (the dashboard), Copilot and Leads. Inbox part 1: email (reading, writing, folders, rules, scheduled) and the combined inbox with website chat. WhatsApp: chats, voice notes, follow-ups, blocking, translation, Copilot suggestions (the old message reader is retired, its page only forwards to the Quote Builder). Notifications: the bell, the Notifications page, phone alerts and alert emails. Alerts are stored in English and matched to a pattern when shown or sent (`lib/bell-words.ts`), so a new alert needs its pattern added there. Small screens: error and not-found pages, sign-up, the setup wizard, the invitation page with its two emails, the contract page's own labels (the contract stays in the client's language) and the trip cash form. Someone with no login gets the sender's language: the invitation and trip cash links carry `?lang=`, and the trip cash page also offers English. Driver and supplier pages: the driver's tap page, a supplier's reply page, own page, sign-in and home (`link-pages.json`), and the WhatsApp texts and emails that carry their links. All follow the sender's language (`letterWords`, `linkIn`) and offer English (`LinkLanguage`); a page drawn by the server uses `<Say>`. A supplier who comes by the website's own sign-in link starts in English and can switch there (`LinkLanguage` offers every released language). Messages from the server, with their names and figures (`server.json`, listed in `lib/i18n/server-messages.ts`): a route still answers in English and `t()` finds the sentence by its fixed words (`lib/i18n/sentences.ts`), including the pricing engine's reasons and the import sheets' row reasons. A reworded server message must be reworded there too; `server-messages.test.ts` says which. Developer messages (API misuse, feeds, server setup) stay English. Next: comma decimals in imports | 4–5 |
| 7 | **Spanish switched on for companies (2027-01-02):** it is in `RELEASED_LANGUAGES`, so everyone sees the language choice on Profile, a company sets its team's language in Settings → Company (`tenants.locale`; a person's own choice wins), the setup wizard offers Spanish as ready, and the supplier and driver pages always offer both languages. No live company had Spanish saved, so nobody's screens changed by themselves. **Public website (built):** the home page, Pricing, About, Contact, Demo and Integrations in Spanish under `/es` (`/es/pricing`, …); English keeps its addresses. A page's sentences are marked `w('…')` (or `s('…')` for lists), its Spanish is in `lib/site/es/<page>.json` (shared ones in `common.json`), and the `/es` route hands the list to the page from the server, so the Spanish is in the page as sent and no list is added to the app's own files. `lib/site/paths.ts` names the pages each language has; links, the sitemap and the `hreflang` tags follow it, and `lib/__tests__/site-words.test.ts` fails on a missing or unused sentence. Tone: tú. Screenshots stay English. The contact form's server answers are listed in the page (`SERVER_SAYS`). The demo video is English. **Help pages (built):** all 50 under `/es/docs`. Each is a translated copy of its English page (`app/(public)/es/docs/<page>/page.tsx`), listed in `SITE_DOCS` (`lib/site/paths.ts`); its first line records the English page it was made from, and `lib/__tests__/site-docs.test.ts` fails when that English page changes, naming the copy to bring up to date. The contents list's Spanish is `lib/site/es/docs-toc.json`; the frame (`app/(public)/docs/frame.tsx`) gets its labels from the server. Screenshots in the help pages are English. **Blog (built, waits for migration 572):** a post may be written in Spanish; `/es/blog` lists the Spanish posts in a Spanish frame, and a Spanish post's page (still `/blog/<slug>`) speaks Spanish and links to the Spanish website. The frame's words are `lib/blog/words.ts`. No Spanish post exists yet. **Not built:** the legal pages stay English | 2 |
| 8 | Help pages in Spanish, most-used first | several |
| 9 | Japanese, then French: new language files, speaker check, layout check | per language |

The Quote Builder is being worked on often. Its stage should be timed so two pieces of work do not collide.

## 5. Outside translation, but it affects selling in Spain

- **Invoicing law (Veri*factu).** Spain requires invoicing software to keep tamper-proof invoice records, add a QR code, and have a signed statement from the software maker. The start date is unsettled: 2027 in most sources, October 2028 in the newest, which were not yet confirmed. Translating the invoice does **not** make Autoura compliant. A Spanish accountant or lawyer should confirm what applies before Autoura invoices are promoted to Spanish companies.
- **Privacy and terms** in Spanish should be checked by someone legal, not only translated.

## 6. Choices

Answered by the owner, 2026-12-30:

| # | Question | Decision |
|---|---|---|
| C1 | Which Spanish? | **Spain first.** No slang. A small Latin American version can be added later (only the words that differ). |
| C2 | "Tú" or "usted"? | **"Tú" on staff screens, "usted" to travellers, suppliers, guides and drivers, and on company websites.** The website wording is changed to "usted" in stage 2. |
| C3 | What first? | **The order in section 4:** language setting, then travellers, then daily selling. |
| C5 | Who checks the Spanish? | **The owner**, with help. For each area: one sheet with English and Spanish side by side. Contract terms and privacy text should still be read by someone legal (section 5). |

Proposed, stands unless the owner says otherwise:

| # | Question | Proposal |
|---|---|---|
| C4 | Who chooses the language? | Company default, each person can change it, each client has their own. |
| C6 | Public site and help pages | Marketing pages with stage 7, help pages after that. |

## 7. French

Answered by the owner, 2027-01-02:

| # | Question | Decision |
|---|---|---|
| F1 | Which French? | **France.** |
| F2 | "Vous" or "tu"? | **"Vous" everywhere:** travellers, suppliers, staff screens, website and help pages. |
| F3 | What first? | **The same order as Spanish:** what travellers receive, then the staff screens, then the website, help pages and blog. |
| F4 | Who checks it? | **The owner**, one check sheet per stage. Contract clauses should also be read by someone legal. |

| Stage | What | State |
|---|---|---|
| F-1 | What travellers receive: invoice, receipt, contract, payment reminders, booking confirmation, pickup and day messages, status messages, review request, itinerary (page, PDF, email, WhatsApp), trip plans, My trips, sign-in, unsubscribe. Quotes, the quote page and the trip page were already in French | **Built** |
| F-2 | The staff screens' lists (`public/locales/fr/`, 13,197 phrases), all written | **Built** |
| F-3 | French switched on for companies (`RELEASED_LANGUAGES`), released on the owner's word of 2027-01-02, before the wording was read | **Built** |
| F-4 | Public website, help pages, blog | **Website built:** home, Pricing, About, Contact, Demo and Integrations under `/fr`, same pattern as `/es` (`lib/site/fr/*.json`, `SITE_PAGES`). The full menu bar shows only where it fits, by language. **Help pages built:** all 51 and the contents page under `/fr/docs`, same pattern as Spanish (first line names the English page each copy was made from). **Blog (live, migration 573 applied 2027-01-02):** same pattern as Spanish: `/fr/blog` lists the French posts in a French frame, and a French post's page (`/blog/<slug>`) speaks French and links to the French website. The first French post was published on 2027-01-02. |

French words: devis (quote), acompte (deposit), solde (balance), itinéraire, programme (trip plan), prise en charge (pickup), chauffeur, e-mail, "Bonjour {name}," as the greeting. French leaves a space before `:` `;` `!` `?` and `%`.

Still English-style in French: about 48 places where the screen itself joins a label and its value ("Devis: 12", no space before the colon).

## 8. Japanese

Answered by the owner, 2027-01-02:

| # | Question | Decision |
|---|---|---|
| J1 | Which tone? | **Staff screens, website and help pages: polite and plain (です・ます).** Travellers keep the very polite customer language the quotes already use ("{name} 様", お客様, 弊社). |
| J2 | What first? | **The same order as Spanish and French.** |
| J3 | Who checks it? | **The owner**, one check sheet per stage. Contract clauses should also be read by someone legal. |

| Stage | What | State |
|---|---|---|
| J-1 | What travellers receive: invoice, receipt, contract, payment reminders, booking confirmation, pickup and day messages, status messages, itinerary (page, PDF, email, WhatsApp), trip plans, My trips, sign-in, unsubscribe. Quotes, the quote page, the trip page and the review request were already in Japanese | **Live** |
| J-2 | The staff screens' lists (`public/locales/ja/`, 29 areas). A person can choose 日本語 in their own profile; companies cannot yet | **Built** |
| J-3 | Japanese switched on for companies (`RELEASED_LANGUAGES`) | |
| J-4 | Public website, help pages, blog | |

Japanese words: お見積もり (quote), デポジット (deposit), 残金 (balance), 請求書 (invoice), 領収書 (receipt), 旅程 (itinerary), プラン (trip plan), お迎え (pickup), ドライバー (driver), ガイド, ご予約 (booking).

How Japanese differs from Spanish and French:

- A message greets by the whole name (`greetingName`), since 様 follows it; a customer with no name is お客様.
- Dates are 2027年4月1日, a list is joined with 、 and a label ends in ：.
- There are no spaces between words, so `lib/pdf/line-units.ts` says where a PDF line may break (never before 。 or 、). Chinese quotes use it too.
- A browser may break a Japanese line between any two characters, so `app/globals.css` breaks between phrases, keeps status labels whole and lets a table that no longer fits scroll.
- A full stop typed after a translated piece is `t('.')`, which is 。 in Japanese. Percentages and durations go through `percentSign` and `durationIn` (`lib/i18n/core.ts`): 45%, 3時間25分.
- Lists typed by staff may be separated by 、 as well as a comma.
- Money received from a client is 入金済み / 未入金; money paid to a supplier is 支払い済み / 未払い.
- A Japanese document always needs the Noto Sans JP typeface, even when every name in it is in Latin letters (`ownWords`).
