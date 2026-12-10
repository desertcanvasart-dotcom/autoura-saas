import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/on-the-ground')

/** A phone screen at phone size: a full-width picture would be taller than the page. */
function PhoneShot({ src, alt }: { src: string; alt: string }) {
  return (
    <figure className="my-6">
      {/* eslint-disable-next-line @next/next/no-img-element -- static screenshot, like DocScreenshot */}
      <img src={src} alt={alt} width={640} height={1313} loading="lazy" className="mx-auto w-[260px] max-w-full h-auto border border-gray-200 rounded-2xl shadow-sm" />
      <figcaption className="text-xs text-gray-400 mt-2 text-center">{alt}</figcaption>
    </figure>
  )
}

export default function OnTheGroundDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">On the Ground</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">On the Ground</h1>
      <p className="text-gray-600 mb-4">
        <strong>Live trip operations:</strong> one live picture of every trip on the ground, shared by the office, the people in the field and the traveller.
      </p>
      <p className="text-gray-600 mb-6">
        Once a trip starts, Autoura keeps the office, the field team and the traveller on the same page. Guides, drivers and airport and hotel staff get a private link: one tap says &ldquo;picked up&rdquo;, &ldquo;arrived&rdquo; or &ldquo;running late&rdquo;. The office sees every trip running today, live, from a desk or a phone. The traveller&apos;s trip page shows who is with them today and the latest updates, with a chat to the office and a button to report a problem. No app to install, and no group chats to chase.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Who Does What</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border border-gray-200 mb-4">
            <thead className="bg-gray-50 text-gray-900">
              <tr>
                <th className="px-3 py-2 border-b border-gray-200">Who</th>
                <th className="px-3 py-2 border-b border-gray-200">Where</th>
                <th className="px-3 py-2 border-b border-gray-200">What they do</th>
              </tr>
            </thead>
            <tbody className="text-gray-700 align-top">
              <tr>
                <td className="px-3 py-2 border-b border-gray-100 font-medium">Your office</td>
                <td className="px-3 py-2 border-b border-gray-100">The itinerary&apos;s <strong>Operations</strong>, <strong>Today on the ground</strong> on the Dashboard, and the <strong>ops view</strong></td>
                <td className="px-3 py-2 border-b border-gray-100">Assign the team, send each person a brief and a staff link, follow every trip running today, and answer the traveller</td>
              </tr>
              <tr>
                <td className="px-3 py-2 border-b border-gray-100 font-medium">Your field team</td>
                <td className="px-3 py-2 border-b border-gray-100">Their <strong>staff link</strong>, a private page with no login</td>
                <td className="px-3 py-2 border-b border-gray-100">Tap where things stand. Each tap shows straight away for the office, and on the traveller&apos;s page</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-medium">The traveller</td>
                <td className="px-3 py-2">Their <Link href="/docs/quote-trip-page" className="text-primary-600 hover:underline">trip page</Link>, the same link as their quote</td>
                <td className="px-3 py-2">See who is with them today and the live updates, write to the office, or report a problem</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">1. Assign the Team</h2>
        <p className="text-gray-600 mb-3">
          On the itinerary, open <strong>Operations</strong> and assign the guide, driver, vehicle, airport or hotel staff for their days (see <Link href="/docs/resources-documents" className="text-primary-600 hover:underline">Resources &amp; Documents</Link>). For each person:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Send brief</strong> &mdash; the trip&apos;s details for them, by WhatsApp or email</li>
          <li><strong>Staff link</strong> &mdash; copies their private link, or sends it from your own WhatsApp</li>
        </ul>
        <p className="text-gray-600">
          Once an assignment is confirmed, the person appears on the traveller&apos;s trip page under <strong>Who&apos;s with you</strong>, with Call and WhatsApp buttons.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">2. The Field Team Taps</h2>
        <p className="text-gray-600 mb-3">
          The staff link opens on any phone, with no app and no password. It shows the person their own assignment and nothing else, and one big button for each step:
        </p>
        <p className="text-gray-700 mb-3">
          Departed &middot; En route &middot; Arrived &middot; Picked up &middot; Dropped off &middot; Checked in &middot; Checked out &middot; Running late &middot; Completed
        </p>
        <p className="text-gray-600">
          When the phone allows it, the tap also carries its location, and the traveller sees a <strong>Map</strong> link beside the update.
        </p>
        <PhoneShot src="/screens/ground-field.webp" alt="A guide’s staff link: one button for each step, and what they have logged so far" />
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">3. The Office Follows Every Trip</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Today on the ground</strong> &mdash; on the Dashboard: every trip running today, with its latest update and unread messages</li>
          <li><strong>Ops view</strong> &mdash; the same list for your phone. Open it from <strong>ops view</strong> on the Dashboard and add it to your home screen. Tap a trip to see its full log and its chat</li>
          <li><strong>Alerts</strong> &mdash; turn on phone alerts in the ops view, and each tap from the field reaches you, such as &ldquo;Ahmed &mdash; Running late&rdquo;</li>
          <li><strong>Live log</strong> &mdash; on the itinerary under <strong>Operations</strong>. Notes your team adds there stay inside your team</li>
        </ul>
        <PhoneShot src="/screens/ground-office.webp" alt="The ops view on a phone: every trip running today, its latest update and its unread messages" />
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">4. The Traveller Sees It Too</h2>
        <p className="text-gray-600 mb-3">On their trip page, behind the booking number or family name check:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Who&apos;s with you</strong> &mdash; the people assigned, with &ldquo;With you today&rdquo; on the day</li>
          <li><strong>Live updates</strong> &mdash; the taps from the field, as they happen</li>
          <li><strong>Trip chat</strong> &mdash; a message to your office. You answer in the Inbox under <strong>Trip chat</strong>, on the itinerary under <strong>Messages</strong>, or in the ops view</li>
          <li><strong>Report a problem</strong> &mdash; creates an urgent task for your team</li>
        </ul>
        <PhoneShot src="/screens/ground-traveller.webp" alt="The traveller’s trip page: their guide and driver, with you today, and the live updates" />
        <Tip>
          The trip chat is between the traveller and your office. Your field team is not in it: reach them by WhatsApp or phone, and they report through their staff link.
        </Tip>
      </section>

      <DocPager href="/docs/on-the-ground" />
    </div>
  )
}
