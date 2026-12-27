import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/supplier-answers')

export default function SupplierAnswersDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Supplier Answers</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Supplier Answers</h1>
      <p className="text-gray-600 mb-4">
        Ask a driver, guide or hotel to confirm a service with a link. They answer on their phone, with no login and no app, and the booking updates itself. You always see what is covered and what is not.
      </p>
      <DocScreenshot src="/docs/supplier-answers/booking-suppliers.webp" alt="A booking’s Suppliers tab: each service with its supplier, its status and when the answer is due" />

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Asking a Supplier</h2>
        <p className="text-gray-600 mb-3">
          Open the booking and its <strong>Suppliers</strong> tab. Each service has its own row; <strong>Sync from itinerary</strong> adds services that are missing.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-4">
          <li>If nobody is chosen, click <strong>Who covers it</strong>. Suppliers with a rate for this service are listed with the cheapest first. Your own team and cars are there too, and are assigned without asking</li>
          <li>Click <strong>Add time &amp; pickup</strong>, so the supplier knows when and where</li>
          <li>Click <strong>Ask on WhatsApp</strong> or <strong>Email it</strong></li>
        </ol>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>WhatsApp</strong> opens on your own device with the message written. Send it, then answer <strong>Did you send it?</strong> with <strong>Yes</strong>: this starts the deadline. You can also use <strong>Copy link</strong></li>
          <li><strong>Email</strong> opens as a preview, and goes out from Autoura when you press <strong>Send</strong>. The supplier needs an email address</li>
        </ul>
        <p className="text-gray-600">
          The message gives the service, date and time, pickup and drop-off, number of guests, the client&apos;s name and the time to answer. It shows no prices. If your company has its own WhatsApp number, the message also gives it, for suppliers who prefer to write.
        </p>
        <p className="text-gray-600 mt-3">
          When a supplier writes to your company&apos;s WhatsApp number, the chat opens in the <strong>Inbox</strong> under the supplier&apos;s name. They are not added to your clients or sales board. This needs their number on the supplier&apos;s record, and somebody who is already a client stays one. A written &ldquo;OK&rdquo; does not change the booking by itself: set the status on the <strong>Suppliers</strong> tab.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">What the Supplier Sees</h2>
        <div className="max-w-[300px] mx-auto">
          <DocScreenshot src="/screens/supplier-answer.webp" alt="The request on the supplier’s phone, with Accept, Decline and Name the car" />
        </div>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Accept</strong>, or <strong>Decline</strong> with a reason if they wish</li>
          <li>For transport, <strong>Name the car (plate)</strong>: the plate number and, if they like, the driver&apos;s name and phone</li>
          <li>For guiding, <strong>Name the guide</strong>: the name and, if they like, the phone</li>
        </ul>
        <p className="text-gray-600 mb-3">
          They can change the car or guide later with the same link. After declining they can still accept, but after accepting they must contact you to cancel. They cannot propose another time or price on the page: agree that with them directly.
        </p>
        <p className="text-gray-600">
          The link works until the day after the service. It stops earlier if you choose another supplier or mark the service <strong>Not needed</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Following the Answers</h2>
        <p className="text-gray-600 mb-3">The top of the tab says how many services are covered. Each row has a status:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>To arrange</strong> &mdash; not asked yet</li>
          <li><strong>Requested</strong> &mdash; asked, with the time the answer is due and whether they have opened the link</li>
          <li><strong>Accepted</strong> &mdash; they said yes</li>
          <li><strong>Assigned</strong> &mdash; the car or guide is named</li>
          <li><strong>Done</strong> &mdash; set by itself after the service date</li>
          <li><strong>Declined</strong>, <strong>No reply</strong> and <strong>Not needed</strong></li>
        </ul>
        <p className="text-gray-600 mb-3">
          A supplier has <strong>4 hours</strong> to answer, or <strong>1 hour</strong> when the service is within the next 48 hours.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>When they answer, your team gets an alert in Autoura</li>
          <li>Halfway to the deadline, you get an alert that they have not answered. You can then <strong>Remind on WhatsApp</strong> or <strong>Remind by email</strong></li>
          <li>After the deadline the row becomes <strong>No reply</strong>, and the alert suggests who to try next: your preferred suppliers first, then the cheapest</li>
        </ul>
        <p className="text-gray-600">
          Autoura never chases the supplier or changes the supplier by itself. The suggestion does not look at days off, so check for the <strong>day off</strong> note in <strong>Who covers it</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">When Plans Change</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>New time or pickup</strong> &mdash; edit it on the row. The supplier&apos;s link shows the change, but nobody tells them: send a message</li>
          <li><strong>Another supplier</strong> &mdash; set the row back to <strong>To arrange</strong> if it was already asked, then choose who covers it and ask them</li>
          <li><strong>Service cancelled</strong> &mdash; set it to <strong>Not needed</strong>, then click <strong>Tell them it&apos;s not needed</strong></li>
        </ul>
        <Tip>
          Only an answer given on the page is recorded. If a supplier replies with a normal WhatsApp message, email or call, set the status yourself. <strong>History</strong> on each row shows what happened, with the reason for a decline.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Supplier&apos;s Own Page</h2>
        <p className="text-gray-600 mb-3">
          A supplier who works with you often can have all their work with you on one page. Open the supplier and find <strong>Supplier&apos;s page</strong>: <strong>Send on WhatsApp</strong> or <strong>Copy link</strong>. <strong>Switch off</strong> closes it.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>To answer</strong> and <strong>Upcoming</strong> &mdash; requests and confirmed jobs</li>
          <li><strong>Days you can&apos;t work</strong> &mdash; days off they mark themselves. You get an alert, and a warning when you choose them for that day</li>
          <li><strong>Done</strong> &mdash; past jobs</li>
          <li><strong>What you&apos;re owed</strong> &mdash; what is being checked, approved or paid</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Suppliers who work with several agencies can use <strong>Supplier sign-in</strong>, at the bottom of our website. They enter the phone number you have on file and receive a code by WhatsApp or email. An owner or admin must then click <strong>Confirm it&apos;s them</strong> before they see anything of yours. Agencies are never mixed, and no agency sees another&apos;s work.
        </p>
        <Tip>
          A link works for anyone who has it. Send it only to the supplier, and switch the page off if a phone is lost.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Who Can Do What</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Managers and admins ask suppliers, change who covers a service, and send the supplier&apos;s page</li>
          <li>Members and viewers can see the tab, but not change it</li>
          <li>Owners and admins confirm supplier sign-ins, and choose whether you also use suppliers from the Autoura network, in <strong>Settings &rsaquo; Pricing &amp; suppliers &rsaquo; Supplier network</strong></li>
        </ul>
        <p className="text-gray-600">
          See also <Link href="/docs/suppliers" className="text-primary-600 hover:underline">Suppliers</Link> for your directory and the network, and <Link href="/docs/resources-documents" className="text-primary-600 hover:underline">Resources &amp; Documents</Link> for vouchers.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/supplier-answers" />
    </div>
  )
}
