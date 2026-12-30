import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, DocScreenshot } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/b2b-quotes')

export default function B2BQuotesPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">B2B Quotes</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">B2B Quotes</h1>
      <p className="text-gray-600 mb-8">
        B2B quotes are rate sheets for your partners: what a trip costs at each group size. They are made in the B2B Calculator or from a trip in the Quote Builder, and all of them land on the <strong>B2B quotes</strong> tab of <strong>Sell &rarr; Quotes</strong> (managers and admins). <strong>Quotes</strong> has two tabs, <strong>B2C quotes</strong> and <strong>B2B quotes</strong>; members see only the B2C tab. Old links to the B2B quotes list open the B2B tab, and each quote keeps its own address.
      </p>

      {/* Creating */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Saving a Quote from the Calculator</h2>
        <p className="text-gray-600 mb-3">
          The calculator is opened from <strong>Products &rarr; Tours</strong> (the Tour Manager) (the calculator icon on a variation), or after a B2B save in the Quote Builder.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Calculate the price (see <Link href="/docs/b2b-pricing" className="text-primary-600 hover:underline">B2B Pricing</Link>), and generate the rate sheet if the partner should see several group sizes</li>
          <li>Click <strong>Save as Quote</strong> (<strong>Update Quote</strong> when the calculator was opened from the Quote Builder &mdash; it reprices that trip&apos;s quote)</li>
          <li>In <strong>Save Quote</strong>, choose the <strong>Partner</strong> (or <em>No partner / Direct client</em>), and add client details and notes for your own reference</li>
          <li>Click <strong>Save Quote</strong></li>
        </ol>
        <p className="text-gray-600 mt-3">
          The server prices the quote again from the inputs you calculated &mdash; if a rate changed meanwhile, the banner says so and shows the price saved. A price with services that have no rate is saved only if you choose <strong>Save anyway</strong>. The quote starts as a draft, valid for 30 days; <strong>View Quote</strong> opens it, and shows the client details and notes you entered.
        </p>
        <ScreenshotPlaceholder caption="Save Quote dialog with the partner, client details and notes" />
      </section>

      {/* Partners */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Partners</h2>
        <p className="text-gray-600">
          Your partners (tour operators and agencies) are in <strong>Contacts &rarr; Partners</strong>, apart from your clients. Each has a <strong>Default Margin (%)</strong> (0% counts), which the Quote Builder puts in the margin when you pick the partner; a margin you change after that is the one the quote uses.
        </p>
        <DocScreenshot src="/docs/b2b-quotes/partners.webp" alt="The B2B Partners page: each partner's contact, country and default margin" />
      </section>

      {/* List */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Quotes List</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Table</strong>, <strong>Cards</strong> or <strong>Compact</strong>: three ways to show the list. Your choice is remembered on this browser</li>
          <li><strong>Search</strong> by quote number, partner or trip; click a status (Draft, Sent, Accepted, Rejected, Expired, each with its count) to see only those; <strong>Filters</strong> adds tier, currency, tour leader, created date and validity</li>
          <li><strong>Each quote</strong> shows its number, status, tier, partner, trip and start date, and its lowest per-person price (<strong>From</strong>). Click it to open it.</li>
          <li><strong>Tick quotes</strong> to <strong>Change Status&hellip;</strong>, <strong>Export CSV</strong> or <strong>Delete</strong> them together</li>
          <li><strong>New Quote</strong> opens the Quote Builder in B2B mode</li>
        </ul>
        <DocScreenshot src="/docs/b2b-quotes/quotes-list.webp" alt="The B2B quotes tab of Quotes, as a table, with the status buttons, search, filters and the view switch" />
      </section>

      {/* Detail */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">A Quote</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Header</strong> &mdash; Quote number, status (click it to change: Draft, Sent, Accepted, Rejected, Expired), tour leader and guide badges, service tier and season</li>
          <li><strong>Partner Information</strong> and, for a quote made from a trip, the <strong>Linked Itinerary</strong></li>
          <li><strong>Multi-Pax Pricing Table</strong> &mdash; The partner&apos;s price per person and total at each group size, and the single supplement</li>
          <li><strong>Services in this quote</strong>, by day, and the <strong>Cost Breakdown</strong></li>
          <li><strong>Validity</strong>, <strong>Internal Notes</strong> and <strong>Terms &amp; Conditions</strong></li>
        </ul>
        <p className="text-gray-600 mt-3">
          A quote with unpriced services shows a warning; its PDF, sending and booking ask you to confirm first.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Actions</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Quote PDF</strong> &mdash; Downloads the <strong>Partner rate sheet</strong>: your branding, partner information, trip details, the multi-pax table with the single supplement, validity, and your terms if set</li>
          <li><strong>Send Email</strong> &mdash; Emails it to the partner in your company&apos;s look, with the PDF attached (needs the partner&apos;s email). It opens as a preview first.</li>
          <li><strong>WhatsApp</strong> &mdash; Sends the partner a link to the PDF</li>
          <li><strong>Convert to Booking</strong> &mdash; Once the quote is <strong>Accepted</strong>; a quote converts once, then the button becomes <strong>View booking</strong></li>
          <li><strong>Edit</strong> &mdash; Tier, currency, tour leader, the cost components, status, validity, notes and terms. Saving these does not change the partner&apos;s price table: to change partner prices, price the trip again. The currency is shown, not changed &mdash; a quote in another currency is priced again.</li>
        </ul>
        <p className="text-gray-600 mt-3">Sending by email or WhatsApp moves a draft to <strong>Sent</strong>.</p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/b2b-quotes" />
    </div>
  )
}
