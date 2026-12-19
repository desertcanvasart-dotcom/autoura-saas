import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/supplier-rates')

export default function SupplierRatesDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Asking Suppliers for Rates</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Asking Suppliers for Rates</h1>
      <p className="text-gray-600 mb-4">
        Before a trip is booked, you often need a price and availability from a hotel, a Nile cruise, a transport company or a guide. <strong>Ask for rates</strong> writes to them from the trip, with the dates and numbers filled in, and keeps their answers with the trip.
      </p>
      <p className="text-gray-600 mb-4">
        This is not the same as asking a supplier to <em>confirm</em> a service that is already booked. That is done from the booking, with a link they answer on their phone: see <Link href="/docs/supplier-answers" className="text-primary-600 hover:underline">Supplier Answers</Link>. A rate request asks &ldquo;Are you free, and at what price?&rdquo;; a confirmation says &ldquo;This is booked, please confirm.&rdquo;
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Where You Ask From</h2>
        <p className="text-gray-600 mb-3">
          Rate requests start from a trip&rsquo;s tasks (see <Link href="/docs/tasks-departures" className="text-primary-600 hover:underline">Tasks &amp; Departures</Link>). Open the task and click <strong>Ask for rates</strong>:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Accommodation</strong> &mdash; the trip&rsquo;s hotel stays and Nile cruises, one request for each</li>
          <li><strong>Transportation</strong> &mdash; the trip&rsquo;s transport companies, one request for each company</li>
          <li><strong>Guides</strong> &mdash; the trip&rsquo;s guides, one request for each guide</li>
        </ul>
        <p className="text-gray-600">
          Each supplier is listed with the email on file: the rate&rsquo;s reservations or contact email, otherwise the supplier&rsquo;s. A hotel or cruise with no email is greyed out, with <strong>Add an email</strong>. A transport or guide line with no supplier chosen is greyed out until you choose one on the trip.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">What the Request Says</h2>
        <p className="text-gray-600 mb-3">
          Tick the suppliers to ask. <strong>Details</strong> shows what will be asked, filled from the trip; change it before sending if you need to.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Hotels</strong> &mdash; check-in and check-out dates, guests, rooms and meal plan</li>
          <li><strong>Nile cruises</strong> &mdash; embarkation and disembarkation dates, nights, guests and cabins</li>
          <li><strong>Transport companies</strong> &mdash; every line of theirs on the trip, each with its date and city, the number of guests and the vehicle</li>
          <li><strong>Guides</strong> &mdash; every day of theirs on the trip, each with its date and city, the number of guests and the language</li>
        </ul>
        <p className="text-gray-600 mb-3">
          For transport and guides, you can change the guests and the vehicle or language. The lines and dates always come from the trip. The client&rsquo;s name is never in the request.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Also ask</strong> adds up to three other suppliers from your rates, to compare:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>hotels of the same city and tier</li>
          <li>Nile cruises of the same tier and length</li>
          <li>transport companies with a rate in the same city</li>
          <li>guides with a rate in the same city and language</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Sending It</h2>
        <p className="text-gray-600 mb-3">
          <strong>See the email</strong> shows it as it will go out. Click <strong>Send</strong>. Each request gets its own reference, such as <strong>RQ-4F2KM</strong>, added to the end of the subject. The reference is how the answer finds its way back.
        </p>
        <p className="text-gray-600 mb-3">
          Emails go from your company&rsquo;s sender, signed with your name, and replies go to your connected mailbox.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">On WhatsApp</h3>
        <p className="text-gray-600 mb-3">
          Many transport companies and guides only have a phone. One with no email is asked <strong>on WhatsApp</strong>. When both are on file, you choose. Autoura sends nothing itself: it shows the message with its reference, and you send it from your own phone with <strong>Open WhatsApp</strong> or <strong>Copy</strong>. The request is still recorded, so you can follow it like any other.
        </p>
        <p className="text-gray-600">
          Hotels and cruises are asked by email only.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">When They Answer</h2>
        <p className="text-gray-600 mb-3">
          Each time your mailbox syncs, Autoura looks for answers. A reply is matched to its request:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>by the <strong>RQ</strong> reference in its subject, or</li>
          <li>without a reference, by the sender&rsquo;s address, but only when exactly one request to that address is waiting. Two open requests to the same hotel cannot be told apart, so neither is matched</li>
        </ul>
        <p className="text-gray-600 mb-3">
          A matched reply shows under its request, with <strong>Open in Inbox</strong>. The request becomes <strong>Answered</strong>, and the bell of the person who sent it rings.
        </p>
        <p className="text-gray-600">
          When a supplier answers on WhatsApp or by phone, click <strong>They answered</strong>, paste what they said, and click <strong>Save answer</strong>. It stays with the request, marked <strong>Noted by hand</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">No Reply, and Reminders</h2>
        <p className="text-gray-600 mb-3">
          A request with no answer after <strong>24 hours</strong> becomes <strong>No reply</strong>. When the trip starts within a week, it is <strong>4 hours</strong>. Your bell rings once: &ldquo;No reply from &hellip;&rdquo;.
        </p>
        <p className="text-gray-600 mb-3">While a request waits, you can:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Remind</strong> &mdash; emails a short follow-up on the same subject, with the first request below it. You see it first, exactly as it will go out. The clock starts again. (For a WhatsApp request, use <strong>Copy the message</strong> and send it again yourself.)</li>
          <li><strong>They answered</strong> &mdash; mark it answered by hand</li>
          <li><strong>Declined</strong> &mdash; they cannot do it</li>
          <li><strong>Cancel</strong> &mdash; you no longer need the answer</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Saving the Prices</h2>
        <p className="text-gray-600 mb-3">
          Under a hotel&rsquo;s or cruise&rsquo;s reply, <strong>Read into rates</strong> opens the rate sheet reader with that reply and its supplier already chosen. If the prices are in an attached file, pick it there. Check the prices and save them. The request then shows <strong>Prices saved into your rates</strong>.
        </p>
        <p className="text-gray-600">
          There is no <strong>Read into rates</strong> for transport and guides. Update their price yourself from the answer (see <Link href="/docs/tours-rates" className="text-primary-600 hover:underline">Tours &amp; Rates</Link>).
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Your Own Wording</h2>
        <p className="text-gray-600 mb-3">
          Autoura has its own wording for each kind. To use yours, add a template in <strong>Settings &rsaquo; Message templates</strong> (see <Link href="/docs/message-templates" className="text-primary-600 hover:underline">Message Templates</Link>):
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Rate Request</strong> &mdash; hotels</li>
          <li><strong>Cruise Rate Request</strong> &mdash; Nile cruises</li>
          <li><strong>Transport Rate Request</strong> &mdash; transport companies</li>
          <li><strong>Guide Rate Request</strong> &mdash; guides</li>
        </ul>
        <p className="text-gray-600 mb-3">These placeholders are filled in for you:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><code>{'{{supplier_name}}'}</code> &mdash; the hotel, ship, company or guide</li>
          <li><code>{'{{check_in}}'}</code> and <code>{'{{check_out}}'}</code> &mdash; the dates (embarkation and disembarkation for a cruise; for transport and guides, <code>{'{{check_in}}'}</code> is the first day)</li>
          <li><code>{'{{nights}}'}</code> and <code>{'{{num_guests}}'}</code></li>
          <li><code>{'{{room_details}}'}</code> &mdash; the rooms or cabins, and <code>{'{{meal_plan}}'}</code></li>
          <li><code>{'{{service_list}}'}</code> &mdash; for transport and guides: the lines or days, one per line, each with its date and city</li>
          <li><code>{'{{requirements}}'}</code> &mdash; for transport and guides: the vehicle or the language</li>
          <li><code>{'{{agent_name}}'}</code>, <code>{'{{company_name}}'}</code> and <code>{'{{company_phone}}'}</code> &mdash; who is asking</li>
        </ul>
        <p className="text-gray-600">
          A line whose placeholders are all empty is left out, so the supplier never sees &ldquo;Meal plan:&rdquo; with nothing after it. The <strong>RQ</strong> reference is always added to the subject; you do not need a placeholder for it.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">An AI Agent That Asks for You</h2>
        <p className="text-gray-600 mb-3">
          An <Link href="/docs/ai-agents" className="text-primary-600 hover:underline">AI agent</Link> can do this work. Give it the seat that takes your <strong>Accommodation</strong>, <strong>Transportation</strong> or <strong>Guides</strong> tasks, with <strong>Work its tasks</strong> and <strong>Propose supplier emails</strong>, and switch on <strong>Runs in Autoura</strong>. Then, for each trip:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>It proposes the rate requests, and up to three alternatives for each. The address, dates, guests and rooms come from your records; the agent cannot set them. The client&rsquo;s name is never in the email</li>
          <li>The proposals show on the task as waiting for approval. You approve them in <strong>Approvals</strong>, one by one or together with <strong>See all and send</strong>. They go out signed by you</li>
          <li>When a reply is matched to its request, the agent reads it and writes a short summary under it: available or not, the price, how long they hold it and the cancellation terms. Check it against their email</li>
          <li>If the supplier asked a question, it proposes an answer. If nobody replied in time, it proposes one reminder</li>
          <li>For transport companies and guides it asks by email only. A supplier with only a phone is left in its note, for a person to ask on WhatsApp</li>
        </ol>
        <Tip>
          The agent never accepts a price, confirms a room, saves a rate or changes a quote. Those stay with you. To save the prices, use <strong>Read into rates</strong>.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/supplier-rates" />
    </div>
  )
}
