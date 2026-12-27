# Website chat

The chat on a company's website is answered by an AI concierge that lives on the website. As soon as a visitor leaves an email or a phone number, the conversation is also in Autoura's Inbox, where the team reads it and can answer in the same chat.

Decided 2026-12-28 (conversational CRM, phase 8):

1. A visitor reaches Autoura as soon as there is an email **or** a phone number. Before that, nothing is sent.
2. The team answers from **Inbox → All**. If the visitor has left the page, the answer also goes by email, or by WhatsApp when its rules allow.
3. When a person answers, the AI stops in that chat until the team presses **Hand back to the AI**.

## The one call

`POST /api/webhooks/website-chat`, signed like the concierge brief (`x-autoura-signature`, `x-autoura-timestamp`, the brand's own secret). The website calls Autoura; Autoura never calls the website, so there is no address or extra secret to set up.

| Field | Meaning |
|---|---|
| `brand` | Which company, as in the brief |
| `conversation_id` | The website's id for the chat |
| `visitor` | `{ name, email, phone, language }`, what is known so far |
| `messages` | `[{ id, role: 'user' \| 'assistant', content, created_at }]`. Safe to send again: each id is kept once |
| `present` | `true`: the chat is on the visitor's screen now |
| `wants_person` | `true`: they pressed "Talk to a human" |
| `received` | Ids of team answers the website has stored |
| `deleted` | `true`: the visitor deleted the conversation. Their words and contact details are blanked here |

The answer: `{ success, data: { known, mode: 'ai' | 'team', replies: [{ id, content, sender_name, created_at }] } }`. `replies` holds every team answer not yet confirmed through `received`. `known: false` means Autoura does not have this chat: send it again with `messages` and `visitor`.

`x-autoura-dry-run: true` checks the signature and the company and stores nothing.

| Code | Why |
|---|---|
| 401 | Signature missing or wrong |
| 403 `brand_mismatch` | Signed with another brand's secret |
| 403 `concierge_disabled` | The concierge is off for that company |
| 422 | The body cannot be read |

## How an answer reaches the visitor

- **On the page** (seen in the last 45 seconds): it appears in the chat.
- **Gone:** email first (from the platform address, replies go to the company's contact email), then WhatsApp for a number written with its country code. If neither works, the Inbox shows the reason and the answer waits in the chat.
- **Closed the page just before the answer arrived:** the timer (`/api/cron/events-tick`) sends it after a minute; after five minutes in any case.

An answer to the email goes to the company's mailbox and joins the same conversation.

## Where it is kept

`website_chats` and `website_chat_messages` (migration 565). Both are part of `unified_messages` (channel `website`), so the inbox, request cards, waiting alerts and sales board count them. What the AI says is shown and read, but never counts as the team's answer.

## Turning it off

Switch the concierge off for the company (Super admin): the call is refused, and the website's chat carries on with the AI alone.
