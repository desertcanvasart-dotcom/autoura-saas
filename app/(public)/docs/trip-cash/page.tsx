import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/trip-cash')

export default function TripCashDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Trip Cash</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Trip Cash</h1>
      <p className="text-gray-600 mb-4">
        Trip cash is the money a guide, a hotel or airport representative, or the driver of your own car carries to pay on the spot: entrance tickets, tips, water, check-in help, fuel and tolls. You record what you gave, what they spent, and what came back. What they spend becomes a cost of the trip. Open a <Link href="/docs/bookings" className="text-primary-600 hover:underline">booking</Link> and choose the <strong>Trip cash</strong> tab.
      </p>
      <p className="text-gray-600 mb-4">
        Autoura records the cash. It does not move money or send messages by itself.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Giving Cash</h2>
        <p className="text-gray-600 mb-3">
          Each person has their own cash, in Egyptian pounds, dollars or both. Pounds and dollars are kept apart. They are never added together or converted into each other.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Suggested from this trip</strong> &mdash; Autoura adds up the services no supplier is booked for, for each person, in the currency they are priced in. Tickets, meals and tips go to the guide. Airport help goes to the airport representative, and check-in help to the hotel representative. Fuel, tolls and parking go to the driver, on a booking with your own car. Type the person&rsquo;s name and click <strong>Add</strong></li>
          <li><strong>+ Give cash to someone</strong> &mdash; for anyone else: choose who (guide, hotel representative, airport representative or driver), their name, the currency and the amount</li>
          <li><strong>Planned</strong> is what you mean to give. Change it any time before you hand it over</li>
          <li><strong>Hand over</strong> records that the planned amount was given, and the day. If you gave a different amount, type it under <strong>Given</strong> and click <strong>Save</strong></li>
          <li><strong>Copy for WhatsApp</strong> or <strong>Print</strong> gives the person a cash sheet: what they got and what it is for, day by day</li>
        </ul>
        <p className="text-gray-600">
          A service priced only in the trip&rsquo;s currency is turned into pounds. If there is no rate for it, Autoura names the service instead of guessing.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Adding What They Spent</h2>
        <p className="text-gray-600 mb-3">
          Click <strong>+ Add what they spent</strong> under the person&rsquo;s cash. Give what was paid, the amount, the day, and a photo or PDF of the receipt.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>The receipt rule.</strong> Above EGP 1,000 or USD 20, a receipt photo is needed. Below that, it is optional. Each payment is kept as a paid cash expense of the trip. Removing a payment removes its expense and its receipt too.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Link it to a priced service.</strong> Choose the service it pays for in <strong>Pays for</strong>, for example the Karnak tickets on day 3. The payment then replaces that service&rsquo;s estimate in the trip&rsquo;s profit, instead of adding to it, so nothing is counted twice. Leave it on <strong>something not in the quote</strong> for an extra.
        </p>
        <p className="text-gray-600">
          When someone has spent well over the planned amount, their cash shows <strong>Spent more than planned</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Their Own Link</h2>
        <p className="text-gray-600 mb-3">
          The person can add what they pay from their own phone, with no login. Click <strong>Send them their link</strong> on their card. The link is copied with a short message. When their number is known, WhatsApp opens with it. Autoura never sends it for you.
        </p>
        <p className="text-gray-600 mb-3">On their link they see:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>their cash on this trip, for each currency: given to them, spent, and what is left with them (or owed to them);</li>
          <li><strong>Add what you paid</strong>: what for, the amount, the currency, the day, and a photo of the receipt. The same receipt rule applies;</li>
          <li>their payments, each marked <strong>Waiting for the office</strong>, <strong>Accepted</strong> or <strong>Not accepted</strong>. They can take a payment back while it waits.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          They see nothing else: no prices, no client, and no one else&rsquo;s cash.
        </p>
        <p className="text-gray-600">
          <strong>Stop link</strong> turns the link off. You can make a new one with <strong>Send their link again</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Accepting What They Send</h2>
        <p className="text-gray-600 mb-3">
          What they send shows on the tab as <strong>not counted yet</strong>. It counts nowhere until you decide:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Accept</strong> &mdash; choose the priced service it pays for, if any. It becomes a paid cost of the trip, just like a payment you add yourself</li>
          <li><strong>Reject</strong> &mdash; it stays on the list, crossed out, and does not count</li>
        </ul>
        <p className="text-gray-600">
          Cash cannot be settled while a payment waits.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Receipt Photos Sent on WhatsApp</h2>
        <p className="text-gray-600 mb-3">
          Guides often send a photo of a receipt to your WhatsApp number. Autoura can read it with AI and turn it into a payment. A photo is read only when all of this is true:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>it comes from the WhatsApp number saved on their cash. The number is filled in when you add their cash, from their cash in another currency or their record on the trip (a guide&rsquo;s phone on the supplier line); otherwise click <strong>Add number</strong> under their name on their card, or <strong>change</strong> to correct it;</li>
          <li>it arrives between the day before the trip and 3 days after it ends;</li>
          <li>that number carries cash on one trip only at that time, for one person.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Photos from customers or anyone else are not read.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>What is made.</strong> One payment for the receipt&rsquo;s total, in the right currency, with the photo kept as its receipt. Several items on one receipt are listed in what it was for. The date on the receipt is used when it falls within the trip; otherwise, the day it was sent. The payment is marked <strong>Read from their WhatsApp photo: check the amount</strong>, and it waits for you like one from their link. Check the amount before you accept it.
        </p>
        <p className="text-gray-600 mb-3"><strong>Nothing is made when:</strong></p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>the photo is not a receipt;</li>
          <li>the total is not clear;</li>
          <li>the receipt is in a currency they don&rsquo;t carry;</li>
          <li>no currency is shown, and they carry more than one.</li>
        </ul>
        <p className="text-gray-600">
          No reply is sent to them. A photo sent twice makes one payment.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Settling After the Trip</h2>
        <p className="text-gray-600 mb-3">
          Once the trip has ended, the tab says <strong>The trip has ended: settle the cash.</strong> For each person and currency, choose what happened:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Money came back</strong> &mdash; they returned what was left</li>
          <li><strong>Kept for their next trip</strong> &mdash; they keep it, and it is recorded</li>
          <li><strong>Paid them the difference</strong> &mdash; they spent more than they were given, and you paid them back</li>
          <li><strong>Settle: nothing left</strong> &mdash; given and spent are the same</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Only the choices that fit are shown. To close cash before the trip ends, click <strong>Settle now (before the trip ends)</strong>.
        </p>
        <p className="text-gray-600">
          Settled cash is locked. Click <strong>Open again</strong> to change it.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Reminders and Totals</h2>
        <p className="text-gray-600 mb-3"><strong>Needs attention</strong> on the <Link href="/docs/dashboard" className="text-primary-600 hover:underline">dashboard</Link> lists:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>bookings with payments sent from a link or WhatsApp that wait for you. They become urgent after 2 days;</li>
          <li>trips that have ended with cash not settled. They become urgent after a week, or when someone is owed money.</li>
        </ul>
        <p className="text-gray-600">
          <Link href="/docs/analytics-reports" className="text-primary-600 hover:underline">Reports &rsaquo; Finance</Link> shows all the cash still out, under <strong>Trip cash with guides and representatives</strong>, with totals for each currency: what should come back, and what you owe.
        </p>
        <Tip>
          Ask your guides to keep every receipt and send a photo of it. The cash sheet already says so.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Who Can Do What</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Members, managers and admins give cash, add and accept payments, send links and settle</li>
          <li>Viewers can see a booking&rsquo;s trip cash, but not change it</li>
          <li>Reports &rsaquo; Finance, with all the cash still out, is for managers and admins</li>
          <li>The person carrying the cash sees only their own cash, through their link</li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/trip-cash" />
    </div>
  )
}
