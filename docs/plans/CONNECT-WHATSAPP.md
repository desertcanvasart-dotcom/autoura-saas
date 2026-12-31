# Connect WhatsApp: each company connects its own number

Plan written 2026-12-26. **Stage A is live; stage B is built (2026-12-27) and waits for the Meta settings in section 4.** Replaces steps I and J of [META-WHATSAPP.md](META-WHATSAPP.md).

Why now: Meta approved Autoura Connect and made GetAutoura a Tech Provider on 2026-12-26. The shared number is being retired (owner, 2026-12-26: every company gets its own number, migration 549), so every company needs a way to get one.

## 1. What the company sees

**Settings › WhatsApp**, a card at the top:

1. **Connect WhatsApp**, with a short list of what to have ready: a Facebook login, the company's legal name and website, a phone number that can receive a code, and a payment card for Meta.
2. The button opens Meta's own window. The person signs in with Facebook, picks or creates their business and WhatsApp account, enters the number, and types Meta's code. Autoura never sees the Facebook password or the code.
3. The window closes and the card says **Connected**, with the number, its name, and whether Meta has approved the name.
4. One step remains, with a link: **add a payment method in WhatsApp Manager**. Meta counts the company as fully set up only after this.
5. Later the card shows problems in plain words (name refused, quality low, connection removed) and offers **Reconnect** and **Disconnect**.

If they close the window halfway, nothing is saved, and the card says at which step they stopped.

## 2. Decisions for the owner

**All five answered 2026-12-26: as recommended.** Stage A may be built; the owner OKs each merge.

| # | Question | Recommended |
|---|---|---|
| D1 | **Who can use the button at first?** | Only companies the Autoura team switches on, one by one. Open to everyone after 3 have worked for 2 weeks. |
| D2 | **Which company goes first?** | The demo company (Nile & Dune Travel) for testing, then **one of your brands that has no number of its own yet, for example Sillage**. Travel2Egypt last: its number is live, and moving it is riskier (section 5). |
| D3 | **Numbers already used in the WhatsApp Business app on a phone?** | Not in the first version; new numbers only. Add it straight after (stage C). Many small agencies will want it, but it brings chat history and phone-sent messages with it. |
| D4 | **Who pays Meta for messages?** | The company, with its own card, directly to Meta. As a Tech Provider, Autoura cannot pay for them on its own account. This is Meta's rule, so please just confirm it. |
| D5 | **Who in a company may connect or disconnect?** | Its admins only. |

## 3. Stages

Each stage is its own pull request, with tests, merged only on the owner's OK.

### Stage A: the foundation (nobody sees a change)
**Built 2026-12-26** (migration 552, `lib/whatsapp-connection.ts`): one row per company; disconnecting deletes the row and its token.

- **New table `whatsapp_connections`**, one live row per company: company, WhatsApp account ID, phone number ID, number, Meta business ID, the company's access token (encrypted with `lib/token-crypto.ts`, as the Google tokens are), token expiry, state, who connected it and when. Server only: row security on, no policy, no grant to signed-in users. One number and one phone number ID can be live in one company only.
- **One function decides the connection for a company**: its own row first, else today's behaviour. Today a single platform token is read directly in several places, and all of them must ask this function instead:
  - `lib/whatsapp-cloud-api.ts`: text, template and media sending, and **downloading** a customer's photo or voice note
  - `lib/whatsapp-meta-numbers.ts`: number lookup
  - `lib/whatsapp-templates-meta.ts` and `lib/whatsapp-template-account.ts`: templates
  - `app/api/whatsapp/status/route.ts`: the status shown in Settings
- **The Twilio-or-Meta choice** (`providerForNumber`, `arrivesThrough`) reads the environment list today. A connected company must count as Meta without anyone editing Railway, for sending and for receiving.
- A connected company whose token fails gets a clear error. It **never** falls back to the platform's token or to the shared number.

### Stage B: the button, for new numbers
**Built 2026-12-27** (migration 554, `lib/whatsapp-signup.ts`, `components/whatsapp/ConnectWhatsAppCard.tsx`). What differs from the list below, or was settled while building:
- The per-company switch has its own server-only table (`whatsapp_connect_access`). A flag on `tenant_features` could be changed by the company's own admins.
- A company that already has a number set by the Autoura team is refused until that number is removed in Super Admin. That protects Travel2Egypt's live number (section 5), and also means the demo company's test number must be removed before testing there.
- The number and the connection are saved by one database function, so one can never be saved without the other.
- The follow-up messages go to Meta as **marketing** templates, in English, Spanish and Japanese. An admin still adds each under Follow-up templates once it is approved.
- Reconnect works for the same number only. **Disconnect is stage C**; until then only the Autoura team can remove a connection.

