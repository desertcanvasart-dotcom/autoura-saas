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
1. Meta template sending: template name, language and the code variable.
2. Follow-up templates and the supplier code use it when the app is on Meta.
3. Settings › WhatsApp lists the company's approved Meta templates instead of asking for a Twilio id.
4. Tests, and a check against a Meta test number.

### Step B: fix the Travel2Egypt name (owner, on Meta)
Resubmit the display name, matching the Facebook Page name exactly. Meta usually answers within 1–2 days. GetAutoura can move without waiting for this.

### Step C: settings on the live app (owner pastes, Claude checks)
On Railway, service `get-autoura`:
- `META_WHATSAPP_ACCESS_TOKEN`: the permanent system-user token (starts `EAA`).
- `META_WHATSAPP_APP_SECRET`: from the app's Settings › Basic.
- `META_WHATSAPP_WEBHOOK_VERIFY_TOKEN`: any word, the same one is set on Meta.
- `META_WHATSAPP_BUSINESS_ACCOUNT_ID=1450439080513235`
- `META_WHATSAPP_PHONE_NUMBER_ID`: GetAutoura's phone number ID.

Do not set `WHATSAPP_PROVIDER` yet, so the app keeps using Twilio.

### Step D: move day, GetAutoura first (about 30 minutes, quiet hours, Cairo evening)
1. Twilio: turn off two-step verification for the number.
2. Meta: register the number for the Cloud API, then set the webhook to `https://getautoura.net/api/whatsapp/webhook` with the verify word, and subscribe to `messages`.
3. Railway: set `WHATSAPP_PROVIDER=meta`. The app restarts.
4. Test with the owner's own phone: send and receive text, a photo, a voice note and a follow-up template. Check delivery ticks.
5. **Going back:** remove `WHATSAPP_PROVIDER`, and Twilio sends again. A number can only be connected to one of them at a time, so going back also means reconnecting it in Twilio. Decide before step 1 how long to try before going back.

During the move a number may miss messages for a few minutes. To be checked on the day whether WhatsApp delivers those later.

### Step E: Travel2Egypt (after its name is approved)
Same as D, steps 1, 2 and 4. The app already sends from each company's own number on Meta (PR 813).

### Step F: closing Twilio (after 1–2 weeks without problems)
- Remove the Twilio-only code: status callback, Twilio media fetching, Twilio template lookup.
- Keep or close the Twilio account depending on the SMS decision.
- Never `delete` the Twilio links on old messages: they are the record of where the file came from.

## 4. Decisions for the owner
1. **SMS:** keep Twilio only for SMS, or remove the SMS option? *Recommended: remove it, unless the team uses it.*
2. **When to move:** a date and time for GetAutoura. *Recommended: a weekday evening, Cairo time.*
3. **How long to try** before going back if something fails. *Recommended: 1 hour.*

## 5. Costs
Meta charges per conversation started with a template, with no Twilio fee on top. Typed replies inside 24 hours are free on Meta, while Twilio adds a fee for each message. Marketing templates cost more than utility ones. The follow-up templates were reclassified as marketing, and a utility wording may be worth resubmitting.
