import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/tours-rates')

const CATEGORIES: Array<{ group: string; name: string; what: string }> = [
  { group: 'Accommodation', name: 'Hotels', what: 'By city, its area within the city (when the city has zones), tier and board basis. Prices are dated rate periods (up to 24): per person in a double, single supplement, triple reduction — each for EU and non-EU passports — and optional room supplements (a view, a meal plan) with low, high and peak prices, offered in the Quote Builder under Hotel Services on that hotel’s nights. One hotel per city and tier can be starred Preferred.' },
  { group: 'Accommodation', name: 'Nile Cruises', what: 'By ship and cabin, with the sailing lengths and days it runs, embark and disembark cities, meals and sightseeing, in dated periods. One preferred ship per tier, route and sailing length.' },
  { group: 'Accommodation', name: 'Sleeping Trains', what: 'By route and cabin: one-way and round-trip fares, a guide fare, times and season.' },
  { group: 'Accommodation', name: 'Hotel Services', what: 'Porter, check-in and check-out help and the like, by hotel category; priced per group, per person or per unit.' },
  { group: 'Transport & Tickets', name: 'Transportation', what: 'One route — a day tour, half day, airport or intercity transfer — with a rate and a passenger range per vehicle (your vehicle types), its pickup area (when the city has zones) and, for a day or half day, the sights it covers. Several cards or companies may answer the same trip; star the one quotes should use.' },
  { group: 'Transport & Tickets', name: 'Flights', what: 'Domestic and international fares by route, airline and cabin: base fare and tax, baggage, flight number and times, a guide fare.' },
  { group: 'Transport & Tickets', name: 'Trains', what: 'Day trains by route and class, with a guide fare.' },
  { group: 'Transport & Tickets', name: 'Airport Services', what: 'Meet & greet and other assistance, by airport (any IATA code) and direction; per group, per person or per unit.' },
  { group: 'Guides & Services', name: 'Tour Guides', what: 'By language, grade (your own grades — the first is the default a quote asks for), city and day type (full day, half day, meet & greet), for a spot or a throughout guide. One price can list several cities and languages. A rate with no city (Any city) prices every day whose city has none of its own — one throughout price for the whole trip.' },
  { group: 'Guides & Services', name: 'Meals', what: 'Per restaurant, city and tier, and the meals the price is for — one row can serve both lunch and dinner. One preferred restaurant per tier and meal.' },
  { group: 'Guides & Services', name: 'Attractions', what: 'Entrance fees: one price, child and student discounts, linked to an Attraction supplier (such as the Supreme Council of Antiquities). An Add-on stays out of the automatic price; Sell as extra lets travellers add it after booking.' },
  { group: 'Guides & Services', name: 'Activities', what: 'The Activities & Add-ons catalogue: per person, per unit (a boat for six), a flat price, or tiered by group size.' },
  { group: 'Guides & Services', name: 'Land packages', what: 'A trip of several days bought from one provider at one price per person — the Bahariya desert safari, say: its days, where each night is spent (desert camp or hotel), the meals of each day, and whether it includes the car from and back to the start city, a 4x4, the guide and the entrance tickets (and which sights). Charged once on a quote; on its days, what it includes is not charged again.' },
  { group: 'Costs', name: 'Tipping', what: 'By role, context (day tour, cruise …), optional city and unit (per day, service, night, cruise or person). A guide tip can be for guides of one language only. A city row wins over the any-city row.' },
  { group: 'Costs', name: 'Fixed Costs', what: 'Per-person costs per sightseeing day. Pricing reads the water cost; your own row replaces the shared default.' },
]

