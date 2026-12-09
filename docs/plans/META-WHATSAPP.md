# Moving WhatsApp from Twilio to Meta

Written 2026-12-09. Nothing here has been done yet.

## 1. Where things stand

- **The app** can already send and receive through Meta (PR 169, PR 813). It uses Twilio until `WHATSAPP_PROVIDER=meta` is set. The live app (Railway service `get-autoura`) has no Meta settings, so everything still goes through Twilio.
- **Meta:** the app "Autoura Connect" is published. Both numbers are in WhatsApp account `1450439080513235` and show *Connected* (through Twilio).
  - +20 15 03040468, **GetAutoura**: name approved. This is the shared number for companies without their own.
  - +20 15 51772258, **Travel2Egypt**: the display name shows **Rejected**.
- **Templates:** Meta reclassified the follow-up templates (EN, ES, JA) as marketing. They were made in Twilio, but they belong to the same WhatsApp account, so Meta can send them too, by name.
- **Attachments:** all 125 files customers sent through Twilio are already copied into our own storage. None depends on Twilio any more.
- About 240 messages were sent in the last 30 days.

## 2. What still needs Twilio

| Part | Today | Change needed |
|---|---|---|
| Typed messages, photos, files, voice notes | Both | None |
| Receiving messages | Both (one webhook) | None |
| Delivery ticks | Both | None |
| **Follow-up template** (customer wrote more than 24h ago) | Twilio only. On Meta it says "not set up" | **Code:** send by template name and language through Meta |
| **Supplier sign-in code** (WhatsApp code to log in) | Twilio only | **Code:** the same template send |
| Settings › WhatsApp, follow-up templates card | Checks the template in Twilio (HX… id) | **Code:** pick from Meta's approved templates |
| Super Admin, company number | Checks the number in Twilio | Already checks Meta once switched (PR 813) |
| **SMS** (message templates, "Send via SMS") | Twilio only | Keep Twilio for SMS, or remove the SMS option. **Owner decision** |
| Older Twilio attachments | Copied already | None |

## 3. Steps

### Step A: code (one PR, no change to the live app until the switch)
0. **Each number chooses Twilio or Meta.** Today `WHATSAPP_PROVIDER` is one switch for every company: set to `meta`, Travel2Egypt's sends would also go to Meta, where its number is not connected, and fail. Instead, the app keeps a list of the numbers that have moved to Meta (one setting, changed on move day); every other number keeps Twilio. Meta's own list can't decide this: it shows both numbers as Connected today, while Twilio uses them. Receiving already works for both at the same time (one webhook, PR 169). **Travel2Egypt stays on Twilio, unchanged, until it moves itself (step J).**
1. Meta template sending: template name, language and the code variable.
2. Follow-up templates and the supplier code use it when the app is on Meta.
3. Settings › WhatsApp: each follow-up language takes a Twilio id, a Meta template name, or both. The name is checked in Meta's WhatsApp account (it must exist and be approved). The one for the connection the company's number is on is used.

Built: the list is the setting `META_WHATSAPP_NUMBERS` (comma-separated, `+20…`). The supplier code on Meta uses `META_SUPPLIER_CODE_TEMPLATE` (`name` or `name:language`). A company with its own number never sends from the shared number on Meta; if its number is missing there, the send fails with a reason.
4. Tests, and a check against a Meta test number.

### Step B: fix the Travel2Egypt name (owner, on Meta)
Only if Travel2Egypt moves before self-service exists (Part 2). Otherwise Travel2Egypt becomes the first company to connect itself (step J), which very likely fixes the name properly: Meta checks a display name against the business that owns the number, and today that is GetAutoura.

Resubmit the display name, matching the Facebook Page name exactly. Meta usually answers within 1–2 days. GetAutoura can move without waiting for this.

### Step C: settings on the live app (owner pastes, Claude checks)
On Railway, service `get-autoura`:
- `META_WHATSAPP_ACCESS_TOKEN`: the permanent system-user token (starts `EAA`).
- `META_WHATSAPP_APP_SECRET`: from the app's Settings › Basic.
- `META_WHATSAPP_WEBHOOK_VERIFY_TOKEN`: any word, the same one is set on Meta.
- `META_WHATSAPP_BUSINESS_ACCOUNT_ID=1450439080513235`
- `META_WHATSAPP_PHONE_NUMBER_ID`: GetAutoura's phone number ID.

Leave `META_WHATSAPP_NUMBERS` empty and do not set `WHATSAPP_PROVIDER`, so every number keeps Twilio.

