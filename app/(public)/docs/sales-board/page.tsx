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
          An admin sets the days and times with <strong>Working hours</strong>, at the top of the board. Until then, every day from 09:00 to 18:00 counts, in your company&apos;s time zone (<strong>Settings &rsaquo; Company &amp; brand &rsaquo; Company</strong>).
        </p>
        <p className="text-gray-600">
          Cards also say <strong>Opened the quote</strong>, <strong>Accepted the quote</strong> or <strong>Said &ldquo;Not for me&rdquo;</strong> when the customer used the <Link href="/docs/quote-trip-page" className="text-primary-600 hover:underline">quote page</Link>.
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
          <li><strong>Lost</strong> &mdash; choose a reason, with a note if you like. If they write again, the request reopens by itself</li>
          <li><strong>Not an enquiry</strong> &mdash; spam, suppliers and job seekers. They are left out of the figures</li>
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
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Gone Quiet, and Closed</h2>
        <p className="text-gray-600 mb-3">
          <strong>Gone quiet</strong> lists requests where nothing has happened for 21 days. Nothing closes by itself. Tick several, choose the reason, and click <strong>Close as lost</strong>, or <strong>Not enquiries</strong>.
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
          <li><strong>From enquiry to booking</strong> &mdash; how many requests were answered, got a price, booked and paid the deposit</li>
          <li><strong>Why they were lost</strong> &mdash; each reason, and how many had already received a price</li>
          <li><strong>Reply times</strong> &mdash; how fast new enquiries are answered, by source</li>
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