export default function ToursRatesPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Tours &amp; Rates</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-6">Tours &amp; Rates</h1>

      {/* Tour Inventory */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Tour Inventory</h2>
        <p className="text-gray-600">
          Ready-made tours are browsed in <strong>Products &rarr; Inventory</strong> (Tour Inventory) and created and
          edited in the <strong>Tour Manager</strong> (<strong>Products &rarr; Tours</strong>) &mdash; both described on{' '}
          <Link href="/docs/tour-programs" className="text-primary-600 hover:underline">Tour Manager</Link>.
          To schedule dated departures on a tour, use <strong>Operate &rarr; Departures</strong>.
        </p>
        <DocScreenshot src="/docs/tours-rates/tours-list.webp" alt="Tour Inventory page with tier and category filters and tour cards" />
      </section>

      {/* Rates */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Rates</h2>
        <p className="text-gray-600 mb-4">
          Your buying rates are in <strong>Settings &rsaquo; Rates</strong> (admins and managers):
          fifteen rate sheets in four groups &mdash; Accommodation, Transport &amp; tickets, Guides &amp; services, Costs.
          Your supplier costs stay with admins and managers: members price quotes in the Quote Builder without
          being able to open or export the rate sheets, and viewers see no costs at all.
          There are three ways to reach a sheet:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>The Settings menu</strong> &mdash; each group is a foldable heading under <strong>Rates overview</strong> and <strong>Rates check</strong>; open it to see its sheets. A group you open stays open.</li>
          <li><strong>Rates overview</strong> &mdash; every sheet by group, with its count of rates and when it last changed.</li>
          <li><strong>&#8984;K</strong> &mdash; type the sheet&apos;s name (&ldquo;hotels&rdquo;, &ldquo;tipping&rdquo;) and press Enter.</li>
        </ul>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Page</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">What a rate holds</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              {CATEGORIES.map((c, i) => (
                <tr key={c.name} className={`border-b border-gray-100 ${i % 2 ? 'bg-gray-50/50' : ''}`}>
                  <td className="px-4 py-2.5 font-medium align-top whitespace-nowrap">{c.name}<div className="text-xs font-normal text-gray-400">{c.group}</div></td>
                  <td className="px-4 py-2.5">{c.what}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Adding and editing</h3>
        <p className="text-gray-600 mb-3">
          Rates are added and changed on their own page: <strong>Add</strong> opens the form, the pencil
          edits a rate, <strong>Duplicate</strong> starts a new one from it. A rate can be switched off
          (Active) rather than deleted; the pages have search and filters, and a switch to show the
          inactive rates too. Most pages link a rate to its <Link href="/docs/suppliers" className="text-primary-600 hover:underline">supplier</Link>{' '}
          &mdash; and, for hotels, ships and trains, to the supplier&rsquo;s property.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Several suppliers for the same thing.</strong> Two transport companies may both price
          Alexandria &rarr; Cairo by sedan, each as its own row. When more than one company prices a route,
          the row shows a star: star the one quotes should use. With exactly one starred, prices use it; with
          none or several, the quote shows a gap naming the companies instead of guessing &mdash; the same rule as
          a preferred hotel. You can still pick another company for a single trip in the pricing grid.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Several cards for the same trip.</strong> One company often keeps several cards that answer the
          same trip &mdash; a dozen Luxor local transfers, say. With one of them starred, quotes use it. With none
          starred, the quote uses the <strong>cheapest</strong> and shows a warning naming the others, so you know
          which trip still needs a star. Pricing never stops for this, but the cheapest can under-price until you
          star your usual card.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Transport by the hotel&apos;s area.</strong> When a city has zones (Settings &rsaquo; Trip building &rsaquo;{' '}
          <strong>Zones</strong>, such as Luxor: East Bank and West Bank), each hotel in it has an <strong>Area</strong>,
          and it is required. Hotels with none show <strong>No area yet</strong>, and a filter lists them.
          Each transport card has a <strong>Pickup area</strong>, which defaults to the city&apos;s default area when left empty.
          Transfers, day tours and dinner or local transfers are then priced for the area of the guests&apos; hotel in
          that city: tonight&apos;s hotel on arrival, last night&apos;s when they set out. A day with no hotel night there (a
          cruise day) can state its own <strong>Pickup Zone</strong>, otherwise the city&apos;s default area is used. With
          no card for the hotel&apos;s area, the quote shows a gap naming the area (&ldquo;&hellip; in Luxor for West
          Bank hotels&rdquo;). It never falls back to the city&apos;s price. A city with no zones prices exactly as before.
          When a trip costs the same wherever the guests stay, set the card&apos;s Pickup area to{' '}
          <strong>Any area</strong>: one card then prices hotels in every area of the city, and day tours with no hotel.
          A card for a particular area still wins for hotels in that area.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Sights a card covers.</strong> A day-tour or half-day card can list its <strong>Sights covered</strong>,
          chosen from your entrance-fee sheet. One card covers several sights: Karnak and Luxor Temple
          on one East Bank card, rather than a card per sight (a second card under the same name, area and
          vehicle is refused, and the message says to add the sight to the existing card). A day is
          priced from the <strong>smallest card that covers every sight of the day</strong>: Karnak alone takes the East
          Bank card, Karnak and the Valley of the Kings take the both-banks card. Ties go to the starred card,
          otherwise to the cheapest, with a warning. If no card covers the day, a card that lists no sights is used,
          and with none of those either, the gap names the sights.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Jeeps (4x4).</strong> On a transport card the 4x4 line has a price for each number of people: 1, 2, 3 and
          4, or up to its Max Pax. Each is the price of the <strong>whole car</strong>. A bigger group takes more cars, each
          filled before the next, so 5 people cost the price for 4 plus the price for 1. A 4x4 is never chosen
          by the size of the group: choose it on the day&apos;s transport line in the tour, or pick it under Transport in the
          Quote Builder, alone or beside the day&apos;s car. In Settings &rarr; Your vocabulary &rarr; Vehicle types,{' '}
          <strong>only when a day asks for it</strong> does the same for any other vehicle.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Preferred Nile cruise.</strong> The star is one boat per <strong>tier, route (embark &rarr; disembark)
          and sailing length</strong>. Starring a boat for the 4-night Luxor &rarr; Aswan sailing leaves your 3-night
          Aswan &rarr; Luxor star alone, and the same ship can be starred on several routes. The weekday does
          not split the star. A quote picks among ships of the trip&apos;s sailing length first.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>One meal price for several meals.</strong> In the meal form, tick every meal under{' '}
          <strong>Meals this price is for</strong>. The same menu at lunch and dinner is then one row, and a day
          can take either meal from it. Starring it preferred clears the other stars in that tier that share a meal with it.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Land packages.</strong> When a provider sells you a whole trip at one price per person &mdash;
          the Bahariya desert safari with its car from Cairo, 4x4, a night in the desert camp or a hotel, guide,
          meals and the protected-area ticket &mdash; add it under <strong>Land packages</strong>, one per version
          (camp, hotel, three days&hellip;). Then put it on the day it starts: in the Tour Manager&apos;s day editor
          (<strong>Land package starting this day</strong>), or link your standard days to it in Settings &rsaquo; Day
          blocks (<strong>Part of a land package</strong>, day 1, day 2&hellip;) so the Quote Builder lays it down when you
          add those days. It is charged once, price per person &times; travellers; on the days it covers, the car,
          guide, meals, nights and tickets it includes are not charged again, and anything it leaves out is priced
          as usual. On a package&apos;s last day the group is back in its start city, so that night&apos;s hotel is there.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>One guide price for many cities or languages.</strong> Pick the guide first: their cities and
          languages fill in, and you can change them. Tick every <strong>Language</strong> and every
          <strong> City</strong> the price is for, and it is saved once, as one price. For a city at a different
          price, take it off the list and add it as its own price. Pick no city for a price that applies
          wherever a city has no guide price of its own.
        </p>
        <Tip>
          Rates price everything: the <strong>Quote Builder</strong>, tours priced from their days, and
          the <strong>B2B Calculator</strong>. A service with no rate is shown as a gap in the price,
          never filled in with a guess.
        </Tip>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Currency</h3>
        <p className="text-gray-600">
          Amounts are in your rates currency (Settings &rsaquo; Company &amp; brand &rsaquo; Company) unless a rate says otherwise:
          each form&rsquo;s <strong>Rate currency</strong> lets one contract be entered in, say, EUR while
          the rest are in EGP. The amount is stored as you typed it; pricing converts it with your
          exchange rates.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">EU and non-EU passports</h3>
        <p className="text-gray-600">
          Hotels and Nile cruises have separate prices for EU and non-EU passport holders. Every other
          rate has one price, used for both. A non-EU price left at 0 counts as not entered, so the EU
          price is used. A non-EU traveller is never priced at zero.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">The Rates Overview</h3>
        <p className="text-gray-600 mb-3">
          <strong>Rates overview</strong> (the page called <strong>Rates</strong>, formerly the Rates Hub) shows what is on file at a glance:
          <strong> Rates on file</strong>, <strong>Expiring in 30 days</strong> and <strong>Flagged by Rates check</strong> (click it
          to open the check), then each group with its sheets &mdash; how many rates each holds, when it last changed, and how
          many expire soon. Click a sheet to open it. <strong>Import sheet</strong> and <strong>Add rate</strong> ask which sheet
          you mean, since each sheet has its own columns. If the counts cannot be loaded, the page says so rather than showing zeros.
          The buttons on some sheets and in the Tour Manager that read <strong>&larr; Rates Hub</strong> open this page.
        </p>
        <DocScreenshot src="/docs/tours-rates/rates-hub.webp" alt="The Rates overview: rates on file, those about to expire, and every rate sheet with its last update" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Importing rates from a spreadsheet</h3>
        <p className="text-gray-600">
          Every rate page has an <strong>Import / Export</strong> menu: <strong>Export</strong>,{' '}
          <strong>Sample sheet</strong> and <strong>Import</strong>. Rate sheets that link a supplier carry a <strong>supplier code</strong>{' '}
          column (Tipping and Fixed Costs have none), so each rate re-attaches to its supplier; a code your
          agency does not have is reported and that row skipped. See{' '}
          <Link href="/docs/bulk-csv" className="text-primary-600 hover:underline">Bulk Import (CSV)</Link>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Reading a supplier&apos;s rate sheet</h3>
        <p className="text-gray-600">
          On <strong>Hotels</strong> and <strong>Cruises</strong>, <strong>Read a rate sheet</strong> copies a supplier&apos;s prices for you. Choose the supplier,
          then a PDF or picture, or paste their email or WhatsApp message.
        </p>
        <ol className="list-decimal pl-5 mt-3 space-y-2 text-gray-600">
          <li>
            <strong>Check what was read</strong> beside the original. You can correct everything. Say which passports the prices
            are for, and link the ship, cruises and cabins to yours. A price the sheet does not give stays empty.
          </li>
          <li>
            <strong>For hotels, choose one room.</strong> A hotel rate holds one price per date, so pick the room and meal plan you
            sell. One sheet can hold several hotels: link each to yours, add it, or leave it out.
          </li>
          <li>
            <strong>See the sums.</strong> Prices per cabin or room, or for a whole cruise or stay, are worked out per person per night. A full
            single price becomes the single extra, and a triple price becomes the saving.
          </li>
          <li>
            <strong>Compare with your rates:</strong> new dates, new prices (old &rarr; new), and what is already saved. Where dates
            overlap a saved period, choose the sheet&apos;s price or the saved one.
          </li>
          <li>
            <strong>Save.</strong> Only ticked prices are saved, and dates the sheet does not mention keep theirs. The original goes
            into the supplier&apos;s Documents.
          </li>
        </ol>
        <p className="text-gray-600 mt-3">
          AI can misread a sheet, so compare the figures before you save. Child prices, supplements and other rules are listed for you
          to read, but not saved. Managers and above can use it.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Labels in your own words</h3>
        <p className="text-gray-600">
          The choices in the forms and the words in the tables &mdash; tiers, vehicles, cabins, meal and
          service types, seasons &mdash; come from your{' '}
          <Link href="/docs/vocabulary" className="text-primary-600 hover:underline">Vocabulary</Link>.
          Rename one there and every rate page reads it. The page and column titles themselves are fixed.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/tours-rates" />
    </div>
  )
}
