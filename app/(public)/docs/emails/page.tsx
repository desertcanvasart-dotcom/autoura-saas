import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/emails')

const th = 'text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200'
const td = 'px-4 py-2.5 align-top'

export default function EmailsDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Emails You Send</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Emails You Send</h1>
      <p className="text-gray-600 mb-4">
        This page lists every email Autoura sends for you: to customers, to partners and to suppliers. For each one it says where you send it from, which mailbox it leaves from, and whether you see it first.
      </p>
      <p className="text-gray-600 mb-4">
        The short answer: almost every email opens first as a <strong>preview</strong>, exactly as it will arrive. You press <strong>Send</strong>, or <strong>Back</strong> to change something. Looking at a preview sends nothing and changes nothing.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Two Mailboxes</h2>
        <p className="text-gray-600 mb-3">An email leaves from one of two places:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Your own Gmail</strong> &mdash; the mailbox you connected in <strong>Settings &rsaquo; Account &rsaquo; Email &amp; signature</strong>. What you write in the Inbox, and supplier documents, go from here. They sit in your Gmail&apos;s Sent folder like any other email.</li>
          <li><strong>Autoura&apos;s sender</strong> &mdash; for quotes, plans, booking emails, reminders and supplier requests. The email carries your company&apos;s name. It comes from Autoura&apos;s address until an admin adds your own domain under <strong>Sending domain</strong>, on the same settings page; once the domain is verified, these emails come from your own address.</li>
        </ul>
        <p className="text-gray-600">
          When the customer or supplier presses <strong>Reply</strong> on an email from Autoura&apos;s sender, the answer goes to your company&apos;s contact email (<strong>Settings &rsaquo; Company &amp; brand &rsaquo; Company</strong>), not to Autoura. Rate requests are the one difference: their answers go to a connected Gmail, so Autoura can read them and match them to the request.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Every Email, in One Table</h2>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border border-gray-200 rounded-lg">
            <thead className="bg-gray-50">
              <tr><th className={th}>Email</th><th className={th}>Who gets it</th><th className={th}>Where you send it</th><th className={th}>Leaves from</th><th className={th}>Preview first</th></tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Quote</td>
                <td className={td}>Client</td>
                <td className={td}>The quote&apos;s send window (<strong>Preview email</strong>), or <strong>Send via Email</strong> on an itinerary that has a client quote</td>
                <td className={td}>Autoura&apos;s sender</td>
                <td className={td}>Yes</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Partner rate sheet</td>
                <td className={td}>Partner</td>
                <td className={td}><strong>Send Email</strong> on a B2B quote</td>
                <td className={td}>Autoura&apos;s sender</td>
                <td className={td}>Yes</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Trip plan</td>
                <td className={td}>Client</td>
                <td className={td}><strong>Send plan</strong>, then <strong>Preview</strong></td>
                <td className={td}>Autoura&apos;s sender</td>
                <td className={td}>Yes</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Itinerary PDF</td>
                <td className={td}>Client</td>
                <td className={td}><strong>Send via Email</strong> on an itinerary with no client quote</td>
                <td className={td}>Autoura&apos;s sender</td>
                <td className={td}>Yes</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Booking confirmation</td>
                <td className={td}>Client</td>
                <td className={td}><strong>Send Email</strong> at the top of a booking</td>
                <td className={td}>Autoura&apos;s address, with your company&apos;s name</td>
                <td className={td}>Yes</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Day details</td>
                <td className={td}>Client</td>
                <td className={td}><strong>By email</strong> on a booking day</td>
                <td className={td}>Autoura&apos;s sender</td>
                <td className={td}>Yes</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Payment reminder</td>
                <td className={td}>Client</td>
                <td className={td}><strong>Payment Reminders</strong>, one or several at once</td>
                <td className={td}>Autoura&apos;s sender</td>
                <td className={td}>Yes</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Automatic payment reminder</td>
                <td className={td}>Client</td>
                <td className={td}>Sent by Autoura on its own (see below)</td>
                <td className={td}>Autoura&apos;s sender</td>
                <td className={td}>No</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Review request</td>
                <td className={td}>Client</td>
                <td className={td}><strong>Ask for a review</strong> on a booking</td>
                <td className={td}>Autoura&apos;s address, with your company&apos;s name</td>
                <td className={td}>You read and change the text first</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Service request, reminder or &ldquo;no longer needed&rdquo;</td>
                <td className={td}>Supplier</td>
                <td className={td}><strong>Email it</strong> or <strong>Remind by email</strong> on a booking&apos;s service line</td>
                <td className={td}>Autoura&apos;s sender</td>
                <td className={td}>Yes</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Rooming list</td>
                <td className={td}>Hotel</td>
                <td className={td}><strong>Email it</strong> under <strong>Rooming lists</strong> on a booking</td>
                <td className={td}>Autoura&apos;s sender</td>
                <td className={td}>Yes</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Voucher, service order or guide assignment</td>
                <td className={td}>Supplier</td>
                <td className={td}><strong>Email</strong> on the document</td>
                <td className={td}>Your own Gmail</td>
                <td className={td}>Yes</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Rate request</td>
                <td className={td}>Hotel, cruise, transport company or guide</td>
                <td className={td}><strong>Rate requests</strong> on a task</td>
                <td className={td}>Autoura&apos;s sender; answers go to your Gmail</td>
                <td className={td}>The first request: you see its text in the form. A reminder: yes</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>New email, reply, forward</td>
                <td className={td}>Anyone</td>
                <td className={td}>The Inbox (<strong>Preview</strong> beside <strong>Send</strong>)</td>
                <td className={td}>Your own Gmail</td>
                <td className={td}>Yes</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Saved template</td>
                <td className={td}>Anyone</td>
                <td className={td}><Link href="/docs/message-templates" className="text-primary-600 hover:underline">Message Templates</Link></td>
                <td className={td}>Your own Gmail</td>
                <td className={td}>You see the filled-in text first</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>An AI agent&apos;s email</td>
                <td className={td}>Client, partner or supplier</td>
                <td className={td}><strong>See the email and send</strong> in <Link href="/docs/ai-team" className="text-primary-600 hover:underline">Approvals</Link></td>
                <td className={td}>Autoura&apos;s sender</td>
                <td className={td}>Yes</td>
              </tr>
              <tr>
                <td className={`${td} font-medium`}>Group day tour answer</td>
                <td className={td}>Customer</td>
                <td className={td}>Sent on its own, when switched on (see below)</td>
                <td className={td}>The Gmail the question came into</td>
                <td className={td}>No</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600 mb-3">
          With several payment reminders, every email is listed. Pick a customer to read theirs, then press <strong>Send</strong> for all of them. In Approvals, two or more rate requests for one task can be read and sent together with <strong>See all and send</strong>.
        </p>
        <p className="text-gray-600">
          A quote or plan preview shows a sample page link. The real link is made when you send. Links in a preview do not open.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">What Goes Without a Preview</h2>
        <p className="text-gray-600 mb-3">Three kinds of email go out with no window to press Send in:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Automatic payment reminders.</strong> A job runs every day. An unpaid invoice gets its first reminder a week before it is due, then at most one a week. Nobody is there to press Send, so there is no preview. To stop them for one invoice, pause it on <strong>Payment Reminders</strong>.</li>
          <li><strong>Review requests.</strong> <strong>Ask for a review</strong> shows the message itself, and you can change the subject and the words. It is plain text with your review link, so there is nothing more to preview. A customer is asked once.</li>
          <li><strong>The group day tour answer.</strong> An admin can switch on <strong>Answer group day tour requests automatically</strong> in <strong>Settings &rsaquo; AI &amp; content &rsaquo; Copilot settings</strong>. Copilot then answers a customer who asks to join a group day tour, at once, in their language, and points them to your group tours website. It answers in the same email thread (or on WhatsApp), once per conversation, stays quiet if your team wrote in the last two hours, and tells your team each time. See <Link href="/docs/copilot" className="text-primary-600 hover:underline">AI Copilot</Link>.</li>
        </ul>
        <p className="text-gray-600">
          An AI agent never sends on its own. Its emails wait in Approvals, and open as a preview when you approve them.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Quote Email in Your Company&apos;s Look</h2>
        <p className="text-gray-600 mb-3">
          The client quote email and the partner rate sheet wear the same look as your <Link href="/docs/quote-trip-page" className="text-primary-600 hover:underline">quote page</Link>. You set it once, in <strong>Settings &rsaquo; Company &amp; brand &rsaquo; Customer pages</strong>:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Logo</strong> &mdash; the logo of your customer pages. Gmail does not show SVG pictures, so when that logo is an SVG, the email uses the logo uploaded under <strong>Branding</strong> in <strong>Settings &rsaquo; Company &amp; brand &rsaquo; Company</strong> instead. Upload a PNG there</li>
          <li><strong>Colours</strong>, and a serif or plain typeface, with round or square corners</li>
          <li><strong>Cover photo</strong> &mdash; the trip&apos;s own photo, else your company&apos;s. A photo that cannot be cut to the email&apos;s size is left out</li>
          <li><strong>Licence line</strong> &mdash; the short note at the foot of your customer pages, with your contact details</li>
        </ul>
        <p className="text-gray-600 mb-3">
          A client quote email has one button, <strong>View your quote</strong>, which opens the quote page. The trip details and the price sit in rows below it. If you chose to send the PDF too, the email says it is attached.
        </p>
        <p className="text-gray-600">
          Other emails &mdash; payment reminders, booking confirmations, supplier requests &mdash; are simpler. Payment reminders carry your logo, colour and contact details from <strong>Settings &rsaquo; Company &amp; brand &rsaquo; Company</strong>. The others carry your company&apos;s name.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Client Quote or Partner Rate Sheet</h2>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border border-gray-200 rounded-lg">
            <thead className="bg-gray-50">
              <tr><th className={th}></th><th className={th}>Client quote</th><th className={th}>Partner rate sheet</th></tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Subject</td>
                <td className={td}>Your own subject, or the standard one with the quote number</td>
                <td className={td}>&ldquo;Partner rate sheet&rdquo;, the quote number and the trip</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>What it shows</td>
                <td className={td}>The trip, the price and the <strong>View your quote</strong> button</td>
                <td className={td}>The trip, and one rate table: group size, price per person, total</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>What you choose</td>
                <td className={td}>The page, the PDF or both; your own opening words; the customer&apos;s language</td>
                <td className={td}>The PDF is always attached</td>
              </tr>
              <tr>
                <td className={`${td} font-medium`}>Who can send it</td>
                <td className={td}>Anyone on the team except viewers</td>
                <td className={td}>Managers and admins</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600">
          A rate sheet shows up to six group sizes. With more, it shows the first five and the largest, and says the rest are in the PDF. The PDF and the WhatsApp message use the same name, &ldquo;Partner rate sheet&rdquo;. See <Link href="/docs/b2b-quotes" className="text-primary-600 hover:underline">B2B Quotes</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Replies and Copies</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Reply-To</strong> &mdash; emails from Autoura&apos;s sender carry your company&apos;s contact email as the reply address. Rate requests carry a connected Gmail instead, so the answers come back into Autoura.</li>
          <li><strong>Blind copy</strong> &mdash; <strong>Send via Email</strong> on an itinerary sends a hidden copy to your company&apos;s contact email, whether it sends the quote email or the PDF alone. Other emails do not.</li>
          <li><strong>Bounced addresses</strong> &mdash; an address that bounced or was reported as spam before is not mailed again. You are told to check it on the client or supplier.</li>
        </ul>
        <Tip>
          Set your company&apos;s contact email before you send anything. It is where customers&apos; answers land when they reply to a quote, a reminder or a confirmation.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/emails" />
    </div>
  )
}
