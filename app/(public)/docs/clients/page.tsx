import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip, DocScreenshot } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/clients')

export default function ClientsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Clients</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Clients</h1>
      <p className="text-gray-600 mb-8">
        Your travellers, under <strong>Contacts &rarr; Clients</strong> in the sidebar. The tour operators and agencies you
        sell to are kept apart, under <Link href="/docs/partners" className="text-primary-600 hover:underline">Partners</Link>;
        your own staff are under <Link href="/docs/team-members" className="text-primary-600 hover:underline">Staff Directory</Link> (the <strong>Team</strong> link).
      </p>

      {/* Stages */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Lead, Customer, Inactive, Blocked</h2>
        <p className="text-gray-600 mb-3">Every client has a stage:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Lead</strong> &mdash; has asked, nothing booked yet. A client created from an inbound email, a WhatsApp message, a website chat or a concierge brief starts here.</li>
          <li><strong>Customer</strong> &mdash; has booked at least once. The first booking moves a lead here by itself.</li>
          <li><strong>Inactive</strong> and <strong>Blocked</strong> &mdash; set by hand on the Edit page.</li>
        </ul>
      </section>

      {/* Conversations */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Clients and their conversations</h2>
        <p className="text-gray-600 mb-3">
          This page is about the client&apos;s record. What they write to you is in the <strong>Inbox</strong>, and each trip they ask for is a card on the <Link href="/docs/sales-board" className="text-primary-600 hover:underline">Sales Board</Link>. The three belong together:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>The client is made for you</strong> &mdash; when someone new writes on WhatsApp, sends an enquiry by email, or leaves their contact details on your website. Their request opens with them</li>
          <li><strong>One client, every channel</strong> &mdash; the same person is recognised by their email or phone number, wherever they write</li>
          <li><strong>One client, several trips</strong> &mdash; each trip has its own request, and its messages stay with it</li>
        </ul>
        <p className="text-gray-600">
          To follow a customer from the first message to the booking, read <Link href="/docs/chat-to-booking" className="text-primary-600 hover:underline">From Chat to Booking</Link>.
        </p>
      </section>

      {/* The list */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The client list</h2>
        <p className="text-gray-600 mb-3">
          Five counts sit at the top: <strong>Total Clients</strong>, <strong>Customers</strong>,{' '}
          <strong>VIP Clients</strong>, <strong>New (This Month)</strong> and <strong>Leads</strong>. Below them each
          client shows its name and code, contact, type and stage, lead source, number of bookings and revenue.
        </p>
        <DocScreenshot src="/docs/clients/client-list.webp" alt="Client list with stats cards, search, filters, and columns for client, contact, type and status, lead source, bookings, and revenue" />
        <ul className="list-disc list-inside space-y-2 text-gray-700 mt-4">
          <li><strong>Search</strong> matches name, email, phone or client code.</li>
          <li><strong>Filters</strong> narrow by stage, client type, lead source, VIP, or the date the client was added. <strong>Clear</strong> resets them.</li>
          <li><strong>Sort</strong> by most recent, oldest, name, revenue (high or low) or most bookings.</li>
          <li>
            <strong>Bookings</strong> counts the client&rsquo;s bookings that are not cancelled. <strong>Revenue</strong>{' '}
            totals them in your agency&rsquo;s currency; it shows &mdash; when a booking is in a currency that
            cannot be converted, rather than a total that leaves it out.
          </li>
          <li>
            <strong>Lead source</strong> is the one picked on the client. When none was picked, it is the source the
            client arrived through (WhatsApp, email, concierge).
          </li>
        </ul>
      </section>

      {/* Adding */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Adding a client</h2>
        <p className="text-gray-600 mb-3">
          <strong>New Client</strong> opens a five-step form. You can jump between steps or save from the last one.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li><strong>Basic Info</strong> &mdash; name, email, phones, nationality, passport type (<strong>Euro Passport</strong> or <strong>Other Passport</strong>, which decides whether a quote uses the EU or non-EU hotel and Nile cruise rates), date of birth, language. The language is suggested for their quotes, and Copilot drafts replies in it (<Link href="/docs/customer-language" className="text-primary-600 hover:underline">Customer Language</Link>).</li>
          <li><strong>Contact</strong> &mdash; preferred contact method, best time, timezone (your agency&rsquo;s to start with), address.</li>
          <li><strong>Preferences</strong> &mdash; accommodation level, dietary and accessibility needs, interests.</li>
          <li><strong>Business</strong> &mdash; company, job title, whether they are a travel agent and their commission, preferred currency (your agency&rsquo;s to start with).</li>
          <li><strong>Classification</strong> &mdash; client type, VIP, lead source, marketing consents, tags, internal notes.</li>
        </ol>
        <p className="text-gray-600 mt-3">
          Only the <strong>first name</strong> is required &mdash; a lead from a phone call may have no surname or email
          yet. If it is missing when you save, the form goes back to step 1 and says so. An email that is not an
          email address is refused.
        </p>
        <DocScreenshot src="/docs/clients/new-client-wizard.webp" alt="New Client wizard on the Basic Info step, showing First Name, Last Name, nationality, and passport type fields" />
        <Tip>
          From a WhatsApp chat, <strong>Add as client</strong> in the conversation header opens this form with the phone filled
          in and WhatsApp as the lead source, and links the chat to the new client when you save.
        </Tip>
      </section>

      {/* Profile */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The client profile</h2>
        <p className="text-gray-600 mb-3">Click a client to open their profile. It has five tabs:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Overview</strong> &mdash; their details, VIP, bookings, revenue and average booking value, interests and tags.</li>
          <li><strong>Communications</strong> &mdash; the emails linked to them from the inbox, and the calls, meetings and messages logged with them.</li>
          <li><strong>Trips</strong> &mdash; every itinerary for them, newest first, with dates, travellers and the trip&rsquo;s total as the trip page shows it. <strong>New Trip</strong> opens the Quote Builder for them.</li>
          <li><strong>Notes</strong> &mdash; internal notes, for your team only. Each shows who wrote it (<strong>By:</strong> a teammate or one of your AI agents); the name stays even if that person or agent is later removed.</li>
          <li><strong>Follow-ups</strong> &mdash; reminders linked to them; tick one off when done.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          The quick actions &mdash; <strong>Log Communication</strong>, <strong>Add Follow-up</strong>, <strong>Add Note</strong>{' '}
          &mdash; are at the side of the Overview tab.
        </p>
        <ScreenshotPlaceholder caption="Client profile with the Overview tab" />
      </section>

      {/* Edit / delete */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Editing and deleting</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Edit Client</strong> changes the details, stage, VIP, lead source, interests and tags. Renaming a client renames them everywhere &mdash; the list, the search and documents.</li>
          <li>
            <strong>Delete</strong> (on the list or the profile) removes the client with their notes, follow-ups, preferences
            and communication log. A client with trips, bookings, invoices, payments or email history cannot be deleted
            &mdash; the message says which. Their WhatsApp chat is kept and unlinked.
          </li>
        </ul>
      </section>

      {/* Past clients */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Past clients</h2>
        <p className="text-gray-700 mb-3">
          <strong>Clients &rarr; Past clients</strong> lists who to write to again about a new trip. Nothing is sent by itself. You write, then click <strong>I wrote to them</strong>, or an <Link href="/docs/ai-agents" className="text-primary-600 hover:underline">AI agent</Link> drafts the email and a person approves it.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>A traveller is due 11 months after their last trip ended, so you can write before their season comes again.</li>
          <li>A request closed as lost with the reason <em>Not travelling now</em> or <em>Dates not available</em> is due 10 months after it was closed. Requests lost on price or to another company are left out.</li>
          <li>Nobody is suggested more than once in 12 months. Also left out: anyone marked <strong>Don&apos;t contact again</strong>, anyone blocked, partners, anyone with an open request or a trip not yet over.</li>
          <li><strong>Bring in past clients</strong> takes a CSV file of the travellers you had before Autoura: first and last name, email, phone, country, language, the day their last trip ended, and a few words on it. <strong>Sample file</strong> gives the columns. You see what it would add before saving. Someone already in Autoura (same email or phone) is not added twice; only their last trip is filled in. Managers and admins can upload.</li>
          <li><strong>Reports &rsaquo; Analytics</strong> shows what followed: who answered, asked for a trip or booked.</li>
          <li>An email the agent drafted ends with a link to stop these emails. A client who uses it is marked <strong>Don&apos;t contact again</strong>.</li>
          <li><strong>Don&apos;t contact again</strong> is on the list and on each client&apos;s profile, next to their stage, with <strong>undo</strong>.</li>
        </ul>
      </section>

      {/* Roles */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Duplicate clients</h2>
        <p className="text-gray-600 mb-3">
          WhatsApp, email, your website and the Quote Builder all recognise a client by email or phone number, however the number is written, so the same person is filed once. When two records do share an email or a number, owners and admins find them under <strong>Clients &rarr; Duplicates</strong>.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Choose the record to keep and click <strong>Merge</strong>. The chats, requests, quotes, bookings and notes of the other record move to it, and empty details are filled in. A merge cannot be undone</li>
          <li><strong>They are different people</strong> &mdash; a couple with one phone, for example. They are not suggested again</li>
          <li><strong>Merged before</strong> lists every merge, with who did it and when</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Who can do what</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Members, managers and admins</strong> add and edit clients.</li>
          <li><strong>Managers and admins</strong> delete them.</li>
          <li><strong>Viewers</strong> do not see clients, emails, chats or notes. Their dashboard shows how many messages need a reply.</li>
        </ul>
        <Tip>
          Keep preferences &mdash; dietary needs, hotel likes, interests &mdash; on the client, so the next trip starts from them.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/clients" />
    </div>
  )
}
