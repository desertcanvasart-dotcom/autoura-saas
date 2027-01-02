'use client'
import CookieSettingsLink from '@/components/CookieSettingsLink'
import { s, SiteLanguageLinks, useSite } from '@/lib/site/words'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, Mail, MapPin, Phone, Clock, Send, CheckCircle } from 'lucide-react'
import { getFirstTouch } from '@/lib/marketing-attribution'

// What /api/contact can answer, so a visitor reads it in the page's language.
// A reworded answer there must be reworded here.
const SERVER_SAYS = [
  s('Too many requests — please try again in a minute.'),
  s('Please fill in your name, a valid email, and a message.'),
  s('Message could not be delivered — please email us directly.'),
]

export default function ContactPage() {
  const site = useSite('/contact')
  const { w, to } = site
  const [formState, setFormState] = useState<'idle' | 'submitting' | 'success'>('idle')
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    company: '',
    whatsapp: '',
    monthly_bookings: '',
    message: '',
    website_hp: '', // honeypot — humans never see or fill this
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormState('submitting')
    setSubmitError(null)
    try {
      // Attribution captured at submit time: current query (utm_*) + referrer.
      const params = new URLSearchParams(window.location.search)
      const utm: Record<string, string> = {}
      for (const [k, v] of params.entries()) {
        if (k.startsWith('utm_')) utm[k] = v
      }
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          source_page: window.location.pathname + window.location.search,
          referrer: document.referrer || '',
          utm,
          // First-touch (sessionStorage): the campaign that originally
          // brought this visitor, even if they navigated here since.
          first_touch: getFirstTouch() || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        setSubmitError(SERVER_SAYS.includes(data.error) ? w(data.error) : data.error || w('Something went wrong — please email us directly at hello@getautoura.net.'))
        setFormState('idle')
        return
      }
      setFormState('success')
    } catch {
      setSubmitError(w('Network error — please try again or email us directly at hello@getautoura.net.'))
      setFormState('idle')
    }
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link href={to('/')} className="flex items-center gap-2">
              <Image 
                src="/get-autoura-logo.png" 
                alt="Autoura" 
                width={560} 
                height={219}
                className="h-9 w-auto max-w-none"
              />
            </Link>
            <Link 
              href={to('/')}
              className="flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              {w("Back to Home")}
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-16 bg-gradient-to-b from-gray-50 to-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-6">
            {w("Get in Touch")}
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            {w("Have questions about Autoura? We'd love to hear from you. Send us a message and we'll respond as soon as possible.")}
          </p>
        </div>
      </section>

      {/* Contact Section */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-16">
            {/* Contact Info */}
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-8">{w("Contact Information")}</h2>
              
              <div className="space-y-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-[#2d3b2d]/10 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Mail className="w-6 h-6 text-[#2d3b2d]" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-1">{w("Email")}</h3>
                    <p className="text-gray-600">
                      <a href="mailto:hello@getautoura.net" className="hover:text-gray-900 transition-colors">
                        hello@getautoura.net
                      </a>
                    </p>
                    <p className="text-gray-600">
                      <a href="mailto:support@getautoura.net" className="hover:text-gray-900 transition-colors">
                        support@getautoura.net
                      </a>
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-[#2d3b2d]/10 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Phone className="w-6 h-6 text-[#2d3b2d]" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-1">{w("Phone")}</h3>
                    <p className="text-gray-600">
                      <a href="tel:+201080916066" className="hover:text-gray-900 transition-colors">
                        +20 10 8091 6066
                      </a>
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-[#2d3b2d]/10 rounded-xl flex items-center justify-center flex-shrink-0">
                    <MapPin className="w-6 h-6 text-[#2d3b2d]" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-1">{w("Address")}</h3>
                    <address className="not-italic text-gray-600">
                      <span className="block font-medium text-gray-900">Online Era</span>
                      flat 2, floor 5, 36 central st, moqattam, cairo egypt 11572
                    </address>
                    <p className="text-gray-600 mt-1">{w("Serving clients worldwide")}</p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-[#2d3b2d]/10 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Clock className="w-6 h-6 text-[#2d3b2d]" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-1">{w("Response Time")}</h3>
                    <p className="text-gray-600">{w("We typically respond within 24 hours")}</p>
                  </div>
                </div>
              </div>

              {/* Assisted pilot note */}
              <div className="mt-10 p-6 bg-[#2d3b2d] rounded-2xl">
                <h3 className="text-lg font-semibold text-white mb-2">{w("Applying for the assisted pilot?")}</h3>
                <p className="text-gray-300 text-sm">
                  {w("Use the form — tell us about your agency and volume, and we'll schedule a personal walkthrough and set up your workspace with you.")}
                </p>
              </div>
            </div>

            {/* Contact Form */}
            <div>
              {formState === 'success' ? (
                <div className="bg-green-50 rounded-2xl p-8 text-center">
                  <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <CheckCircle className="w-8 h-8 text-green-600" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">{w("Message Sent!")}</h3>
                  <p className="text-gray-600 mb-6">
                    {w("Thank you for reaching out. We'll get back to you within 24 hours.")}
                  </p>
                  <button
                    onClick={() => {
                      setFormState('idle')
                      setFormData({ name: '', email: '', company: '', whatsapp: '', monthly_bookings: '', message: '', website_hp: '' })
                    }}
                    className="text-[#2d3b2d] font-medium hover:underline"
                  >
                    {w("Send another message")}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6 relative">
                  {submitError && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                      {submitError}
                    </div>
                  )}
                  <div>
                    <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-2">
                      {w("Your Name *")}
                    </label>
                    <input
                      type="text"
                      id="name"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2d3b2d] focus:border-transparent transition-colors"
                      placeholder={w("John Doe")}
                    />
                  </div>

                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                      {w("Email Address *")}
                    </label>
                    <input
                      type="email"
                      id="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2d3b2d] focus:border-transparent transition-colors"
                      placeholder={w("john@company.com")}
                    />
                  </div>

                  <div>
                    <label htmlFor="company" className="block text-sm font-medium text-gray-700 mb-2">
                      {w("Company Name")}
                    </label>
                    <input
                      type="text"
                      id="company"
                      value={formData.company}
                      onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2d3b2d] focus:border-transparent transition-colors"
                      placeholder={w("Your Travel Company")}
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-6">
                    <div>
                      <label htmlFor="whatsapp" className="block text-sm font-medium text-gray-700 mb-2">
                        {w("WhatsApp Number")}
                      </label>
                      <input
                        type="tel"
                        id="whatsapp"
                        value={formData.whatsapp}
                        onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2d3b2d] focus:border-transparent transition-colors"
                        placeholder={w("+20 1x xxx xxxx")}
                      />
                    </div>
                    <div>
                      <label htmlFor="monthly_bookings" className="block text-sm font-medium text-gray-700 mb-2">
                        {w("Bookings per Month")}
                      </label>
                      <select
                        id="monthly_bookings"
                        value={formData.monthly_bookings}
                        onChange={(e) => setFormData({ ...formData, monthly_bookings: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2d3b2d] focus:border-transparent transition-colors bg-white"
                      >
                        <option value="">{w("Select…")}</option>
                        <option value="just starting">{w("Just starting")}</option>
                        <option value="1-10">1–10</option>
                        <option value="11-50">11–50</option>
                        <option value="51-200">51–200</option>
                        <option value="200+">200+</option>
                      </select>
                    </div>
                  </div>

                  {/* Honeypot — visually hidden; bots that fill it are dropped */}
                  <div className="absolute -left-[9999px] top-auto" aria-hidden="true">
                    <label htmlFor="website_hp">Website</label>
                    <input
                      type="text"
                      id="website_hp"
                      tabIndex={-1}
                      autoComplete="off"
                      value={formData.website_hp}
                      onChange={(e) => setFormData({ ...formData, website_hp: e.target.value })}
                    />
                  </div>

                  <div>
                    <label htmlFor="message" className="block text-sm font-medium text-gray-700 mb-2">
                      {w("Message *")}
                    </label>
                    <textarea
                      id="message"
                      required
                      rows={5}
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2d3b2d] focus:border-transparent transition-colors resize-none"
                      placeholder={w("Tell us how we can help...")}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={formState === 'submitting'}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 text-base font-medium text-white bg-[#2d3b2d] rounded-xl hover:bg-[#3d4b3d] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {formState === 'submitting' ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        {w("Sending...")}
                      </>
                    ) : (
                      <>
                        <Send className="w-5 h-5" />
                        {w("Send Message")}
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 bg-[#2d3b2d]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <p className="text-gray-400 text-sm">{w('© {year} Autoura by Online Era. All rights reserved.', { year: new Date().getFullYear() })}</p>
            <div className="flex flex-wrap justify-center items-center gap-6">
              <Link href={to('/about')} className="text-gray-400 hover:text-white text-sm transition-colors">
                {w("About")}
              </Link>
              <Link href={to('/pricing')} className="text-gray-400 hover:text-white text-sm transition-colors">
                {w("Pricing")}
              </Link>
              <Link href={to('/privacy')} className="text-gray-400 hover:text-white text-sm transition-colors">
                {w("Privacy")}
              </Link>
              <CookieSettingsLink label={w('Cookie settings')} className="text-gray-400 hover:text-white text-sm transition-colors" />
              <Link href={to('/terms')} className="text-gray-400 hover:text-white text-sm transition-colors">
                {w("Terms")}
              </Link>
              <Link href={to('/supplier-login')} className="text-gray-400 hover:text-white text-sm transition-colors">{w("Supplier sign-in")}</Link>
              <SiteLanguageLinks site={site} className="text-gray-400 hover:text-white text-sm transition-colors" />
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}