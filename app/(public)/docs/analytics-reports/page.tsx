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
        Your numbers live on one page: <strong>Reports</strong>, at the top of the sidebar just under Dashboard. It has three tabs &mdash; <strong>Analytics</strong> for business performance at a glance (everyone, viewers included), <strong>Finance</strong> for detailed financial reporting and <strong>Copilot</strong> for how the AI Copilot is doing (both for admins and managers). Each tab consolidates revenue into a single reporting currency.
      </p>

      {/* Tabs */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Three Tabs</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Analytics</strong> &mdash; what was booked, what needs attention, and how requests become bookings. It is the tab Reports opens on.</li>
          <li><strong>Finance</strong> &mdash; the yearly financial reports with CSV export (what used to be the separate Financial Reports page)</li>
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
          <li><strong>Most requested cities</strong> &mdash; from the days of the trips started in the period, quotes and drafts included</li>
        </ul>
        <p className="text-gray-600 mt-3">
          The parts about requests need the <Link href="/docs/sales-board" className="text-primary-600 hover:underline">Sales board</Link>. Money is shown in one currency, converted at the rate of the day each trip was booked; an amber note says when today&rsquo;s rate was used or a trip had to be left out. If a part cannot load, it says so instead of showing zeros.
        </p>
      </section>

      {/* Financial Reports */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Finance</h2>
        <p className="text-gray-600 mb-3">
          Open <strong>Reports</strong> and choose the <strong>Finance</strong> tab (admins and managers only). Still headed <strong>Financial Reports</strong>, it has a year selector and five tabs of its own:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Overview</strong> &mdash; Summary cards including profit margin, collection rate, and average trip value, plus Quarterly Performance and Monthly Revenue vs Expenses</li>
          <li><strong>Revenue</strong> &mdash; A monthly revenue table</li>
          <li><strong>Cash Flow</strong> &mdash; Inflows, Outflows, Net, Pending Receivables, Pending Payables, and Projected Cash, with a monthly table</li>
          <li><strong>Tax Summary</strong> &mdash; Taxable income, VAT collected (the tax on your invoices) and an expense breakdown by category. VAT you paid is not tracked, so it is shown as not tracked rather than estimated</li>
          <li><strong>Commissions</strong> &mdash; Totals, breakdown by type, and a per-recipient table</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Every table exports to CSV, and an amber note appears here too when a rate was missing, so you always know how currencies were converted.
        </p>
        <DocScreenshot src="/docs/analytics-reports/financial-reports-overview.webp" alt="Reports, Finance tab: the year, its five tabs, and Overview with summary cards, quarters and monthly revenue against expenses" />
        <DocScreenshot src="/docs/analytics-reports/financial-reports-cashflow.webp" alt="Reports, Finance tab, Cash Flow showing Inflows, Outflows, Net, Pending Receivables, Pending Payables, Projected Cash, and the monthly table" />
        <Tip>
          <strong>Looking for per-trip numbers?</strong> The <Link href="/docs/profit-loss" className="text-primary-600 hover:underline">Profit &amp; Loss</Link> page breaks down revenue, supplier costs, commissions, and margin for each individual trip. Keep <Link href="/docs/expenses-commissions" className="text-primary-600 hover:underline">Expenses &amp; Commissions</Link> up to date so the reports here stay accurate.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/analytics-reports" />
    </div>
  )
}
