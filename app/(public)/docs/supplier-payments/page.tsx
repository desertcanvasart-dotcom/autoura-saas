import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/supplier-payments')

export default function SupplierPaymentsDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Supplier Payments</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Supplier Payments</h1>
      <p className="text-gray-600 mb-4">
        Supplier payments show what you owe each supplier on your bookings, and by when. You record each payment as you make it, and Autoura reminds you before a payment is late. Open <strong>Supplier bills</strong> in the sidebar (Finance) and choose the <strong>To pay</strong> tab.
      </p>
      <p className="text-gray-600 mb-4">
        Autoura records payments. It does not send money.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">What Is on the List</h2>
        <p className="text-gray-600 mb-3">
          Every supplier line of a booking is listed: hotels, Nile cruises, guides, transport, restaurants, activities, tickets and flights. You see one row per supplier, with the number of lines, the next due date and what is left to pay. Click a supplier to see its lines.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>The amount is the confirmed cost. Before that, it is the quoted cost, marked <em>estimate</em></li>
          <li>The totals at the top show what is <strong>Overdue</strong>, due in the <strong>Next 7 days</strong>, in the <strong>Next 30 days</strong>, and <strong>Later</strong></li>
          <li>Search by supplier, booking number or service. The filters show <strong>All</strong>, <strong>Overdue</strong>, <strong>This week</strong> or <strong>This month</strong></li>
          <li>A line with no supplier chosen yet is grouped by type, for example &ldquo;Transport: no supplier chosen&rdquo;</li>
          <li>A line with no price yet shows <strong>No price yet</strong></li>
        </ul>
        <p className="text-gray-600 mb-3">Some lines are left out:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>your own cars and your own staff;</li>
          <li>lines declined or cancelled before anything was paid;</li>
          <li>what a guide or representative pays from <Link href="/docs/trip-cash" className="text-primary-600 hover:underline">trip cash</Link>.</li>
        </ul>
        <p className="text-gray-600">
          The booking&rsquo;s <strong>Suppliers</strong> tab shows the same under each line: what to pay and by when (&ldquo;Pay EGP 2,400 by 5 Jan&rdquo;), or <strong>Paid</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">To Pay, Bills and Payables</h2>
        <p className="text-gray-600 mb-3">Supplier bills has three tabs. They answer different questions:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>To pay</strong> &mdash; what you owe on each booking&rsquo;s supplier lines, and the day each payment is due. This is where you record what you paid</li>
          <li><strong>Bills</strong> &mdash; the invoices suppliers sent you, matched to your costs</li>
          <li><strong>Payables</strong> &mdash; your recorded <Link href="/docs/expenses-commissions" className="text-primary-600 hover:underline">expenses</Link> that are not paid yet, by supplier and by age, whether or not an invoice came in</li>
        </ul>
        <p className="text-gray-600">
          To pay works from the booking, so you do not need an invoice or an expense to see what is owed. More on Bills and Payables in <Link href="/docs/invoices-payments" className="text-primary-600 hover:underline">Invoices &amp; Payments</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">When a Payment Is Due</h2>
        <p className="text-gray-600 mb-3">
          The due date comes from a payment term. Autoura uses the supplier&rsquo;s own term if it has one. If not, it uses your company&rsquo;s term for that type of service.
        </p>
        <p className="text-gray-600 mb-3">The terms you start with:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Hotels</strong> &mdash; 14 days before the service</li>
          <li><strong>Nile cruises</strong> &mdash; 25% when confirmed, the rest 30 days before the service</li>
          <li><strong>Guides</strong> &mdash; by the 5th of the month after</li>
          <li><strong>Transport</strong> &mdash; 7 days after the service</li>
          <li><strong>Restaurants, activities and entrance tickets</strong> &mdash; on the day</li>
          <li><strong>Flights</strong> &mdash; when confirmed</li>
        </ul>
        <p className="text-gray-600 mb-3">There are three ways to change a date:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Your company&rsquo;s terms</strong> &mdash; open <strong>Payment terms by type of service</strong> at the bottom of To pay. A term can be days before the service, on the day, days after, monthly by a day you choose, or when confirmed, with a deposit percent if you like. Only admins can change these</li>
          <li><strong>One supplier&rsquo;s term</strong> &mdash; open the supplier and click <strong>change</strong> next to its term. <strong>Use the company term</strong> takes it back</li>
          <li><strong>One line</strong> &mdash; click the pencil next to a line&rsquo;s due date and pick a day. <strong>Use the term</strong> takes it back</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Recording a Payment</h2>
        <p className="text-gray-600 mb-3">
          Open the supplier, tick the lines the payment is for, and click <strong>Mark paid</strong>. One payment is in one currency, so tick lines of one currency. The dialog asks for:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>the amount and the day it was paid;</li>
          <li>how: bank transfer, cash, card, InstaPay or other;</li>
          <li>a reference and a note, if you like;</li>
          <li>a proof, if you like: a photo or PDF of the transfer. It is kept private.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          <strong>Part payments.</strong> You can pay less than is owed. The rest stays due. A payment over several lines goes to the line due first. On a cruise, it pays the deposit first. If the supplier gave you a discount, tick <strong>Nothing more to pay</strong>, and the line is done.
        </p>
        <p className="text-gray-600 mb-3">
          When a line is paid in full, its expense becomes paid, for the amount you actually paid.
        </p>
        <p className="text-gray-600">
          <strong>A mistake?</strong> Open <strong>Payments in the last 90 days</strong>, under the list, and click undo next to the payment. Its lines are owed again. Each payment there also links to its proof.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Old Trips You Paid Before</h2>
        <p className="text-gray-600 mb-3">
          Trips from before you kept payments in Autoura show as overdue. To clear them, click <strong>Mark them as already paid</strong> under the list and choose a day (it starts at 60 days ago). Autoura shows how many lines and how much, then takes every line still owed for a service before that day off the list.
        </p>
        <p className="text-gray-600">
          No payment is recorded, and the trips&rsquo; costs do not change. Those lines also stop counting as owed in Reports &rsaquo; Finance. Click <strong>Undo</strong> in the note that follows to bring them back.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Reminders</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Needs attention</strong> on the <Link href="/docs/dashboard" className="text-primary-600 hover:underline">dashboard</Link> lists each booking with a supplier payment overdue or due in the next 3 days, for example &ldquo;Demo Guide, EGP 2,400 since 5 Dec&rdquo;. Overdue rows are urgent. A row opens the booking&rsquo;s Suppliers tab</li>
          <li><strong>The bell</strong> rings in the morning. On Mondays it says what is due that week and what is overdue, with up to 5 lines. On other days it rings only when a payment became overdue the day before. On a quiet day, it says nothing</li>
        </ul>
        <p className="text-gray-600">
          Managers and admins see and hear about every booking. Other staff see the bookings assigned to them.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Money Page by Due Date</h2>
        <p className="text-gray-600">
          In <Link href="/docs/analytics-reports" className="text-primary-600 hover:underline">Reports &rsaquo; Finance</Link>, <strong>Going out</strong> and <strong>You owe suppliers</strong> follow the same due dates, less any part payments: overdue, due in the next 30 days, due in 31 to 90 days, and later. A part payment counts as money paid out in the month you paid it.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">A Supplier&rsquo;s Monthly Statement</h2>
        <p className="text-gray-600 mb-3">
          A statement shows everything a guide, a driver or any supplier did for you in one month. Click <strong>Statement</strong> next to the search and choose the supplier, or click <strong>Statement</strong> inside a supplier&rsquo;s row. Suppliers you have fully paid are in the list too.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>each service, with its date, booking, amount (estimates are marked), what is paid and what is left;</li>
          <li>totals for each currency;</li>
          <li>the payments you made to them that month, with how and the reference.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          It opens on last month. Use the arrows to move between months.
        </p>
        <p className="text-gray-600">
          To send it, click <strong>Copy for WhatsApp</strong> and paste it into your chat with the supplier. It is signed with your company name. Or click <strong>Print</strong> for a clean page.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Currencies</h2>
        <p className="text-gray-600">
          Each line stays in its own currency, the one the supplier is paid in. Amounts are never converted. Totals are shown for each currency on its own, for example &ldquo;EGP 12,000 + USD 300&rdquo;.
        </p>
        <Tip>
          Record a payment on the day you make it, with a photo of the transfer. The list, the reminders and the supplier&rsquo;s statement all stay right.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Who Can Do What</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Managers and admins see To pay. They record and undo payments, change due dates, give a supplier its own term, mark old trips as paid, and make statements</li>
          <li>Only admins change the company&rsquo;s payment terms</li>
          <li>Other staff see the reminders for the bookings assigned to them, and what to pay on a booking&rsquo;s Suppliers tab</li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/supplier-payments" />
    </div>
  )
}