### Step D: move day, GetAutoura first (about 30 minutes, quiet hours, Cairo evening)
1. Twilio: turn off two-step verification for the number.
2. Meta: register the number for the Cloud API, then set the webhook to `https://getautoura.net/api/whatsapp/webhook` with the verify word, and subscribe to `messages`.
3. Set `META_WHATSAPP_NUMBERS=+201503040468` (step A.0). Travel2Egypt keeps Twilio. In Settings › WhatsApp, add the Meta name for each follow-up template.
4. Test with the owner's own phone: send and receive text, a photo, a voice note and a follow-up template. Check delivery ticks.
5. **Going back:** take the number off the list and reconnect it in Twilio. A number can only be connected to one of them at a time. Decide before step 1 how long to try before going back.

During the move a number may miss messages for a few minutes. To be checked on the day whether WhatsApp delivers those later.

### Step E: Travel2Egypt (after its name is approved)
Same as D, steps 1, 2 and 4. The app already sends from each company's own number on Meta (PR 813).

### Step F: closing Twilio (only once EVERY number is on Meta, Travel2Egypt included)
- Remove the Twilio-only code: status callback, Twilio media fetching, Twilio template lookup.
- Keep or close the Twilio account depending on the SMS decision.
- Never `delete` the Twilio links on old messages: they are the record of where the file came from.

## 4. Part 2: companies connect their own number (Tech Provider)

Today the Autoura team creates and connects every company's number by hand, under the GetAutoura business. With Meta's **Embedded Signup**, a company clicks **Connect WhatsApp** in Autoura, signs in with its own Facebook account, and chooses or creates its own business, WhatsApp account and number. Autoura then sends and receives for it. The company owns its number and pays Meta itself.

### Where it stands (checked 2026-12-09)
- Business verification: **done** (GetAutoura, verified).
- App: **published** (live mode). This is not an approval.
- WhatsApp permissions (`whatsapp_business_messaging`, `whatsapp_business_management`): **"Ready for testing" only**. They work for GetAutoura's own numbers, not for other businesses.
- App Review: **not submitted**.
- Tech Provider onboarding tab: did not load; status unknown.

### Step G: app review (owner submits; Claude prepares)
1. Check the app's icon, privacy policy link and data deletion link: Meta reviews the whole app.
2. For each permission, write how Autoura uses it, and record a short screen video: a company connecting, sending a message, receiving one.
3. Submit. Meta answers in days to a few weeks; a refusal says why and can be resubmitted.

### Step H: Tech Provider steps (owner, on Meta)
Finish the steps in **Use cases › Connect on WhatsApp › Tech Provider onboarding**: Meta's terms, Embedded Signup set up with Facebook Login for Business (already on the app), and any security check Meta asks for. While this is pending, a few businesses can already be connected for testing.

### Step I: code (Claude)
1. **Connect WhatsApp** in Settings › WhatsApp, for admins: opens Meta's sign-up window.
2. Saves what it returns for the company: its WhatsApp account, its number and its access, kept secret on the server.
3. Registers the number and subscribes Autoura to the company's messages. Incoming messages already find their company by its number.
4. Sends with the company's own access. Today one platform token serves every number.
5. Shows the number's state: name approved or rejected, quality, messaging limit. Offers **Disconnect**.
6. Templates: the company's own templates, read from its own account.

### Step J: Travel2Egypt connects itself (the first real company)
Travel2Egypt gets its own business on Meta and connects through the button. Its number has to leave GetAutoura's WhatsApp account first: delete it there, then add it again in the new one. A few minutes without messages, as on move day.

### What changes for companies
- No help from the Autoura team to connect.
- Each company pays Meta for its own template messages, with its own payment method.
- The 2-number limit on GetAutoura's account (the Sillage problem) no longer matters.

## 5. Decisions for the owner
1. **SMS:** keep Twilio only for SMS, or remove the SMS option? *Recommended: remove it, unless the team uses it.*
2. **When to move:** a date and time for GetAutoura. *Recommended: a weekday evening, Cairo time.*
3. **How long to try** before going back if something fails. *Recommended: 1 hour.*
4. **Part 2 order:** move GetAutoura first (Part 1) and do Part 2 in parallel, or wait? *Recommended: in parallel. The app review takes time anyway.*
5. **Who pays** for a company's WhatsApp messages: the company, on its own Meta account, or Autoura, and included in the price? *Recommended: the company. Meta bills it directly.*

## 6. Costs
Meta charges per conversation started with a template, with no Twilio fee on top. Typed replies inside 24 hours are free on Meta, while Twilio adds a fee for each message. Marketing templates cost more than utility ones. The follow-up templates were reclassified as marketing, and a utility wording may be worth resubmitting.
