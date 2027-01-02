'use client'
import CookieSettingsLink from '@/components/CookieSettingsLink'
import { s, SiteLanguageLinks, useSite } from '@/lib/site/words'
import { TECH_PROVIDER, TECH_PROVIDER_MEANS } from '@/lib/meta-tech-provider'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { 
  MessageSquare, 
  MessagesSquare,
  Mail, 
  Check, 
  ArrowRight, 
  Sparkles,
  Globe,
  Clock,
  Zap,
  Shield,
  Menu,
  X as XIcon,
  Bot,
  Webhook as WebhookIcon,
  HardDrive as HardDriveIcon
} from 'lucide-react'

// Animation hook for scroll reveal
function useScrollReveal() {
  const ref = useRef<HTMLDivElement>(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true)
        }
      },
      { threshold: 0.1, rootMargin: '50px' }
    )

    if (ref.current) {
      observer.observe(ref.current)
    }

    return () => observer.disconnect()
  }, [])

  return { ref, isVisible }
}

// Animated section wrapper
function AnimatedSection({ 
  children, 
  className = '', 
  delay = 0 
}: { 
  children: React.ReactNode
  className?: string
  delay?: number 
}) {
  const { ref, isVisible } = useScrollReveal()

  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ease-out ${className}`}
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateY(0)' : 'translateY(40px)',
        transitionDelay: `${delay}ms`
      }}
    >
      {children}
    </div>
  )
}

// Active integrations
const activeIntegrations = [
  {
    name: "WhatsApp Business API",
    description: s("Receive and answer client WhatsApp conversations in Autoura. Your agency uses its own WhatsApp number, and our team helps you connect it. AI extracts client details, dates, and preferences from the messages you choose to parse."),
    icon: MessageSquare,
    color: "from-green-500 to-green-600",
    bgColor: "bg-green-50",
    borderColor: "border-green-200",
    status: s("Live"),
    // Shown with the Tech Provider wording (lib/meta-tech-provider), in the page's language.
    techProvider: true,
    features: [
      s("Receive messages in unified inbox"),
      s("Voice notes, photos and files in the chat; voice notes transcribed automatically"),
      s("Record and send voice notes from the inbox"),
      s("Send photos, PDFs and documents; download what clients send"),
      s("Polish rough notes into a ready-to-send reply"),
      s("Block unwanted numbers per company"),
      s("AI-powered conversation parsing"),
      s("Send quotes and invoices on WhatsApp"),
      s("Receipt photos from guides read into their trip cash"),
      s("Approved templates after 24 hours, and STOP requests respected"),
      s("Quote and booking started from the chat"),
      s("Team assignment and notifications"),
      s("Full conversation history per client")
    ]
  },
  {
    name: "Gmail",
    description: s("Connect your own Gmail to read and answer client email in the Autoura inbox, with your signatures and templates. Quotes are emailed from Autoura's own sending service in your company's look, with a link to the quote page and/or the PDF, so they go out even without a connected mailbox."),
    icon: Mail,
    color: "from-red-500 to-red-600",
    bgColor: "bg-red-50",
    borderColor: "border-red-200",
    status: s("Live"),
    features: [
      s("Read and reply to client email in the inbox"),
      s("Your own email signatures"),
      s("Custom email templates"),
      s("Quotes emailed in your own look, with the page link and/or the PDF"),
      s("Conversation history per client")
    ]
  },
  {
    name: s("Website chat"),
    description: s("An AI concierge on your website answers visitors at any hour. As soon as a visitor leaves an email address or a phone number, the chat opens in your Autoura inbox, and your team can answer in the same chat. If the visitor has left, the answer goes by email or WhatsApp."),
    icon: MessagesSquare,
    color: "from-sky-600 to-sky-700",
    bgColor: "bg-sky-50",
    borderColor: "border-sky-200",
    status: s("On request"),
    features: [
      s("The whole chat in the inbox, with email and WhatsApp"),
      s("The AI stops when a person answers, until you hand the chat back"),
      s("The visitor becomes a client and a request on the sales board"),
      s("A bell when a visitor asks for a person")
    ]
  },
  {
    name: s("Your own AI agent"),
    description: s("Give your own AI agent a seat in your company. It works through the Autoura API with a token carrying only the permissions you choose: it reads leads, quotes, bookings and messages, and can add leads and notes, draft replies and quotes, move bookings on and record payments. It can also run inside Autoura on its seat's tasks: rate requests to suppliers, trip checks, enquiry follow-ups and past clients. A person approves every message before it is sent, and every call is logged."),
    icon: Bot,
    color: "from-[#647C47] to-[#4f6338]",
    bgColor: "bg-lime-50",
    borderColor: "border-lime-200",
    status: s("On request"),
    features: [
      s("Two agents per company, free, outside your user seats"),
      s("Ready-made permission sets: Customer Experience, Tour Operations, Finance (read)"),
      s("Reply drafts wait in Copilot, and anything it wants to send waits in Approvals, marked with the agent's name"),
      s("Never sends a message, never deletes anything"),
      s("Retries are safe: nothing happens twice"),
      s("Every call logged in the agent's Activity")
    ]
  },
  {
    name: "Webhooks",
    description: s("Tell your own systems the moment something happens in Autoura: a new lead, a quote sent or accepted, a booking confirmed, a payment recorded, a message in or out, a supplier's answer. Each event is a signed message to your address within seconds."),
    icon: WebhookIcon,
    color: "from-stone-600 to-stone-800",
    bgColor: "bg-stone-100",
    borderColor: "border-stone-300",
    status: s("Live"),
    features: [
      s("Leads, quotes, bookings, payments, messages, suppliers and expenses"),
      s("Signed, so your system knows it came from Autoura"),
      s("Failed deliveries retried for about two days"),
      s("Test, pause, resend and rotate the secret yourself")
    ]
  },
  {
    name: "Google Drive",
    description: s("Save a trip's cost sheet to your company's Google Drive, with its formulas, and see when the saved sheet is out of date. The sheets show your net costs, so share the folder with care. Autoura can only see the files it made."),
    icon: HardDriveIcon,
    color: "from-yellow-500 to-amber-600",
    bgColor: "bg-amber-50",
    borderColor: "border-amber-200",
    status: s("On request"),
    features: [
      s("A folder per trip, under the year it starts; each save adds a new dated sheet"),
      s("An admin connects it once for the company"),
      s("Autoura sees only the files it saved"),
      s("Told when the trip changed after the sheet was saved")
    ]
  }
]

// Coming soon integrations
const comingSoonIntegrations = [
  {
    name: "LINE",
    description: s("Popular messaging app in Japan and Southeast Asia. Connect with clients who prefer LINE over WhatsApp."),
    icon: MessageSquare,
    region: s("Japan, Thailand, Taiwan"),
    eta: s("Planned")
  },
  {
    name: "WeChat",
    description: s("Essential for Chinese market. Receive inquiries and send quotes directly through WeChat."),
    icon: MessageSquare,
    region: s("China"),
    eta: s("Planned")
  },
  {
    name: "Stripe",
    description: s("Accept credit card payments online. Clients can pay deposits and balances directly from their quote."),
    icon: Zap,
    region: s("Global"),
    eta: s("Planned")
  },
  {
    name: "QuickBooks",
    description: s("Sync invoices and payments automatically with your accounting software."),
    icon: Shield,
    region: s("Global"),
    eta: s("Q1 2027")
  },
  {
    name: "Xero",
    description: s("Sync invoices and payments automatically with your accounting software."),
    icon: Shield,
    region: s("Global"),
    eta: s("Q1 2027")
  },
  {
    name: "Google Calendar",
    description: s("Sync tour schedules, guide assignments, and client appointments to your calendar."),
    icon: Clock,
    region: s("Global"),
    eta: s("Planned")
  },
  {
    name: "Booking.com / Expedia",
    description: s("Receive OTA bookings directly in Autoura and manage them alongside direct clients."),
    icon: Globe,
    region: s("Global"),
    eta: "2027"
  }
]

export default function IntegrationsPage() {
  const site = useSite('/integrations')
  const { w, to } = site
  const [isLoaded, setIsLoaded] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    setIsLoaded(true)
  }, [])

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Decorative background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-[#647C47]/5 rounded-full blur-3xl" />
        <div className="absolute top-1/3 -left-20 w-72 h-72 bg-green-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-red-500/5 rounded-full blur-3xl" />
      </div>

      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-stone-200/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex items-center justify-between">
            <Link href={to('/')} className="flex items-center gap-2">
            <img 
               src="/get-autoura-icon.png"
                 alt="Autoura"
                  className="w-8 h-8 object-contain"
                   />
              <span className="text-xl font-semibold text-stone-900 tracking-tight">Autoura</span>
            </Link>

            {/* Desktop Navigation */}
            <div className="hidden lg:flex items-center gap-8">
              <Link href={to('/#features')} className="text-sm text-stone-600 hover:text-stone-900 transition-colors">{w("Features")}</Link>
              <Link href={to('/#how-it-works')} className="text-sm text-stone-600 hover:text-stone-900 transition-colors">{w("How It Works")}</Link>
              <Link href={to('/integrations')} className="text-sm text-[#647C47] font-medium">{w("Integrations")}</Link>
              <Link href={to('/about')} className="text-sm text-stone-600 hover:text-stone-900 transition-colors">{w("About")}</Link>
              <a 
                href={to('/contact')}
                className="px-4 py-2 bg-[#647C47] text-white text-sm font-medium rounded-lg hover:bg-[#4a5c35] transition-all hover:shadow-lg hover:shadow-[#647C47]/20"
              >
                {w("Book a Free Demo")}
              </a>
            </div>

            {/* Mobile Menu Button */}
            <button 
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 text-stone-600 hover:text-stone-900"
            >
              {mobileMenuOpen ? <XIcon className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

          {/* Mobile Navigation */}
          {mobileMenuOpen && (
            <div className="lg:hidden pt-4 pb-2 border-t border-stone-200 mt-4 space-y-3">
              <Link href={to('/#features')} className="block text-sm text-stone-600 hover:text-stone-900 py-2">{w("Features")}</Link>
              <Link href={to('/#how-it-works')} className="block text-sm text-stone-600 hover:text-stone-900 py-2">{w("How It Works")}</Link>
              <Link href={to('/integrations')} className="block text-sm text-[#647C47] font-medium py-2">{w("Integrations")}</Link>
              <Link href={to('/about')} className="block text-sm text-stone-600 hover:text-stone-900 py-2">{w("About")}</Link>
              <a 
                href={to('/contact')}
                className="block w-full px-4 py-2 bg-[#647C47] text-white text-sm font-medium rounded-lg text-center hover:bg-[#4a5c35]"
              >
                {w("Book a Free Demo")}
              </a>
            </div>
          )}
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-28 sm:pt-32 pb-16 sm:pb-20 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <div 
            className={`max-w-3xl mx-auto text-center transition-all duration-1000 ease-out ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#647C47]/10 rounded-full mb-6">
              <Sparkles className="w-4 h-4 text-[#647C47]" />
              <span className="text-sm font-medium text-[#647C47]">{w("Seamless Connections")}</span>
            </div>

            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-stone-900 leading-tight tracking-tight mb-6">
              {w('Integrations That')}{' '}
              <span className="text-[#647C47]">{w("Power Your Operations")}</span>
            </h1>

            <p className="text-base sm:text-lg md:text-xl text-stone-600 max-w-2xl mx-auto leading-relaxed">
              {w("Connect Autoura with the tools your clients already use: WhatsApp, Gmail and your website’s chat flow into one inbox. Your own AI agents and systems connect through the API and webhooks.")}
            </p>
          </div>
        </div>
      </section>

      {/* Active Integrations */}
      <section className="py-16 sm:py-24 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <AnimatedSection>
            <div className="text-center mb-12">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm font-medium mb-4">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                {w("Live Now")}
              </div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-stone-900 mb-4">
                {w("Active Integrations")}
              </h2>
              <p className="text-stone-600 max-w-2xl mx-auto">
                {w("These work today. WhatsApp numbers, website chat and AI agents are set up by our team when you ask.")}
              </p>
            </div>
          </AnimatedSection>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
            {activeIntegrations.map((integration, i) => (
              <AnimatedSection key={integration.name} delay={i * 100}>
                <div className={`${integration.bgColor} ${integration.borderColor} border-2 rounded-2xl p-6 sm:p-8 h-full`}>
                  <div className="flex items-start justify-between mb-6">
                    <div className="flex items-center gap-4">
                      <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${integration.color} flex items-center justify-center shadow-lg`}>
                        <integration.icon className="w-7 h-7 text-white" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-stone-900">{w(integration.name)}</h3>
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-green-500 text-white rounded-full text-xs font-medium mt-1">
                          <div className="w-1.5 h-1.5 rounded-full bg-white" />
                          {w(integration.status)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="text-stone-600 mb-6 leading-relaxed">
                    {w(integration.description)}
                  </p>

                  {'techProvider' in integration && (
                    <p className="flex items-start gap-3 mb-6 text-sm text-stone-700 leading-relaxed">
                      <Shield className="w-5 h-5 text-green-600 flex-shrink-0" aria-hidden />
                      <span>{w('Autoura is a {provider}.', { provider: w(TECH_PROVIDER) })} {w(TECH_PROVIDER_MEANS)} {w('WhatsApp and Meta are trademarks of Meta Platforms, Inc.')}</span>
                    </p>
                  )}

                  <div className="space-y-3">
                    <h4 className="text-sm font-semibold text-stone-700 uppercase tracking-wide">{w("Features")}</h4>
                    <ul className="space-y-2">
                      {integration.features.map((feature, j) => (
                        <li key={j} className="flex items-start gap-3 text-stone-700">
                          <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                          <span className="text-sm">{w(feature)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </section>

      {/* Coming Soon Integrations */}
      <section className="py-16 sm:py-24 px-4 sm:px-6 bg-stone-100">
        <div className="max-w-7xl mx-auto">
          <AnimatedSection>
            <div className="text-center mb-12">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-100 text-amber-700 rounded-full text-sm font-medium mb-4">
                <Clock className="w-4 h-4" />
                {w("Coming Soon")}
              </div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-stone-900 mb-4">
                {w("On the Roadmap")}
              </h2>
              <p className="text-stone-600 max-w-2xl mx-auto">
                {w("We're constantly adding new integrations based on what tour operators need. Here's what's coming next.")}
              </p>
            </div>
          </AnimatedSection>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {comingSoonIntegrations.map((integration, i) => (
              <AnimatedSection key={integration.name} delay={i * 50}>
                <div className="bg-white rounded-xl p-6 border border-stone-200 hover:shadow-lg hover:border-stone-300 transition-all h-full">
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-12 h-12 rounded-xl bg-stone-100 flex items-center justify-center">
                      <integration.icon className="w-6 h-6 text-stone-500" />
                    </div>
                    <span className="px-2 py-1 bg-amber-50 text-amber-700 rounded-full text-xs font-medium">
                      {w(integration.eta)}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-stone-900 mb-2">{w(integration.name)}</h3>
                  <p className="text-stone-600 text-sm mb-4">{w(integration.description)}</p>

                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-stone-400" />
                    <span className="text-xs text-stone-500">{w(integration.region)}</span>
                  </div>
                </div>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </section>

      {/* Request Integration Section */}
      <section className="py-16 sm:py-24 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <AnimatedSection>
            <div className="relative bg-gradient-to-br from-stone-900 to-stone-800 rounded-2xl sm:rounded-3xl p-8 sm:p-12 overflow-hidden text-center">
              <div className="absolute inset-0 opacity-30">
                <div className="absolute top-0 right-0 w-64 h-64 bg-[#647C47]/30 rounded-full blur-3xl" />
                <div className="absolute bottom-0 left-0 w-64 h-64 bg-amber-500/20 rounded-full blur-3xl" />
              </div>

              <div className="relative">
                <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-4">
                  {w("Need a Different Integration?")}
                </h2>
                <p className="text-stone-300 text-base sm:text-lg max-w-xl mx-auto mb-8 leading-relaxed">
                  {w("We build based on what operators actually need. If there's a tool you rely on that's not on our roadmap, let us know — we prioritize based on real demand.")}
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                  <a 
                    href={to('/contact')}
                    className="group w-full sm:w-auto px-6 py-3 bg-[#647C47] text-white font-semibold rounded-xl hover:bg-[#5a7040] transition-all hover:shadow-xl hover:shadow-[#647C47]/30 flex items-center justify-center gap-2"
                  >
                    {w("Request an Integration")}
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </a>
                  <Link 
                    href={to('/contact')}
                    className="w-full sm:w-auto px-6 py-3 bg-white/10 text-white font-semibold rounded-xl border border-white/20 hover:bg-white/20 transition-all flex items-center justify-center"
                  >
                    {w("Contact Us")}
                  </Link>
                </div>
              </div>
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 sm:py-12 px-4 sm:px-6 border-t border-stone-200">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-gradient-to-br from-[#647C47] to-[#4a5c35] rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm">A</span>
              </div>
              <span className="text-xl font-semibold text-stone-900 tracking-tight">Autoura</span>
            </div>
            <div className="flex flex-wrap justify-center items-center gap-6 sm:gap-8 text-sm text-stone-500">
              <Link href={to('/about')} className="hover:text-stone-700 transition-colors">{w("About")}</Link>
              <Link href={to('/integrations')} className="hover:text-stone-700 transition-colors">{w("Integrations")}</Link>
              <Link href={to('/privacy')} className="hover:text-stone-700 transition-colors">{w("Privacy")}</Link>
              <CookieSettingsLink label={w('Cookie settings')} className="hover:text-stone-700 transition-colors" />
              <Link href={to('/terms')} className="hover:text-stone-700 transition-colors">{w("Terms")}</Link>
              <Link href={to('/contact')} className="hover:text-stone-700 transition-colors">{w("Contact")}</Link>
              <Link href={to('/supplier-login')} className="hover:text-stone-700 transition-colors">{w("Supplier sign-in")}</Link>
              <SiteLanguageLinks site={site} className="hover:text-stone-700 transition-colors" />
            </div>
            <p className="text-sm text-stone-400">
              {w('© {year} Autoura. Built in Cairo.', { year: new Date().getFullYear() })}
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}