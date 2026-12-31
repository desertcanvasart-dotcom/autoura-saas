import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/itinerary-creation')

export default function ItineraryCreationPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Itinerary Creation</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Itinerary Creation</h1>
      <p className="text-gray-600 mb-8">
        Trips are built and priced in one place: the <strong>Quote Builder</strong> (Sell &rarr; Quote Builder). Paste a client&apos;s request, upload a file, or load an itinerary; the AI lays out the days, and every day is priced from your rates as you go.
      </p>

      {/* Entry points */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ways In</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Price from this chat</strong> in the <strong>&#8942;</strong> menu of a WhatsApp conversation, or the purple sparkles icon on an email on the Inbox&apos;s Email tab, then <strong>Price now</strong> &mdash; the Quote Builder opens and reads the conversation. <strong>Plan first</strong> makes a trip plan instead (below)</li>
          <li><strong>Price this plan</strong> on a trip plan &mdash; opens it with the plan&apos;s days</li>
          <li><strong>New Quote</strong> on the B2C quotes or B2B quotes tab of Quotes &mdash; opens it in that mode</li>
          <li>From a client&apos;s page &mdash; opens it for that client</li>
          <li><strong>Price in Grid</strong> in the itinerary editor &mdash; opens that itinerary</li>
          <li><strong>Quote Builder</strong> in the sidebar</li>
        </ul>
        <Tip>
          Your work in the Quote Builder is kept in this browser until you save, so a closed tab does not lose it.
        </Tip>
      </section>

      {/* Trip plans */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Trip Plans: the Days First, the Price Later</h2>
        <p className="text-gray-600">
          A <strong>trip plan</strong> is the programme alone, with the days and no price, so you can agree it with the customer
          first and price it once with <strong>Price this plan</strong>. See{' '}
          <Link href="/docs/trip-plans" className="text-primary-600 hover:underline">Trip Plans</Link>.
        </p>
      </section>

      {/* Settings */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Trip Settings</h2>
        <p className="text-gray-600 mb-3">The header holds the settings the whole trip is priced with:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Adults</strong> and <strong>Children</strong> &mdash; Who travels, with each child&apos;s age on the first day of the trip. Children are priced by age: see <Link href="/docs/b2c-pricing" className="text-primary-600 hover:underline">B2C Pricing</Link></li>
          <li><strong>Start</strong> &mdash; The start date: hotels are priced from the rate period that covers it</li>
          <li><strong>EU</strong> / <strong>Non-EU</strong> &mdash; Passport, for hotel and Nile cruise rates (Non-EU to start)</li>
          <li><strong>Tier</strong> &mdash; Your tiers (Budget, Standard, Deluxe, Luxury, or your own names); it picks the hotels and cruises offered</li>
          <li><strong>Guide</strong> / <strong>No Guide</strong> &mdash; No Guide removes the guide and the guide&apos;s tips. <strong>Spot</strong> or <strong>Throughout +1</strong> (one guide for the whole trip, with his bed, meals and flight seats), and the <strong>Guide language</strong>, which every day&apos;s guide follows.</li>
          <li><strong>B2C</strong> / <strong>B2B</strong> (Pricing) &mdash; Switching resets the markup to your company&apos;s own (B2C) or 10% (B2B); in B2B, <strong>Select Partner&hellip;</strong> takes the partner&apos;s default markup</li>
          <li><strong>Currency</strong> &mdash; Shows the prices in any of 12 currencies; the trip is saved in your rates&apos; currency</li>
          <li><strong>Markup %</strong> &mdash; Added on top of cost: selling price = cost &times; (1 + markup)</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Below it, <strong>Client &amp; Trip Details</strong> hold the tour name and the client&apos;s name, email, phone and nationality, with a <strong>CRM client</strong> tag when the trip is linked to a client.
        </p>
      </section>

      {/* Input */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Starting the Days</h2>
        <p className="text-gray-600 mb-3">
          First choose the <strong>Package type</strong> &mdash; Day Trips, Tours Only, Land Package, Cruise Only, Cruise + Land, or Shore Excursions &mdash; so the AI knows what the client is buying. Tick <strong>Airport pick-up</strong> or <strong>Airport drop-off</strong> if the trip starts or ends at the airport; both work with any package. Then:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>From text</strong> &mdash; Click <strong>Paste text</strong>, paste the request and click <strong>Parse &amp; Generate Quote</strong>. A vague request gets an AI-suggested trip, marked so, for you to review.</li>
          <li><strong>From a file</strong> &mdash; A PDF, an image (PNG, JPG, WebP) or a Word file (.docx), up to 32 MB; click <strong>Extract &amp; Generate Quote</strong></li>
          <li><strong>From a trip, or by hand</strong> &mdash; Open a saved itinerary by its ID, add a day, or start a <strong>Day from block</strong> &mdash; one of your saved day blocks</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Once the trip has days, this folds into one line with <strong>Add a day</strong>, <strong>Day from block</strong> and <strong>New quote</strong>. <strong>Change or import</strong> opens it again.
        </p>
        <p className="text-gray-600 mt-3">
          The AI fills in the days and their cities, the travellers, start date, nationality, tour name and client name. It reads WhatsApp messages, emails, day-by-day plans, PDFs and photos, and the common travel shorthand. It reads how many people travel, not who is a child: set the children and their ages yourself.
        </p>
        <p className="text-gray-600 mt-3">
          Above the days, <strong>What the customer asked for</strong> lists the request item by item, in the customer&apos;s own words, and shows what is priced, included, or not in the quote yet. If the request asks for the airport, the airport box is ticked for you. Tick <strong>Dealt with</strong> on an item you have handled another way. You are told of anything still missing when you save the quote and when you send it from its page. The original request is kept with the trip.
        </p>
        <DocScreenshot src="/docs/itinerary-creation/parser-review.webp" alt="The Quote Builder with its settings header and the package type, and the ways to start: from text, a file, a trip or by hand" />
      </section>

      {/* Slots */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Days and Their Services</h2>
        <p className="text-gray-600 mb-3">Each day has fifteen services, in two coloured sections: green for what the group shares, sand for what each person pays. Each section shows its own total:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Shared by the group</strong> &mdash; Transport, Guide, Airport services, Hotel services, Tipping, Boat rides, Other (Group)</li>
          <li><strong>For each person</strong> &mdash; Accommodation, Entrance fees, Flights, Activities, Meals, Water, Nile cruise, Other (PP)</li>
        </ul>
        <p className="text-gray-600 mt-3 mb-3">
          Empty services are hidden: <strong>Add a service</strong>, at the foot of the day, brings one in and opens its list; <strong>Show all services</strong>, in the same menu, shows them all. Point at a service to see <strong>Change</strong> and the &times; that takes a pick off (on a phone they are always there). Pick a rate from the list (filtered to the day&apos;s city; on a day you change hotel or board or leave a ship, hotel services offer both cities; with nothing in the city, <strong>Choose from all cities</strong>). Tips are added for you by occasion and city, from your tip sheet, and your own changes are kept; <strong>Other (Group)</strong> and <strong>Other (PP)</strong> take a typed amount. Picking a hotel adds its meals by its board basis. On a day in two cities, <strong>Add a second guide</strong> gives each city its own guide.
        </p>
        <p className="text-gray-600">
          Each day has a type &mdash; arrival, sightseeing, travel, cruise, free or departure. The day&apos;s &#8942; menu has <strong>What happens this day</strong> (check-in, airport, sightseeing, road or flight), <strong>Save as a day block</strong> to reuse it, and <strong>Remove day</strong>. <strong>Open all days</strong> / <strong>Close all days</strong> and the day bar move you around the trip.
        </p>
      </section>

      {/* Writing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Writing the Days</h2>
        <p className="text-gray-600 mb-3">
          Each day&apos;s title and description are what the client reads in the itinerary, the share page and the PDF. <strong>Write descriptions</strong> (above the days) writes them from what each day includes and your <Link href="/docs/content-library" className="text-primary-600 hover:underline">Content Library</Link>, in your Writing Rules:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>It writes only the days with no description, so your own words stay. A title you chose is kept; &ldquo;Day 3&rdquo; or just the city is replaced.</li>
          <li>A day&apos;s description shows one line: <strong>Read and edit</strong> opens it. <strong>Rewrite from library</strong> there writes that day again, after asking.</li>
          <li>After a chat or an email is read, the days carry the parser&apos;s brief descriptions, and you are offered to write them all from your library instead.</li>
          <li>Under each written day, <em>From your library</em> names the entries it used. Anything picked that your library has no entry for is listed above the days, to add to the Content Library.</li>
          <li>The text never mentions prices, and only describes what the day includes. Edit it freely; <strong>Save</strong> stores it. Each run counts as one AI generation.</li>
        </ul>
      </section>

      {/* Pricing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Price</h2>
        <p className="text-gray-600">
          Once something is priced, the bar at the bottom always shows the selling price, the price per person, the cost and the markup (selling minus cost), beside the save button. How the price is built: <Link href="/docs/b2c-pricing" className="text-primary-600 hover:underline">B2C Pricing</Link>.
        </p>
      </section>

      {/* Saving */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Saving</h2>
        <p className="text-gray-600 mb-3">
          <strong>Save as Itinerary</strong> (B2C) or <strong>Save as B2B Quote</strong> saves the trip as an itinerary (code <strong>ITN-S-2026-&hellip;</strong>) with its days and services. When you save:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Every service is priced from your rates as they are now. If a rate changed since you picked it, the trip is saved at today&apos;s rate and you are told which; a line whose rate is gone keeps its price, and you are told that too.</li>
          <li>In B2C, the client is linked or added to your clients as a Lead, and a <strong>B2C quote</strong> is made &mdash; or the itinerary&apos;s open quote is repriced</li>
          <li>In B2B, the B2B quote and a tour template are made and the B2B Calculator opens (see <Link href="/docs/b2b-import" className="text-primary-600 hover:underline">Converting Itineraries to B2B</Link>)</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Afterwards the button reads <strong>Update itinerary &amp; quote</strong> (with the price change) or <strong>Update B2B Quote</strong>, and <strong>View itinerary</strong> beside it, or <strong>View quote</strong> under <strong>More</strong>, takes you there.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/itinerary-creation" />
    </div>
  )
}
