# Website and docs compared with the app

7 December 2026. This was a read-only check. The corrections and the new homepage (section 7, steps 1 and 2) followed the same day; sections 2 to 5 describe the site before them.

**How it was done:** every menu area was compared with the homepage, pricing, integrations and docs pages by reading the code. The most important findings were checked a second time, and company switches were read from the live database. Features were not click-tested again, so "in the app" means the screen and its code exist.

## 1. The main finding

The homepage sells one thing: a message becomes a priced PDF. The app now runs the whole customer relationship: enquiry, reply, quote page the customer accepts, trip page, suppliers, payments and review. Most of that is missing from the homepage, and the biggest modules have no docs page.

The site also makes claims that are too big. Both need fixing together: a visitor who tests a false claim will doubt the true ones.

## 2. Module by module

"New" = built since the last full site update on 18 November. "Older" = already there, but never properly presented.

### Communicate
| Feature | What it gives an agency | New? | Homepage | Docs |
|---|---|---|---|---|
| Copilot reply drafts (WhatsApp, email) | A reply is ready; staff check and send it | Older | No | Yes |
| Copilot in email with your real prices and your own instructions | Drafts quote your approved public price for that date and group | New | No | No; docs say the Email tab has no Copilot |
| Drafts to suppliers and partners | Told not to reveal client prices or agree new terms | New | No | No |
| Polish and Translate in email | Rough notes become a finished message; foreign emails become readable | New | Weak | No |
| Two-way WhatsApp translation | You write in your language, the client reads theirs | Older | Weak | Yes |
| WhatsApp follow-up after 24 hours | One click sends an approved message when WhatsApp blocks typing | New | No | No |
| Full email client | Schedule, undo send, reply all, mail rules | Older | No | No |
| Phone and desktop alerts | New email, WhatsApp and leads ring even when the app is closed | Older | No | Weak |
| Reply-time report | How fast each source is answered, and who is still waiting | New | No | No |

### My Company (AI team)
| Feature | What it gives an agency | New? | Homepage | Docs |
|---|---|---|---|---|
| AI agents with a seat | An agent works its own tasks: drafts quotes and replies, hands back when stuck | New | No | Yes |
| Approvals | The agent proposes, a person approves, the app sends | New | No | Yes |
| Seats | Each job is held by a person or an agent, and tasks go to the holder | New | No | Yes |
| API and webhooks | 25 kinds of event and an API for your own systems | New | No (Integrations: yes) | Yes |

### Sell
| Feature | What it gives an agency | New? | Homepage | Docs |
|---|---|---|---|---|
| Quote web page | The customer opens a branded page and taps Accept, Ask a question or Not for me; you see when they look | New | No | No |
| One link from quote to the end of the trip | The same page later shows payments, invoices, guide and driver, updates, passports, extras and chat | New | No | Weak |
| Your look and your own address | Pages use your colours, fonts and logo, at trips.youragency.com | New | No | No |
| Sales board | Every request in a column that moves by itself; lost reasons; gone quiet | New | No | No |
| Quote this tour | A website request opens already laid out and priced | New | No | No |
| Written trip story | AI writes the trip from its facts; staff approve; also in the PDF | New | No | No |
| Checks before saving | Warns about a wrong hotel or ship name, a cruise in the wrong direction, nights with no hotel, long drives | New | Weak | Weak |
| Partner link without price | A partner shows the trip to their own customer | New | No | No |
| Review request | A reminder after the trip, with the message ready in three languages | New | No | No |
| Photos of the sights | Your photo on the day the sight is visited | New | No | No |
| Day-tour deposit | A separate deposit percentage for day tours | New | No | Weak |

### Operate, suppliers and rates
| Feature | What it gives an agency | New? | Homepage | Docs |
|---|---|---|---|---|
| Suppliers answer online | A supplier opens a link, with no login, and accepts, declines or names the car and guide | Older | Weak | Weak |
| Reply deadlines and "who covers it" | Nudges the office, marks "No reply", names the next supplier with cost and days off | Older | No | No |
| Supplier's own page | Requests, jobs, days off and money owed, across agencies | Older | No | Weak |
| Supplier network | Find suppliers whose papers Autoura checked | Older | No | Yes |
| Driving times and long-drive warning | Warns above 5 hours; documents can say "About 3h30 by road" | New | No | No |
| Route map | The trip drawn on a map | New | No | No |
| Hotel and sight positions, area suggestion | Nearby hotels suggest the pricing area | New | No | No |
| Tasks from a trip, departures and capacity, extras | One click creates the operations tasks; overbooking is blocked | Older | No | Yes |

### Products: your own website
| Feature | What it gives an agency | New? | Homepage | Docs |
|---|---|---|---|---|
| Website built from your tours | Tour pages and approved prices in 3 designs, on your own domain | Older | No | **No page at all** |
| Tours on your existing website | Paste a code to show tours and an enquiry form | Older | No | No |
| Several languages, price per guide language | English plus others; a Spanish-guide price can differ | New | No | No |
| AI writing with a fact check, Google reviews, data feed | Text is checked against your own records | Older | No | No |

### Contacts, finance, reports and settings
| Feature | What it gives an agency | New? | Homepage | Docs |
|---|---|---|---|---|
| Enquiry-to-booking report and lost reasons | Where requests stop, and why | New | No | No |
| Needs attention | Unpaid balances, missing passports, no guide, waiting clients | Older | No | Yes |
| AI reads supplier bills | Upload the bill and the fields fill in | Older | No | Yes |
| Several companies, one login | Switch companies, with a role in each | Older | No | Yes |
| Automatic payment reminders, forecast, cash flow | Less chasing; a yearly view | Older | Weak | Yes |

