import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/trip-plans')

export default function TripPlansDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Trip Plans</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Trip Plans</h1>
      <p className="text-gray-600 mb-4">
        Many travellers change the first programme, or don&apos;t yet know what they want. A <strong>trip plan</strong> is the programme alone: the days, the cities, where they sleep, what they see, the meals, how they travel and the hotel level. It has no suppliers and no price, so it is quick to write and to change. You agree the days with the customer first, and price the trip once. Open your plans with <strong>Trip plans</strong> in the sidebar (Sell).
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Starting a Plan</h2>
        <p className="text-gray-600 mb-3">There are four ways in. In each, no rates and no prices are looked up.</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>From a WhatsApp conversation or an email</strong> &mdash; on WhatsApp open the <strong>&#8942;</strong> menu and choose <strong>Plan first</strong>; on an email click the purple sparkles icon, then <strong>Plan first</strong>. The AI reads the days, and the plan opens with the client, the arrival date, the travellers and the request beside it</li>
          <li><strong>From the Quote Builder</strong> &mdash; click <strong>Plan first</strong>, beside <strong>Parse &amp; Generate Quote</strong> for pasted text, or beside <strong>Extract &amp; Generate Quote</strong> for an uploaded photo, PDF or Word file. The client you chose in the Quote Builder comes with it</li>
          <li><strong>From a conversation you paste</strong> &mdash; on <strong>Trip plans</strong>, click <strong>New plan</strong>, then <strong>From a conversation</strong>. Paste the messages, email or notes, or add a photo, PDF or Word file, or both. Pick the client if you like, and click <strong>Write the plan</strong></li>
          <li><strong>Empty</strong> &mdash; <strong>New plan</strong>, then <strong>Start an empty plan</strong>, to write it yourself</li>
        </ul>
        <p className="text-gray-600">
          If the AI cannot read the days, the plan opens empty, with the request beside it.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Plan Editor</h2>
        <p className="text-gray-600 mb-3">At the top are the <strong>Client</strong>, the <strong>Arrival date</strong>, the <strong>Adults</strong> and the <strong>Children</strong> with their ages. The <strong>Hotel level</strong> is one of your tiers, or <strong>No hotels</strong>. Then each day has:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>a title and a city</li>
          <li>where they sleep (<strong>Night in</strong>)</li>
          <li>what they see, and how they travel</li>
          <li>the day in words, and the meals</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Move days up or down, remove them, <strong>Add a day</strong>, or <strong>Add from day blocks</strong> to use a day you already wrote. <strong>Notes for the team</strong> are never shown to the customer. <strong>The plan as text</strong> gives the days ready to paste into WhatsApp.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Save for reuse</strong> keeps a copy with no customer and no dates under <strong>Trip plans &rsaquo; Saved plans</strong>. <strong>Start a plan from it</strong> copies it for a new customer, and the list shows how often each was used. A new plan offers the saved plans with the same cities and about the same length.
        </p>
        <p className="text-gray-600">
          <strong>Archive</strong> puts away a plan the customer did not take. <strong>Delete</strong> removes it for good; a trip already priced from it stays.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Up to 3 Options</h2>
        <p className="text-gray-600 mb-3">
          <strong>Add an option</strong> gives the plan another way of doing the trip, such as &ldquo;Nile cruise&rdquo; and &ldquo;Hotels and train&rdquo;. A plan can have up to 3 options. Each new option starts as a copy of the one on screen: name it, then change its days.
        </p>
        <p className="text-gray-600">
          The customer sees every option and picks one. The option they chose is marked in the editor. Only one option is priced.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Sending the Plan</h2>
        <p className="text-gray-600 mb-3">
          Click <strong>Send plan</strong>. Send it by <strong>WhatsApp</strong> or <strong>Email</strong>, from your company&apos;s number or sender, as a <strong>Web page</strong>, a <strong>PDF</strong> or <strong>Both</strong>. Both are in your company&apos;s look, with no price anywhere.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>You can write <strong>A note above the message</strong></li>
          <li><strong>See the PDF</strong> shows the PDF before it goes, and <strong>Preview</strong> shows the email</li>
          <li><strong>Copy link</strong> only makes the web page and copies its link, for you to paste anywhere. Nothing is sent</li>
          <li>With the PDF only, the customer answers you in the conversation</li>
        </ul>
        <p className="text-gray-600">
          <strong>Sent to the customer</strong>, in the plan, lists every sending: how, to whom, whether it was opened, and the answer with the customer&apos;s note. Each sending keeps the plan as it was sent, so later changes never alter what the customer saw. Sending again closes the earlier link.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">What the Customer Sees</h2>
        <p className="text-gray-600 mb-3">
          The web page is in your company&apos;s look. It shows the length, the dates, the places, the travellers and the hotel level, then each day with its sights, travel, meals and where they sleep. With several options, it shows each one in turn. It says there is no price yet.
        </p>
        <p className="text-gray-600 mb-3">The customer answers on the page:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>This works for us</strong> &mdash; with several options, they say which one</li>
          <li><strong>I&apos;d like changes</strong> &mdash; they write what to change, in their own words</li>
        </ul>
        <p className="text-gray-600 mb-3">
          They can also <strong>Download PDF</strong> or <strong>Contact us</strong>. Your team gets a bell, and the plan shows <strong>Agreed</strong> or <strong>Changes asked</strong>.
        </p>
        <p className="text-gray-600">
          When you open the link while signed in, you see a preview: your visit is not counted and the buttons do nothing.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">On the Sales Board</h2>
        <p className="text-gray-600">
          On the <Link href="/docs/sales-board" className="text-primary-600 hover:underline">Sales board</Link>, a request whose plan was sent sits in <strong>Plan sent</strong>, between In conversation and Quoted, until a quote goes. The card says <strong>Agreed to the plan</strong> or <strong>Wants changes to the plan</strong>, and the request links to the plan.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Pricing the Plan</h2>
        <p className="text-gray-600 mb-3">
          <strong>Price this plan</strong> saves the plan and opens the <Link href="/docs/itinerary-creation" className="text-primary-600 hover:underline">Quote Builder</Link> with every day filled in and matched to your day blocks, for the plan&apos;s client, date and travellers. The hotel level becomes the trip&apos;s tier; <strong>No hotels</strong> prices tours only.
        </p>
        <p className="text-gray-600 mb-3">
          It prices the option on screen. If the customer chose another option, you are told first. The option you price becomes the chosen one.
        </p>
        <p className="text-gray-600">
          When you save the trip, the plan shows <strong>Priced</strong> and links to it. You can still change the plan and price it again.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The AI Learns From Your Customers</h2>
        <p className="text-gray-600 mb-3">
          When a customer asks for changes on the plan page, their note is remembered. The AI&apos;s next first drafts take your customers&apos; most common changes into account, such as more nights somewhere, flying instead of driving, or a slower pace. What the request says always wins.
        </p>
        <p className="text-gray-600 mb-3">
          Only your own company&apos;s notes are used: the newest 15, without emails, phone numbers or links. When earlier changes shaped a draft, a message says so and asks you to check the days.
        </p>
        <Tip>
          Change the plan and send it again as often as you need: nothing is priced until you click Price this plan.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/trip-plans" />
    </div>
  )
}
