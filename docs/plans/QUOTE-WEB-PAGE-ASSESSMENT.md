# Branded quote web page, sent with the PDF — assessment

Status: **assessment only**, 2026-12-03. No code and no database writes were made.

**What the owner asked for.** A quote can go out with a link to a branded web page as well as the PDF. The PDF stays, for the times it is needed. Whoever sends the quote chooses the web page, the PDF or both, by email or WhatsApp alike (section 5). The web page is the nicer first look for the customer: a good design, pictures, and the company's website colours.

---

## 1. What exists today

| Piece | Where | What it does now |
|---|---|---|
| Sending a quote | `lib/quotes/send-quote.ts` | One place for the email and WhatsApp sends (used by the Send buttons and by approved agent proposals). Runs the completeness and deliverable-price checks, renders the PDF, sends it and marks the quote `sent`. The email deliberately has **no** "view online" link, because `/quotes/…` was the staff page and customers who clicked it landed on `/login`. |
| PDFs | `components/pdf/B2CQuotePDF.tsx`, `B2BQuotePDF.tsx`, `lib/quotes/fresh-quote-pdf.ts` | React-PDF on the company letterhead (`loadDocumentIdentity`). WhatsApp gets a fresh signed link to a file in the private `quote-pdfs` bucket on every send. |
| Share link | `app/share/[token]/page.tsx`, `lib/itinerary-share.ts`, migrations 253 and 364 | A public page for an **itinerary**, opened with a token. The token is 192 random bits, a revoked token gives a 404, and all reads use the service role on the server. Data reaches the page only through `toClientItinerary()`, an allowlist that is tested so that costs cannot get through. It counts views (`view_count`, `last_viewed_at`) and fires `itinerary.viewed` once per visit. It re-checks the price on every view. It is branded only with `logo_url` and `primary_color`. It has a trip chat and a "report a problem" box. |
| Company branding | `tenants.logo_url`, `tenants.primary_color` (and `secondary_color`) | The simple brand. In live data all 10 companies have a colour, but only **1 of 10 has a logo**. |
| Website design | `lib/publish/brand.ts` (`publish_sites.brand`), `sites/themes/*` | The full brand: a 4-colour palette (primary, accent, ink, surface), a font pair from a fixed list, a tone, and one of three archetype layouts. `resolveBrand()` falls back to the archetype's default field by field. Only **2 companies** have a Publish site so far. |
| Website renderer | `sites/` (a separate Next.js app, the Railway service `publish-sites`) | Serves each company's site by hostname. It has **no database credentials** and reads everything through the internal API (`lib/publish/contract.ts`). Its parts include `RouteMap`, `GalleryRail`, `BookingCard`, `TourFacts`, `SiteArt` (a colour panel when there is no photo) and `BrandMark`. |
| Images | `tour_templates.image_url` and `gallery_urls`, the `publish-media` bucket (public) | **20 of 74 tours have a photo.** Hotels, cruises and attractions have **no image column at all.** `sites/lib/photos.ts` has a photo library matched by keyword, but it uses Wikimedia Commons images and is turned off for live sites, because of the credit the licences require. A licensed library is still undecided (operator, 2026-10-28). |
| Quote statuses and events | `lib/quotes/quote-status.ts`, `lib/events/catalogue.ts` | B2C already has `viewed` and `accepted` statuses and a `viewed_at` column. The `quote.viewed` and `quote.accepted` events fire from a database trigger whenever the status changes. **Nothing sets `viewed` today.** B2B has no `viewed` status. |

---

## 2. What can be reused

- **The share-link pattern, whole.** That covers the token generator and its validator, the service-role server page, the allowlist projection, revocation, the view counter, and an event once per visit (`viewIsNewVisit`). The quote page should be a sibling of the share page, built the same way, not a variant of the staff quote page.
- **The itinerary content.** Every B2C quote in live data has an `itinerary_id`. Days, cities, sights and overnight properties can come through `toClientItinerary()` unchanged. A calculator quote has no itinerary, so it shows the trip name, the price and the included items only.
- **The price shown is the one on the quote row** (`selling_price`, `price_per_person`, `currency`, `valid_until`). It is not worked out again. The page must match the PDF that went with it to the cent. `priceGates()` has already run when the link is sent.
- **The "what's included" labels** that the PDF builds from `cost_breakdown`. Only the labels are used, never the amounts (see section 4).
- **Look and parts from the Publish themes.** These are the brand CSS variables, the font pairs (`sites/themes/fonts.ts`), `SiteArt` for days with no photo, `RouteMap` and the gallery rail. They should be **moved into a shared package**, not served from the `sites/` app. Section 3 explains why.
- **The send code.** Both channels already build their message in one place, so adding a link is a small change there.
- **Events and webhooks.** Setting `status = 'viewed'` / `'accepted'` fires `quote.viewed` / `quote.accepted` to the company's receivers with no new event code.

