import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/quote-trip-page')

export default function QuoteTripPageDoc() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Quote &amp; Trip Page</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Quote &amp; Trip Page</h1>
      <p className="text-gray-600 mb-3">
        Every client quote has its own web page, in your colours and with your logo. The customer reads the trip day by day and can accept it with one button. After booking, the same link becomes their trip page, with payments, guide and driver, documents and chat.
      </p>
      <DocScreenshot src="/screens/quote-page.webp" alt="A quote page in the agency’s own colours, as the customer sees it on a computer" />

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Sending the Quote</h2>
        <p className="text-gray-600 mb-3">
          To send it in the customer&apos;s own language (the PDF, this page, the trip page and the message), see{' '}
          <Link href="/docs/customer-language" className="text-primary-600 hover:underline">Customer Language</Link>.
        </p>
        <p className="text-gray-600 mb-3">
          Open the quote under <strong>Quotes</strong> and click <strong>Send Email</strong> or <strong>WhatsApp</strong>. The client needs an email address or a phone number. If the client wrote to you by email in the last 60 days and your mailbox is connected, the quote goes as a reply in that conversation. Then choose <strong>What to send</strong>:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Web page</strong> &mdash; the link only</li>
          <li><strong>PDF</strong> &mdash; the document only</li>
          <li><strong>Both</strong></li>
        </ul>
        <p className="text-gray-600 mb-3">
          For an email, <strong>Preview email</strong> shows the whole email as the client will get it, with your own wording. Nothing goes out until you press <strong>Send</strong>.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Preview the page</strong> shows what the customer will see. If a service has no price, Autoura warns you and asks before sending.
        </p>
        <p className="text-gray-600 mb-3">
          On the same quote, the <strong>Quote web page</strong> card has <strong>Copy link</strong> and <strong>Open</strong>, for when you want to send the link yourself. Copying does not send anything or check the prices, so read the page first.
        </p>
        <p className="text-gray-600 mb-3">
          From an itinerary, <strong>Send &rsaquo; Create share link</strong> gives the same quote page when the trip has a client quote. Partner (B2B) quotes do not have a web page.
        </p>
        <Tip>
          Sending the web page again from the quote makes a new link and closes the old one, including a link you copied before. <strong>Send via Email</strong> on the itinerary uses the link <strong>Share</strong> copies while it is still valid, so a link already sent keeps working. Once the trip is booked, the link stays the same.
        </Tip>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">For a Partner: the Link Without Price</h3>
        <p className="text-gray-600 mb-3">
          <strong>Link without price</strong>, on the same card, makes a page a partner can show their own customer. It has no price, no Accept button, no PDF and no chat, and it does not become the trip page.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Several Prices for One Trip</h2>
        <p className="text-gray-600 mb-3">
          A client quote can have up to three other versions, each with its own price: hotels of another level, without hotels, without restaurants, with a guide in another language, or several of these together. On the quote, the <strong>Versions of this trip</strong> card has <strong>Make another version</strong>.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li>Choose what is different and click <strong>Continue</strong>. The Quote Builder opens with the changes made and lists what changed. Nothing is saved until you save it</li>
          <li>Another hotel level moves each night to a hotel of that level in the same city: the only one in your rates, or the one marked preferred. Where there are several and none is preferred, you choose. Where there is none, the night keeps its hotel, and the quote tells the customer</li>
          <li>The ship stays the same unless you tick <strong>Change the ship too</strong></li>
          <li><strong>Without restaurants</strong> takes out lunches and dinners. Breakfast and the meals on board a ship stay</li>
          <li>A day with no guide in the new language keeps its guide. You choose another or keep it, and the quote tells the customer which days</li>
          <li>To send several prices together, send from the main quote and tick the others. The customer gets one link and switches between the versions on the page: each has its own days, price and Accept button</li>
          <li>Only versions you have sent are on the page. The card says <strong>On their page</strong> beside each one. A draft never shows</li>
          <li>The customer&rsquo;s messages follow them from one version to another</li>
          <li>When the customer accepts one, the others close and their pages say why</li>
          <li>If you change the main quote later, its versions say <strong>Out of date</strong>. Click <strong>Make it again</strong></li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">What the Customer Can Do</h2>
        <div className="max-w-[300px] mx-auto"><DocScreenshot src="/screens/quote-page-price.webp" alt="The price and the Accept button on a phone" /></div>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Accept this quote</strong> &mdash; they give their name and confirm. The quote becomes Accepted and your team gets an alert. No payment is taken and no booking is made: you do that next</li>
          <li><strong>Ask a question</strong> &mdash; opens WhatsApp or an email to you</li>
          <li><strong>Download PDF</strong></li>
          <li><strong>Not for me</strong> &mdash; they can tell you why</li>
          <li><strong>Write to us</strong> &mdash; a chat with your team, on the page itself</li>
        </ul>
        <p className="text-gray-600 mb-3">
          You get an alert when they open the page, accept it or decline it. The quote shows how often it was viewed, and the <Link href="/docs/sales-board" className="text-primary-600 hover:underline">Sales board</Link> marks the card. Your own visits, while you are signed in, are not counted.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">When the Quote Changes or Expires</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li>After the <strong>valid until</strong> date the price, the Accept button and the PDF disappear. The trip stays readable for 30 more days</li>
          <li>If you change the price, travellers, tier or valid-until date, the old link says that the quote has been updated. Send it again</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Trip Page</h2>
        <p className="text-gray-600 mb-3">
          When the customer accepts, the trip is booked and their link turns into the trip page by itself. If the booking could not be made, you get an alert: open the quote and click <strong>Convert to Booking</strong>. If you need to send it again, use <strong>Portal link</strong> on the booking&apos;s <strong>Passengers</strong> tab.
        </p>
        <div className="max-w-[300px] mx-auto"><DocScreenshot src="/screens/trip-page-phone.webp" alt="The trip page on a phone, with the booking and its payments" /></div>
        <p className="text-gray-600 mb-3">
          The programme is open to anyone with the link. To see the rest, the customer enters the booking number or their family name:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Booking and payments</strong> &mdash; the total, what is paid and what is still due. They cannot pay on the page</li>
          <li><strong>Who&apos;s with you</strong> &mdash; the guide, driver and others you have assigned, with call and WhatsApp buttons</li>
          <li><strong>Live updates</strong> &mdash; such as &ldquo;Picked up&rdquo; or &ldquo;Running late&rdquo;</li>
          <li><strong>Your documents</strong> &mdash; invoices and receipts</li>
          <li><strong>Flights</strong> &mdash; they fill in the group&rsquo;s arrival and departure flight, and you are told</li>
          <li><strong>Travellers</strong> &mdash; they fill in their details and can upload a passport, or invite the others to fill in their own</li>
          <li><strong>Options and upgrades</strong> &mdash; extras you offer, which they accept or decline</li>
          <li><strong>Report a problem</strong> &mdash; creates an urgent task for your team</li>
        </ul>
        <p className="text-gray-600 mb-3">
          After the trip the page thanks them and, if you have set a review link, asks for a review. It closes 30 days after the last day.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">My Trips</h3>
        <p className="text-gray-600 mb-3">
          With <strong>Settings &rsaquo; Customer pages &rsaquo; My trips</strong> switched on (it is off until you do), your travellers can sign in to see all their trips with you in one place. They type their email and get a 6-digit code; there is no password. The settings page shows the sign-in address, on your trip address (<strong>/my-trips</strong>). The list shows the trip they are on now, the ones coming up (the lead traveller also sees what is still to pay), quotes you sent that are not booked yet, and past trips. A traveller on someone else&apos;s booking sees their own details, not the payments.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">What Your Team Does</h3>
        <p className="text-gray-600 mb-3">How the office, the field team and the traveller share the trip while it runs: <Link href="/docs/on-the-ground" className="text-primary-600 hover:underline">On the Ground</Link>.</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Guide and driver</strong> &mdash; assign them on the itinerary, under <strong>Operations</strong>. They appear as soon as the assignment is confirmed</li>
          <li><strong>Live updates</strong> &mdash; the <strong>Live log</strong>, also under <strong>Operations</strong>. Notes you add there stay inside your team</li>
          <li><strong>Chat</strong> &mdash; answer in the Inbox under <strong>Trip chat</strong>, or on the itinerary under <strong>Messages</strong></li>
          <li><strong>Traveller details</strong> &mdash; on the booking&apos;s <strong>Passengers</strong> tab, <strong>Lock details</strong> stops further changes</li>
          <li><strong>Review</strong> &mdash; after the trip, <strong>Ask for a review</strong> on the booking opens a message that is ready to send</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Written Story</h2>
        <p className="text-gray-600 mb-3">
          A quote page reads better with a story than with a list. On the quote, the <strong>Trip page story</strong> card has <strong>Write the story</strong>: AI writes an opening and a text for each day, in English, from the facts of the trip.
        </p>
        <p className="text-gray-600 mb-3">
          Read it, change what you like, and click <strong>Approve for the page</strong>. Nothing appears before someone approves it. The text may not contain prices, dates or promises, because those come from the quote itself.
        </p>
        <p className="text-gray-600 mb-3">
          If the trip changes later, the parts that no longer fit are hidden until you click <strong>Redraft</strong> and approve again.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Your Look, Your Address</h2>
        <p className="text-gray-600 mb-3">
          An admin sets this once, in <strong>Settings &rsaquo; Company &amp; brand &rsaquo; Customer pages</strong>:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Colours</strong>, <strong>Typefaces and shape</strong> &mdash; with a preview beside them</li>
          <li><strong>Logo, website and contact</strong> &mdash; the logo and main picture (as web addresses), your WhatsApp number, the footer line and your <strong>Review link</strong></li>
          <li><strong>Header links</strong> &mdash; up to five links to your own website</li>
          <li><strong>Trip address</strong> &mdash; your own web address, such as trips.youragency.com. Ask us first: we add it and give you a record for your domain provider. Then click <strong>Save address</strong></li>
          <li><strong>Included and not included</strong>: the lines you want on every trip, such as parking or a daily bottle of water. They are added to what each trip&rsquo;s own services include, on the quote page, the trip page and both PDFs</li>
        </ul>
        <DocScreenshot src="/docs/quote-trip-page/customer-pages.webp" alt="Customer pages in Settings: colours, typefaces and a preview of the quote page" />
        <p className="text-gray-600 mb-3">
          <strong>Photos of the sights</strong> come from <strong>Attractions</strong> in your rates: click <strong>Add photo</strong> beside a sight, and it appears on the days that visit it.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>The deposit</strong> on the page comes from <strong>Settings &rsaquo; Company &amp; brand &rsaquo; Company</strong>: <strong>Deposit %</strong>, and <strong>Day tour deposit %</strong> for day trips.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Hotel Names Until the Deposit</h2>
        <p className="text-gray-600 mb-3">
          An admin can tick <strong>Show hotel and Nile cruise names only after the deposit is paid</strong>, under <strong>Hotel names</strong> in <strong>Settings &rsaquo; Company &amp; brand &rsaquo; Customer pages</strong>. It is off until you tick it.
        </p>
        <p className="text-gray-600 mb-3">
          Until the deposit is paid, the customer sees the category instead of the name: &ldquo;4-star hotel in Cairo&rdquo;, &ldquo;your 5-star Nile cruise&rdquo;. The stars come from the level of each rate:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Budget</strong> &mdash; 3-star</li>
          <li><strong>Standard</strong> &mdash; 4-star</li>
          <li><strong>Deluxe</strong> &mdash; 5-star</li>
          <li><strong>Luxury</strong> &mdash; 5-star luxury</li>
        </ul>
        <p className="text-gray-600 mb-3">
          The category is used on the quote page, the share page, the quote PDF, the itinerary PDF and in Copilot reply drafts. This covers the day text, the trip name and the written story, and hotel pins are left off the map. Your team&apos;s own screens always show the names. Invoices and your documents to suppliers are not changed.
        </p>
        <p className="text-gray-600 mb-3">
          To show the names on one trip, tick <strong>Show hotel names on this trip</strong> when you send it. If the day text names a hotel or ship that is not in your rates, you are warned: it cannot be swapped for a category, so check the text.
        </p>
        <p className="text-gray-600">
          Once the deposit is paid, the customer sees the names everywhere, with no step from you.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Who Can Do What</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li>Everyone on the team can send quotes, write and approve the story, and answer the chat. Viewers cannot open quotes</li>
          <li>Managers and admins add the photos of the sights</li>
          <li>Admins change the look, the address and the deposit</li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/quote-trip-page" />
    </div>
  )
}
