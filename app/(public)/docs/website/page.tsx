import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/website')

export default function WebsiteDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Your Website</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Your Website</h1>
      <p className="text-gray-600 mb-3">
        Show your tours on the website you already have, or use a complete website built from them. The days, inclusions and prices come from Autoura, so you do not type them twice. Open it with <strong>Settings › Publish</strong> (in the Company &amp; brand group).
      </p>
      <DocScreenshot src="/docs/website/overview.webp" alt="The Website page: the site, its address and the tour pages in each language" />

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Before You Start</h2>
        <p className="text-gray-600 mb-3">
          We set up the website with you. Until then the page says that it is not switched on for your company: <Link href="/contact" className="text-primary-600 hover:underline">contact us</Link> and we will create it. Your own domain and Google reviews may also need switching on.
        </p>
        <p className="text-gray-600 mb-3">
          You can then use it in two ways, or both:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>On your own website</strong> &mdash; paste a short code, and your tours and an enquiry form appear there</li>
          <li><strong>As a complete website</strong> &mdash; with a home page, tours, destinations, About and Contact, on your own domain</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Adding a Tour</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-4">
          <li>Under <strong>Tour pages</strong>, choose <strong>Add a page for a tour…</strong> and click <strong>Add</strong></li>
          <li>Open the tour and choose a language</li>
          <li>Check the <strong>Public price</strong> and publish it</li>
          <li>Add the details you like: meeting point, guide languages and questions with answers. For a day tour, also its length and stops</li>
          <li>Click <strong>Publish this page</strong></li>
        </ol>
        <p className="text-gray-600 mb-3">
          A page needs the tour&apos;s days, at least one thing that is included, and an approved price. Everything else is optional, but text makes a page much better.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">The Price</h3>
        <p className="text-gray-600 mb-3">
          The price is per person, for each group size, and is the same for every nationality. Autoura works it out from your rates and margin. It needs the smallest and largest group the tour takes, which you set on its variations in the <Link href="/docs/tour-programs" className="text-primary-600 hover:underline">Tour Manager</Link>. Each guide language has its own price, so a Spanish-speaking guide can cost more.
        </p>
        <p className="text-gray-600 mb-3">
          When your rates change, the website <strong>keeps the price you approved</strong> and tells you that there is a new one. It changes only when you publish it. Seasonal premiums are not added to these prices.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">The Text</h3>
        <p className="text-gray-600 mb-3">
          For the overview, the highlights, each day and the search title, click <strong>Draft with AI</strong>, or write your own. Then <strong>Save and check</strong>, and <strong>Approve and publish this text</strong>.
        </p>
        <p className="text-gray-600 mb-3">
          The check stops text that states numbers, prices, dates or promises. Those always come from your records, so the text cannot contradict them. Claims such as &ldquo;the best&rdquo; are pointed out for you to decide.
        </p>
        <p className="text-gray-600 mb-3">
          If you later change the days or sights of a tour, the text that no longer fits is hidden until you approve a new one. Managers get an alert.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">Photos</h3>
        <p className="text-gray-600 mb-3">
          Tour photos are web addresses in the tours spreadsheet (<strong>image_url</strong> and <strong>gallery_urls</strong>). <Link href="/docs/importing-tours" className="text-primary-600 hover:underline">Importing Tours</Link> explains how that spreadsheet works. Without photos the page shows a drawing or a colour.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">On the Website You Already Have</h2>
        <p className="text-gray-600 mb-3">
          Click <strong>On your own website</strong>:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-4">
          <li>List the addresses of your websites and click <strong>Save and make my code</strong></li>
          <li>Paste <strong>the loader</strong> once on each page</li>
          <li>Paste <strong>Your tours</strong>, <strong>Enquiry form</strong>, or the block of a single tour where you want it</li>
        </ol>
        <p className="text-gray-600 mb-3">
          Only published tours appear. <strong>New key</strong> stops the old code from working, so use it only when you need to.
        </p>
        <p className="text-gray-600 mb-3">
          For your web developer there is also a <strong>data feed</strong> of your published tours, your peak dates, the tours <Link href="/docs/sales-coupons" className="text-primary-600 hover:underline">on sale</Link> now, and a check of a customer&apos;s coupon code. The developer examples are on the same page. If you want to keep your own enquiry form, we can connect it to Autoura for you.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">As a Complete Website</h2>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">The Look</h3>
        <p className="text-gray-600 mb-3">
          <strong>Look and feel</strong> has three themes:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Modern</strong> &mdash; photo-led, with key facts and a price for each group size. It is the only theme that shows your team, questions and answers, opening hours and the route map</li>
          <li><strong>Private journeys</strong> &mdash; quiet and editorial, for tailor-made trips</li>
          <li><strong>Transparent value</strong> &mdash; clear prices first</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Choose one of the colour sets or your own colours, and a pair of fonts. Autoura refuses colours that are hard to read.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">Languages</h3>
        <p className="text-gray-600 mb-3">
          <strong>Languages</strong> adds up to seven more beside English. AI writes and translates in English, French and Spanish. In other languages the page shows facts and prices, and you add the text. Each language is published separately. Arabic and other right-to-left languages are not available.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">The Address, and Going Public</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-4">
          <li>Click <strong>Your website&apos;s address</strong></li>
          <li>Choose <strong>Connect your own domain</strong> and add the records shown at your domain provider, then click <strong>Check now</strong>. If a free address is offered, you can take that instead</li>
          <li>Click <strong>Make the website public</strong></li>
        </ol>
        <p className="text-gray-600 mb-3">
          Before it goes public, the website needs your registered company name, booking terms, privacy page, licence number, address and WhatsApp number. The page tells you what is missing.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">What Happens With an Enquiry</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li>The person becomes a lead in <Link href="/docs/concierge-leads" className="text-primary-600 hover:underline">Leads</Link> and a card on the <Link href="/docs/sales-board" className="text-primary-600 hover:underline">Sales board</Link></li>
          <li>Your whole team gets an alert, also on their phones if they switched that on</li>
          <li><strong>Quote this tour</strong> on the card opens the Quote Builder with the customer, dates, travellers (children with their ages, when given) and the days of the tour filled in</li>
        </ul>
        <Tip>
          An enquiry sent with the form does not arrive as an email. Watch the alerts and the Sales board, and answer from there.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Good to Know</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li>Visitors send an enquiry. They cannot book, pay or see live availability</li>
          <li>There is no blog. A website built by Autoura does not show sale prices yet: <Link href="/docs/sales-coupons" className="text-primary-600 hover:underline">sales and coupons</Link> go on the customer&apos;s quote</li>
          <li><strong>Google reviews</strong> shows your rating and up to five reviews, chosen by Google and not edited</li>
          <li><strong>Download the whole website</strong> gives you a copy as a zip file</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Who Can Do What</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li>Members can draft and edit texts</li>
          <li>Managers and admins approve texts and prices, publish pages, and change the look and the address</li>
          <li>Viewers do not have this page</li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/website" />
    </div>
  )
}