---

## 3. How the page picks up the company's look

Here is the order the page looks in, best first:

1. **The company has a Publish site:** use `resolveBrand(site.archetype, site.brand)`. That gives the full palette, the font pair and the archetype's header style, so the quote looks like a page of their website, and the logo comes from `BrandMark`. Add a "Back to our website" link to the site's domain.
2. **No Publish site:** use `tenants.primary_color` (and `secondary_color` as the accent, if it is set), with ink and surface taken from the `modern` archetype's defaults and the `modern` font pair. This is what the share page does today, with a better layout.
3. **No logo** (9 of 10 companies today): show the company name set in the display font, as the share page and `BrandMark` already do.

**Where the page is served.** We recommend the **main app**, at `app/q/[token]`, on the app's domain. The `sites/` renderer is deliberately kept without database access. Giving it a quote, with costs one join away, would break that design. It would also only work for the 2 companies that have a site. The look can still be the same: the brand layer is CSS variables and a font pair, which the main app can load from the same shared modules.

**Later (optional):** the page can be served at `quote.<their-domain>` or `<their-domain>/q/…` by adding a quote endpoint to the internal API. That endpoint would return only the projected, cost-free payload. This is for companies whose domain is already connected in Publish.

**Pictures, in order of preference:**

1. The tour's own photos (`tour_templates.image_url` and `gallery_urls`, via the same filter `lib/publish/tour-facts.ts` uses, which accepts only `https` addresses).
2. Photos of the city or sight from a **licensed** library. That library needs a decision first (section 7).
3. A `SiteArt` colour panel in the company's palette.

Hotels and cruises have no photos stored, so a hotel's name shows as text until photos are added.

---

## 4. Privacy

- **The link cannot be guessed.** Use the same 192-bit base64url token as the share link, checked by the same regular expression. Anything unknown, revoked or expired gives a plain 404 that looks the same as a link that never existed.
- **It is its own table, not `itinerary_shares`.** A new `quote_links` table with `tenant_id`, `quote_type`, `quote_id`, `token`, `created_at`, `expires_at`, `revoked_at`, `view_count`, `first_viewed_at`, `last_viewed_at`, `accepted_at` and `accepted_name`. It has RLS with no anon policies, like migration 253. The link is made only when the page is sent (section 5). It needs its own table because a quote has a version and a validity date, while an itinerary share is meant to live for the whole trip and always show the latest version.
- **Expiry.** The default is the quote's `valid_until` plus a grace period (for example 30 days). After `valid_until`, the page still opens but says **"This quote has expired — contact us for an updated price"**, shows no price and has no Accept button. Once past `expires_at` the link gives a 404. Re-quoting or sending again revokes the old link and makes a new one.
- **No costs or margins.** The page reads quote columns **by name**, never `*`. That means `quote_number`, `num_travelers`, `tier`, `selling_price`, `price_per_person`, `currency`, `valid_until` and `client_notes`. It never reads `total_cost`, `margin_percent`, `season_percent`, `season_premium`, `internal_notes` or the amounts in `cost_breakdown`. Everything passes through a `toClientQuote()` allowlist, with a test that seeds every cost field and proves that none of them comes out (the same as the existing share tests). Supplier names do not appear. Hotel names appear only if the PDF already shows them.
- **Personal details.** Show the customer's first name only. Do not show their email, phone or nationality. Add `noindex` and `Referrer-Policy: no-referrer`, and allow the route through middleware the same way as `/share`.
- **B2B rate sheets** are net rates meant for the partner only. Leave them **out of stage 1** (section 7).

---

## 5. How it's sent: the person chooses the web page, the PDF or both

Owner, 2026-12-03: whoever sends the quote chooses what goes, depending on the conversation and how the customer is reacting. The choice works the same way for email and for WhatsApp.

### The Send dialog

