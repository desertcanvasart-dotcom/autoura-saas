import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/sales-board')

export default function SalesBoardDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Sales Board</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Sales Board</h1>
      <p className="text-gray-600 mb-4">
        The sales board shows every trip request, from the first message to the end of the trip. You see at once who is waiting for an answer, which quotes are out, and why requests are lost. Open it with <strong>Sales board</strong> in the sidebar (Sell).
      </p>
      <DocScreenshot src="/screens/sales-board.webp" alt="The sales board: one card for each trip request, in columns from New to Completed" />

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Columns</h2>
        <p className="text-gray-600 mb-3">
          Cards move by themselves. You do not drag them: the column comes from your messages, quotes and bookings, so the board always agrees with them.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>New</strong> &mdash; nobody has answered yet</li>
          <li><strong>In conversation</strong> &mdash; you answered, but no price has gone out</li>
          <li><strong>Plan sent</strong> &mdash; you sent a trip plan (the days, no price) and no quote has gone yet. The card says when the customer agreed to the plan or asked for changes</li>
          <li><strong>Quoted</strong> &mdash; a quote was sent, or you marked the request <strong>Quoted by message</strong></li>
          <li><strong>Waiting for deposit</strong> &mdash; there is a booking, and its deposit has not been received</li>
          <li><strong>Confirmed</strong> &mdash; the booking is confirmed or fully paid</li>
          <li><strong>Travelling</strong> &mdash; the trip is running today</li>
          <li><strong>Completed</strong> &mdash; the trip is over. Click <strong>Show completed trips</strong> to load them</li>
        </ul>
        <p className="text-gray-600">
          Requests arrive from your website, WhatsApp, email and the AI Concierge, and when you add a client. A person has one request at a time until they book; more messages join it. Partner (B2B) quotes are not on the board.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Who Is Waiting</h2>
        <p className="text-gray-600 mb-3">
          A card shows how long the customer has waited for your reply. It turns <strong>amber</strong> after 2 working hours and <strong>red</strong> after 8.
        </p>
        <p className="text-gray-600 mb-3">
          After 8 working hours, somebody on your team also gets a task to answer. See <Link href="/docs/chat-to-booking" className="text-primary-600 hover:underline">When a Request Goes Quiet</Link>.
        </p>
        <p className="text-gray-600 mb-3">
          An admin sets the days and times with <strong>Working hours</strong>, at the top of the board. Until then, every day from 09:00 to 18:00 counts, in your company&apos;s time zone (<strong>Settings &rsaquo; Company &amp; brand &rsaquo; Company</strong>).
        </p>
        <p className="text-gray-600">
          Cards also say <strong>Opened the quote</strong>, <strong>Accepted the quote</strong> or <strong>Said &ldquo;Not for me&rdquo;</strong> when the customer used the <Link href="/docs/quote-trip-page" className="text-primary-600 hover:underline">quote page</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Which Request a Message Belongs To</h2>
        <p className="text-gray-600 mb-3">Every chat belongs to a trip request. The Inbox shows it above the messages: its stage, quote, booking and who handles it.</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>The request is open</strong> &mdash; new messages stay with it</li>
          <li><strong>The trip is booked</strong> &mdash; messages stay with that trip until it ends</li>
          <li><strong>The request was lost, the trip was cancelled or is over, or nobody wrote for 60 days</strong> &mdash; the next message opens a new request. The old messages stay with the old one</li>
        </ul>
        <p className="text-gray-600 mb-3">
          <strong>Trip details</strong> can be read from the chat: dates, travellers, cities, budget and nationality, each for you to confirm. The Autoura team switches this on for your company. See <Link href="/docs/chat-to-booking" className="text-primary-600 hover:underline">From Chat to Booking</Link>.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Quote this request</strong> above the messages opens the Quote Builder with the client and the trip details you confirmed. <strong>They said yes</strong> marks the quote accepted and makes the booking.
        </p>
        <p className="text-gray-600 mb-3">
          If a chat landed in the wrong place, choose the right request under <strong>Move to another request</strong> above the messages. A closed request opens again, and a new one with nothing in it is removed.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Working on a Request</h2>
        <p className="text-gray-600 mb-3">Click a card to see what they asked, their latest messages, their quotes, and what was done before. From there:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Reply</strong> opens the conversation in the Inbox</li>
          <li><strong>Quote this tour</strong> (or <strong>Quote this request</strong>) opens the Quote Builder for them</li>
          <li><strong>Assigned to</strong> names the person responsible</li>
          <li><strong>Quoted by message</strong> &mdash; you gave the price by WhatsApp, email or phone. Enter the total, and the card moves to Quoted</li>
          <li><strong>Lost</strong> &mdash; choose a reason, with a note if you like. If they write again, a new request opens and this one stays closed</li>
          <li><strong>Not an enquiry</strong> &mdash; say what it was: a supplier or partner, a job seeker, spam or something else. It is left out of the figures, and stays closed if they only write again</li>
        </ul>
        <DocScreenshot src="/docs/sales-board/request.webp" alt="A request opened from the board, with Reply, Quote this tour, the person responsible and the reason it was lost" />
        <p className="text-gray-600 mb-3">
          &ldquo;Not for me&rdquo; does not close a request. You see the customer&apos;s reason, and can send a changed quote or close it as lost. A request with a booking cannot be closed here: cancel the booking, and it moves to <strong>Booking cancelled</strong>.
        </p>
        <p className="text-gray-600">
          <strong>New request</strong> is for a customer who asks for another trip by phone or in person. Someone new is added under <Link href="/docs/clients" className="text-primary-600 hover:underline">Clients</Link>, and their request opens with them.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Keeping the Board Clean</h2>
        <p className="text-gray-600 mb-3">You do not have to open a card to deal with it. Click <strong>&#8943;</strong> on the card:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Assign</strong> names the person responsible</li>
          <li><strong>Not an enquiry</strong> and <strong>Lost</strong> close it</li>
          <li><strong>Block</strong> &mdash; (managers and admins) blocks the WhatsApp number, so new messages from it no longer reach Autoura, and closes the card as spam</li>
        </ul>
        <p className="text-gray-600 mb-3">
          To do the same for several, tick their boxes, or click <strong>Choose all</strong> above a column. The buttons appear at the bottom of the page. Only cards you can see are changed, so you can filter or search first.
        </p>
        <p className="text-gray-600 mb-3">
          After closing or blocking, <strong>Undo</strong> stays on screen for a minute. Later, open the card in <strong>Closed</strong> and click <strong>Reopen</strong>. Nothing is deleted: the conversation stays in the Inbox, and the person stays under Clients.
        </p>
        <p className="text-gray-600">
          The search box finds a request by name, phone, email or trip.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Gone Quiet, and Closed</h2>
        <p className="text-gray-600 mb-3">
          <strong>Gone quiet</strong> lists requests where nothing has happened for 21 days. Nothing closes by itself. Tick several, click <strong>Lost</strong> and choose the reason, or click <strong>Not an enquiry</strong>.
        </p>
        <p className="text-gray-600 mb-3">
          People <strong>still waiting for our answer</strong> are in their own list. Answer them, or close them with the true reason.
        </p>
        <DocScreenshot src="/docs/sales-board/gone-quiet.webp" alt="Gone quiet: requests with no activity for 21 days, with several chosen to be closed together" />
        <p className="text-gray-600">
          <strong>Closed</strong> holds the lost requests, those that were not enquiries, and cancelled bookings. Open one that is lost or not an enquiry and click <strong>Reopen</strong> to bring it back.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">What You Learn From It</h2>
        <p className="text-gray-600 mb-3">In <strong>Reports &rsaquo; Analytics</strong>:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>From request to booking</strong> &mdash; how many requests were answered, got a price, booked and paid the deposit</li>
          <li><strong>Why they were lost</strong> &mdash; each reason, and how many had already received a price</li>
          <li><strong>When customers go silent</strong> &mdash; of the customers who did not answer for 3 days, how many answered or booked when you wrote again, and when nobody did. An <Link href="/docs/ai-agents" className="text-primary-600 hover:underline">AI agent</Link> can do the following up</li>
          <li><strong>Reply speed</strong> &mdash; how fast new enquiries are answered, by source</li>
        </ul>
        <Tip>
          The board only knows what happens in Autoura. If you gave a price somewhere else, mark it <strong>Quoted by message</strong>: it takes a few seconds and keeps the figures honest.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Who Can Do What</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Everyone on the team sees every card and can work on it. Viewers do not have the board</li>
          <li>Managers and admins also see the total value of each column</li>
          <li>Admins set the working hours, and the list of reasons in <strong>Settings &rsaquo; Trip building &rsaquo; Vocabulary</strong></li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/sales-board" />
    </div>
  )
}
