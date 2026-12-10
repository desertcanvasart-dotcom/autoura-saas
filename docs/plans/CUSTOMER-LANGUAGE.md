# Sending the quote and itinerary in the customer's language

Status: **plan, 2026-12-09. Decisions D1–D7 settled by the owner the same day, all as recommended. No code yet.** Asked by the owner: "Is it possible to choose the language of the itinerary that will be sent to the customer after creating the quote?" Today the answer is no.

## 1. What the customer reads today, and in which language

Everything the customer receives is English.

| What | Where in the code | Language today |
|---|---|---|
| Quote PDF | `lib/quotes/fresh-quote-pdf.ts`, `app/api/quotes/*/pdf` | English. The font is Noto Sans JP (`lib/pdf/quote-fonts.ts`), which already draws Latin, Cyrillic, Greek and Japanese. It cannot draw Arabic. |
| Quote web page `/q/<token>` | `app/q/[token]/page.tsx`, `lib/quotes/quote-page-data.ts` | English |
| Trip page and its written story | `lib/trip-page/*` | English. `TRIP_WRITING_LANGUAGE = 'en'`, with the comment "the page's language is the trip's later". |
| Quote email and WhatsApp send text | `lib/quotes/send-quote.ts`, message templates | English (the sender can retype it) |
| Day titles and descriptions, inclusions, exclusions | The itinerary's days, written from the Content Library and Writing Rules | English |

What already exists and is easy to mistake for this:
- **The trip's `language` field is the guide's language.** On the quote page it only adds a label ("2 guests · Japanese").
- **Quote versions** offer a guide in another language at another price. That is not the document's language.
- **Email and WhatsApp Translate** translate the message being typed, not the attached quote.
- **`clients.preferred_language`** exists (migration 129, default 'English'). Nothing reads it for documents.

What can be reused:
- **The website writing engine already writes French and Spanish** (`lib/publish/engine/engine.ts`).
- **The website translator** (`lib/publish/engine/translate.ts`) translates the agency's own words and checks that each translation keeps exactly the facts of the original: the same numbers, currency signs, codes and dates. A failed translation is sent back once, then kept for a person. A person approves each translation.
- **The trip story's approval step:** the sender reads and approves the text, and a fingerprint hides a day's text when that day changes.

## 2. What it would do

On a quote, a **Customer language** choice, next to the Web page / PDF / Both choice when sending.

The customer's text comes in three kinds, each handled differently:

1. **Fixed wording**, such as "Day 1", "Included", "Not included", "Price per person", "Accept this quote", the PDF headings and the email's standard lines. This is translated once per language, checked by a person, and kept in the code. It is never translated by AI each time.
2. **The trip's own text:** the trip name, the day titles and descriptions, inclusions and exclusions, notes to the customer and the approved story. This is translated by AI for this quote. The faithfulness check runs on it (the website translator's check). **The sender reads and approves it before it goes out**, as with the story today. Each day's translation carries a fingerprint of its English text: when a day is edited, only that day's translation is marked out of date and redrafted. Nothing stale is ever shown.
3. **Names stay as written:** hotels, ships, sites and the company name. They are never sent to the translator, as on the website. Dates and prices are formatted for the language (for example, "15 de enero de 2027" and "1.250 €").

It changes:
- **The PDF, the quote page and the trip page** show the chosen language.
- **The send email and WhatsApp text** start in that language. The sender can still edit them.
- **The quote page has a small language switch** (the chosen language and English), so the customer can check the English.
- **The team's own screens stay English.** That is separate from the parked plan to translate the whole app (post-launch, French then Spanish).

## 3. Decisions (settled 2026-12-09, all as recommended)

| # | Question | Decision |
|---|---|---|
| D1 | Which languages first? | **Spanish, French, Japanese, German, Italian.** Japanese is covered by the PDF font already. Arabic later, because it needs right-to-left layouts and another font. |
| D2 | Who approves the translated trip text? | **The person who sends the quote**, in the same place they approve the story. One "Approve all" button, with each day editable. |
| D3 | Where does the language come from? | **The client's preferred language** when it is set, else English. It can be changed per quote. Changing it on the quote saves it on the client too. |
| D4 | Must the customer get the translation before it is approved? | **No.** Until it is approved, sending in that language is blocked, with a clear message. English can always be sent. |
| D5 | Can the customer switch to English on the page? | **Yes**, a small switch on the quote and trip pages. |
| D6 | AI cost | **Translate only on request** (when a language is chosen), and redraft only the days that changed. It uses the existing AI budget guard. |
| D7 | The fixed wording: who checks it? | **I draft it; the owner, or someone who speaks the language, checks each language once** before it is switched on. |

## 4. Stages

**A. The quote in another language (about 3–4 days)**
- A `customer_language` on the quote, and the choice when sending.
- Fixed wording for the PDF and the quote page in the first languages.
- Translation of the trip's text, with the faithfulness check, the approval step and per-day fingerprints.
- The PDF and `/q` read the approved translation. Dates and prices are formatted for the language.

**B. The rest of the customer's journey (about 2–3 days)**
- The trip page and its story in the language. The engine is asked to write in the language directly, rather than translating the English.
- The send email, the WhatsApp text and the standard follow-ups in the language.
- The language switch on the pages.

**C. Afterwards (about 1–2 days)**
- More languages. Chosen 2026-12-10: Portuguese (Brazil), Dutch and Russian first (the PDF font draws them), then Chinese (simplified) and Korean, with their own PDF fonts (Noto Sans SC and KR).
- Copilot replies default to the customer's language: the latest quote's language, else the client card's (`lib/customer-language/reply-language.ts`). Done 2026-12-10.
- ~~Arabic with right-to-left layouts~~: not wanted (owner, 2026-12-10). The companies have no Arabic-speaking customers.

## 5. Risks

- **A wrong translation of what is included.** Guarded by the faithfulness check and by the sender approving the text. Inclusions are facts, so the check is strict on them.
- **A translation going stale after an edit.** Guarded by the per-day fingerprints. A stale day is never shown in the other language.
- **Tone.** The company's Writing Rules go to the translator too, so the voice carries over.
- **The fixed wording, including the legal lines** (deposit, cancellation). A person checks them once per language, never AI each time.
