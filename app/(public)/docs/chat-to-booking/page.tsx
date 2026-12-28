import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/chat-to-booking')

export default function ChatToBookingPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">From Chat to Booking</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">From Chat to Booking</h1>
      <p className="text-gray-600 mb-8">
        A customer writes to you, and the conversation becomes a request, a quote and a booking without anybody copying it from one place to another. This guide follows one customer through all of it. A person on your team still checks the details, sends the quote and decides what to say.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Steps</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>They write</strong> &mdash; on WhatsApp, by email, in your website&apos;s chat or through its form. It all arrives in the <strong>Inbox</strong>, and the same person is one <Link href="/docs/clients" className="text-primary-600 hover:underline">client</Link>, however they write</li>
          <li><strong>It becomes a request</strong> &mdash; a card on the <Link href="/docs/sales-board" className="text-primary-600 hover:underline">Sales Board</Link>. The Inbox shows it above the messages: its stage, quote, booking and who handles it</li>
          <li><strong>The trip details are filled in</strong> &mdash; where this is switched on, Autoura reads the chat and suggests the dates, travellers and cities. You confirm them</li>
          <li><strong>You quote</strong> &mdash; <strong>Quote this request</strong> opens the Quote Builder with the details you confirmed</li>
          <li><strong>They accept</strong> &mdash; on the quote page, or in a message when you click <strong>They said yes</strong>. The booking is made</li>
          <li><strong>Nobody is forgotten</strong> &mdash; when a customer waits too long or goes silent, somebody on your team gets a task</li>
        </ol>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Chat on Your Website</h2>
        <p className="text-gray-600 mb-3">
          If your website has the AI concierge, its chats come to the Inbox as soon as the visitor leaves an email address or a phone number, with everything said before that. A visitor who leaves neither stays with the AI and does not reach Autoura. The Autoura team switches the concierge on for you and connects it to your website.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Finding them</strong> &mdash; in the Inbox&apos;s <strong>All</strong> tab. <strong>Website Chat Only</strong> in the channel list shows only these. The bell rings once when the chat arrives, and again if the visitor asks for a person</li>
          <li><strong>Answering</strong> &mdash; choose <strong>Website chat</strong> above the message box. A line there says whether the visitor is on the website now, and where your answer goes. Files cannot be sent in this chat</li>
          <li><strong>The AI stops when you answer</strong> &mdash; from then on it is quiet in that chat, and the bell rings for each new message. It stays quiet until somebody clicks <strong>Hand back to the AI</strong>. <strong>Stop the AI</strong> makes it quiet before you have written</li>
          <li><strong>If the visitor has left</strong> &mdash; your answer goes to their email. If that cannot be done, it goes by WhatsApp when they gave a number with its country code and WhatsApp&apos;s rules allow it. It also waits in the chat for when they come back. Autoura tells you which way it went, or why it could not be sent</li>
          <li><strong>If the visitor deletes the chat</strong> &mdash; their words are erased in Autoura too</li>
        </ul>
        <Tip>
          A visitor who looks at another browser tab counts as having left, so they may get your answer both in the chat and by email.
        </Tip>
        <p className="text-gray-600 mt-3">
          These people are in the Inbox and on the Sales Board, as <strong>AI Concierge</strong>. They appear under <Link href="/docs/concierge-leads" className="text-primary-600 hover:underline">Leads</Link> only when the concierge also sends a full planning brief.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Trip Details, Read From the Chat</h2>
        <p className="text-gray-600 mb-3">
          The Autoura team switches this on for your company. When a chat has been quiet for about a minute, Autoura reads it and suggests the trip details, each with the customer&apos;s own words beside it. They are above the messages in the Inbox, and on the request on the Sales Board.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>What it looks for</strong> &mdash; first and last day, number of days, adults, children and their ages, cities, interests, budget, language and nationality</li>
          <li><strong>You decide</strong> &mdash; <strong>Confirm</strong>, <strong>Correct</strong> or <strong>Not right</strong> for each one, or <strong>Confirm all</strong>. Nothing is used until you confirm it</li>
          <li><strong>When they change their mind</strong> &mdash; a detail you confirmed is never changed by itself. The new one shows beside it as <strong>Now says</strong>, for you to confirm</li>
          <li><strong>Read again</strong> reads the chat once more. You can also type a detail yourself</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Chats that are not a trip request, such as a supplier&apos;s offer, get no suggestions. A second, different trip in the same open request can mix with the first one, so check the details before you quote.
        </p>
        <p className="text-gray-600 mb-0">
          With the nationality confirmed, the Quote Builder uses the EU or non-EU rate for hotels and Nile cruises. When it is not known, it uses the higher of the two and says so on the quote.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quoting and Booking</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Quote this request</strong> &mdash; above the messages, until the request has a quote. Review the days and prices before you save</li>
          <li><strong>The quote joins the conversation</strong> &mdash; when the client wrote by email in the last 60 days and your mailbox is connected, the quote email goes as a reply in the same thread</li>
          <li><strong>Accepted on the quote page</strong> &mdash; the booking is made by itself. If something is in the way, you get an alert with the reason</li>
          <li><strong>Accepted in a message</strong> &mdash; click <strong>They said yes</strong>. With several quotes open, you choose which one. Only a person does this, never the AI</li>
          <li><strong>A price check on AI drafts</strong> &mdash; when a draft names an amount that is not in your rates, a yellow note tells you before you send</li>
        </ul>
        <p className="text-gray-600 mb-0">
          More in <Link href="/docs/quote-trip-page" className="text-primary-600 hover:underline">Quote &amp; Trip Page</Link> and <Link href="/docs/bookings" className="text-primary-600 hover:underline">Bookings</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">When a Request Goes Quiet</h2>
        <p className="text-gray-600 mb-3">
          These work without any setup:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Waiting for you</strong> &mdash; a customer who has waited 8 working hours for your answer becomes a task</li>
          <li><strong>Silent customers</strong> &mdash; a customer who has not answered for 3 days after you wrote becomes a follow-up task, with a second one 7 days later. There is never a third</li>
          <li><strong>WhatsApp is about to close</strong> &mdash; WhatsApp lets you write freely for 24 hours after the customer&apos;s last message. If they are still waiting when 4 hours are left, a person is warned. If your office will be closed by then, the warning comes an hour before closing</li>
        </ul>
        <p className="text-gray-600 mb-3">
          The task goes to the person the request is assigned to. When nobody is, it is open to everyone and the owner is told. It closes by itself when somebody writes, or when the request is booked or closed. A company gets at most 10 new ones a day. Nothing is sent to the customer by itself.
        </p>
        <p className="text-gray-600 mb-0">
          If a <strong>seat</strong> in <Link href="/docs/ai-team" className="text-primary-600 hover:underline">AI Team</Link> follows up enquiries, the tasks go there, and an AI agent can prepare the messages for your approval.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">One Person, One Conversation</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Messages stay with the right trip</strong> &mdash; see <Link href="/docs/sales-board" className="text-primary-600 hover:underline">Which Request a Message Belongs To</Link>, and how to move a chat</li>
          <li><strong>Two records for one person</strong> &mdash; owners and admins merge them under <Link href="/docs/clients" className="text-primary-600 hover:underline">Clients &rarr; Duplicates</Link></li>
          <li><strong>Suppliers are not customers</strong> &mdash; a supplier whose number is saved opens a chat under the supplier&apos;s name, outside your clients and Sales Board</li>
          <li><strong>STOP is respected</strong> &mdash; somebody who writes STOP on WhatsApp gets nothing more there until they write again. See <Link href="/docs/communication" className="text-primary-600 hover:underline">When You May Write</Link></li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/chat-to-booking" />
    </div>
  )
}
