import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/trip-check')

export default function TripCheckDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Trip Check</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Trip Check</h1>
      <p className="text-gray-600 mb-4">
        Every booked trip has one list of what still has to be done before it starts: money, travellers, flights and suppliers. You find it at the top of the booking&rsquo;s <strong>Overview</strong> tab, under <strong>Trip check</strong>. The same list, for all your upcoming trips, is on the dashboard under <strong>Needs attention</strong>.
      </p>
      <p className="text-gray-600 mb-4">
        The rules are fixed, not AI. The booking and the dashboard read the same rules, so they always agree.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">How a Check Reads</h2>
        <p className="text-gray-600 mb-3">Each check is in one of four states:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Fine</strong> &mdash; nothing to do</li>
          <li><strong>For later</strong> &mdash; something is missing, but it is too early to chase it. The list says from which day it counts</li>
          <li><strong>Due</strong> &mdash; it should be done now</li>
          <li><strong>Late</strong> &mdash; it should already have been done</li>
        </ul>
        <p className="text-gray-600 mb-3">
          The card lists the <strong>Due</strong> and <strong>Late</strong> lines, late first. <strong>Open</strong> takes you to the place that fixes it: the Payments, Passengers or Suppliers tab, often on the right service line. A line such as &ldquo;3 for later, 9 fine&rdquo; opens the rest.
        </p>
        <p className="text-gray-600">
          A trip is checked from the day it is booked until it ends: while it waits for its deposit, once it is confirmed or fully paid, and while it is running. Finished and cancelled trips are not checked. If something could not be read, the card says so, rather than calling it fine.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">What It Checks</h2>
        <p className="text-gray-600 mb-3">
          The days are counted before the trip starts. &ldquo;30 / 7&rdquo; means due from 30 days before, late from 7 days before.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-4 mb-3">Money</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Deposit</strong> &mdash; while the trip waits for its deposit, it is the only line on the list. Nothing else is chased until the deposit arrives</li>
          <li><strong>Balance</strong> &mdash; due from 14 days before the payment deadline (or before the trip, with no deadline). Late once the deadline has passed, or from 7 days before the trip</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-4 mb-3">Travellers</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Travellers entered</strong> &mdash; fewer travellers on the booking than its number of travellers: 60 / 30</li>
          <li><strong>Traveller details</strong> &mdash; a passport number or date of birth missing: 60 / 21</li>
          <li><strong>Passports</strong> &mdash; a passport that runs out less than 6 months after the trip ends. Late at once</li>
          <li><strong>Needs</strong> &mdash; diet, mobility or medical needs to pass on to the suppliers: 30 / 7. Here the button says <strong>Done</strong>, for when you have told them</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Once the trip has started, the traveller checks stop: it is too late to ask. Only the number of travellers with a problem is shown here, never their passport or health details.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-4 mb-3">Flights</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Arrival and departure flight</strong> &mdash; missing, or without its number, date and time: 30 / 7. Once the trip has started, only the departure is asked for</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-4 mb-3">Suppliers</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Hotels and cruises not asked</strong> &mdash; due as soon as the trip is booked, late from 60 days before</li>
          <li><strong>Hotels and cruises not confirmed</strong> &mdash; asked, with no confirmation yet: 60 / 30</li>
          <li><strong>Guides not asked</strong>: 30 / 14. <strong>Guides not confirmed</strong>: 14 / 5</li>
          <li><strong>Cars not asked</strong>: 30 / 14. <strong>Cars not confirmed</strong>: 14 / 5</li>
          <li><strong>Declined or no reply</strong> &mdash; a supplier said no, or never answered. Late at once</li>
          <li><strong>Car details</strong> &mdash; a car with no time or pickup place: 7 / 3</li>
          <li><strong>No guide</strong> &mdash; when the booking has no service lines yet, the guide is read from the itinerary: 30 / 14</li>
          <li><strong>Double booked</strong> &mdash; a guide, driver or car on two trips the same day. Due at once, late from 14 days before</li>
        </ul>
        <p className="text-gray-600">
          A guide, driver or car assigned under the trip&rsquo;s Operations counts as covered, as does a service confirmed on the <strong>Suppliers</strong> tab. Services whose date has passed are left out. To ask a supplier to confirm, see <Link href="/docs/supplier-answers" className="text-primary-600 hover:underline">Supplier Answers</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Not Needed</h2>
        <p className="text-gray-600 mb-3">
          If a line does not apply &mdash; the client books their own flights, say &mdash; click <strong>Not needed</strong>. It moves into the closed part of the card, with your name and the date. <strong>Undo</strong> brings it back.
        </p>
        <p className="text-gray-600">
          A line you put aside comes back by itself if the situation changes: another service is added, another passport runs short. Putting a line aside on the booking also hides it on the dashboard, and the other way round.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Flights</h2>
        <p className="text-gray-600 mb-3">
          <strong>Flights</strong>, on the booking&rsquo;s Overview, holds the group&rsquo;s arrival and departure: flight number, airport, date, local time and a note. If someone flies separately, put it in the note.
        </p>
        <p className="text-gray-600">
          Fill them in yourself, or let the travellers do it. They see the same form on the traveller link where they enter their passport details, in their own language. When a traveller adds or changes a flight, the person looking after the trip is told, with the old and the new times. Once you click <strong>Lock details</strong> on the booking, travellers can no longer change them.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Morning Bell</h2>
        <p className="text-gray-600 mb-3">
          Early each morning Autoura runs the checks on every trip. The person looking after a trip gets one notification about what is new on their trips: a line that was not there yesterday, one that became late, or one that grew (two hotels not confirmed instead of one). When nobody looks after a trip, the managers get it.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>One notification a day at most, never one per problem. If nothing changed, there is none</li>
          <li>Lines marked <strong>Not needed</strong> are left out</li>
          <li>Nothing is sent to travellers or suppliers. It only tells your team</li>
        </ul>
        <p className="text-gray-600">
          Choose who looks after a booking on its Overview tab (see <Link href="/docs/bookings" className="text-primary-600 hover:underline">Bookings</Link>).
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Needs Attention on the Dashboard</h2>
        <p className="text-gray-600 mb-3">
          <strong>Needs attention</strong> shows the Due and Late lines of every upcoming trip, and of trips already running. They are grouped by trip, so you see everything about one trip together, with the trip that needs you most first. Each line links to the screen that fixes it.
        </p>
        <p className="text-gray-600 mb-3">
          Other rows sit beside them: client messages waiting for a reply, changes and extras asked for from the traveller portal, and money to pay or settle (see <Link href="/docs/dashboard" className="text-primary-600 hover:underline">Dashboard</Link>).
        </p>
        <p className="text-gray-600">
          <strong>Dismiss</strong> hides a line for the whole team until something about it changes. <strong>Undo</strong> appears for a few seconds after, in case you clicked by mistake.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Someone to Do the Chasing</h2>
        <p className="text-gray-600 mb-3">
          The trip check finds what is missing. You can give the chasing to one person, or to an <Link href="/docs/ai-agents" className="text-primary-600 hover:underline">AI agent</Link>. In <strong>Settings &rsaquo; Seats</strong> (admins, with My Company switched on), tick <strong>Chases the trip checks</strong> on one seat. There is one such seat for the whole company. It is off until someone ticks it.
        </p>
        <p className="text-gray-600 mb-3">Then, each morning:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Each confirmed trip with a supplier or traveller to write to gets <strong>one task</strong>, given to the seat&rsquo;s holder. It lists what to chase, and is kept up to date</li>
          <li>The task closes by itself when everything on it is solved, or when the trip is over or cancelled</li>
          <li>If you close the task by hand, it stays closed until something new comes up</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Only what can be settled by writing to someone goes on the task: the balance, missing travellers, details and flights, and suppliers not asked or not confirmed. A deposit is not chased. A supplier who declined, a double booking, a passport that runs out and health or diet needs stay with your team, in the morning bell.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">When an Agent Holds the Seat</h3>
        <p className="text-gray-600 mb-3">
          Give the agent <strong>Read bookings</strong>, <strong>Work its tasks</strong>, <strong>Propose supplier emails</strong>, <strong>Read messages</strong> and <strong>Draft replies</strong>. Then:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>For a hotel, cruise, guide or car not asked or not confirmed, it proposes the message asking them to confirm, or a reminder. You see it in <strong>Approvals</strong>, exactly as it will go out</li>
          <li>For missing travellers, details, flights or a balance, it drafts one message to the client in <strong>Copilot</strong>, in their language, with their trip page link when there is one</li>
          <li>Nothing is sent until a person approves it or sends the draft</li>
          <li>It looks again every three days, and sooner when something new is found or you decide on one of its proposals</li>
        </ol>
        <p className="text-gray-600 mb-3">
          The agent sees how many travellers miss something, never passport numbers or health details. Lines marked <strong>Not needed</strong> are not chased.
        </p>
        <p className="text-gray-600">
          A person can hold this seat too. They get the same tasks, and do the writing themselves.
        </p>
        <Tip>
          With nobody in the seat, no tasks are made. The morning bell still tells the person looking after each trip.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/trip-check" />
    </div>
  )
}
