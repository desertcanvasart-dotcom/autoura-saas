# Reading a supplier's rate sheet with AI

Status (2026-12-07): **stages A (Nile cruises, #974) and B (hotels, #975) are live.** First live reading (Hamees, cruises): every cabin price right; the suites' price for three was read as the price for one, which is now refused. First live hotel reading (Madinat Makadi, 7 hotels): all 258 prices right; one week was put in the wrong season, and a season whose days do not add up can no longer be saved without a look.

Decided by the owner on 2026-12-07: cruises first, then hotels; passports are asked once per sheet with nothing chosen in advance; everything is worked out to per person per night with the sum shown; hotel periods go up to 24 in stage B; pasted emails and WhatsApp messages are read too, since most suppliers send rates on request; for hotels, one main room per hotel is saved, and the person picks it from the sheet.

## 1. In short

You upload a supplier's rate sheet (a PDF or a picture). AI reads the seasons and prices into a table beside the original. You correct it, see what would change in your rates, and save. Nothing is saved before that.

**Recommended first stage: Nile cruises. Hotels second.** Live records on 7 December 2026, four companies together:

| | Rates | Dated prices to type | Rates with no price after 30 April 2027 |
|---|---|---|---|
| Nile cruises | 459 | 2,031 | 307 |
| Hotels | 52 | 153 | 46 |

Cruises hold 93% of the typing. Most of both run out on 30 April 2027, so the tool is most useful if it is ready before next season's sheets arrive.

## 2. What you would see

1. **Upload.** On Rates → Nile Cruises, "Read a rate sheet". Choose the supplier and the file (PDF, JPG, PNG or WebP, up to 20 MB).
2. **Check what was read.** The original is on one side, the table on the other: ship, cabin, nights, dates, prices, currency. Each value shows the words on the sheet it came from. Anything missing or unclear is empty and marked.
3. **Say what the prices mean**, if the sheet does not: per person or per cabin, per night or per cruise, which passports.
4. **See what would change.** Each line is one of:
   - **New**: dates this rate does not have yet
   - **Same**: already saved with the same price
   - **Changed**: same dates, old price → new price
   - **Overlaps**: dates partly cover a saved period. You choose: keep the old one, replace it, or correct the dates
   - **New ship or cabin**: not in your rates. You link it to an existing one or add it
5. **Save** the lines you ticked. Saved periods the sheet does not mention stay as they are. The original is kept in the supplier's Documents tab as a "Rate sheet".

Empty required values block saving that line. Other lines can still be saved.

## 3. Decisions for you

| # | Question | Recommendation |
|---|---|---|
| 1 | Which rates first? | **Cruises, then hotels.** Hotels use the same screen but need decision 4 as well |
| 2 | The sheet gives one price and says nothing about passports. Use it for both EU and non-EU? | **Ask once per sheet**, with nothing chosen in advance. The spreadsheet import copies it to both without asking |
| 3 | The sheet prices per cabin, per room or per whole cruise, or gives the single supplement as a percentage. Autoura stores per person per night, as amounts. Should it do the sum? | **Yes, after you confirm what the price means, with the sum shown.** Example: $1,376 per person for 4 nights → $344 a night. If the number of nights is not stated, you fill it in |
| 4 | A hotel rate holds at most 6 dated periods; a cruise holds 24. Twelve of Travel2Egypt's 17 hotels already have 4 or 5, so next year's would not fit. Raise it? | **Yes, to 24, in the hotel stage** |
| 5 | Can you give me 3 to 5 real sheets to test with? None are stored in Autoura yet | **Yes: different suppliers, including a bad photo or scan.** They would be read by the same AI service that reads your supplier bills, and not added to the code. Without them I can only test with made-up sheets |

## 4. Stages

| Stage | What |
|---|---|
| **A. Cruises** | Upload, reading, checking screen, comparison with saved rates, saving, original kept in Documents |
| **B. Hotels** | The same for hotels, plus more periods per rate (decision 4) |
| **C. Later, only if wanted** | Other rates (mostly one price each, so less typing saved); Excel and Word files; using one checked sheet in several of your companies |

Not in A or B:
- **Your other companies.** Each company's rates are separate, so the same sheet is uploaded and checked once in each.
- **Extras on the sheet**, such as child prices, Christmas dinners and cancellation terms. They are listed on the checking screen so you know they exist, but not saved as prices.
- **Hotel room types.** Autoura's hotel rates have no room type in use today (blank on all of them). If a hotel sheet prices several rooms, you choose which one to save. A new hotel's notes say which room its prices are for. Prices with other meals than the saved rate are refused.

## 5. How it works today

| Part | Where | What it means for this |
|---|---|---|
| Dated prices | `lib/rates/rate-seasons.ts` | Per person per night in a double, single supplement, triple reduction; EU and non-EU; one currency per rate. If two periods overlap, the shorter one sets the price |
| Spreadsheet import | `app/api/rates/bulk/import`, `lib/rates/rate-sheet.ts` | Checks and saves one line per dated period. **Reuse**, with the gaps below |
| Bill reader | `app/api/ai/parse-supplier-invoice` | Upload, AI call, spending limit, managers only. **Reuse the pattern.** It does not show the original beside the result |
| Supplier documents | `app/api/suppliers/[id]/contracts` | Private storage, already has a "Rate sheet" type. **Reuse** |
| Change history | `rate_audit_log` | Already records every rate before and after a change |

### Gaps in the import to close
1. **It replaces all of a rate's periods with those in the file.** A sheet for next season would delete this season. The new screen must send saved and new periods together.
2. **A blank single supplement is stored as 0**, so a single traveller pays nothing extra. The new screen must ask: an amount, or "none".
3. **A blank non-EU price is filled with the EU price** (decision 2).
4. **It does not notice if someone changed the rate meanwhile.** Saving must stop and compare again.
5. **Its preview checks the file but does not compare it with saved prices.**

The spreadsheet import itself keeps working as it does now.

## 6. Safeguards

- Managers, admins and owners only, as for rates today. Everything is read and saved within the signed-in company.
- The AI only returns a table in a fixed form. It has no access to rates and cannot save. Text in the file is treated as content, never as instructions.
- The app checks every value again: real dates, start before end, supported currency, positive prices, and your own cabin names.
- A long sheet can take a few minutes. The connection is kept open meanwhile (`lib/keep-waiting.ts`).
- If a long sheet is only partly read, it says so and stops. It never shows part of a sheet as the whole.
- The comparison with saved rates is done by the app, not by the AI.

## 7. Done, for each stage

A pull request with tests; tried on screen with a clean PDF, a photo, and a sheet with missing or unclear values; type check and full test run passing; docs page updated. Merging and saving live rates need the owner's OK. Stage A should need no database change.

## 8. Noticed in the live rates, not part of this work

In 1,125 of 2,192 dated hotel and cruise prices (including the sandbox), EU passports pay more than non-EU, often by about 16%. That is close to the difference between a euro and a dollar amount, so some may be one price entered in two currencies. They may also be right. Worth checking one against its original sheet, for example **La Terras, 3 nights, summer 2026** at Travel2Egypt: 84 EU, 72 non-EU, both saved as USD.
