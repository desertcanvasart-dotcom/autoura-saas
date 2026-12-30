import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/communication')

export default function CommunicationPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Communication</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-6">Communication</h1>
      <p className="text-gray-600 mb-4">
        Everything you use to talk with clients lives in the <strong>Communicate</strong> section of the sidebar, right under Dashboard and Reports. It holds, in order:
      </p>
      <ul className="list-disc list-inside space-y-1 text-gray-700 mb-4">
        <li><strong>Inbox</strong> &mdash; every channel in one place: WhatsApp, email, trip chat and your website&apos;s chat</li>
        <li><strong>Email</strong> &mdash; your connected Gmail (the Inbox&apos;s Email tab)</li>
        <li><strong>WhatsApp</strong> &mdash; the WhatsApp inbox (the Inbox&apos;s WhatsApp tab)</li>
        <li><strong>Leads</strong> &mdash; everyone who enquired: AI Concierge briefs and new email, WhatsApp and website enquiries (<Link href="/docs/concierge-leads" className="text-primary-600 hover:underline">guide</Link>)</li>
        <li><strong>Copilot</strong> &mdash; AI-drafted replies (<Link href="/docs/copilot" className="text-primary-600 hover:underline">guide</Link>)</li>
        <li><strong>Message templates</strong> (<Link href="/docs/message-templates" className="text-primary-600 hover:underline">guide</Link>)</li>
      </ul>
      <p className="text-gray-600 mb-4">
        The setup behind them is in <strong>Settings</strong>: <strong>Email &amp; signature</strong> (your Gmail connection and signatures, under Account), <strong>WhatsApp</strong> (under Messaging &amp; integrations, admins), and the Content Library, Writing rules, AI prompts and Copilot knowledge (under AI &amp; content, admins and managers &mdash; <Link href="/docs/content-library" className="text-primary-600 hover:underline">guide</Link>).
      </p>
      <p className="text-gray-600 mb-8">
        Viewers do not see the Communicate section.
      </p>

      {/* Inbox tabs */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Inbox and its Channel Tabs</h2>
        <p className="text-gray-600 mb-4">
          <strong>Inbox</strong> is one page with a tab per channel: <strong>All</strong>, <strong>Email</strong> and <strong>WhatsApp</strong>. The <strong>Inbox</strong>, <strong>Email</strong> and <strong>WhatsApp</strong> links in the sidebar each open the matching tab, and the Email and WhatsApp links carry a badge with what is new. Each tab has its own address, so a bookmark or a link in a notification opens the right one; old links to Conversations or the WhatsApp inbox land on the All and WhatsApp tabs.
        </p>
      </section>

      {/* Conversations */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">All Channels</h2>
        <p className="text-gray-600 mb-4">
          The Inbox&apos;s <strong>All</strong> tab (formerly Conversations) brings your WhatsApp chats, email threads and <strong>trip chat</strong> (messages travellers send from their shared trip page) and the chat on your website together in one list, so you see every exchange with a client whatever the channel.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Filter</strong> by channel (All Channels, WhatsApp Only, Email Only, Trip Chat Only, Website Chat Only) and by status (Active, Archived, All), or <strong>search</strong> conversations</li>
          <li><strong>Star</strong> the ones to come back to; unread conversations carry a badge. Read, starred and deleted email follow Gmail both ways, and opening a conversation marks its email read in the shared mailbox for everyone</li>
          <li><strong>Sync Emails</strong> pulls in the latest mail from your connected Gmail</li>
          <li><strong>Reply</strong> from the composer at the bottom: on WhatsApp, text with line breaks and <strong>Polish</strong> (below), with files sent from the WhatsApp tab; on email a rich-text editor with your signatures and attachments, and <strong>Preview</strong> to see the email before it goes. Both offer Copilot&apos;s suggested reply.</li>
          <li><strong>Website chat</strong> &mdash; when a visitor to your website&apos;s AI concierge leaves an email address or a phone number, the chat opens here. Your answer appears on the website, and the AI stops until you hand the chat back. See <Link href="/docs/chat-to-booking" className="text-primary-600 hover:underline">From Chat to Booking</Link></li>
          <li><strong>The trip request</strong> &mdash; above the messages: its stage, quote, booking and who handles it, with <strong>Quote this request</strong> and <strong>They said yes</strong></li>
          <li><strong>View Client</strong> opens the linked client&apos;s profile</li>
        </ul>
        <Tip>
          To have the Quote Builder read a whole conversation, open it in the <strong>WhatsApp</strong> or <strong>Email</strong> tab.
        </Tip>
      </section>

      {/* WhatsApp Inbox */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">WhatsApp</h2>
        <p className="text-gray-600 mb-4">
          The Inbox&apos;s <strong>WhatsApp</strong> tab. When a client messages your business WhatsApp number, the conversation appears here automatically and the team is notified.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Using the WhatsApp Tab</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Click <strong>WhatsApp</strong> in the sidebar (under Communicate), or the <strong>WhatsApp</strong> tab on the Inbox</li>
          <li>The left panel lists conversations with the latest message, its time, an unread count and who it is assigned to. Use <strong>search</strong> to find one, or the <strong>All</strong>, <strong>Mine</strong> (assigned to you) and <strong>Nobody yet</strong> tabs to filter.</li>
          <li>Click a conversation to open the chat on the right; it is marked read</li>
          <li>Type your reply in the message box and send. Under the text are its tools: attach a file, <strong>Suggest reply</strong>, <strong>Polish</strong> and <strong>Translate</strong>. Each message you send shows whether it was sent, delivered, read or failed.</li>
        </ol>
        <p className="text-gray-600 mt-3">The list refreshes by itself every 15 seconds; the refresh button updates it at once.</p>
        <p className="text-gray-600 mt-3">Some people use a WhatsApp username and don&apos;t share their phone number. Their chat shows their name and <strong>No phone number shared</strong>, and you reply as usual. If a later message brings the number, it is added to the same chat and client.</p>
        <DocScreenshot src="/docs/communication/whatsapp-inbox.webp" alt="Inbox, WhatsApp tab: the conversations on the left, and an open chat with its request, a reply ready to use, and one message box with its tools" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">In a Conversation</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Two-way AI translation</strong> &mdash; Click <strong>Translate</strong> under the message box (it reads <strong>Translation on</strong> while active), then pick the client&apos;s language under <strong>Send in:</strong> and yours under <strong>Read in:</strong>. Incoming messages are translated for you, with the original underneath, and each can be switched with <strong>Translate</strong> / <strong>Show Original</strong>. As you type, a <strong>Will send:</strong> preview shows the translated text that goes out.</li>
          <li><strong>Assignment</strong> &mdash; The name at the top right is who the chat belongs to. Click it to <strong>Claim for myself</strong>, <strong>Assign to</strong> a team member, or choose <strong>Nobody</strong>. <strong>Manage Agents</strong> (top of the list) adds the team members who take WhatsApp conversations and marks them Available or Away.</li>
          <li><strong>Who answered</strong> &mdash; Your messages show the name of the person who sent them, taken from their login. The first person to answer a chat that belongs to nobody becomes its owner automatically; a chat that already has an owner keeps them. For this your login must be linked to you on the team list. If it is not, a yellow note above the chats says so: owners, admins and managers choose who they are there and click <strong>This is me</strong>; anyone else asks an owner or admin to put their sign-in email on their record in the Staff Directory.</li>
          <li><strong>AI Copilot</strong> &mdash; A draft already prepared for the latest message shows above the message box; otherwise click <strong>Suggest reply</strong>. <strong>Use</strong> puts it in the composer to edit and send, or dismiss it.</li>
          <li><strong>The client</strong> &mdash; click the customer&apos;s name to open their profile. When they are not a client yet, <strong>Add as client</strong> starts a new client with the phone number filled in</li>
          <li><strong>Quoting</strong> &mdash; The line above the messages shows the request, with <strong>Details</strong> and <strong>Quote this request</strong>, which opens the Quote Builder with the trip details you confirmed. If your company does not have its chats read into trip details, the button is <strong>Quote this chat</strong> and it reads the whole chat (see below)</li>
          <li><strong>The &#8942; menu</strong> &mdash; what you need now and then: <strong>Price from this chat</strong>, <strong>Plan first</strong>, <strong>History</strong>, <strong>Block number</strong> and <strong>Delete chat</strong></li>
          <li><strong>Older messages</strong> &mdash; A chat opens on its latest 50 messages. <strong>Show older messages</strong> at the top loads 50 more each time, until it says <strong>Start of the conversation</strong></li>
          <li><strong>History</strong> &mdash; In the &#8942; menu: shows what has happened on the conversation</li>
          <li><strong>New conversation</strong> &mdash; The green <strong>+</strong> opens <strong>New Conversation</strong>: enter the phone number and click <strong>Start Chat</strong></li>
          <li><strong>Delete chat</strong> &mdash; In the &#8942; menu: hides the conversation from the inbox. If the client writes again, it comes back.</li>
          <li><strong>Block number</strong> &mdash; (owners, admins and managers) In the &#8942; menu: blocks the number, after you confirm. From then on, a message from that number to your company is ignored. Nothing is stored and no bell rings. No lead is created and the AI doesn&apos;t reply. The header shows a red <strong>Blocked</strong> tag, and <strong>Unblock number</strong> in the same menu undoes it. The conversation you already have stays as it is. Your company&apos;s block list is in Settings &rsaquo; WhatsApp &rsaquo; <strong>Blocked numbers</strong>. The sender&apos;s own WhatsApp still shows the message as delivered, because Autoura ignores it rather than refusing it.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Writing a Message</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Line breaks are kept</strong> &mdash; <strong>Enter</strong> sends and <strong>Shift+Enter</strong> starts a new line, as in WhatsApp Web. Pasted text keeps its layout, and <code>*bold*</code> shows bold on the client&apos;s phone.</li>
          <li><strong>Long messages</strong> &mdash; a message longer than WhatsApp allows goes out as several messages, split at a paragraph, line or sentence.</li>
          <li><strong>Polish</strong> &mdash; type your reply your own way, in any language or a mix, as rough notes. Then pick a style (<strong>Professional &amp; friendly</strong>, <strong>Short</strong>, <strong>Detailed</strong> or <strong>Formal</strong>) and click <strong>Polish</strong>. The box fills with a ready-to-send message in the language of the client&apos;s last message. Nothing is sent until you press Send. <strong>Undo</strong> brings your notes back, and polishing again in another style starts from your notes. Polish adds no price, date, time or number of people that isn&apos;t in your notes or the chat. If one appears anyway, it&apos;s flagged for you to check. Polish is on the WhatsApp, Email and All tabs.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">When You May Write</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>24 hours</strong> &mdash; WhatsApp delivers a typed message only within 24 hours of the person&apos;s last one. The chat says so when less than 4 hours are left. After that only a template WhatsApp approved goes: <strong>Send follow-up</strong> appears above the message box, and a quote, a booking confirmation or a message to a guide or supplier goes as your approved template for it, when you have one. Without one nothing is sent, and Autoura says why. If your company changed its WhatsApp number, the 24 hours count only from messages written to the number you send from now.</li>
          <li><strong>Your templates</strong> &mdash; Settings &rsaquo; Messaging &amp; integrations &rsaquo; WhatsApp keeps them by purpose (follow-up, quote ready, booking confirmed, supplier request) and language, with WhatsApp&apos;s verdict on each. The client&apos;s language is used when you have it, else English.</li>
          <li><strong>STOP</strong> &mdash; when somebody writes only STOP, or the same in their language, they get one message saying it is done, and your team hears about it. Nothing more can be sent to them on WhatsApp until they write to you again, and the chat says so. They also stop getting offers and follow-ups by email. Messages about a trip they booked still go by email.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Voice Notes, Photos and Files</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>What clients send shows in the chat</strong> &mdash; a voice note plays right there, a photo or video shows (click a photo to open it full size), and any other file, such as a PDF, shows its name with an <strong>Open</strong> link. Every photo, video and document also has a <strong>Download</strong> link, which saves it under its own file name. Autoura keeps its own copy of every file a client sends. Every file is opened through Autoura, which checks you may see the conversation first.</li>
          <li><strong>Send a file</strong> &mdash; the paperclip in the WhatsApp tab&apos;s message box attaches a photo (JPG, PNG, up to 5 MB), a video (MP4), a PDF, Word, Excel, PowerPoint, text or CSV file (up to 16 MB). Whatever you typed goes with it as the caption.</li>
          <li><strong>Voice notes become text</strong> &mdash; a client&apos;s voice note is transcribed automatically a few seconds after it arrives, in Arabic, English and most other languages, and the text appears under the player. With translation on, the transcript is translated like a typed message. Copilot and the conversation summary read it too, so a voice-only question still gets a drafted reply. Voice notes from before transcription started have a <strong>Transcribe</strong> button; if one fails, <strong>Try again</strong>.</li>
          <li><strong>Send a voice note</strong> &mdash; when the message box is empty, the green button is a <strong>microphone</strong>. Click it (the browser asks to use your microphone the first time), speak, then press the square to stop &mdash; up to 5 minutes. Listen back, then <strong>Send</strong> it or throw it away with the bin. It arrives as a normal WhatsApp voice message. Recording works in Chrome, Edge, Firefox and Safari&nbsp;18.4 or later.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Your WhatsApp Number</h3>
        <p className="text-gray-600 mb-3">
          <strong>Settings &rsaquo; Messaging &amp; integrations &rsaquo; WhatsApp</strong> (admins) shows the number your clients see under <strong>Your WhatsApp number</strong>:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Your own number</strong> &mdash; Every message to it reaches your company, even from someone who has never written before: they are added to your clients as a new <strong>Lead</strong>, and everything you send goes out from your number. The Autoura team helps you connect it. If the page shows <strong>Connect WhatsApp</strong>, an admin can do it: have a Facebook login, your company&apos;s legal name and website, a number that is not on WhatsApp now, and a payment card ready. Meta charges you directly for the messages it charges for.</li>
          <li><strong>The shared platform number</strong> &mdash; Replies from your existing clients reach you, but someone writing to it for the first time cannot be matched to your company. Ask the Autoura team for your own number.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          The same page has <strong>Test Connection</strong>, which sends a test message from your number to a phone that wrote to you in the last 24 hours, and <strong>Messages sent</strong>, a count of what your company sent each month, by kind.
        </p>
        <p className="text-gray-600 mt-3">
          <strong>WhatsApp templates</strong>, on the same page, lists the message templates of your WhatsApp account with WhatsApp&apos;s verdict on each: approved, waiting, or rejected with the reason. Owners and admins can click <strong>New template</strong>: give it a name, a language and a kind (utility or marketing), write the message with blanks such as {'{{1}}'} and {'{{2}}'}, give an example for each blank, and click <strong>Send to WhatsApp for approval</strong>. The form checks WhatsApp&apos;s rules before sending. This needs your own number connected through Meta; the card tells you if yours is not. Say what the template is for and what goes in each blank, and Autoura uses it once WhatsApp approves it.
        </p>
        <Tip>
          Invoices, quotes, receipts and reminders are sent over WhatsApp from their own pages (for an invoice, its detail page) &mdash; not from the inbox.
        </Tip>
      </section>

      {/* A conversation into the Quote Builder */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Price a Whole Conversation</h2>
        <p className="text-gray-600 mb-4">
          A client&apos;s request can go to the <strong>Quote Builder</strong> (the pricing grid), which reads it, lays out the trip day by day and prices every day from your rates. Or it can become a <Link href="/docs/itinerary-creation" className="text-primary-600 hover:underline">trip plan</Link> first: the days with no price, for the customer to agree before you price them.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">How to Use It</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>In a WhatsApp conversation, open the <strong>&#8942;</strong> menu and choose <strong>Price from this chat</strong>. On the Inbox&apos;s Email tab, click the purple sparkles icon on the email, then <strong>Price now</strong>. <strong>Plan first</strong>, in the same places, makes a trip plan instead.</li>
          <li>The Quote Builder opens and reads the request: the days and their cities, the number of travellers, start date, nationality, tour name and client name are filled in for you</li>
          <li>From an email, the client&apos;s address is filled in too, even when the email came from you: a website form sent from your own address, or a request a colleague forwarded to another of your mailboxes. Your company&apos;s own addresses are never used. If the email names no client, the box stays empty for you to fill in.</li>
          <li>Review each day, adjust services, tier and margin, then <strong>Save</strong></li>
        </ol>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">The Client in your CRM</h3>
        <p className="text-gray-600 mb-4">
          When you save, the itinerary and quote land on a CRM client. If the conversation is already linked to a client, that client is used (a green <strong>CRM client</strong> tag shows in the grid). Otherwise the grid looks for a client with the same email, then the same phone. If there is none, a new <strong>Lead</strong> is created from the name and the email or phone &mdash; and a WhatsApp chat with no client yet is linked to it. B2B quotes never create a Lead.
        </p>
        <Tip>
          Changing the email or phone in the grid points the save at whoever owns the new details; correcting the spelling of the name keeps the same client. Your own office address is never saved as the client&apos;s email.
        </Tip>
      </section>

      {/* Email Inbox */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Email</h2>
        <p className="text-gray-600 mb-4">
          The Inbox&apos;s <strong>Email</strong> tab (the <strong>Email</strong> link in the sidebar) is your company&apos;s Gmail, inside Autoura.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Connecting Gmail</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Go to <strong>Settings &rsaquo; Account &rsaquo; Email &amp; signature</strong>, or click <strong>Connect Your Gmail</strong> on an empty Email tab</li>
          <li>On the <strong>Connection</strong> tab, click <strong>Connect Gmail</strong></li>
          <li>Sign in with your Google account and allow every permission asked for</li>
        </ol>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Using the Email Tab</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Who answered</strong> &mdash; when the team shares one mailbox, an open conversation shows the name of the person who sent each reply, and <strong>Handled by</strong> names the first person to answer it. A reply written in Gmail itself, outside Autoura, has no name: only Autoura knows who is signed in.</li>
          <li><strong>Folders</strong> &mdash; Inbox, Sent and Drafts, plus your own folders (your Gmail labels). <strong>New Folder</strong> creates one; <strong>Move to folder</strong> files an email.</li>
          <li><strong>Filters</strong> &mdash; <strong>Business</strong> (the default: leaves out Gmail&apos;s Promotions, Social and Forums and automatic senders such as no-reply addresses &mdash; mail from your clients, partners and suppliers always shows), <strong>Everything</strong>, <strong>Unread</strong> and <strong>Starred</strong>; or <strong>Search emails</strong></li>
          <li><strong>Actions</strong> &mdash; Archive, Delete (moves the email to Gmail&apos;s Trash), mark read or unread, and star. These follow Gmail both ways: what you do in Gmail shows here at the next sync. Deleted email is hidden, not removed.</li>
          <li><strong>Compose</strong>, <strong>Reply</strong> and <strong>Forward</strong> in a rich-text editor (formatting, links, images). The email you answer or forward is kept apart, under the box, and sent as it was: <strong>Edit</strong> moves it into the editor, <strong>Remove</strong> sends without it. A forwarded email shows its full text, and pictures inside an email are shown.</li>
          <li><strong>Preview</strong> &mdash; shows the email exactly as it will arrive; <strong>Send</strong> sends it, <strong>Back</strong> returns to the editor</li>
          <li><strong>AI Copilot</strong> &mdash; when you reply, <strong>Suggest Reply</strong> writes a draft; <strong>Use</strong> puts it in the email for you to edit and send</li>
          <li><strong>Polish</strong> &mdash; rewrites what you typed as a finished email, in the language of the client&apos;s last email. Your signature and the quoted email stay as they are.</li>
          <li><strong>Translate</strong> &mdash; shows an email you received in the language you choose</li>
          <li><strong>Links</strong> &mdash; web addresses, email addresses and international phone numbers in an email can be clicked, here, in its translation and on the All tab</li>
          <li><strong>Templates</strong> &mdash; Insert a message template while composing; its placeholders are filled from the client, partner or itinerary</li>
          <li><strong>Signatures</strong> &mdash; Your default signature is added automatically; pick another from the Signatures menu</li>
          <li><strong>Attachments</strong> &mdash; Download what a client sent; on the All tab, PDFs, pictures and text files also open in the browser</li>
          <li><strong>Link to Client</strong> &mdash; Attach the email to a client record</li>
        </ul>
        <DocScreenshot src="/docs/communication/email-inbox.webp" alt="Inbox, Email tab, showing the message list with sender, subject, and preview for each email" />
      </section>

      {/* Copilot */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Copilot (AI-Drafted Replies)</h2>
        <p className="text-gray-600 mb-3">
          Copilot drafts replies to incoming messages; you review each one before it goes out. Its pages:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Copilot</strong> (Communicate) &mdash; The review queue: <strong>Approve</strong> and <strong>Send</strong> a WhatsApp draft (an email draft is <strong>Approve &amp; hand off</strong>: it opens on the Inbox&apos;s All tab, filled in, for you to send), <strong>Regenerate</strong> it, or <strong>Reject</strong> it. Choose the tone: professional, friendly or formal.</li>
          <li><strong>Copilot knowledge</strong> (Settings &rsaquo; AI &amp; content) &mdash; The FAQs, policies and tour facts Copilot draws on</li>
          <li><strong>Copilot settings</strong> (Settings &rsaquo; AI &amp; content, admins) &mdash; Including drafting replies in advance as messages arrive</li>
          <li><strong>Reports &rsaquo; Copilot</strong> tab (admins and managers) &mdash; Draft volume and how many are accepted</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Copilot&apos;s drafts are never sent by themselves. One switch, off until an admin turns it on, answers without review: <strong>Answer group day tour requests automatically</strong>. See the <Link href="/docs/copilot" className="text-primary-600 hover:underline">AI Copilot guide</Link>.
        </p>
      </section>

      {/* Signatures */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Email &amp; Signature Settings</h2>
        <p className="text-gray-600">
          <strong>Settings &rsaquo; Account &rsaquo; Email &amp; signature</strong> is one page with three tabs: <strong>Connection</strong> (connect or disconnect your Gmail), <strong>Signatures</strong> (your personal signatures) and <strong>Templates</strong> (your email templates). The signature marked default is added automatically when you compose or reply on the Inbox&apos;s Email or All tab.
        </p>
      </section>

      {/* Concierge */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Leads</h2>
        <p className="text-gray-600">
          <strong>Leads</strong> in the Communicate section is one list of everyone who has enquired: planning briefs from your website&apos;s <strong>AI Concierge</strong>, and the new people who wrote by email, WhatsApp or your website&apos;s form. Filter by source and by stage &mdash; <strong>Lead</strong> or <strong>Customer</strong> (someone who has booked). Work concierge briefs through Needs Review, In Progress and Responded, and turn them into an itinerary with <strong>Create itinerary</strong>. See the <Link href="/docs/concierge-leads" className="text-primary-600 hover:underline">Leads guide</Link>.
        </p>
      </section>

      {/* Support */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Need Help?</h2>
        <p className="text-gray-600">
          Use the floating <strong>Support Chat</strong> button (bottom right of every page) to message the Autoura support team &mdash; we reply in the chat and by email.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/communication" />
    </div>
  )
}
