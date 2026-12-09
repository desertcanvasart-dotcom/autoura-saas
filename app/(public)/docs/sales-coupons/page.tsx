import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/sales-coupons')

export default function SalesCouponsDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Sales and Coupons</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Sales and Coupons</h1>
      <p className="text-gray-600 mb-4">
        A <strong>sale</strong> takes money off chosen tours for a while, on your customer quotes. A <strong>coupon</strong> does the same, but only for a customer who gives you its code. Both are in <strong>Settings &rsaquo; Pricing &amp; suppliers &rsaquo; Sales and discounts</strong>, for managers and admins.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Rules</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Never below your cost</strong> &mdash; each quote is checked against what that trip costs you. If the discount would go below it, it is not applied</li>
          <li><strong>Never on peak dates</strong> &mdash; a trip leaving in one of your <Link href="/docs/seasonal-premiums" className="text-primary-600 hover:underline">peak seasons</Link> pays the regular price</li>
          <li><strong>Never on partner prices</strong> &mdash; B2B quotes and rate sheets are not touched</li>
          <li><strong>One discount at a time</strong> &mdash; the customer gets the better of two sales, or of a sale and a coupon, never both</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Making a Sale</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Click <strong>New sale</strong> and give it a name. Customers see the name on their quote</li>
          <li>Choose what to take off: <strong>a percentage</strong>, or <strong>an amount per person</strong>. An amount comes off each adult&apos;s price; a child who pays half gets half of it</li>
          <li>Set the first and last day of the sale. You can also limit it to trips leaving between two dates</li>
          <li>Choose the tours. Search them, or show only day tours or packages and choose them all at once</li>
          <li>Click <strong>Save</strong>. The sale is a draft until you click <strong>Start</strong></li>
        </ol>
        <p className="text-gray-600 mb-3">
          While you type a percentage, the form shows how much of your usual markup is left after the sale, and warns you when it would go below cost.
        </p>
        <p className="text-gray-600 mb-3">
          You can change a sale until its first day. Once it is on, you can only stop it. Quotes already made keep the price and the end date they were given.
        </p>
        <Tip>
          The sale price ends with the sale: the customer has to accept the quote by its last day. The quote says so.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Making a Coupon</h2>
        <p className="text-gray-600 mb-3">
          Click <strong>New coupon</strong>. It is made like a sale, with three more things:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>The code</strong> customers type, such as WINTER10: 3 to 30 letters, numbers or dashes. Upper or lower case does not matter</li>
          <li><strong>For all tours</strong> &mdash; tick it to let the code work on any trip, also one that is not one of your tours. Otherwise choose the tours</li>
          <li><strong>How many bookings can use it</strong> &mdash; optional. A use counts when a booking is confirmed, and is given back if the booking is cancelled</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Each customer can use a code once. The coupon&apos;s card shows how many confirmed bookings have used it so far.
        </p>
        <Tip>
          A code stays yours after the coupon ends, so it cannot be used for a new coupon. Next year, use WINTER27 rather than WINTER again.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">On a Quote</h2>
        <p className="text-gray-600 mb-3">
          When a trip was made from one of your tours on sale (for example with <strong>Quote this tour</strong> on a website request), its customer quote gets the sale by itself. The <strong>Sale</strong> card on the quote shows which sale it has and until when.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Which tour is this trip?</strong> &mdash; if the quote does not know its tour, choose it on the card, then click <strong>Apply the sale</strong>. Only tours on sale now are listed</li>
          <li><strong>Customer&apos;s code</strong> &mdash; type the code the customer gave you and click <strong>Apply</strong>. The card says whether it is on the quote, or why not: an unknown code, the wrong tour or dates, already used by this customer, or used up</li>
          <li><strong>Remove</strong> takes the code off again</li>
        </ul>
        <p className="text-gray-600 mb-3">
          The customer sees the sale&apos;s name on their quote, with the code when they used one. If they already have the quote, send it again after a change.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">On Your Website</h2>
        <p className="text-gray-600 mb-3">
          If your web developer built your own website, the <Link href="/docs/website" className="text-primary-600 hover:underline">data feed</Link> can tell it which tours are on sale now, so it can show the sale price, and whether a code works, so your enquiry form can offer a <strong>Have a code?</strong> box. Coupon codes are never listed in the feed: a code only works for someone who types it.
        </p>
        <p className="text-gray-600">
          A code sent with an enquiry arrives as a line on the request. Enter it on the quote&apos;s Sale card.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/sales-coupons" />
    </div>
  )
}
