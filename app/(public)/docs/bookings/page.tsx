import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip, DocScreenshot } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/bookings')

export default function BookingsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Bookings</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Bookings</h1>
      <p className="text-gray-600 mb-8">
        A booking is a sold trip: its travellers, payments, suppliers and extras in one place. A trip has one booking.
      </p>

      {/* Creating */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Creating a Booking</h2>
        <p className="text-gray-600 mb-3">A booking is created in one of two ways:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>From an accepted quote</strong> &mdash; Open the B2C or B2B quote, set its status to <strong>Accepted</strong>, then click <strong>Convert to Booking</strong> and confirm <strong>Create booking</strong>. The button stays disabled until the quote is accepted.</li>
          <li><strong>From an itinerary</strong> &mdash; Confirming an itinerary creates its booking. On the itinerary page, <strong>Convert to Booking</strong> confirms it; <strong>Create Booking</strong> books an itinerary that is already confirmed; once booked, <strong>Go to Booking BK-&hellip;</strong> opens it. These bookings are marked <strong>DIRECT</strong>.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          A new booking starts as <strong>Pending Deposit</strong>, with the deposit set by your company&apos;s deposit rule. A conversion is refused &mdash; and says why &mdash; when the quote has unpriced services, no price or no traveller count, when its itinerary has no dates, or when the trip is already booked.
        </p>
        <Tip>
          A quote converts only once: afterwards the button reads <strong>View booking BK-&hellip;</strong> and opens it. A quote with services that have no price asks first, and books it as it is if you choose <strong>Book as it is</strong>.
        </Tip>
      </section>

      {/* List */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Bookings List</h2>
        <p className="text-gray-600 mb-3">
          Go to <strong>Bookings</strong> in the sidebar (Sell section):
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Tabs</strong> &mdash; <strong>All Bookings</strong>, <strong>B2C (Direct Clients)</strong> and <strong>B2B (Partners)</strong>. Bookings made from an itinerary show under All Bookings.</li>
          <li><strong>Stat cards</strong> &mdash; Total Bookings, Pending Deposit, Confirmed (including paid in full), In Progress and Completed</li>
          <li><strong>Search</strong> by booking number, client name or trip, and the <strong>status filter</strong></li>
        </ul>
        <DocScreenshot src="/docs/bookings/bookings-list.webp" alt="The Bookings list with its tabs, stat cards, search and status filter" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Statuses</h3>
        <p className="text-gray-600 mb-3">Three follow the payments by themselves:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Pending Deposit</strong> &mdash; Less than the deposit has been paid. When part of it is in, the booking reads <strong>Deposit part paid</strong> and shows what is missing. If you agreed to a smaller deposit, an owner, admin or manager clicks <strong>Accept as deposit</strong> on the booking: it is confirmed and the rest stays in the balance</li>
          <li><strong>Confirmed</strong> &mdash; The deposit is paid (or any payment, when there is no deposit). A refund on a fully paid booking brings it back here.</li>
          <li><strong>Paid in Full</strong> &mdash; Everything is paid</li>
        </ul>
        <p className="text-gray-600 mt-3 mb-3">
          Managers and admins set the other three from the status menu at the top of the booking:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>In progress</strong> and <strong>Completed</strong> &mdash; The app checks that every supplier is confirmed first; <strong>Go ahead anyway</strong> moves on and records how many were</li>
          <li><strong>Cancelled</strong> &mdash; After you confirm <strong>Cancel booking</strong>. A cancelled booking with no payments can then be removed with <strong>Delete booking</strong> (managers and admins), which takes you back to its itinerary &mdash; an itinerary cannot be deleted while a booking still points at it.</li>
          <li><strong>Active (follows payments)</strong> &mdash; Reopens the booking and lets the payments decide again</li>
        </ul>
      </section>

      {/* Detail */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Booking Page</h2>
        <p className="text-gray-600 mb-3">A booking has six tabs.</p>

        <h3 className="text-lg font-medium text-gray-900 mt-4 mb-3">Overview</h3>
        <p className="text-gray-600">
          <strong>Booking Information</strong> (client, trip, dates, quote type) and the <strong>Payment Summary</strong> &mdash; total, paid, balance due and a bar with the share paid. Choose who on the team looks after the booking, and sell add-ons and upgrades in <strong>Extras and upgrades</strong> (see <Link href="/docs/extras" className="text-primary-600 hover:underline">Extras &amp; Upgrades</Link>).
        </p>
        <p className="text-gray-600 mt-3 mb-3">
          <strong>Trip check</strong>, at the top, lists what still has to be done before the trip: each line is <strong>Due</strong> or <strong>Late</strong>, and <strong>Open</strong> takes you to the place to fix it. It looks at:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Money</strong> &mdash; a deposit or balance still to pay</li>
          <li><strong>Travellers</strong> &mdash; everyone entered, passport numbers and birth dates, passports that run out less than 6 months after the trip, and diet, mobility or medical needs to pass on</li>
          <li><strong>Flights</strong> &mdash; the arrival and departure flight, with number, date and time: due from 30 days before the trip, late from 7</li>
          <li><strong>Suppliers</strong> &mdash; hotels, cruises, guides and cars not asked or not confirmed, a supplier who declined or never replied, and cars with no time or pickup place</li>
          <li><strong>Double bookings</strong> &mdash; a guide, driver or car on two trips the same day</li>
        </ul>
        <p className="text-gray-600 mb-3">
          If a line does not apply, click <strong>Not needed</strong>: it is put aside with your name, and comes back if the situation changes. The same list for every upcoming trip is on the dashboard, under <strong>Needs attention</strong>. While a trip waits for its deposit, only the deposit is listed.
        </p>
        <p className="text-gray-600 mb-3">
          Each morning, the person looking after the trip gets one notification about what is new or has become late on their trips. When nobody looks after a trip, the managers get it. If nothing changed, there is no notification.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Flights</strong> holds the group&rsquo;s arrival and departure: flight number, airport, date and local time. Fill them in yourself, or let the traveller do it on their trip page; when they add or change one, the same person is told. If someone flies separately, put it in the note.
        </p>
        <ScreenshotPlaceholder caption="Booking Overview: Booking Information, the Payment Summary bar, and Extras and upgrades" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Suppliers</h3>
        <p className="text-gray-600">
          Every service on the trip that needs a supplier, by date: <strong>Sync from itinerary</strong> fills the list. For each, track the status (To arrange, Requested, Accepted, Assigned, Done, Declined, No reply, Not needed) and the confirmation number. When a supplier accepts, its cost becomes a pending expense. Each cost is shown with its currency: the supplier&rsquo;s own (EGP for a guide, USD for a Nile cruise) when its itinerary line was priced in it, otherwise the trip&rsquo;s &mdash; and the expense is recorded in that currency, as the supplier is paid.
        </p>
        <p className="text-gray-600 mt-3">
          To ask a supplier to confirm with a link, and to see who has not answered, see <Link href="/docs/supplier-answers" className="text-primary-600 hover:underline">Supplier Answers</Link>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Passengers</h3>
        <p className="text-gray-600 mb-3">
          The travellers on the booking. <strong>Add Passenger</strong> asks for the first and last name, passport number, type (Adult, Child or Infant) and whether they are the <strong>Lead Passenger</strong>. The rest &mdash; date of birth, nationality, passport details &mdash; travellers fill in themselves through the portal.
        </p>
        <p className="text-gray-600">
          <strong>Portal link</strong> creates the booking&apos;s traveller portal link (or reuses it) and copies it for you to send to the lead traveller.
        </p>
        <ScreenshotPlaceholder caption="Passengers tab with the passenger list, Add Passenger and Portal link" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Rooms and rooming lists</h3>
        <p className="text-gray-600 mb-3">
          Under the travellers, <strong>Rooms</strong> says who sleeps with whom, for the whole trip.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Suggest rooms</strong> makes a first plan: couples sharing a last name together, the others in pairs, one single when the number is odd, and children with a parent. Change any room or type (double, twin, single, triple, family), then <strong>Save rooms</strong>. Travellers added later appear under <strong>Not in a room yet</strong>.</li>
          <li><strong>Rooming lists</strong> (here and on the Suppliers tab) has one list for each hotel and Nile cruise, with its own check-in and check-out dates, the rooms, the guests and their requests (meals, mobility, anything asked). Medical details are never included.</li>
          <li>Passport numbers, nationality and dates of birth go in only when you tick <strong>Include passports</strong>.</li>
          <li><strong>Print</strong>, <strong>Copy for WhatsApp</strong>, or <strong>Email it</strong> to the hotel&apos;s address on file, after you see the email. The list remembers when it was sent. If a name, a room or a date changes afterwards, it shows <strong>Changed since sent</strong> and offers <strong>Send again</strong>.</li>
          <li>A traveller without a name yet shows as &ldquo;Guest 3 (name to come)&rdquo;, so a list can go early. You&apos;re warned, but you can still send it.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Payments</h3>
        <p className="text-gray-600">
          Every payment with its number, type, status, amount, method, date, reference and notes. <strong>Record Payment</strong> (managers and admins) asks for the amount, the type (Deposit, Installment, Balance, Full Payment), the method (Bank Transfer, Credit Card, Cash, PayPal), a reference and notes. The booking&apos;s status updates with each payment.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Trip cash</h3>
        <p className="text-gray-600 mb-3">
          The cash the guide, the hotel or airport representative, or the driver of your own car carries to pay on the spot: entrance tickets, tips, water, check-in help, fuel and tolls. Each person has their own amount per currency; Egyptian pounds and dollars are kept apart and never converted into each other.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Suggested from this trip</strong> &mdash; the services no supplier is booked for, added up per person in the currency they are priced in. Type the name and click <strong>Add</strong>; change the amount afterwards if you like.</li>
          <li><strong>Hand over</strong> records that the cash was given. <strong>Copy for WhatsApp</strong> or <strong>Print</strong> gives the person a cash sheet: what they got and what it is for.</li>
          <li><strong>Add what they spent</strong> &mdash; what the person paid out of the cash, the amount, the day, and the receipt photo. Above a set amount (EGP 1,000 or USD 20) the photo is required. Choose the service it pays for: the payment then replaces that service&rsquo;s estimate in the trip&rsquo;s profit instead of adding to it. Every payment is a paid expense of the trip.</li>
          <li><strong>Send them their link</strong> &mdash; the person adds what they pay from their own phone, with a photo of the receipt, without a login. The link opens their cash on this trip only: what they were given, what they spent and what is left. It is copied for you, and WhatsApp opens with it when you have their number; Autoura never sends it. <strong>Stop link</strong> turns it off (a new one can be made).</li>
          <li>What they send waits, marked <strong>not counted yet</strong>, until you <strong>Accept</strong> it (choosing the service it pays for, if any) or <strong>Reject</strong> it. Only accepted payments count in their cash and become costs of the trip. They can take back a payment while it waits. Cash is settled once nothing is waiting.</li>
          <li><strong>Receipt photos on WhatsApp</strong> &mdash; when someone carrying cash sends a photo of a receipt to your WhatsApp number, from the day before the trip to 3 days after it, AI reads it: what was paid, the total, the currency and the day. It becomes a payment marked <strong>Read from their WhatsApp photo</strong>, with the photo as its receipt, and waits for you like one from their link. Check the amount before you accept it. This needs their number saved on their cash. Nothing is read when the photo is not a receipt, the total is not clear, the currency is one they don&rsquo;t carry, or the number carries cash on two trips at once. Nothing is sent back to them.</li>
          <li><strong>Settle</strong> after the trip (the buttons appear once it has ended; <strong>Settle now</strong> is there for an early close): the leftover came back, or is kept for the person&rsquo;s next trip (recorded either way), or they spent more and were paid the difference.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Payments a person sent from their link are listed under <strong>Needs attention</strong> until you decide. A trip that has ended with cash not settled is listed on the dashboard under <strong>Needs attention</strong>, urgent once a week has passed or when someone is owed money. Reports &rarr; Finance shows all the cash still out, under <strong>Trip cash with guides and representatives</strong>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Documents</h3>
        <p className="text-gray-600">
          <strong>Traveller uploads</strong>: the passport scans and documents travellers sent through the portal. Open each with <strong>View</strong>; the links are short-lived, and the files are deleted automatically after the trip.
        </p>
      </section>

      {/* Portal */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Traveller Portal</h2>
        <p className="text-gray-600 mb-3">
          The portal link opens the customer&apos;s trip page. <Link href="/docs/quote-trip-page" className="text-primary-600 hover:underline">Quote &amp; Trip Page</Link> describes everything on it; here is the paperwork part. After confirming who they are, travellers:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Fill in each traveller&apos;s details and upload passports and other documents</li>
          <li>(The lead traveller) <strong>Invite your co-travellers</strong> with their own private links</li>
          <li>Ask to bring more people, which reaches you as a change request</li>
          <li>Answer the options and upgrades you offer, and ask for others</li>
        </ul>
        <p className="text-gray-600 mt-3">
          A request to add travellers shows on the <strong>Passengers</strong> tab: <strong>Approve</strong> re-prices it per person and adds empty passenger rows; <strong>Reject</strong> declines it.
        </p>
        <p className="text-gray-600 mt-3">
          Once the details are final, <strong>Lock details</strong> (beside <strong>Portal link</strong>) stops changes: travellers still see the portal but can no longer edit their details, upload documents or ask for extras. <strong>Unlock details</strong> opens it again.
        </p>
      </section>

      {/* Confirmations */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Sending the Confirmation</h2>
        <p className="text-gray-600">
          On a B2C or direct booking, <strong>Send Email</strong> and <strong>WhatsApp</strong> in the header send the client their booking confirmation (managers and admins); the email opens as a preview first. Each appears when there is somewhere to send it &mdash; the client&apos;s email, or their WhatsApp number or phone, from the client record or the itinerary. A B2B booking is confirmed to the partner instead.
        </p>
      </section>

      {/* Calendar */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Booking Calendar</h2>
        <p className="text-gray-600">
          <strong>Calendar</strong> in the sidebar (Sell section; every role, viewers included) is the Booking Calendar. It shows your trips by month, by week or as a timeline, with filters, stats and an export. Drag a trip to move its dates, and assign guides and vehicles &mdash; the calendar warns about overlaps.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/bookings" />
    </div>
  )
}
