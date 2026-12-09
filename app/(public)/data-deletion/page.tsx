import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft } from 'lucide-react'

// The data deletion instructions page Meta asks every app for (App settings ›
// Basic › Data deletion instructions URL). Linked from the Privacy Policy.

const CONTACT = 'hello@getautoura.net'

export default function DataDeletionPage() {
  return (
    <div className="min-h-screen bg-white">
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link href="/" className="flex items-center gap-2">
              <Image src="/get-autoura-logo.png" alt="Autoura" width={560} height={219} className="h-9 w-auto max-w-none" />
            </Link>
            <Link href="/" className="flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors">
              <ArrowLeft className="w-4 h-4" />
              Back to Home
            </Link>
          </div>
        </div>
      </nav>

      <section className="pt-32 pb-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">Data Deletion</h1>
          <p className="text-gray-500 mb-12">Last updated: December 9, 2026</p>

          <div className="max-w-none">
            <section className="mb-10">
              <p className="text-gray-600 mb-4">
                Autoura is software for travel agencies, operated by Online Era. This page explains how to have your data
                deleted from Autoura, including data we receive from Facebook and WhatsApp. It adds to our{' '}
                <Link href="/privacy" className="text-primary-600 hover:underline">Privacy Policy</Link>.
              </p>
            </section>

            <section className="mb-10">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">1. How to ask</h2>
              <p className="text-gray-600 mb-4">
                Email <a href={`mailto:${CONTACT}?subject=Delete%20my%20data`} className="text-primary-600 hover:underline">{CONTACT}</a>{' '}
                with the subject &ldquo;Delete my data&rdquo;. Tell us:
              </p>
              <ul className="list-disc list-inside text-gray-600 space-y-2">
                <li>Your name, and the email address or WhatsApp number we know you by</li>
                <li>The travel agency you use Autoura with, or that you were in contact with</li>
                <li>Whether you want everything deleted, or only some of it</li>
              </ul>
              <p className="text-gray-600 mt-4">
                We may ask you to confirm the request from that email address or number, so that nobody else can delete your
                data. We reply within 30 days to tell you what was deleted.
              </p>
            </section>

            <section className="mb-10">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">2. If you have an Autoura account</h2>
              <ul className="list-disc list-inside text-gray-600 space-y-2">
                <li>
                  <strong>A team member:</strong> your agency&rsquo;s owner or admin can remove you in Settings › Team &amp; roles. Ask us as
                  above to delete your personal details as well.
                </li>
                <li>
                  <strong>An agency closing its account:</strong> the owner asks us as above. We delete the agency&rsquo;s data:
                  clients, conversations, quotes, bookings, documents and settings.
                </li>
              </ul>
            </section>

            <section className="mb-10">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">3. Data from Facebook and WhatsApp</h2>
              <p className="text-gray-600 mb-4">
                An agency may connect its WhatsApp Business account to Autoura through Facebook. We then keep the
                agency&rsquo;s WhatsApp numbers and templates, and the messages sent and received through them, so the agency can
                answer its travellers.
              </p>
              <p className="text-gray-600 mb-4">To disconnect and have this data deleted:</p>
              <ol className="list-decimal list-inside text-gray-600 space-y-2">
                <li>
                  On Facebook, go to Settings &amp; privacy › Settings › Business integrations (or Apps and websites), find{' '}
                  <strong>Autoura Connect</strong> and remove it. Autoura can then no longer send or receive WhatsApp messages
                  for you.
                </li>
                <li>Email us as above to delete the WhatsApp data we already hold.</li>
              </ol>
              <p className="text-gray-600 mt-4">
                Meta keeps its own copy of WhatsApp messages under its own policies; we cannot delete that copy.
              </p>
            </section>

            <section className="mb-10">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">4. If you are a traveller</h2>
              <p className="text-gray-600 mb-4">
                Your messages, trip details and documents belong to the travel agency you contacted; Autoura keeps them on the
                agency&rsquo;s behalf. You can ask that agency directly to delete them, or ask us as above and we will pass the
                request to the agency and make sure it is carried out.
              </p>
            </section>

            <section className="mb-10">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">5. What we may keep</h2>
              <p className="text-gray-600">
                Some records must be kept by law, such as invoices and payment records. We keep only what the law requires, for
                as long as it requires, and delete the rest. Copies in our backups are removed as those backups expire.
              </p>
            </section>

            <section className="mb-10">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">6. Contact</h2>
              <div className="bg-gray-50 rounded-xl p-6">
                <p className="text-gray-700">
                  <strong>Company:</strong> Online Era<br />
                  <strong>Email:</strong> {CONTACT}<br />
                  <strong>Address:</strong> flat 2, floor 5, 36 central st, moqattam, cairo egypt 11572
                </p>
              </div>
            </section>
          </div>
        </div>
      </section>

      <footer className="py-8 bg-[#2d3b2d]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <p className="text-gray-400 text-sm">© {new Date().getFullYear()} Autoura by Online Era. All rights reserved.</p>
            <div className="flex flex-wrap justify-center items-center gap-6">
              <Link href="/privacy" className="text-gray-400 hover:text-white text-sm transition-colors">Privacy</Link>
              <Link href="/terms" className="text-gray-400 hover:text-white text-sm transition-colors">Terms</Link>
              <Link href="/contact" className="text-gray-400 hover:text-white text-sm transition-colors">Contact</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
