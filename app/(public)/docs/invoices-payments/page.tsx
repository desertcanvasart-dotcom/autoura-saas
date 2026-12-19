import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip, DocScreenshot } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/invoices-payments')

const ACTIONS: Array<[string, string]> = [
  ['Send via WhatsApp', 'Sends the invoice to the client on WhatsApp. A draft becomes Sent.'],
  ['Download PDF', 'The invoice as a PDF, with your branding.'],
  ['Mark as Sent', 'A draft becomes Sent (an invoice with payments keeps the status they give it).'],
  ['Record Payment', 'Money received against the invoice. Not offered on a draft or a cancelled invoice.'],
  ['Create Final Invoice', 'On a deposit invoice that is paid, and only once: the final invoice for the rest.'],
]

export default function InvoicesPaymentsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Invoices &amp; Payments</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Invoices &amp; Payments</h1>
      <p className="text-gray-600 mb-8">
        The money in &mdash; invoices, payments, receipts, what clients owe &mdash; and the money out to suppliers:
        their bills and what you owe them. It all lives in the sidebar&rsquo;s <strong>Finance</strong> section. Members
        see Invoices, Payments and Receipts, can create and send invoices and record payments; the Receivables,
        Supplier bills and Payables links, and deleting anything, are for managers and admins. Viewers see none of it.
      </p>

      {/* Where things are */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Where things are</h2>
        <p className="text-gray-600 mb-3">
          Three pages with their tabs. Every tab also has its own link in the Finance section, and its own address,
          so a bookmark opens the right one; old links to Accounts Receivable, Receipts, Supplier Invoices and Accounts
          Payable open the matching tab.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Page</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Tabs (sidebar link)</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Invoices</td>
                <td className="px-4 py-2.5"><strong>All</strong> (Invoices) &middot; <strong>Unpaid</strong> (Receivables &mdash; managers and admins)</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Payments</td>
                <td className="px-4 py-2.5"><strong>Payments</strong> (Payments) &middot; <strong>Receipts</strong> (Receipts)</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Supplier bills</td>
                <td className="px-4 py-2.5"><strong>To pay</strong> (Supplier bills opens here) &middot; <strong>Bills</strong> &middot; <strong>Payables</strong> (Payables) &mdash; managers and admins</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Invoices */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The invoice list</h2>
        <p className="text-gray-600 mb-3">
          The <strong>All</strong> tab of Invoices. Seven cards at the top: <strong>Total</strong> invoices, <strong>Deposits</strong>, <strong>Finals</strong>,{' '}
          <strong>Billed</strong>, <strong>Paid</strong>, <strong>Outstanding</strong> and <strong>Overdue</strong>. Money is
          shown per currency, never added across currencies. Billed and Outstanding count what was sent: drafts and
          cancelled invoices are left out.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Columns: invoice number, type, client, issue date, due date, total, balance and status.</li>
          <li>Filter by <strong>type</strong> (Standard, Deposit, Final) and by <strong>status</strong>: Draft, Sent, Part paid, Paid, Overdue, Cancelled.</li>
          <li><strong>Overdue</strong> is worked out from the due date: a sent invoice with a balance after its due date. A draft is never overdue.</li>
          <li>Search by invoice number, client name or email.</li>
        </ul>
        <DocScreenshot src="/docs/invoices-payments/invoices-list.webp" alt="Invoices, All tab, with summary cards, type and status filters, and the invoice table" />
      </section>

      {/* Creating */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Creating an invoice</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>
            <strong>From a trip</strong> &mdash; on the itinerary, <strong>Documents &rarr; Create invoice</strong>. It makes one
            line for the whole trip total, in the trip&rsquo;s currency. The trip&rsquo;s client is used, found by email or
            name &mdash; and added as a client if there is none. Once it exists, the same menu opens it.
          </li>
          <li>
            <strong>On the Invoices page</strong> (All tab) &mdash; <strong>New Invoice</strong>: pick the client, link a trip if you like,
            add the lines, tax and discount (an amount, or a percentage of the subtotal that follows the lines as you edit them). The currency starts as your agency&rsquo;s. A total of 0 or less is refused.
          </li>
        </ul>
        <p className="text-gray-600 mt-3">A new invoice is a <strong>Draft</strong> until it is sent.</p>
      </section>

      {/* Types */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Standard, deposit and final</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Standard</strong> &mdash; the whole amount.</li>
          <li><strong>Deposit</strong> &mdash; a share of the trip. The percentage starts from your deposit rule in <strong>Settings &rsaquo; Company &amp; brand &rsaquo; Company</strong> (Deposit %), and can be changed on the invoice.</li>
          <li><strong>Final</strong> &mdash; the rest, created from the deposit invoice once the deposit is paid.</li>
        </ul>
        <p className="mt-3 text-gray-600">A deposit and its final invoice show a banner linking each to the other.</p>
      </section>

      {/* Statuses */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Statuses</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Draft</strong>, <strong>Sent</strong> and <strong>Cancelled</strong> are set by you.</li>
          <li><strong>Part paid</strong> and <strong>Paid</strong> follow the payments: record one and the status moves; delete one and it moves back.</li>
          <li>An invoice with payments cannot be cancelled &mdash; delete the payments first.</li>
        </ul>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">When a trip is cancelled</h3>
        <p className="text-gray-600 mb-3">
          <strong>Cancel trip</strong> on an itinerary lists the trip&apos;s open invoices and settles them with it, so a
          cancelled trip no longer shows money as owed:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Unpaid</strong> invoices are voided (Cancelled).</li>
          <li>For each <strong>part-paid</strong> invoice you choose: <strong>keep what was paid and write off the rest</strong>, or <strong>leave it open</strong> &mdash; for example to arrange a refund yourself.</li>
          <li>Paid and already-cancelled invoices are left as they are. No refund is recorded for you.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          A write-off (managers and admins) brings the invoice down to what was paid, so it reads <strong>Paid</strong>,
          and adds a note saying how much was written off and why. On a trip that was already cancelled, the
          Finance tab offers <strong>Void invoice</strong> and <strong>Write off balance</strong> instead of Record payment.
        </p>
      </section>

      {/* Detail */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The invoice page</h2>
        <p className="text-gray-600 mb-3">
          The client, the lines, tax and discount, <strong>Amount Paid</strong> and <strong>Balance Due</strong>, the payments
          with their dates and methods &mdash; each with a receipt download and, for managers, Delete &mdash; and the{' '}
          <strong>Reminder History</strong> (see <Link href="/docs/followups-reminders" className="text-primary-600 underline hover:text-primary-700">Follow-ups &amp; Reminders</Link>).
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Discount</strong> &mdash; on a standard invoice, under the subtotal, <strong>Add discount</strong> button (or{' '}
          <strong>Change</strong> beside one already there) takes an amount, or a percentage of the subtotal, and shows the new
          total before you click <strong>Save</strong>. This works on an invoice made from a trip too. The total can&apos;t go to
          zero or below what has already been paid. Deposit and final invoices are a share of the trip and have no discount of
          their own: lower the trip&apos;s price instead.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Action</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">What it does</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              {ACTIONS.map(([a, d], i) => (
                <tr key={a} className={`border-b border-gray-100 ${i % 2 ? 'bg-gray-50/50' : ''}`}>
                  <td className="px-4 py-2.5 font-medium whitespace-nowrap">{a}</td>
                  <td className="px-4 py-2.5">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ScreenshotPlaceholder caption="Invoice page with lines, Amount Paid / Balance Due, payments and Reminder History" />
      </section>

      {/* Recording a payment */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Recording a payment</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>On the invoice, click <strong>Record Payment</strong>.</li>
          <li>Enter the amount, the date, the method (Bank Transfer, Tab, Credit Card, Cash, PayPal, Stripe or Other), and a reference or notes if you like.</li>
          <li>Click <strong>Record Payment</strong>.</li>
        </ol>
        <Tip>
          A payment is in the invoice&rsquo;s currency, and cannot be more than the balance due.
        </Tip>
      </section>

      {/* Payments */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Payments</h2>
        <p className="text-gray-600 mb-3">
          The <strong>Payments</strong> tab of Payments lists every payment in one place: those recorded on invoices and those recorded on
          trips. Each row shows the date, where it came from, the invoice or trip, the client, the amount, the method
          and the reference, and opens the invoice or the trip.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Filter by source (invoice or trip payments) and by method; search.</li>
          <li><strong>Total Received</strong> and <strong>This Month</strong> count completed payments only &mdash; not pending, failed or refunded ones.</li>
          <li><strong>New Payment</strong> records a payment against an invoice or a trip (one or the other is needed).</li>
        </ul>
        <DocScreenshot src="/docs/invoices-payments/payments-list.webp" alt="Payments, Payments tab: unified invoice and itinerary payments, source and method filters" />
      </section>

      {/* Receipts */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Receipts</h2>
        <p className="text-gray-600 mb-3">
          The <strong>Receipts</strong> tab of Payments (the <strong>Receipts</strong> link in the sidebar) lists a receipt for every invoice payment and every completed trip payment, with{' '}
          <strong>Total Receipts</strong>, <strong>Total Received</strong> and <strong>Received This Month</strong>. Download a
          receipt, or send it on WhatsApp when the client has a phone number. A receipt can also be downloaded from
          the invoice page.
        </p>
        <DocScreenshot src="/docs/invoices-payments/receipts.webp" alt="Payments, Receipts tab, with totals cards, search, and per-payment receipt downloads" />
      </section>

      {/* Receivables */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Receivables</h2>
        <p className="text-gray-600 mb-3">
          The <strong>Unpaid</strong> tab of Invoices (the <strong>Receivables</strong> link in the sidebar; managers and admins). What clients owe: every sent invoice with a balance, grouped <strong>By Client</strong> or listed{' '}
          <strong>By Invoice</strong>. Drafts are not owed yet and are left out.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Aged by days past the due date: <strong>Current</strong> (not due), <strong>1-30 Days</strong>, <strong>31-60 Days</strong> and <strong>Over 60 Days</strong>. An invoice with no due date is current.</li>
          <li>Filter by aging, search, and open a client to see their invoices.</li>
          <li><strong>Send Reminder</strong> opens a reminder email in your own mail program (the app&rsquo;s own reminders are on the Payment Reminders page).</li>
        </ul>
        <DocScreenshot src="/docs/invoices-payments/accounts-receivable.webp" alt="Invoices, Unpaid tab: the receivables aging report with aging buckets" />
      </section>

      {/* To pay */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">To pay</h2>
        <p className="text-gray-600 mb-3">
          The first tab of Supplier bills: what you owe each supplier on your bookings, and by when. Every supplier line of a booking (hotel, cruise, guide, car, restaurant, flight) is owed on the supplier&rsquo;s payment term, at its confirmed cost, or its quoted cost marked <em>estimate</em>, in the line&rsquo;s own currency. The totals at the top show what is overdue, due in the next 7 days, in the next 30 days and later, each currency on its own.
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-gray-600 mb-3">
          <li><strong>Payment terms</strong>: open <em>Payment terms by type of service</em> at the bottom. The starting terms: hotels 14 days before arrival; Nile cruises 25% when confirmed and the rest 30 days before sailing; guides by the 5th of the next month; transport 7 days after the service; restaurants, activities and tickets on the day; flights when confirmed. Admins change them. <em>Change for this supplier</em> gives one supplier a term of its own.</li>
          <li><strong>A different date</strong>: <em>change</em> under a line sets its due date by hand; <em>Back to the term</em> undoes it.</li>
          <li><strong>Mark paid</strong>: tick the lines of one supplier (one currency) and record the amount, the day, how it was paid, a reference and, if you like, a photo or PDF of the transfer. One payment over several lines goes to the earliest due first. Paying less leaves the rest due, unless you tick <em>Nothing more to pay</em> (a discount).</li>
          <li>When a line is paid in full, its expense becomes paid, for the amount actually paid. A payment recorded by mistake can be undone from <em>Payments in the last 90 days</em>.</li>
          <li><strong>Old trips paid before</strong>: <em>Mark them as already paid</em>, under the list, takes every line still owed for a service before a day you choose off the list at once (and off what Finance counts as owed). No payment is recorded and trip costs do not change; Undo brings them back.</li>
          <li><strong>Monthly statement</strong>: <em>Statement</em> (next to the search, or inside a supplier) shows everything a guide, driver or any supplier did for you in a month: each service, what it costs, what is paid and what is left, and the payments made that month. Move between months with the arrows, then <em>Copy for WhatsApp</em> or <em>Print</em>.</li>
          <li><strong>Reminders</strong>: <em>Needs attention</em> on the dashboard lists each booking with a supplier payment overdue or due in the next 3 days. Every Monday morning the bell says what is due that week and what is overdue; on other days it rings only when a payment has just become overdue. Managers and admins hear about all of them, the person looking after a booking about its own.</li>
          <li>Your own cars and staff are left out, and so are lines declined or cancelled before anything was paid. What a guide pays from trip cash is not here either.</li>
        </ul>
        <p className="text-gray-600">
          The booking&rsquo;s <strong>Suppliers</strong> tab shows the same under each line: what to pay and by when, or that it is paid. Autoura records payments; it does not send money.
        </p>
      </section>

      {/* Payables */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Payables</h2>
        <p className="text-gray-600 mb-3">
          The <strong>Payables</strong> tab of Supplier bills (the <strong>Payables</strong> link in the sidebar). What you owe suppliers, read from your <Link href="/docs/expenses-commissions" className="text-primary-600 hover:underline">expenses</Link>{' '}
          that are pending or approved. A supplier invoice that no expense is linked to does not appear here &mdash; see
          the next section.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>
            An expense is due on its linked supplier invoice&rsquo;s due date, or 14 days after the expense date when it
            has none. Aging counts days past that: <strong>Not due yet</strong>, <strong>1-30</strong>, <strong>31-60</strong> and{' '}
            <strong>60+ days overdue</strong>.
          </li>
          <li>Three views: <strong>By Supplier</strong>, <strong>By Expense</strong> and <strong>Payment History</strong> (the last 50 paid expenses).</li>
          <li>Filter by aging, supplier type and status (Pending Approval, Approved); search suppliers or expenses.</li>
          <li><strong>Approve</strong> a pending expense, then <strong>Mark as Paid</strong>. Marking an expense paid here does not mark its supplier invoice paid &mdash; pay the supplier bill on its own page (Bills tab), which pays its expenses too.</li>
        </ul>
        <DocScreenshot src="/docs/invoices-payments/accounts-payable.webp" alt="Supplier bills, Payables tab: what is owed, how late it is, and the list by supplier" />
      </section>

      {/* Supplier invoices */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Supplier bills</h2>
        <p className="text-gray-600 mb-3">
          The <strong>Bills</strong> tab of <strong>Supplier bills</strong>: the invoices your suppliers send you, matched against your expenses, approved and paid. Each bill keeps its own page.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-4 mb-2">Adding one</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>
            <strong>New Invoice</strong>, then either type the details or upload the bill (PDF, PNG, JPG, WebP or GIF, up to
            20&nbsp;MB) and AI fills in the supplier, number, dates, amount, tax and currency. Review them, then{' '}
            <strong>Create</strong>; the uploaded document is attached to the new invoice.
          </li>
          <li>A currency the AI cannot read is left for you to pick &mdash; it is never guessed. The form starts in your agency&rsquo;s currency.</li>
          <li>The amount must be above 0; dates are checked.</li>
        </ul>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-2">Matching, approving, paying</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>
            <strong>Link expenses</strong> &mdash; the expenses this bill covers. Only pending or approved expenses in the
            bill&rsquo;s currency, and each expense on one bill only. When they add up to the bill (to the cent), it is{' '}
            <strong>Matched</strong>; otherwise the match is <strong>Partial</strong> or a <strong>Discrepancy</strong>.
          </li>
          <li><strong>Approve</strong> &mdash; a matched bill, or a partial or mismatched one after you confirm. A bill with nothing linked cannot be approved.</li>
          <li><strong>Mark paid</strong> &mdash; an approved bill, with an optional reference. Its linked expenses are marked paid with it; if they cannot be, the page says so.</li>
        </ol>
        <p className="text-gray-600 mt-3">
          Linking and unlinking are open while the bill is received or matched. <strong>Dispute</strong> a bill that is not
          yet paid; a disputed bill can be <strong>resolved</strong> (back to received) or <strong>cancelled</strong>. Any bill not
          yet paid can be cancelled.
        </p>
        <Tip>The cards count every bill, with the total per currency.</Tip>
        <DocScreenshot src="/docs/invoices-payments/supplier-invoices.webp" alt="Supplier bills, Bills tab: each bill with its match state, status and amount" />
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/invoices-payments" />
    </div>
  )
}
