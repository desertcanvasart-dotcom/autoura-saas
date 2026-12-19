import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { DocScreenshot, Tip } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/analytics-reports')

export default function AnalyticsReportsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Reports</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Reports</h1>
      <p className="text-gray-600 mb-8">
        Your numbers live on one page: <strong>Reports</strong>, at the top of the sidebar just under Dashboard. It has three tabs &mdash; <strong>Analytics</strong> for business performance at a glance (everyone, viewers included), <strong>Finance</strong> for detailed financial reporting and <strong>Copilot</strong> for how the AI Copilot is doing (both for admins and managers). Amounts are shown in your company&rsquo;s currency, except what you owe suppliers, which stays in each supplier&rsquo;s own currency.
      </p>

      {/* Tabs */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Three Tabs</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Analytics</strong> &mdash; what was booked, what needs attention, and how requests become bookings. It is the tab Reports opens on.</li>
          <li><strong>Finance</strong> &mdash; the money of your trips: sold, received, owed both ways, and profit by trip</li>
          <li><strong>Copilot</strong> &mdash; drafts reviewed, sent and edited by the Copilot (see <Link href="/docs/copilot" className="text-primary-600 hover:underline">AI Copilot</Link>)</li>
        </ul>
        <p className="text-gray-600 mt-3">
          A tab you are not allowed to see is not shown. Each tab has its own address, so you can bookmark it; old bookmarks to Analytics or Financial Reports open the matching tab. You can also press <strong>&#8984;K</strong> (Ctrl&nbsp;K on Windows) and type &ldquo;financial reports&rdquo; or &ldquo;copilot analytics&rdquo; to jump straight there.
        </p>
      </section>

      {/* Analytics */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Analytics</h2>
        <p className="text-gray-600 mb-3">
          Open <strong>Reports</strong> in the sidebar; it opens on the <strong>Analytics</strong> tab. Pick the period at the top right: the last 7, 30 or 90 days, or the last year. Every figure on the page is for that period.
        </p>
        <DocScreenshot src="/docs/analytics-reports/analytics-overview.webp" alt="Reports, Analytics tab: the period, four key figures, the Needs attention list, From request to booking, and Booked per week" />
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Booked</strong> &mdash; confirmed and completed trips, at the price each trip&rsquo;s page shows, with the average per trip. A trip counts in the period it was <em>booked</em>, not when it was started or travels. The period before is shown when something was booked then</li>
          <li><strong>New requests</strong> &mdash; people who first asked in the period, and how many have booked so far</li>
          <li><strong>Quotes waiting</strong> &mdash; trips started in the period whose quote is sent and not answered. They are not bookings</li>
          <li><strong>Answered in 2 hours</strong> &mdash; the share of new leads who got a first reply in Autoura within two hours</li>
        </ul>
      </section>

      {/* Sections */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">What&rsquo;s on the Analytics Tab</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Needs attention</strong> &mdash; new leads without an answer, customers who went silent and nobody wrote to again, and quotes waiting. Click <strong>See them</strong> for the names, and a name to open it</li>
          <li><strong>From request to booking</strong> &mdash; how many requests were answered, got a price, booked and paid the deposit, and why others were lost</li>
          <li><strong>Booked per week</strong> &mdash; weeks start on Monday (UTC)</li>
          <li><strong>Reply speed</strong> &mdash; by source; open <strong>Week by week</strong> for the trend</li>
          <li><strong>When customers go silent</strong> &mdash; what happened when you wrote again, and when nobody did</li>
          <li><strong>Past clients written to</strong> &mdash; of the past clients you wrote to about a new trip, how many answered within 30 days, asked for a trip or booked, and how the emails an AI agent drafted did</li>
          <li><strong>Most requested cities</strong> &mdash; from the days of the trips started in the period, quotes and drafts included</li>
        </ul>
        <p className="text-gray-600 mt-3">
          The parts about requests need the <Link href="/docs/sales-board" className="text-primary-600 hover:underline">Sales board</Link>. Money is shown in one currency, converted at the rate of the day each trip was booked; an amber note says when today&rsquo;s rate was used or a trip had to be left out. If a part cannot load, it says so instead of showing zeros.
        </p>
      </section>

      {/* Finance */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Finance</h2>
        <p className="text-gray-600 mb-3">
          Open <strong>Reports</strong> and choose the <strong>Finance</strong> tab (admins and managers only). It shows the money of your trips, taken from your bookings, for the period you pick (this year, the last 30 or 90 days, or the last 12 months):
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Sold</strong> &mdash; the bookings made in the period, cancelled ones left out, against the same stretch before</li>
          <li><strong>Received</strong> &mdash; the deposits and payments recorded on bookings</li>
          <li><strong>Customers still owe</strong> &mdash; what each booking still has to pay; <strong>Coming in</strong> lists them by the date they are due, late ones in red</li>
          <li><strong>You owe suppliers</strong> &mdash; the supplier costs on bookings not paid yet, in each supplier&rsquo;s own currency; <strong>Going out</strong> groups them by when they are due (each supplier&rsquo;s payment term, less part payments already made: overdue, next 30 days, 31 to 90 days, later) and by supplier</li>
          <li><strong>Profit by trip</strong> &mdash; each trip booked in the period: what it sold for, what it costs and what is left. A cost is what you paid the supplier, else their confirmed price, else the price in the quote (marked <em>estimate</em>). Services with no supplier on the booking, such as entrance tickets, count at their price in the quote</li>
          <li><strong>Money in and out by month</strong> &mdash; six months back and three ahead; pale bars are what is still due</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Folded at the bottom: what your guides, drivers and transport are owed and were paid, the <strong>trip cash</strong> still with guides and representatives, and the VAT on invoices you sent. <strong>Download</strong> gives your accountant profit by trip and both lists as one CSV file. Only trip money is counted: an expense that belongs to no trip is not part of these figures. Totals are in your company&rsquo;s currency (supplier amounts above stay in their own); an amber note says when an amount had no exchange rate and was left out.
        </p>
        <DocScreenshot src="/docs/analytics-reports/finance-overview.webp" alt="Reports, Finance tab: Sold, Received, Customers still owe and You owe suppliers, then Coming in, Going out and Profit by trip" />
        <Tip>
          <strong>One trip in detail?</strong> Click a trip under Profit by trip to open its <Link href="/docs/profit-loss" className="text-primary-600 hover:underline">Profit &amp; Loss</Link>.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/analytics-reports" />
    </div>
  )
}
