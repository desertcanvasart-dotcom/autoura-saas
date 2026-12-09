# One trip, several prices: hotel level, guide language, restaurants

Status: **stage 1 live** (2026-12-08): guide language, restaurants and without hotels, up to three other versions, migration 517. **Stage 2 live** (2026-12-08): hotel level, and the ship when ticked; no migration. **Stage 3 built** (2026-12-08): one customer page to switch between the versions sent; no migration. Extends WITH-WITHOUT-HOTEL.md.

## 1. In short

The button "Make a version without hotels" becomes **"Make another version"**. Staff tick what is different, check the result in the Quote Builder and save. The versions stay linked, can be sent together, and the customer accepts one.

## 2. What can differ

| Choice | Options | What changes | What stays |
|---|---|---|---|
| Hotels | Same, another level, or without | Hotel nights, hotel names in the day text | Ship, unless "ship too" is ticked; cars; transfers |
| Guide language | Any language with guides in Rates | Each day's guide, at that language's price | Days, tickets, cars |
| Restaurants | With or without | Separately priced lunches and dinners | Hotel breakfast, meals on board |

Choices can be combined: "Deluxe hotels, Spanish guide". The name is written from the choices.

## 3. How it works

1. On a saved quote: **Make another version**, then tick the differences.
2. The Quote Builder opens with the changes made. It lists what changed and what it could not change. Nothing is saved yet.
3. Staff check and save. The quote page lists every version with its price and the difference from the main quote.
4. When sending, staff tick which versions go in the message.
5. The customer accepts one. The others close.
6. If the main quote changes, its versions say they are out of date. They never change by themselves.

**Nothing is guessed.** No hotel at that level in a city, or no guide in that language: the day keeps what it had and is named in a warning. The version cannot be sent until staff choose a replacement or confirm it as it is.

## 4. Stages

| Stage | What | Size | Database change |
|---|---|---|---|
| 1 | Up to four linked prices. Guide language and restaurants. Sending and accepting for all | Medium to large: 2 or 3 pull requests | Yes |
| 2 | Hotel level | Medium: 1 pull request | No |
| 3 | One customer page where they switch between versions | Medium: 1 or 2 pull requests | Perhaps |

## 5. Decisions for the owner

| # | Question | Recommendation |
|---|---|---|
| 1 | How many versions? | The main quote and up to three more |
| 2 | Does the ship change with the hotel level? | No, unless staff tick it |
| 3 | What goes in "without restaurants"? | Separately priced lunches and dinners. Breakfast and meals on board stay |
| 4 | Adding restaurants to a quote without them? | Build the main quote with restaurants and take them out in the version. The other way, staff choose each restaurant |
| 5 | Several good hotels at one level? | Take the preferred one in Rates; if none is marked, staff choose |
| 6 | Partner quotes? | Not now, as today |
| 7 | Order? | Stages 1, 2, 3 |

## 6. Technical notes

- **Link:** `without_hotels_of` allows one version per main quote (unique index, migration 514). Replace it with a general link and the stored choices; move existing pairs over. Keep the old column until the new code is live.
- **Accepting:** `quote_pair_accepted` handles one other row. With siblings, lock the main quote first, then refuse or close the rest. Test two simultaneous accepts.
- **Places that assume two:** `quote-pair.ts`, `QuotePairCard`, `SendQuoteDialog`, `send-quote.ts`, `B2CQuoteEmail`, `sales_board_cards()`, `otherVersionBooking`, dashboard metrics, the quote page's "other version accepted".
- **Guide language:** use `alignGuideLanguage`, but fix `counterpart` first. It requires the replacement to cover every city the current guide covers, so a guide who does work in the day's city is missed. Match on the day's own city (and the place of each guide on a two-guide day).
- **Hotel level:** `hotelForTier` exists. The Quote Builder's own level change also swaps the ship and clears a night with no match; a version must do neither. `fixNightText` corrects hotel names in the text.
- **Restaurants:** clear the `meals` slot, typed amounts included. Meals also appear in day text, so list those days for staff to read. The lunch and dinner flags follow the sold lines.
- **Travelling guide:** the bed follows the version's hotel, and guide meals need checking when restaurants go.
- **Exchange rates:** a version is priced on the day it is made. Price it with the main quote's rates, so the difference shows only what was changed.

**Proof:** every existing quote and pair keeps its price; a version with no choices ticked equals the main quote; each choice changes only its own lines; one accept closes all the others.

## 7. Not included
Different dates or group sizes, and customers choosing their own hotel on the page.
