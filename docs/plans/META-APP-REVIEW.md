# Meta app review: texts and recording plan

For step G of `docs/plans/META-WHATSAPP.md`. App: **Autoura Connect** (3459383464265779), business portfolio GetAutoura (verified).

Where to submit: developers.facebook.com › the app › **Review › App Review** › **Next**. The owner submits. Claude never submits or accepts terms.

---

## 1. Before submitting (all must be true)

| # | What | State on 2026-12-09 |
|---|------|---------------------|
| 1 | Business verification | **Done** (Verified) |
| 2 | Privacy policy URL in App settings › Basic: `https://getautoura.net/privacy` | Page live. Check it is filled in on Meta |
| 3 | Terms URL: `https://getautoura.net/terms` | Page live. Check it is filled in on Meta |
| 4 | **Data deletion URL**: `https://getautoura.net/data-deletion` | **Missing** (redirects). Next code step |
| 5 | App icon (1024×1024) and category (Business and pages) | Check on Meta |
| 6 | Messages and templates actually going through Meta, to record | **Not yet**: needs PR 1006 merged, the Meta settings on Railway, and GetAutoura moved (step D) |
| 7 | A reviewer sign-in for the app (see section 4) | Not made yet. Needs the owner's OK |

---

## 2. Texts to paste, one per permission

Meta asks, for each permission: how the app uses it, and a screen recording. Paste the text as it is.

### whatsapp_business_messaging

> Autoura is software for travel agencies. Each agency talks to its travellers on WhatsApp from a shared inbox inside Autoura.
>
> We use whatsapp_business_messaging to:
> 1. Send the agency's replies to a traveller from the agency's own WhatsApp number (text, photos, PDFs such as quotes and invoices, and voice notes).
> 2. Send an approved template when the traveller has not written for 24 hours (a follow-up), and a one-time sign-in code to the agency's suppliers.
> 3. Receive the traveller's messages and delivery statuses through our webhook, so the agency sees them in the inbox and knows whether a message was delivered or failed.
> 4. Download media the traveller sends (photos, voice notes, documents), store it with the conversation, and show it to the agency.
>
> Messages are sent only when a person at the agency presses Send, or for a template the agency chose. We do not send marketing in bulk.
>
> The recording shows: an agency user opens a conversation in the Autoura inbox, types a reply and sends it; the message arrives on a phone in WhatsApp; the traveller replies from the phone and the reply appears in Autoura; then the user sends an approved follow-up template and it arrives on the phone.

### whatsapp_business_management

> We use whatsapp_business_management to manage the WhatsApp assets each agency connects to Autoura:
> 1. Read the phone numbers in the agency's WhatsApp Business Account, with their status. Autoura sends from the agency's own number and checks that it is connected before using it.
> 2. Read the agency's message templates: name, language, text and approval status. In Autoura's settings the agency enters a template's name; Autoura checks with Meta that it exists and is approved, stores its text, and shows its approval status. The inbox only offers templates WhatsApp has approved.
> 3. When an agency connects its WhatsApp account to Autoura, subscribe our app to that account's webhooks, so the agency's incoming messages reach its Autoura inbox.
>
> We do not change or delete an agency's numbers or templates.
>
> The recording shows: in Autoura's settings, the user enters a template name and Autoura shows it as "Approved by WhatsApp" with its text, read from Meta; then the admin screen checks a WhatsApp number and shows it as connected, read from Meta.

### public_profile

Granted to every app; Meta usually asks nothing for it. If it does ask:

> Used only to identify the Autoura staff member who signs in with Facebook to connect their agency's WhatsApp account. We read their name and ID, nothing else.

(This only applies once "Connect WhatsApp" (step I) exists. Until then, remove public_profile from the request with the bin icon if Meta asks for a recording of it.)

---

## 3. Recording plan

**One video per permission**, 1–3 minutes each, screen plus a phone. English screens, no sound needed. Add short captions (or a text slide) before each step.

**Set up before recording**
- GetAutoura's number on Meta (step D done), so the recording is real.
- A test conversation with the owner's own phone, under a test client name. No real customer names, numbers or prices on screen.
- An approved follow-up template, with its Meta name saved in Settings › WhatsApp.
- The phone's WhatsApp mirrored or filmed beside the screen (QuickTime "New Movie Recording" with the iPhone, or just a second recording cut in).

**Video 1: whatsapp_business_messaging** (about 2 minutes)
1. Caption: "An agency user signs in to Autoura." Show the sign-in, then the WhatsApp inbox.
2. Caption: "The user replies to a traveller." Open the test conversation, type a short reply, press Send.
3. Caption: "The traveller receives it on WhatsApp." Show the phone with the message.
4. Caption: "The traveller replies, with a photo." Send a reply and a photo from the phone.
5. Caption: "The reply appears in Autoura." Show the message and photo arriving in the inbox, and the delivered ticks on the earlier message.
6. Caption: "After 24 hours, only an approved template can be sent." Press Send follow-up, show it arriving on the phone.

**Video 2: whatsapp_business_management** (about 1 minute)
1. Caption: "The agency adds an approved template by name." Settings › WhatsApp › Follow-up templates: type the Meta name, Save. Show "Approved by WhatsApp" and the template text.
2. Caption: "Autoura checks the agency's WhatsApp number with Meta." Super Admin › the company › WhatsApp number: save the number, show it accepted as connected.
3. Optional: WhatsApp Manager in another tab, showing the same template and number, to prove the data comes from Meta.

**After recording**: upload each video on its permission in the submission. Keep them under 100 MB (export at 1080p).

---

## 4. Reviewer access

Meta may ask for a way to test the app. Plan: a separate demo company in Autoura with a reviewer sign-in, holding only test data. The sign-in details go only into Meta's submission form, typed by the owner, never into chat or the repository.

---

## 5. Risks

- **Template creation.** Meta's example for whatsapp_business_management shows an app *creating* a template. Autoura only reads templates. Reading is a real use, but a reviewer may want more. If refused: add "Create template" in Settings › WhatsApp (sends the text to Meta for approval), record it, resubmit.
- **"Connect WhatsApp" not built yet.** Approval for Tech Provider is about serving other businesses. The texts say "each agency connects"; until step I exists the recordings show Autoura's own number. If Meta asks to see another business connect, build step I and resubmit.
- A refusal is not final: Meta gives the reason, and the request can be fixed and sent again.
