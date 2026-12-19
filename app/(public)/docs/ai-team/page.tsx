import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/ai-team')

export default function AiTeamDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">AI Team</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">AI Team: Seats, Jobs &amp; Approvals</h1>
      <p className="text-gray-600 mb-4">
        Your company is made of jobs: someone asks hotels for rates, someone chases what a trip still needs, someone follows up quiet customers. In Autoura each job is a <strong>seat</strong>. A person can hold it, or an AI agent can. When an agent holds it, the agent does the work and a person approves anything that leaves the company.
      </p>
      <p className="text-gray-600 mb-4">
        This page explains the idea in plain words. For tokens, permissions, the API and webhooks, see <Link href="/docs/ai-agents" className="text-primary-600 hover:underline">AI Agents &amp; Webhooks</Link>.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">My Company</h2>
        <p className="text-gray-600 mb-3">
          Seats, Approvals and AI agents belong to <strong>My Company</strong>. The Autoura team switches it on for your company; ask us if the Seats page says it is not on yet.
        </p>
        <p className="text-gray-600">
          Once it is on, the <strong>Team &amp; My Company</strong> group in Settings holds <strong>Approvals</strong> (everyone but viewers), <strong>Departments</strong> (admins and managers), and <strong>Seats</strong> and <strong>AI agents</strong> (admins).
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Seats</h2>
        <p className="text-gray-600 mb-3">
          A seat is a named job inside a department, such as &ldquo;Reservations desk&rdquo;. Open <strong>Settings &rsaquo; Team &amp; My Company &rsaquo; Seats</strong> and click <strong>Add seat</strong> under a department. Each seat is held by:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>one person on your team,</li>
          <li>one AI agent, or</li>
          <li>nobody (<strong>Vacant</strong>).</li>
        </ul>
        <p className="text-gray-600 mb-3">
          When you give a seat to someone else, Autoura offers to move its open tasks along: <strong>Change and move the tasks</strong>, or <strong>Change, leave the tasks</strong>. A person who takes a seat is told about its tasks once.
        </p>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Seats That Get Generated Tasks</h3>
        <p className="text-gray-600 mb-3">
          When a trip is booked, Autoura makes its tasks and sends each one to the department that handles that kind of service (see <Link href="/docs/tasks-departures" className="text-primary-600 hover:underline">Tasks &amp; Departures</Link>). Tick <strong>Gets &hellip;&rsquo;s generated tasks</strong> on one seat in a department, and that seat&apos;s holder gets the department&apos;s tasks. Nobody has to pick a person each time. One seat per department can have it.
        </p>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Company-wide Jobs</h3>
        <p className="text-gray-600">
          Three jobs have one seat each for the whole company. Tick the box on the seat that does it: <strong>Chases the trip checks</strong>, <strong>Follows up enquiries</strong> and <strong>Writes to past clients</strong>. Ticking it on one seat takes it off any other.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Jobs an Agent Can Hold</h2>
        <p className="text-gray-600 mb-3">
          A person can hold any of these seats too. They get the same tasks and do the work themselves.
        </p>

        <h3 className="text-lg font-semibold text-gray-900 mb-2">Asks Suppliers for Rates</h3>
        <p className="text-gray-600 mb-4">
          Give an agent the seat that gets your <strong>Accommodation</strong> tasks. For each trip it writes one rate request to each hotel and Nile cruise, and can add a few alternatives of the same city and level. The seat that gets <strong>Transportation</strong> or <strong>Guides</strong> tasks works the same way, with one email per transport company or guide. When a supplier answers, the agent reads the reply and writes a short summary on the task. It never accepts a price or saves a rate: you do that. See <Link href="/docs/supplier-rates" className="text-primary-600 hover:underline">Supplier Rates</Link>.
        </p>

        <h3 className="text-lg font-semibold text-gray-900 mb-2">Chases the Trip Checks</h3>
        <p className="text-gray-600 mb-4">
          Every morning, each confirmed trip with something missing gets one task: a supplier who has not confirmed, travellers&apos; names, a flight, a balance. The agent proposes the supplier requests and reminders, and drafts a message to the client for what the client must send. It looks again every three days, and the task closes by itself when everything is solved. See <Link href="/docs/trip-check" className="text-primary-600 hover:underline">Trip Check</Link>.
        </p>

        <h3 className="text-lg font-semibold text-gray-900 mb-2">Follows Up Enquiries</h3>
        <p className="text-gray-600 mb-4">
          A customer who has waited 8 working hours for your answer gets a task. So does a customer who went silent for 3 days after you wrote: one follow-up, a second one 7 days later, never a third. The agent drafts the message about their own request. If they asked about one of your day tours and the day and number of adults are known, it can also make a draft quote with your own rates. See <Link href="/docs/ai-agents" className="text-primary-600 hover:underline">AI Agents &amp; Webhooks</Link>.
        </p>

        <h3 className="text-lg font-semibold text-gray-900 mb-2">Writes to Past Clients</h3>
        <p className="text-gray-600">
          Each past client who is due a message gets a task, at most 5 new a day. The agent writes one short, personal email in their language: it remembers their trip and suggests one or two of your tours they have not done. Once it is sent, the client is left alone for 12 months. See <Link href="/docs/clients" className="text-primary-600 hover:underline">Clients</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Approvals</h2>
        <p className="text-gray-600 mb-3">
          Anything an agent wants to send waits on the <strong>Approvals</strong> page (<strong>Settings &rsaquo; Team &amp; My Company &rsaquo; Approvals</strong>). The <strong>Settings</strong> link in the sidebar shows how many are waiting, and the bell tells your team when one arrives. What waits there:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>a quote to send to a client or a partner</li>
          <li>a request or reminder to a supplier for a booked service, or a note that a service changed or is no longer needed</li>
          <li>rate requests to hotels, cruises, transport companies and guides, their reminders, and answers to their questions</li>
          <li>a WhatsApp follow-up to a customer who went silent</li>
          <li>an email to a past client</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Each one shows what would go, to whom, and the agent&apos;s note. An email opens with <strong>See the email and send</strong>: you see it exactly as it will arrive, and nothing goes until you press Send. Where the agent wrote the words itself, you can change them first. You can also <strong>Reject</strong> it, with a note the agent can read.
        </p>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Who Can Approve What</h3>
        <p className="text-gray-600 mb-3">You can only approve what you could do yourself:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Anyone on the team</strong> (not viewers) &mdash; a client quote, a rate request, reminder or answer, a WhatsApp follow-up, an email to a past client</li>
          <li><strong>Managers and admins</strong> &mdash; a partner quote, and anything to a supplier about a booked service</li>
        </ul>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Failed, Expired and History</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Failed</strong> &mdash; the quote or service changed after the agent proposed it: a new price, another address, a supplier who already answered. Nothing is sent. The agent can propose it again</li>
          <li><strong>Expired</strong> &mdash; nobody decided within 7 days</li>
          <li><strong>History</strong> &mdash; every decision, by whom and when</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">When an Agent Works</h2>
        <p className="text-gray-600 mb-3">
          An admin switches on <strong>Run agents in Autoura</strong> for the company, and <strong>Runs in Autoura</strong> on the agent, in <strong>Settings &rsaquo; Team &amp; My Company &rsaquo; AI agents</strong>. You write the agent&apos;s instructions there in your own words.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>A new task on its seat starts it within about a minute.</li>
          <li>It looks again once a day while the task is open (every three days for a trip check, an enquiry or a past client).</li>
          <li>It starts again sooner when you approve or reject something it proposed, or when a hotel or cruise answers its rate request.</li>
          <li><strong>Run now</strong> on the task starts it at once.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          When it cannot go on &mdash; a missing rate, a question only a person can answer &mdash; it hands the task back. The task shows <strong>Needs a person</strong> and the bell rings. On the seat, choose who hears about it; with nobody chosen, your owners and admins do.
        </p>
        <Tip>
          Nothing reaches a supplier or a customer without a person&apos;s approval. An agent can only propose and draft. Its emails wait in Approvals, and its replies wait in <Link href="/docs/copilot" className="text-primary-600 hover:underline">Copilot</Link> for someone to send.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Seeing the Results</h2>
        <p className="text-gray-600 mb-3">In <strong>Reports &rsaquo; Analytics</strong>:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>When customers go silent</strong> &mdash; of the customers who did not answer for 3 days, how many answered or booked when you wrote again, and when nobody did. It says how many of the follow-ups an AI agent prepared, and how they did</li>
          <li><strong>Past clients written to</strong> &mdash; of the past clients you wrote to about a new trip, how many answered within 30 days, asked for a trip or booked, and the same for the emails an AI agent wrote</li>
        </ul>
        <p className="text-gray-600">
          Each agent&apos;s <strong>Runs</strong> and <strong>Activity</strong>, in <strong>Settings &rsaquo; Team &amp; My Company &rsaquo; AI agents</strong>, show what it did and when. See <Link href="/docs/analytics-reports" className="text-primary-600 hover:underline">Reports</Link>.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/ai-team" />
    </div>
  )
}