Finance and the rate sheets are the best documented areas.

## 3. Statements that are wrong

### Too big (remove or reword)
| The site says | The truth |
|---|---|
| "Full partner portal" (homepage) | Partners have no login. That project is parked |
| "Partner profiles with custom pricing rules" | One default margin per partner |
| "Ships with Egypt as a complete operational template", with entrance fees, Nile cruises and rate cards | New companies start with no rates or tours; the shared ones were removed in September (migration 331). Cities, word lists and Egyptian shorthand are included. Reword as "we load it with you" only if that is part of onboarding |
| "Full Audit Logging" | Only some actions are logged, and there is no general log screen |
| "29 languages on messaging" (homepage and pricing) | You can choose 16 on WhatsApp and 15 in email |
| "Expense tracking with receipt uploads" | You paste a link; there is no upload |
| "Auto-calculated commissions for every agent" | Calculated after someone presses Generate commissions |
| "Complete client timeline (messages, quotes, invoices)" | The timeline has no quotes or invoices |
| "AR aging 30/60/90" | Groups are 1–30, 31–60 and over 60 |
| "Send supplier vouchers via WhatsApp with one click" | Opens a filled-in chat, without the PDF; staff press send |
| "One-click B2B quote conversion from any itinerary" | Several steps, through the Quote Builder |
| "Drag-and-drop day planner with auto-pricing" | Dragging and auto-pricing are on two different screens |
| "53 Modules", "5 AI modules", "8 Payment Methods" | No source for the first two; client payments have 7 methods |
| "Brands" row on the pricing page | Nothing in the app implements it |
| "Every plan has the full product" (pricing, search description) | The sales board, agents and seats are off until Autoura switches them on |
| Google Calendar "Q4 2026" (integrations) | Not built, and the quarter ends this month |

### Too small or out of date
- Pricing says **API access is "not available today"**. The Integrations page says it is live.
- Pricing lists white-label as future. Customer pages in the company's look, on its own address, already exist. The staff app is not white-label.
- Docs say the Email tab has no Copilot, a draft can never be shared, and empty template placeholders are sent with their braces. All three have changed.
- Docs use the old Settings group names on about 15 pages, and the menu tables lack Approvals and Sales board.
- The search description of the pricing page says Agency is "on request". It is published at $449.

## 4. Pictures

- **Homepage:** five drawn pictures from April 2026, not real screens. One shows "98% confidence", a feature the site no longer claims.
- **Docs:** most screenshots were taken before the October menu change. Those opened show the old menu and empty companies, for example "Total Members 0".
- **38 empty boxes** reading "Screenshot: …" show publicly on 17 docs pages.

## 5. What can be advertised today

| Ready for every customer | Needs Autoura to set it up | Off for new customers |
|---|---|---|
| Quote and trip page, own look, Copilot, email tools, supplier answers, driving times (Egypt data), review request, reply times | Website builder, own trips. address, WhatsApp number | Sales board (on for the 4 own brands); AI agents, Approvals from agents, and Seats (on for Travel2Egypt only) |

Also consider:
- **Agents that run by themselves** use paid AI. Who pays must be decided before offering them widely.
- **Supplier network:** only 8 supplier profiles so far. Present it as growing, not as a large marketplace.
- **Website builder:** one live site (the sandbox) and one draft (Travel2Egypt). Get one real customer site live before making it a headline.
- **Route map:** shown to staff and on older share pages, not on the new quote page. Do not sell it as part of that page.
- **Accept** records the customer's yes. It takes no payment and makes no booking.

## 6. Suggested new story for the homepage

> **Run your whole travel agency from one place. From the first message to the five-star review.**

1. **Answer first.** One inbox, AI-drafted replies with your real prices, in the client's language.
2. **Lose nothing.** Every request on one board, with who is waiting and why others were lost.
3. **Quote correctly.** Priced from your own rates, with mistakes flagged before sending.
4. **Let them say yes.** A beautiful quote page in your brand, with an Accept button.
5. **Run the trip.** Suppliers answer online; the client follows everything on the same link.
6. **Know your profit, earn the review.**
7. **Add AI colleagues when you are ready.** They prepare; you approve.

## 7. Suggested order of work

1. **Corrections:** remove the false claims, fix the pricing contradiction, hide the 38 empty boxes.
2. **Homepage:** the new story, with real screenshots from a demo company with made-up data.
3. **Docs, new pages:** Quote and trip page, Sales board, Your website, Supplier answers. *Written 7 December.*
4. **Docs, updates:** Copilot, Email, Reports, Settings names, menus and screenshots.
5. **Pricing:** what each plan includes, once the switches are decided.

## 8. Decisions (owner, 2026-12-07)

1. **Sales board:** for every customer. It is still off for other companies and new sign-ups, so switch it on (and change the default) when the new homepage goes live.
2. **AI agents:** sold as "available on request".
3. **Egypt's rates and tours:** the site may say "we load it with you", as part of onboarding.
4. **Brands:** Agency does not include three brands. The row was removed.
5. **Prices:** Solo $199, Studio $299, Agency $499. A separate change, made together with Stripe.

## 9. Not checked

Testimonials, the two videos, live settings for alerts and SMS, and the quality of AI answers.

One possible fault to check: the dashboard's "clients reading their proposal" panel appears to count only old share links, not views of the new quote page.
