# Trip plan first, price later

Status: **decisions settled 2026-12-14**: the owner accepted every recommendation in section 6 (decisions 1–10). Decision 11, saved plans, was added later the same day and is open. Nothing built; stage A next.

## 1. In short

Today a request goes straight to pricing. **Parse**, on WhatsApp or email, opens the Pricing Grid. The grid chooses hotels, guides, cars and tickets and prices every day. But most travellers don't take the first programme. They ask for changes, compare two or three ideas, or don't yet know what they want. Each round means pricing again: choosing hotels, filling missing rates, and perhaps asking hotels for rates. That work is thrown away when the plan changes.

This plan adds a step in the middle:

**Request → Trip plan (no prices) → the customer agrees → Price it → Quote → Booking**

A **trip plan** is the programme alone:
- the days, the cities, and the night in each city;
- what is seen each day;
- the meals;
- how they travel between cities;
- the hotel level, such as 4-star or 5-star.

It has no price and no suppliers. Staff write it in minutes, from the conversation or from saved day blocks. They send it to the customer, change it until the customer agrees, then press **Price this plan**. The Pricing Grid opens with the days already filled in.

## 2. What exists already, and is reused

| Piece | Where | Use in this plan |
|---|---|---|
| Days without prices | `itinerary_days`: city, overnight city, sights, meals, hotel yes/no, flight/train, cruise day | The plan *is* an itinerary with days and no services |
| Reading a conversation | **Parse** (`/api/ai/parse-whatsapp`) and the photo reading | Writes the plan's first draft |
| Day blocks | `day_blocks`, the tour library | Quick days ("Giza and Saqqara"), already used by "Quote this tour" |
| Days → grid | "Quote this tour" hands day blocks to the Pricing Grid | **Price this plan** works the same way |
| Page without price | Link without price (`hide_price`), for partners | Base for the customer's plan page |
| Trip page look | Each company's look and address (`trips.travel2egypt.org`) | The plan page uses the same look |
| Sales board | `sales_cases` | New column "Plan sent" |

So the new work is mostly the **screens**, not the data. A plan needs little or no new database structure: probably one status value and the customer's answer.

## 3. How it works for staff

1. On WhatsApp or email, **Parse** asks: **Plan first** or **Price now**. Price now is today's flow, unchanged.
2. **Plan first** opens the plan editor with a draft written from the conversation. The example in the owner's screenshot would give: arrive in Cairo 26 Dec at 04:00, Cairo, Aswan, Luxor, leave Luxor 30 Dec at 17:00, 2 adults and 1 child aged 17, no hotels, no flights, airport transfers, city tours with a guide.
3. Staff change the days: add a day block, move a day, change a city, tick meals, choose a hotel level. Each day's text can be written by AI, as on tours today.
4. **Send plan**. Like an itinerary today, a plan has **both views**: the **web page** (a link) and a **PDF**, both in the company's look and with no price. The sender picks the page, the PDF or both, by WhatsApp or email. The WhatsApp message can also carry the days as short text.
5. The customer answers on WhatsApp, or on the page: **This works for us** or **I'd like changes** (a note).
6. Staff change the plan and send it again. Each sending is kept, so you can see what changed.
7. When the customer agrees, **Price this plan**. The Pricing Grid opens with every day filled in. Staff choose hotels and save a quote as they do today. The quote remembers its plan.

A plan can have **up to 3 options**, such as "Nile cruise" and "Hotels and train". The customer picks one, and only that one is priced.

## 3a. Saved plans, for next time

Any plan can be saved for later with **Save for reuse**, such as "Cairo, Aswan and Luxor, 5 days, no hotels". The saved copy has:
- no customer, no dates and no price;
- the days, the cities, what is seen each day, the meals, the hotel level and the travel between cities.

