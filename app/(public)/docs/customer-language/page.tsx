import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '../layout'
import { DocPager } from '../pager'
import { docMetadata } from '../seo'

export const metadata = docMetadata('/docs/customer-language')

export default function CustomerLanguageDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/docs" className="hover:text-primary-600 transition-colors">Docs</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Customer Language</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Customer Language</h1>
      <p className="text-gray-600 mb-4">
        A customer quote can go out in the language your customer reads. The PDF, the{' '}
        <Link href="/docs/quote-trip-page" className="text-primary-600 hover:underline">quote page</Link>, the trip page after
        they book, and the email or WhatsApp you send with it are all in that language. You read and approve every sentence
        before anything goes out, so nothing reaches a customer that nobody has checked.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Languages</h2>
        <p className="text-gray-600 mb-3">
          English, Spanish, French, German, Italian, Japanese, Portuguese (Brazil), Dutch, Russian, Chinese (simplified) and
          Korean. The words Autoura prints itself (&ldquo;Price per person&rdquo;, &ldquo;What&rsquo;s included&rdquo;, the
          deposit and validity lines) are written once for each language. Your trip&rsquo;s own text, such as the trip name,
          the story, the notes and the price lines, is translated for each quote.
        </p>
        <p className="text-gray-600 mb-3">
          Dates and prices are written the way the language writes them: &ldquo;15 de enero&rdquo; and &ldquo;1.250,00 US$&rdquo;
          in Spanish, &ldquo;2027年1月15日&rdquo; in Chinese.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Putting a Quote in Another Language</h2>
        <p className="text-gray-600 mb-3">
          On a customer quote, the <strong>Customer language</strong> card shows the language the customer reads the quote in.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Choose the language. If the client&rsquo;s saved language is another one, the card says so: click <strong>Use it</strong>. Choosing a language also saves it on the client</li>
          <li>Click <strong>Translate</strong>. AI drafts every sentence the customer will read</li>
          <li>Read each sentence next to its English. Change any of them if you like, then click <strong>Approve</strong>, or <strong>Approve all</strong> for the ones as shown</li>
          <li>When every sentence is approved, the card says <strong>Ready</strong>, and the quote goes out in that language</li>
        </ol>
        <div className="max-w-[360px] mx-auto"><DocScreenshot src="/docs/customer-language/card.webp" alt="The Customer language card on a quote: each sentence in English with its Spanish below, three approved and four to check" /></div>
        <p className="text-gray-600 mb-3">
          Until every sentence is approved, the quote cannot be sent in the language. A sentence is translated once for your
          company: the next quote that uses the same sentence finds it approved already, so you only check what is new.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">The Check</h2>
        <p className="text-gray-600 mb-3">
          Every translation is compared with its English before you see it. It must keep the same numbers, the same prices and
          currencies, and the same months and weekdays. A translation that changes one of them is asked for again; if it still
          fails, it is marked <strong>Check failed</strong> and says what differs. When you edit a sentence yourself, the same
          check runs before it can be approved.
        </p>
        <Tip>
          The check guards the facts, not the style. Read each sentence as your customer would.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">What the Customer Gets</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>The quote PDF</strong>, with fonts that print each language, Chinese and Korean included</li>
          <li><strong>The quote page</strong>, with a switch to read it in English</li>
          <li><strong>The trip page</strong> after they book: the days, the team, documents and messages</li>
          <li><strong>The email or WhatsApp</strong> you send the quote with, and the standard follow-ups</li>
        </ul>
        <DocScreenshot src="/docs/customer-language/quote-page.webp" alt="The quote page in Spanish, with Read in English at the top" />
        <p className="text-gray-600 mb-3">
          If you change the quote or the trip after approving, or approve or take down the trip page story, the changed sentences are new and need approving again. Approving a list that changed meanwhile tells you how many sentences are no longer on the quote and shows the current ones. Until
          then the customer sees English, never an old translation.
        </p>
        <p className="text-gray-600 mb-3">
          If you show <Link href="/docs/quote-trip-page" className="text-primary-600 hover:underline">hotel categories until the deposit</Link>, you approve the sentences with the categories. Once the deposit is paid, the sentences that now name the hotels are new and need approving again.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Editing the Message</h2>
        <p className="text-gray-600 mb-3">
          In the <strong>Send</strong> dialog, <strong>The message</strong> shows what the customer will get, in their language.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Email:</strong> change the subject and the opening (the greeting and first paragraph). The price summary, the button to the quote and the closing stay as the quote says</li>
          <li><strong>WhatsApp:</strong> change the whole text. <strong>{'{link}'}</strong> marks where the link to the quote goes. If you delete it, the link is added at the end</li>
          <li><strong>Back to the standard wording</strong> undoes your changes</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Copilot Replies</h2>
        <p className="text-gray-600 mb-3">
          When a client&rsquo;s latest quote or their client card is in another language,{' '}
          <Link href="/docs/copilot" className="text-primary-600 hover:underline">Copilot</Link> drafts its replies in that
          language, even when they write to you in English. It changes language only if they ask, or write in a third one.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Good to Know</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Customer quotes only. Partner (B2B) quotes and rate sheets stay in English</li>
          <li>Invoices, receipts, contracts, itineraries and trip plans can be in Spanish, French or Japanese; in any other language they are in English</li>
          <li>The words Autoura prints itself were drafted with AI and are being read by native speakers. If a word reads oddly in your customers&rsquo; language, tell us</li>
        </ul>
      </section>

      <DocPager href="/docs/customer-language" />
    </div>
  )
}