Today the Email and WhatsApp buttons on the quote page (`app/quotes/b2c/[id]/page.tsx` and the B2B page) open a plain yes/no confirmation and then post to `/send` or `/send-whatsapp`. That confirmation becomes a small dialog. The channel is already chosen by the button that was pressed:

```
Send quote Q-2026-0142 to Sarah by WhatsApp
  What to send
   (•) Web page            the branded page; they can download the PDF from it
   ( ) PDF                 the file only, as today
   ( ) Both                the page link with the PDF attached
  To: +44 7700 900123                                   [Cancel] [Send]
```

- **One choice, three options.** Each option has a one-line hint underneath. With **PDF**, the hint also says: "We won't know if they open it."
- **What the customer will see.** A short preview of the message text updates as the choice changes. A "Preview page" link opens the page as the customer will see it, in a new tab with a staff-only banner. Staff visits are never counted as views.
- **The existing checks stay ahead of the choice.** The unpriced-services warning (`allow_incomplete`) and the deliverable-price gate run whatever is chosen, because the page shows the same price as the PDF.
- **No customer email or phone:** the button stays greyed out, as now.

### What each choice sends

| Choice | Email | WhatsApp |
|---|---|---|
| **Web page** | A short email with a main button, "View your quote", through `viewQuoteUrl`. No attachment. | A text message with the link. WhatsApp shows its preview card (photo, trip name, company) from the page's Open Graph tags. No media. |
| **PDF** | As today: the PDF is attached and there is no link. | As today: the PDF goes as media, with the text summary. |
| **Both** | The button **and** the PDF attached. | The PDF goes as media, and the link goes in the message text as a line, "✨ See your trip online: <link>". |

On WhatsApp, a message that carries media does not show a link preview card; the link in the text is still tappable. That is why **Web page** is the better first look on WhatsApp: it is the only choice that shows the card.

The page always has a **"Download PDF"** button, so a customer sent only the page can still get the file. That button renders the PDF of the quote version the link belongs to, when it is pressed, so a page-only send still renders nothing up front. It counts no extra view, because the page has already counted the visit.

### Default

- **Email: Both.** An attachment costs nothing in an email, customers who print or forward still have the file, and the button above it is the first thing they see.
- **WhatsApp: Web page.** The preview card is the nicer first look, the message stays short on a phone, and the PDF is one tap away on the page.
- **After that, the dialog remembers** the last choice made for that quote, on that channel. A follow-up after a "can you send me the PDF?" goes out the way the person last chose.
- We do not remember the choice across quotes, per person or per customer. Defaults that change by themselves are hard to predict, and the dialog makes the choice visible every time anyway.

This is a recommendation for the owner to confirm (decision 8 in section 7).

### In the code

- `SendQuoteInput` gets `parts: 'page' | 'pdf' | 'both'`. **When `parts` is left out, it means `pdf`**, exactly today's behaviour. API callers, the agent API and approved agent proposals that were made before this change keep working unchanged. The dialog always sends `parts` explicitly.
- The link is made only when `parts` includes the page. A **PDF** send makes no link and does not revoke a live one.
- The PDF is rendered only when `parts` includes it, which saves the render and the upload on a page-only send.
- **Record what went.** `sent_via` stays the channel. A new `sent_parts` value (`page`, `pdf` or `both`) is stored on the quote and on the quote's activity line ("Sent by WhatsApp — web page"). It is also added to the `quote.sent` event data as an extra field, which webhook receivers that ignore unknown fields can skip.
- **AI agent proposals** carry `parts` in their payload. The approval card shows it ("WhatsApp — web page and PDF"), and the person approving can change it before approving. An agent that does not set it gets the channel's default above.
- **Staff "Copy link"** on the quote page makes or reuses the link without sending anything, for messages typed by hand in the Inbox or from Copilot drafts. It counts as a page send for `sent_parts` only when the person actually sends the message, so on its own it records nothing.

---

## 6. "Viewed" and accepting from the page

