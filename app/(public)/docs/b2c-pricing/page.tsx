import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { DocScreenshot } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/b2c-pricing')

export default function B2CPricingPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">B2C Pricing</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">B2C Pricing</h1>
      <p className="text-gray-600 mb-8">
        Trips for your direct clients are priced in the <strong>Quote Builder</strong> (Sell &rarr; Quote Builder): every service is looked up in your rates, your markup is added, and the price updates as you change the trip. Building the trip itself is covered in <Link href="/docs/itinerary-creation" className="text-primary-600 hover:underline">Itinerary Creation</Link>.
      </p>

      {/* How */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">How the Price Is Built</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li><strong>Group services</strong> &mdash; transport, guide, tipping, boat rides and other group costs &mdash; are shared among the travellers</li>
          <li><strong>Per-person services</strong> &mdash; accommodation, entrance fees, flights, activities, meals, water, cruise &mdash; are counted for each traveller</li>
          <li>Airport services, hotel services and activities follow their rate&apos;s own basis: per group, per person, or per unit (for example per car)</li>
          <li>Your <strong>Markup %</strong> is added to the cost per person: Sell/PP = Cost/PP &times; (1 + markup)</li>
        </ol>
        <p className="text-gray-600 mt-3">
          The price updates as you change anything. When you <strong>save</strong>, every service is priced again from your rates as they are then, and you are told about any that changed.
        </p>
      </section>

      {/* Sources */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Where the Rates Come From</h2>
        <p className="text-gray-600 mb-3">
          From your rates in <strong>Settings &rsaquo; Rates</strong> (managers and admins), filtered to each day&apos;s city:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Hotels</strong> &mdash; At the trip&apos;s tier, priced from the rate period that covers the start date</li>
          <li><strong>Nile Cruises</strong> &mdash; At the trip&apos;s tier, per person per night, by cabin. A ship marked <strong>Sightseeing included</strong> (Rates &rarr; Cruises) covers the tickets, the guide and the sightseeing transport on its days, so they are taken off when you pick it. Airport transfers stay, and you can still add an extra</li>
          <li><strong>Transportation</strong> &mdash; By route, vehicle and pickup area; on a cruise, the Luxor and Aswan days take a day tour, and Edfu, Kom Ombo and Esna need none (the ship docks at the temple)</li>
          <li><strong>Tour Guides</strong> &mdash; By language and type of guide</li>
          <li><strong>Attractions</strong> &mdash; one entrance price per attraction, whatever the passport</li>
          <li><strong>Meals</strong>, <strong>Activities</strong>, <strong>Flights</strong>, <strong>Airport</strong> and <strong>Hotel Services</strong>, and <strong>Tipping</strong> (by who the tip is for)</li>
          <li><strong>Water</strong> &mdash; From the Water Bottle fixed cost</li>
        </ul>
      </section>

      {/* Accommodation */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Accommodation</h2>
        <p className="text-gray-600">
          Hotels and cruises are priced per person in a double room (PPD), for each day you pick one. A hotel&apos;s <strong>Single Supplement</strong> is charged when the trip is for one traveller.
        </p>
      </section>

      {/* Children */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Children</h2>
        <p className="text-gray-600 mb-3">
          Set <strong>Children</strong> in the header and choose each child&apos;s age. The price is then shown per adult, per child and in total, here and on the customer&apos;s quote:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>For hotels, cruises, meals, tickets and other per-person services, a child pays a share of the adult price, by age. To start with, hotels, cruises, meals and tickets are free under 6; from 6 to 11, hotels, cruises and meals are half price and each ticket takes its own child discount; from 12 a child pays the adult price. Admins change this in <strong>Settings &rarr; Pricing defaults &rarr; Children</strong></li>
          <li>The car, the guide and other group services are split equally between everyone, and every child has a seat</li>
          <li>With one adult, the oldest child pays the adult price for the room</li>
          <li>To use another cost for one child, open the child prices under a service and type it. It is the cost before your markup, for this quote only</li>
          <li>A child without an age pays the adult price, and the bottom bar says so. It also asks you to check the rooms when there is more than one child per two adults at a child price</li>
        </ul>
        <p className="text-gray-600 mt-3">
          A saved trip with children keeps the rules it was priced with. B2B quotes use the adult price for children.
        </p>
      </section>

      {/* Margin */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Your Markup</h2>
        <p className="text-gray-600">
          <strong>Markup %</strong> in the header starts at your company&apos;s own markup for B2C and at 10% for B2B (switching resets it; in B2B a partner&apos;s default markup applies). Admins set the company&apos;s markup in <strong>Settings &rarr; Pricing defaults</strong>, as <strong>Markup on supplier cost</strong>; until they do, it is 25%. <strong>By type</strong>, beside the box, gives hotels, cars, guides and other types of service a markup of their own for this quote; the box then shows the overall markup.
        </p>
      </section>

      {/* Results */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Reading the Results</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>The bottom bar</strong> &mdash; Always in view: the selling price, the price per person, the cost and the markup, beside the save button</li>
          <li><strong>Each day</strong> &mdash; Its own cost per person, also in the day bar; at the foot of an open day, how it is made up</li>
        </ul>
        <p className="text-gray-600 mt-3">
          The <strong>Currency</strong> setting shows the prices in any of 12 currencies. The itinerary and its quote are saved in the currency your rates are in.
        </p>
        <p className="text-gray-600 mt-3">
          <strong>Download costs (Excel)</strong>, under <strong>More</strong> beside the save button, gives you the trip as a spreadsheet for your own use: one row for each service with its day, city, type of service, how it is charged, unit cost, quantity and net cost, and the markup it sells at. The selling price, the profit and the totals are formulas, so changing one row&apos;s markup in Excel updates the whole trip. A second sheet adds the trip up by type of service, and a B2B quote gets a third with each group size. The figures are in the currency the Quote Builder is showing. Changes made in the file do not come back into Autoura, and viewers do not get the button.
        </p>
        <p className="text-gray-600 mt-3">
          <strong>Save to Google Drive</strong>, in the same menu, keeps the same sheet in your company&apos;s Google Drive as a Google Sheet, in a folder for the trip. An admin connects the Drive once in Settings → Google Drive. Each save adds a new dated sheet and never replaces an older one. If you change the quote afterwards, the Quote Builder tells you the sheet is out of date: save again for a new one. Autoura can only see the files it makes there. The sheets show your net costs, so share that folder with care.
        </p>
        <DocScreenshot src="/docs/b2c-pricing/pricing-grid.webp" alt="The Quote Builder: the days as tabs, one day open with its services and costs, and the price bar at the bottom" />
      </section>

      {/* B2C quotes */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">B2C Quotes</h2>
        <p className="text-gray-600 mb-3">
          Saving a B2C trip makes its quote, or reprices its draft. If the quote was already sent, you are asked first: make a new quote and leave the customer&apos;s as it is, or change theirs. A booked trip is never saved over, so the booking keeps its costs; save your changes as a new trip. They are on the <strong>B2C quotes</strong> tab of <strong>Sell &rarr; Quotes</strong> (the tab Quotes opens on; B2B quotes are on the other tab, for managers and admins):
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>All</strong>, <strong>Draft</strong>, <strong>Sent</strong>, <strong>Viewed</strong>, <strong>Accepted</strong>, <strong>Rejected</strong> and <strong>Expired</strong>, each with its count; click one to see only those</li>
          <li><strong>Table</strong>, <strong>Cards</strong> or <strong>Compact</strong>: three ways to show the list. Your choice is remembered on this browser</li>
          <li><strong>Search</strong> by quote number, client name or trip, and <strong>Filters</strong> by tier, currency, created date and validity</li>
          <li>Tick quotes to change their status, export them as CSV, or delete them</li>
          <li><strong>New Quote</strong> opens the Quote Builder</li>
        </ul>
        <p className="text-gray-600 mt-3">
          A quote has <strong>Quote PDF</strong>, <strong>Send Email</strong>, <strong>WhatsApp</strong>, its status, and <strong>Convert to Booking</strong> once accepted. <strong>Edit</strong> changes the base cost and margin; the selling price and price per person are worked out for you. The quote also has a web page the customer can accept: see <Link href="/docs/quote-trip-page" className="text-primary-600 hover:underline">Quote &amp; Trip Page</Link>.
        </p>
        <p className="text-gray-600 mt-3">
          The <strong>Sale</strong> card on a quote puts a sale or a customer&apos;s coupon code on it, never below your cost: see <Link href="/docs/sales-coupons" className="text-primary-600 hover:underline">Sales and Coupons</Link>.
        </p>
        <DocScreenshot src="/docs/b2c-pricing/b2c-quotes.webp" alt="The B2C quotes tab of Quotes, as a table, with the status buttons, search, filters and the view switch" />
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/b2c-pricing" />
    </div>
  )
}