- **Starting from one:** **Start from a saved plan** in the plan editor. Choose one, give the arrival date, and every day gets its date. Then change it as usual. The saved plan itself is not changed.
- **The list:** a **Saved plans** list with search by name, city or number of days, and how often each one was used.
- **Plan first** from Parse can suggest saved plans that fit, by the same cities and about the same length.
- A saved plan is for staff and never shown to customers. If it sells well, **Make it a tour** copies it into Tours as a draft. Publishing that tour, with its price, stays as today.

## 4. What the customer sees

The same content in both views, the **web page** and the **PDF**. Both are made from the same plan, so they never differ. The PDF is the itinerary PDF's layout without the price pages; the page is the quote page's layout without the price, Accept button or deposit.


- The company's look, the trip name, and the dates or the number of days.
- Day by day: the city, what is seen, the meals, the night's city, and the travel between cities.
- The hotel level only, with no hotel names. This matches hiding hotel names until the deposit.
- No price anywhere. One line instead: "We'll send the price as soon as the plan suits you."
- Two buttons: **This works for us** and **I'd like changes**. The chat already on the quote page is also there.

## 5. Why it saves time and money

- **Pricing is done once**, on the agreed plan, not on every draft.
- **No rate requests for plans that change.** The reservations agent (AGENT-RATE-REQUESTS.md) asks hotels for rates only once the plan is agreed.
- **Faster first answer.** A plan can be sent minutes after the request. Missing rates no longer hold it up.
- **Fewer wrong quotes.** No priced quote for a trip the customer never wanted.
- **A record of what the customer asked to change**, for the AI to learn from later.

## 6. Decisions (settled 2026-12-14, all as recommended)

| # | Question | Options | Recommendation |
|---|---|---|---|
| 1 | Name the customer sees | Trip plan / Proposal / Draft programme | **Trip plan** |
| 2 | What Parse does | Always ask Plan or Price / Plan by default / A company setting | **Always ask**, two buttons; Price now stays as today |
| 3 | How it is sent | Page link / PDF / Both, sender picks (+ WhatsApp text) | **Page, PDF or both, sender picks**, as quotes do today (owner 12-14: both views required) |
| 4 | Options in one plan | One / Up to 3 | **Up to 3**; the customer picks one |
| 5 | Hotels on the plan | Level only / Example hotels / Nothing | **Level only** (4-star or 5-star) |
| 6 | Any price on the plan | None / "From X per person" typed by staff | **None** at all, as you asked |
| 7 | Customer answer on the page | Buttons + note / Chat only | **Buttons + note**, and the chat |
| 8 | After the customer agrees | Staff press Price this plan / Priced by itself | **Staff press it**; nothing is priced by itself |
| 9 | Sales board | New column "Plan sent" / Keep columns | **New column "Plan sent"**, between Replied and Quote sent |
| 10 | Rate requests | Allowed from a plan / Only after it is agreed | **Only after it is agreed** |
| 11 | Saved plans (added 2026-12-14, open) | A Saved plans list / Saved as draft tours | **Their own Saved plans list**, staff only; **Make it a tour** when wanted; in stage A |

## 7. Stages

Each stage is its own PR and is useful alone.

| Stage | What | Size | Database change |
|---|---|---|---|
| A | Plan editor (days, cities, meals, hotel level, day blocks). Plan first / Price now on Parse. **Price this plan** into the grid. **Save for reuse** and **Start from a saved plan**. Staff only | Medium to large: 2 PRs | Small: a status, a saved-plan flag, and the link from quote to plan |
| B | Sending: the plan **web page** (This works / I'd like changes) and the plan **PDF**, sender picks page, PDF or both, plus WhatsApp text. Each sending kept | Medium: 1 or 2 PRs | Small: the customer's answer |
| C | Up to 3 options, the "Plan sent" column, and the AI-written first draft improved from what customers changed | Medium: 1 or 2 PRs | Perhaps |

## 8. What is not in this plan

- No change to the Pricing Grid's own pricing.
- No automatic pricing when the customer agrees.
- Partner (B2B) plans: later, if wanted.