**Viewed.** The first visit to the page sets `quote_links.first_viewed_at`. If the quote is `sent`, it also moves the B2C quote to `viewed` (`viewed_at = now()`), which fires `quote.viewed` through the existing trigger. A new visit (by the share page's 30-minute rule) updates `last_viewed_at` and `view_count`, and alerts the assigned person through the bell. Visits by staff are not counted: a signed-in user of the same company skips the counter.

Link-preview bots (WhatsApp, Gmail) fetch the page as soon as the message is sent. A view therefore counts only when it comes from a **browser**. The page counts the view with a small call after it loads, not when the server renders it, so preview bots, which do not run scripts, are not counted.

**Accepting.** An "Accept this quote" button opens a short confirmation: their name (filled in), a tick box for the company's terms if it has any, and Confirm. On Confirm, the server:

- checks that the link is live, the quote has not expired and it has not been accepted already;
- sets `accepted_at` and `accepted_name`, and moves the quote to `accepted`, which fires `quote.accepted`;
- alerts the team.

**It does not create a booking or take payment** in stage 1. The team still converts the quote to a booking, as now. Payment links can come later, through the existing billing.

The other choices are **"Ask a question"**, which opens WhatsApp or email to the company with the quote number filled in, and an optional **"Not for me"** (`rejected`), which asks for a reason.

**Rate limits.** Accepting and viewing reuse the shared limiter (migration 427), like the share page's chat and report routes.

---

## 7. Open decisions for the owner

1. **B2B too, or B2C only?** We recommend **B2C only first**. A partner's rate sheet is a table for their own use, and a polished page matters less there. Pages for B2B would also need a `viewed` status added.
2. **What does Accept do?** We recommend that it only **marks the quote accepted and alerts the team**. The alternatives are to make a booking straight away, or to ask for a deposit (which needs payment links).
3. **How long does a link live?** We recommend `valid_until` + 30 days. After the validity date, the page still opens but shows "expired, contact us".
4. **Pictures.** Today only the tour's own photos can be used, and 54 of 74 tours have none. Should we buy or choose a licensed photo library for Egypt's sights (the decision pending since 2026-10-28), or ask the companies to add photos to their tours? Until one of these happens, many pages will show colour panels instead of photos.
5. **Which address?** Stage 1 uses the app's domain (`…/q/<token>`). Should a company's own domain (`their-site/q/…`) follow for companies with a Publish site?
6. **When a quote is re-priced or re-sent,** should the old link stop working (we recommend this, so the customer never sees two prices), or should it keep showing the old version?
7. **Show hotel names?** We recommend showing them only where the PDF does today.
8. **Default in the Send dialog.** We recommend **Both** for email and **Web page** for WhatsApp, then the last choice made for that quote on that channel (section 5).

---

## 8. Staged plan (rough sizes)

| Stage | What | Size |
|---|---|---|
| **A. The page** | Migration for `quote_links`. `toClientQuote()` allowlist with tests that prove no costs get out. `app/q/[token]` page that reuses the itinerary projection. Brand from the Publish site, else the tenant's colours. Tour photos, else colour panels. Expired state, `noindex`, middleware allowlist. | **M** (≈ 2–3 days) |
| **B. Send dialog: page, PDF or both** | The Send dialog with the three choices, channel defaults, last choice remembered per quote and channel, a message preview and "Preview page". `parts` in `send-quote.ts` (left out means PDF, as today). Email and WhatsApp messages for each choice. Open Graph preview tags. "Download PDF" on the page. `sent_parts` on the quote, in its activity line and in the `quote.sent` event. `parts` in agent proposals and the approval card. "Copy link" for staff. Revoke on re-price or re-send. | **M** (≈ 2 days) |
| **C. Viewed** | Count views after the page loads in the browser. Set the `viewed` status and `viewed_at`, which fires `quote.viewed`. Bell alert. Skip staff. Rate limit. Show "Viewed 2× · last 3 h ago" on the quote page. | **S** (≈ 1 day) |
| **D. Accept from the page** | Confirmation dialog, accept route, status change, which fires `quote.accepted`. Team alert. "Ask a question" and "Not for me". Tests for expired, already-accepted and revoked links. | **S–M** (≈ 1–2 days) |
| **E. Shared look** | Move the brand CSS, fonts, `SiteArt`, `RouteMap` and gallery rail from `sites/themes` into a shared folder that both apps import. Can run alongside A, but A can start with a copy of the small pieces it needs. | **S–M** |
| **F. Later** | Serve on the company's own domain through the internal API. Licensed photo library. B2B rate-sheet pages. Deposit or payment link on Accept. Languages (Publish already has a language layer). | each **M** |

A, B and C give the owner the main thing they asked for: a branded first look, with the PDF still there whenever the person sending wants it, and the team can see when it has been opened. D is where the page starts to pay off in sales.
