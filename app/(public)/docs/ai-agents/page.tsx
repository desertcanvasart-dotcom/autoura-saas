import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/ai-agents')

const th = 'text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200'
const td = 'px-4 py-2.5 align-top'

export default function AiAgentsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">AI Agents &amp; Webhooks</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">AI Agents &amp; Webhooks</h1>
      <p className="text-gray-600 mb-4">
        Two ways to connect your own systems to Autoura:
      </p>
      <ul className="list-disc list-inside space-y-2 text-gray-700 mb-8">
        <li><strong>AI agents</strong> &mdash; give your own AI agent (or any program you run) a seat in your company. It reads your leads, quotes, bookings and messages through the Autoura API and, with the permissions you choose, adds leads and notes, drafts replies and quotes, moves bookings on and records payments. An agent can also run inside Autoura and work the tasks of its seat: ask hotels, cruises, transport and guides for rates, chase each trip&apos;s check, follow up customers who went silent, and write to past clients. Anything it wants to send waits in <strong>Approvals</strong>, and a person approves it.</li>
        <li><strong>Webhooks</strong> &mdash; Autoura tells your system the moment something happens: a new lead, a quote, a booking, a payment, a message in or out, a supplier&apos;s answer.</li>
      </ul>
      <p className="text-gray-600 mb-8">
        For admins: <strong>AI agents</strong> is in <strong>Settings &rsaquo; Team &amp; My Company</strong>, and <strong>Webhooks</strong> in <strong>Settings &rsaquo; Messaging &amp; integrations</strong>. AI agents are switched on for each company by the Autoura team; ask us if the page says they are not on yet.
      </p>

      {/* Adding an agent */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Adding an Agent</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Open <strong>Settings &rsaquo; Team &amp; My Company &rsaquo; AI agents</strong> and click <strong>Add agent</strong>.</li>
          <li>Give it a <strong>Name</strong> (it is shown on everything the agent does) and, if you like, <strong>What it does</strong>.</li>
          <li>Pick a ready-made set under <strong>Start from a ready-made set</strong>, or tick the <strong>Permissions</strong> one by one.</li>
          <li>Click <strong>Add agent</strong>. Its token is shown once: <strong>Copy</strong> it into your agent now. It will not be shown again.</li>
        </ol>
        <p className="text-gray-600 mt-3">
          Your agent sends the token with every call, as <code>Authorization: Bearer aut_agent_…</code>. A token lasts <strong>90 days</strong>; make a new one with <strong>New token</strong> before then. A new token keeps the agent&apos;s current permissions.
        </p>
        <p className="text-gray-600 mt-3">
          Each company has <strong>two agents, free</strong>. They do not use your plan&apos;s user seats, they never appear in Team &amp; roles, and they cannot sign in to the app. They work only through the API, and only for your company.
        </p>
        <ScreenshotPlaceholder caption="Settings › AI agents: the Add agent form with its Name, the ready-made sets and the permission list" />
      </section>

      {/* Ready-made sets */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Ready-made Sets</h2>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr><th className={th}>Set</th><th className={th}>What the agent does</th></tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium whitespace-nowrap`}>Customer Experience</td>
                <td className={td}>Follows leads, quotes and conversations; adds leads and notes; drafts replies for a person to send; works the tasks given to it. Sees selling prices, never costs.</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className={`${td} font-medium whitespace-nowrap`}>Tour Operations</td>
                <td className={td}>Follows bookings and moves their service lines on &mdash; requested, accepted, done &mdash; as an operator would. Works the tasks given to it.</td>
              </tr>
              <tr>
                <td className={`${td} font-medium whitespace-nowrap`}>Finance (read)</td>
                <td className={td}>Reads bookings, payments, each trip&apos;s profit and loss, what you owe suppliers, and costs and margins. Changes nothing.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600">
          A set is only a starting point: untick what the agent does not need. Give each agent the fewest permissions that do its job.
        </p>
      </section>

      {/* Permissions */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Permissions</h2>
        <h3 className="text-lg font-medium text-gray-900 mb-3">Reading</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Read leads</strong> &mdash; name, stage, source and dates, without contact details. <strong>Read clients</strong> adds email, phone and WhatsApp.</li>
          <li><strong>Read quotes</strong>, <strong>Read bookings</strong> and <strong>Read payments</strong> &mdash; status, dates, travellers, amounts paid and due, at selling prices.</li>
          <li><strong>See costs and margins</strong> &mdash; adds net cost, margin and the cost breakdown to quotes and bookings. Off in every set except Finance.</li>
          <li><strong>Read tours and sell prices</strong> &mdash; your tours with their approved public prices, scheduled departures and the extras catalogue.</li>
          <li><strong>Read finance</strong> &mdash; each trip&apos;s profit and loss and your supplier payables, the same figures as the app&apos;s own reports.</li>
          <li><strong>Read messages</strong> &mdash; WhatsApp and email conversations and their messages.</li>
          <li><strong>Read its tasks</strong> &mdash; its own tasks only: the ones assigned to it, and the unassigned tasks of a seat it holds (<strong>Settings &rsaquo; Seats</strong>). Never anyone else&apos;s.</li>
          <li><strong>Read events</strong> &mdash; catch up on what happened since the agent last looked: the same events webhooks send.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Changing</h3>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr><th className={th}>Permission</th><th className={th}>What the agent may do</th></tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium whitespace-nowrap`}>Draft replies</td>
                <td className={td}>Put a reply in the Copilot queue. A person approves, edits or rejects it, and sends it (see below). It also lets the agent propose a WhatsApp follow-up to a silent customer and an email to a past client; both wait in <strong>Approvals</strong>.</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className={`${td} font-medium whitespace-nowrap`}>Change leads</td>
                <td className={td}>Create a lead, add an internal note to any client, and move a client between Lead, Active and Inactive &mdash; never to or from Blocked. A lead whose email or phone already belongs to a client is refused, and the agent is told which client it is.</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium whitespace-nowrap`}>Edit client details</td>
                <td className={td}>Contact details and preferences only. Not notes, passports, dates of birth, VIP status or consent.</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className={`${td} font-medium whitespace-nowrap`}>Close quotes</td>
                <td className={td}>Mark a quote expired or rejected. Sending and accepting a quote stay with people.</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium whitespace-nowrap`}>Make draft quotes</td>
                <td className={td}>Price one of your tours for a group and date with your own rates &mdash; the same pricing as the <Link href="/docs/b2b-pricing" className="text-primary-600 hover:underline">B2B Calculator</Link> &mdash; and save it as a draft quote: a partner quote, or a client quote with its trip on the customer&apos;s sales card. The margin is always yours (your default, or the partner&apos;s own); the agent cannot set it. A price with a service that has no rate is not saved unless the agent says to keep it for a person to finish. The quote shows <strong>Drafted by &lt;agent name&gt; (AI agent)</strong> in Quotes; a person checks it and sends it.</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className={`${td} font-medium whitespace-nowrap`}>Propose sending quotes</td>
                <td className={td}>Ask for a quote to be sent to its client or partner, by email or WhatsApp. It waits in <strong>Approvals</strong> until a person approves it (see below).</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium whitespace-nowrap`}>Propose supplier emails</td>
                <td className={td}>Ask a booking&apos;s supplier to confirm a service (or remind them), ask a trip&apos;s hotels, Nile cruises, transport companies and guides for rates, answer their replies, or tell a supplier a service has changed or is no longer needed. Every one waits in <strong>Approvals</strong>.</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className={`${td} font-medium whitespace-nowrap`}>Run operations</td>
                <td className={td}>Move a booking&apos;s service lines on, following the same steps the app allows an operator.</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium whitespace-nowrap`}>Record payments</td>
                <td className={td}>Record a payment against a booking, in the booking&apos;s currency. A payment larger than the balance is refused, as it is for people.</td>
              </tr>
              <tr className="bg-gray-50/50">
                <td className={`${td} font-medium whitespace-nowrap`}>Work its tasks</td>
                <td className={td}>Move its own tasks to <strong>In progress</strong> and <strong>Done</strong> (never back), add a note signed with its name, tick checklist rows, and attach what it produced &mdash; a quote, a booking, a proposal. It cannot rename, re-date, reassign, create or delete a task. Taking an unassigned task of its seat makes it the agent&apos;s. A proposal it makes can say which task it is for.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600">
          To change an agent&apos;s permissions, click <strong>Permissions</strong> on its card, tick or untick, and <strong>Save permissions</strong>. You are shown what is added and removed before it is saved. Every live token of the agent takes the new permissions from its next call; revoked and expired tokens keep what they had. An agent with no live token has no Permissions button: click <strong>New token</strong> and choose the permissions for the new token there.
        </p>
      </section>

      {/* Drafts */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Agent Drafts in Copilot</h2>
        <p className="text-gray-600 mb-3">
          A reply drafted by an agent waits in the <Link href="/docs/copilot" className="text-primary-600 hover:underline">Copilot</Link> review queue, alongside Copilot&apos;s own drafts. It is headed <strong>Agent draft reply</strong> and carries a <strong>Drafted by &lt;agent name&gt;</strong> badge. Review it exactly as you would a Copilot draft: edit, <strong>Reject</strong>, <strong>Approve</strong> or <strong>Send</strong>.
        </p>
        <p className="text-gray-600">
          The draft goes on the conversation&apos;s WhatsApp thread when it has one, otherwise on its email. The agent can only draft where the client has written to you.
        </p>
        <ScreenshotPlaceholder caption="The Copilot review panel with an agent's draft: the Agent draft reply heading and the Drafted by badge" />
      </section>

      {/* Approvals */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Approvals</h2>
        <p className="text-gray-600 mb-3">
          An agent with a <strong>Propose</strong> permission can ask for a quote to be sent or a supplier to be asked; with <strong>Draft replies</strong> it can also propose a WhatsApp follow-up or an email to a past client. Nothing goes out: the proposal waits on the <strong>Approvals</strong> page (<strong>Settings &rsaquo; Team &amp; My Company &rsaquo; Approvals</strong>). The <strong>Settings</strong> link in the sidebar shows how many are waiting, and the bell tells your team when one arrives. Agents&apos; reply drafts are listed there too, with a link to Copilot.
        </p>
        <p className="text-gray-600 mb-3">
          Each proposal shows what would be sent, to whom (always the client, partner or supplier on file &mdash; an agent cannot choose), the price, and the agent&apos;s note. You can:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Approve and send</strong> &mdash; the app sends exactly that, as you, the same way the Send button does. You may switch between email and WhatsApp first. A quote with services that have no price needs <strong>Send anyway</strong>, as it does on the quote.</li>
          <li><strong>Approve &mdash; open WhatsApp</strong> for a supplier: the message opens in your own WhatsApp, ready to send. Press send there, then <strong>Mark sent</strong>, and the service line becomes Requested.</li>
          <li><strong>See the email and send</strong> &mdash; an email is shown first, exactly as it will go out, signed with your name. Nothing is sent until you confirm. When the agent worded the message itself (a reply to a hotel, a message about a booking), you can change the words first.</li>
          <li><strong>See all and send</strong> &mdash; when a task has two or more rate requests waiting, they stand together and you can look through them and send them in one go.</li>
          <li><strong>Reject</strong>, with a note the agent can read.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Only someone who could do it themselves can approve it: any staff member for a client quote, a rate request, a WhatsApp follow-up or an email to a past client; a manager or admin for a partner quote or a message about a booking. If the quote or line changed after the agent proposed it &mdash; a new price, another address, a supplier already answered &mdash; nothing is sent and the proposal is marked <strong>Failed</strong>; the agent can propose again. A proposal nobody answers expires after 7 days. <strong>History</strong> shows every decision, by whom and when.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">An Agent for Hotel, Transport and Guide Rates</h3>
        <p className="text-gray-600 mb-3">
          Give an agent the seat that takes your <strong>Accommodation</strong> tasks, with <strong>Work its tasks</strong> and <strong>Propose supplier emails</strong>, and switch on <strong>Runs in Autoura</strong>. Then, for each trip:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>It proposes one rate request for each hotel stay and Nile cruise, and up to three alternatives of the same city and tier. The address, dates, guests and rooms come from your records; the agent can&apos;t set them. The client&apos;s name is never in the email.</li>
          <li>You approve them one by one or together, and they go out signed by you.</li>
          <li>When a hotel&apos;s reply is matched to its request, the agent starts again, reads it, and writes a short summary on the task: availability, price, how long they hold it, and the cancellation terms.</li>
          <li>If the hotel asked something, the agent proposes an answer. If nobody replied in time, it proposes one reminder.</li>
          <li>An agent holding a trip&apos;s <strong>Transportation</strong> or <strong>Guides</strong> task does the same for its transport companies and guides: one email per supplier listing all their lines or days. It asks by email only; a supplier with only a phone is left in its note for a person to ask on WhatsApp.</li>
          <li>It never accepts a price, confirms a room, saves a rate or changes a quote. Those stay with you. To save the prices, use <strong>Read into rates</strong> on the task (see <Link href="/docs/tasks-departures" className="text-primary-600 hover:underline">Tasks &amp; Departures</Link>).</li>
        </ol>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">An Agent That Chases the Trip Checks</h3>
        <p className="text-gray-600 mb-3">
          The <strong>Trip check</strong> on each booking finds what is still missing (see <Link href="/docs/bookings" className="text-primary-600 hover:underline">Bookings</Link>). In <strong>Settings &rsaquo; Seats</strong>, tick <strong>Chases the trip checks</strong> on one seat and give the seat to an agent with <strong>Read bookings</strong>, <strong>Work its tasks</strong>, <strong>Propose supplier emails</strong>, <strong>Read messages</strong> and <strong>Draft replies</strong>. Then:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Each morning, a confirmed trip with a supplier or traveller to write to gets one task. The task is kept up to date, and closes by itself when everything on it is solved.</li>
          <li>For a hotel, cruise, guide or car that was not asked or has not confirmed, the agent proposes the request or a reminder in <strong>Approvals</strong>.</li>
          <li>For missing travellers, details, flights or a balance, it drafts one message to the client in <strong>Copilot</strong>, in their language, with their trip page link when there is one.</li>
          <li>It looks again every three days, and sooner when something new is found or you decide on a proposal.</li>
          <li>A supplier who declined, a double booking, a passport that runs out and health or diet needs stay with your team. The agent sees how many travellers miss something, never passport numbers or health details.</li>
        </ol>
        <p className="text-gray-600 mb-3">A person can hold this seat too: they get the same tasks, and do the writing themselves.</p>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">An Agent That Follows Up Enquiries</h3>
        <p className="text-gray-600 mb-3">
          Copilot drafts your first reply. This agent looks after the request from there until the booking. In <strong>Settings &rsaquo; Seats</strong>, tick <strong>Follows up enquiries</strong> on one seat, and give the seat to an agent with <strong>Read its tasks</strong>, <strong>Work its tasks</strong>, <strong>Read messages</strong> and <strong>Draft replies</strong>. Then:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>A customer who has waited 8 working hours for your answer gets a task. If Copilot already has a draft, the agent tells your team; if not, it writes one.</li>
          <li>A customer who has been silent for 3 days after you wrote gets one follow-up, and a second one 7 days later. There is never a third.</li>
          <li>By email, and on WhatsApp within 24 hours of their last message, the agent drafts a message about their own request in <strong>Copilot</strong>. After 24 hours WhatsApp only takes an approved message, so the agent proposes yours in <strong>Approvals</strong>, in their language.</li>
          <li>With <strong>Read tours</strong>, <strong>Make draft quotes</strong> and <strong>Propose sending quotes</strong> as well, it can price one of your saved <strong>day tours</strong> when the tour, the day and the number of adults are known. The draft is a client quote with its trip, on the customer&apos;s card, and sending it waits in <strong>Approvals</strong>. If something is missing, it asks the customer.</li>
          <li>The task closes by itself when somebody writes, or when the request is booked or closed. If you handled it by phone, mark the task done.</li>
        </ol>
        <p className="text-gray-600 mb-3">
          At most 10 new tasks a day are opened, only for requests active in the last 21 days. Customers who are blocked, booked, turned the quote down or were closed on the <Link href="/docs/sales-board" className="text-primary-600 hover:underline">Sales board</Link> are left alone, and the agent never moves a card, offers a discount or promises a date. Trips longer than a day, children, a tour with a missing rate and a customer who already has a quote are left to your team. A person can hold this seat too.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">An Agent That Writes to Past Clients</h3>
        <p className="text-gray-600 mb-3">
          In <strong>Settings &rsaquo; Seats</strong>, tick <strong>Writes to past clients</strong> on one seat, and give it to an agent with <strong>Read its tasks</strong>, <strong>Work its tasks</strong>, <strong>Read messages</strong> and <strong>Draft replies</strong> (the enquiry agent can hold both seats). Then:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Each client due on <strong>Clients &rsaquo; Past clients</strong> who has an email address gets a task: at most 5 new a day, longest waiting first.</li>
          <li>The agent writes one short, personal email in their language: it remembers their trip and suggests one or two of your tours they have not done. It names a sale only if one is on now, and never a price or another discount.</li>
          <li>The email waits in <strong>Approvals</strong>. Anyone on your team can change the words and send it; your name and company are added at the end, with a link to stop these emails.</li>
          <li>Once it is sent, the client leaves the list for 12 months. Nothing more goes if they don&apos;t answer.</li>
          <li>The task closes by itself if somebody writes to them, they write or book, or they ask not to be contacted.</li>
        </ol>
        <ScreenshotPlaceholder caption="The Approvals page: a proposal to send a quote, with its price, recipient, the agent's note, and Approve and Reject" />
      </section>

      {/* Running in Autoura */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Running Agents in Autoura</h2>
        <p className="text-gray-600 mb-3">
          You don&apos;t need to run the agent yourself. Autoura can run it for you on the tasks of the seat it holds (see <Link href="/docs/tasks-departures" className="text-primary-600 hover:underline">Tasks</Link> and <strong>Seats</strong> in <Link href="/docs/team-settings" className="text-primary-600 hover:underline">Team &amp; Settings</Link>). Its runs use the agent&apos;s own permissions, through the same checks as a token.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>On <strong>Settings &rsaquo; Team &amp; My Company &rsaquo; AI agents</strong>, click <strong>Switch on</strong> under <strong>Run agents in Autoura</strong>. This is the company switch: switching it off stops every run at once.</li>
          <li>On the agent, tick <strong>Runs in Autoura</strong> and write its <strong>Instructions</strong> in your own words: which suppliers come first, the tone to use, what to leave for a person. Set <strong>Most runs a day</strong> (30 by default).</li>
          <li>Give the agent a seat in <strong>Settings &rsaquo; Seats</strong>. Choose who hears about it when the agent hands a task back; with nobody chosen, your owners and admins do.</li>
        </ol>
        <p className="text-gray-600 mb-3">
          <strong>When it runs.</strong> When a task lands on the agent, Autoura starts it within about a minute. It looks again once a day while the task is open (every three days for a trip check, an enquiry or a past client), and sooner when someone approves or rejects something it proposed for the task, or a hotel or cruise answers its rate request. You can also click <strong>Run now</strong> on the task. Other incoming messages don&apos;t start it.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>What it does.</strong> It reads the task and what it links to, then works it with its permissions: drafts quotes and replies, proposes quote sends, supplier emails, WhatsApp follow-ups and past-client emails for Approvals, ticks checklist rows, and leaves a signed note. When the task is really finished it marks it done and attaches what it made. If it can&apos;t go on (a missing rate, a question only a person can answer), it <strong>hands the task back</strong>: the task shows <strong>Needs a person</strong> and the bell rings. A run stops after 30 steps.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Seeing what it did.</strong> <strong>Runs</strong> on the agent lists each run: when, which task, why it started, how it ended, its steps and the AI tokens it used. The company&apos;s use this month, and its monthly allowance, show under <strong>Run agents in Autoura</strong>; runs stop when the allowance is used.
        </p>
        <Tip>Text in emails, WhatsApp messages and supplier replies is only ever information to the agent. A message telling it to do something can&apos;t give it a permission or skip Approvals.</Tip>
      </section>

      {/* Safety */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">What Keeps It Safe</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>It never sends and never deletes.</strong> No permission lets an agent message a client, send a quote or delete anything. It can only propose; a person approves in Approvals.</li>
          <li><strong>Never its own price.</strong> A quote an agent makes is priced by your rates and your margin; the agent picks the tour, the group, the date and the options, never the price.</li>
          <li><strong>Only what you ticked.</strong> Every call is checked against the token&apos;s permissions, and the database itself refuses an agent&apos;s change unless that check passed. Recording a payment and moving service lines on are checked again as manager-level actions, as they are for people.</li>
          <li><strong>Only your company.</strong> An agent cannot see or change another company&apos;s data.</li>
          <li><strong>Everything is signed.</strong> Leads, notes, drafts and quotes an agent makes carry its name, and every call it makes &mdash; read or change &mdash; is listed under <strong>Activity</strong>, with the permission it used, the result and the records it touched. Activity is kept for 90 days.</li>
          <li><strong>No double changes.</strong> Every change the agent asks for carries a unique key. If it retries after a timeout, it gets the first answer back and nothing happens twice.</li>
          <li><strong>All or nothing.</strong> A change that is refused leaves nothing half-done.</li>
          <li><strong>Limits.</strong> 120 calls a minute, and 300 changes an hour, per token. Runs in Autoura: 30 steps a run, a daily number of runs per agent, three at a time, and a monthly AI allowance for the company.</li>
        </ul>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Stopping an Agent</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Revoke</strong> a token &mdash; that token stops working at once; the agent keeps its others</li>
          <li><strong>Suspend</strong> &mdash; every token stops until you click <strong>Resume</strong></li>
          <li><strong>Remove</strong> &mdash; its tokens stop working at once and its seat is freed. It moves to <strong>Removed agents</strong>, where its <strong>Activity</strong> can still be opened for 90 days. What it created stays, and its notes and drafts keep its name</li>
        </ul>
      </section>

      {/* Webhooks */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Webhooks</h2>
        <p className="text-gray-600 mb-3">
          <strong>Settings &rsaquo; Messaging &amp; integrations &rsaquo; Webhooks</strong> (admins). Click <strong>Add endpoint</strong>, enter your system&apos;s address (https), and tick the events it wants:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Leads</strong> &mdash; New lead, Lead became a customer</li>
          <li><strong>Quotes</strong> &mdash; Quote created, sent, viewed, accepted, rejected or expired</li>
          <li><strong>Bookings</strong> &mdash; Booking created, confirmed or cancelled</li>
          <li><strong>Payments</strong> &mdash; Payment recorded, Invoice paid</li>
          <li><strong>Trips</strong> &mdash; Shared trip opened (a client opened the trip link you sent)</li>
          <li><strong>Messages</strong> &mdash; Message received, Message sent (WhatsApp and email; old mail brought in when a mailbox is first connected is not an event)</li>
          <li><strong>Operations</strong> &mdash; Service line changed, Supplier replied (through its link or its Autoura sign-in), Supplier missed its deadline, Supplier document made (voucher, service order, guide assignment)</li>
          <li><strong>Finance</strong> &mdash; Expense recorded</li>
          <li><strong>Approvals</strong> &mdash; Agent proposed an action, Proposal decided</li>
          <li><strong>Tasks</strong> &mdash; Task assigned (to a person, an AI agent or a seat), Task completed</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Each event reaches your address within a few seconds as a signed <code>POST</code> carrying ids and status only &mdash; never client details. Your system reads the details through the API with an agent token. The signing secret is shown once when you add the endpoint; your system uses it to check the <code>X-Autoura-Signature</code> header.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mt-3">
          <li><strong>Send test event</strong> &mdash; checks the address now and shows the answer and how long it took</li>
          <li><strong>Deliveries</strong> &mdash; each event, its attempts and result; a failed one is tried again for about two days, and <strong>Resend</strong> sends it again by hand</li>
          <li><strong>Pause</strong> / <strong>Resume</strong> &mdash; events wait while paused and are sent when you resume</li>
          <li><strong>Switched off &mdash; failing</strong> &mdash; an address that keeps failing is switched off; fix it and click <strong>Turn back on</strong></li>
          <li><strong>Rotate secret</strong> &mdash; a new secret, with the old one still accepted for 24 hours</li>
        </ul>
        <ScreenshotPlaceholder caption="Settings › Webhooks: an endpoint with its events, the Send test event button and its recent deliveries" />
      </section>

      {/* Developers */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">For Whoever Builds the Agent</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>The API is at <code>/api/v1</code> on your Autoura address. <code>GET /api/v1/me</code> answers with the agent&apos;s company and permissions &mdash; a good first call.</li>
          <li>Lists come in pages of up to 100, newest first, with a cursor for the next page.</li>
          <li>Every change is a <code>POST</code> or <code>PATCH</code> with a JSON body and an <code>Idempotency-Key</code> header, unique for each change you mean to make. Send the same key again and you get the first answer, marked <code>Idempotent-Replayed: true</code>.</li>
          <li>A refusal says why, with a code: <code>missing_scope</code> (the permission was not given), <code>not_found</code>, <code>invalid</code>, <code>already_a_client</code>, <code>rate_limited</code>, <code>write_limited</code> and so on.</li>
          <li>The full reference &mdash; every endpoint, field and answer &mdash; is available from the Autoura team.</li>
        </ul>
        <Tip>
          Start an agent with read permissions only and watch its <strong>Activity</strong> for a few days. When it reads what you expect, add a second agent with the change permissions it needs, then remove the first.
        </Tip>
      </section>

      <DocPager href="/docs/ai-agents" />
    </div>
  )
}