- Card in Settings › WhatsApp, admins only, behind a per-company switch in Super Admin.
- Browser: Meta's script loaded only on this page; Embedded Signup version 5, with WhatsApp Business app onboarding turned **off**; listen for Meta's finish, cancel and error messages.
- Server, in this order:
  1. Company and admin role come from the session, never from the browser's request.
  2. Exchange the code at once (it lasts 5 minutes).
  3. **Ask Meta** which WhatsApp account the token covers and that the number is in it. IDs sent by the browser are only a hint.
  4. Refuse a number that belongs to another company in Autoura.
  5. Subscribe Autoura to the account's messages, then register the number with a random 6-digit PIN, stored encrypted.
  6. Save the connection and set `tenants.whatsapp_number` together, last.
  7. If a step fails, keep the row as "not finished" with the reason, so **Try again** continues instead of starting over.
- Browser security list (`lib/security/csp.js`): allow Meta's script and window. Today those entries only report and do not block; the strict list must still work when it is switched on.
- The follow-up templates are created in the company's own account, for Meta to approve.

### Stage C: after connecting
**Disconnect and Meta's notices built 2026-12-27** (migration 561, `lib/whatsapp-account-notices.ts`). Numbers from the WhatsApp Business app are not.

- Listen to Meta's `account_update` messages. When a company removes Autoura on Meta's side, mark the connection as removed and tell its admins. Also name decisions, quality and restrictions.
- **Disconnect**: stop using it and delete the token. The chats stay.
- Numbers from the WhatsApp Business app (D3): skip registration, load up to 180 days of chats if the owner of the number agrees, and show messages sent from the phone in Autoura. The chats must be fetched within 24 hours of connecting. Group chats are not included.

### Stage D: real companies
1. Demo company, with a test number.
2. First real brand (D2). Check: message in, reply, photo, voice note, template, delivery ticks, and that no other company sees any of it.
3. Two more, then Travel2Egypt, then open the button to everyone.
4. Help page, and the privacy page naming the service providers.

## 4. What the owner does on Meta (about 15 minutes, with Claude guiding)
1. **Facebook Login for Business › Settings**: turn on login with the JavaScript SDK and HTTPS, and allow `getautoura.net`.
2. **Configurations**: create one from Meta's "WhatsApp Embedded Signup" template, with only the two approved WhatsApp permissions. At "Products" keep only WhatsApp Cloud API; at "Access token" choose **Never**.
3. **Webhooks**: add `account_update` to the fields Autoura listens to.

Claude adds the configuration's ID to Railway (it is not a secret). No new review is expected: the permissions are the ones already approved.

## 5. Travel2Egypt's number
It is live on Twilio, inside GetAutoura's own WhatsApp account. Meta's current guide says moving a number between accounts **is not supported on its new account model**. So it probably has to be **deleted there first, then added again** by Travel2Egypt through the button. During that time it receives nothing, the approved name and templates have to be set up again, and going back is not quick. Do it only after other companies work, at a quiet hour, with its own written steps and a separate OK. Chats already in Autoura stay.

GetAutoura's own number does not need the button.

## 6. Risks
| Risk | What the plan does |
|---|---|
| One company's messages reach another | The number and Meta's IDs are unique per company; the server checks them with Meta; no fallback; tests with two companies |
| A company's access leaks | Encrypted, server only, never in logs, error texts or support bundles |
| Live numbers disturbed | Companies without a connection keep today's path unchanged, with tests that prove it |
| A company connects but has no payment method | The card keeps showing the step, and template errors say so |
| Meta's window changes | The version is fixed at 5; the error and cancel messages are logged without personal data |

## 7. Still to find out (before or during stage B)
- **Q1. Token expiry: ANSWERED 2026-12-26.** The configuration form offers "60 days (Recommended)" and **"Never"**. Choose **Never**; it cannot be changed later. Also at the Products step: tick only **WhatsApp Cloud API**, and untick **Marketing Messages API**, which ticks itself.
- **Q2. How many companies per week.** Meta's guide: 10 new accounts per 7 days at first, and 200 after business verification, app review **and "Access Verification"**. The first two are done; whether the third is done or needed is unknown. 10 a week is enough to begin.
- **Q3. Egyptian numbers from the WhatsApp Business app** (stage C): Meta's guide does not list the countries. Test with one number.
- **Q4. Version 5 field names.** Two Meta pages disagree on what the finish message contains. Read the real one with Meta's Embedded Signup Builder before writing the code.
- **Q5. Graph API version: ANSWERED.** v21.0 ends **2027-01-21** (after that Meta answers with the next version by itself). Stage A moves the default to v25.0, which lasts until 2028-07-29.

## 8. Not chosen: Meta's ready-made page
Meta also hosts a sign-up page that needs only a link. It still needs the same work on our server, sends the company away from Autoura, and we would have to match each new account to a company afterwards. It is a fallback if the button is blocked.

## Sources (Meta, read 2026-12-26)
Under `developers.facebook.com/documentation/business-messaging/whatsapp/`: `embedded-signup/overview`, `…/implementation`, `…/version-5`, `…/onboarding-customers-as-a-tech-provider`, `…/onboarding-business-app-users`, `…/errors`, `…/hosted-es`, `webhooks/reference/account_update`, `solution-providers/support/migrating-phone-numbers-among-solution-partners-via-embedded-signup`.
