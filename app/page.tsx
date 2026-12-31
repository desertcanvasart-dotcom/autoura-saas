'use client'
import CookieSettingsLink from '@/components/CookieSettingsLink'

import { useEffect, useRef, useState } from 'react'
import { currentMembership, type MembershipDb } from '@/lib/current-membership'
import { useRouter } from 'next/navigation'
import { createClient } from '@/app/supabase'
import Link from 'next/link'
import {
  ArrowRight, BadgeCheck, BarChart3, Check, DollarSign, Globe, Handshake, Map, Menu, MessageSquare, Play, Plug, Truck, Users, XIcon,
} from 'lucide-react'
import AutouraGrowthWidget from '@/components/AutouraGrowthWidget'
import { TECH_PROVIDER, TECH_PROVIDER_MEANS } from '@/lib/meta-tech-provider'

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
      className={`transition-all duration-700 ease-out motion-reduce:!opacity-100 motion-reduce:!transform-none ${className}`}
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateY(0)' : 'translateY(24px)',
        transitionDelay: `${delay}ms`
      }}
    >
      {children}
    </div>
  )
}

// ============================================
// What the homepage says
// ============================================
// Every claim here was checked against the app on 2026-12-07
// (docs/audits/SITE-VS-APP-2026-12-07.md); the lines about conversations on 2026-12-28. The pictures are real screens of
// the app, filled with a made-up agency and made-up customers.

const trustSignals = [
  'Built by Islam Hussein, in tourism since 1993',
  'Running real bookings since 2024 at Travel2Egypt, our sister company',
]

const whatsappPoints = [
  { title: 'Your number', text: 'Customers write to your agency\u2019s own number, and your replies come from it. It is not shared with other agencies.' },
  { title: 'One inbox for your team', text: 'Everyone sees the same chat, with its photos, files and voice notes. Voice notes are written out as text.' },
  { title: 'Connected with our help', text: `Our team helps you connect your number. ${TECH_PROVIDER_MEANS}` },
]

const problems = [
  { title: 'The message nobody answered', text: 'It came in on a Friday night, on one person\u2019s phone. By Monday the customer had booked with someone else.' },
  { title: 'The price that was wrong', text: 'A hotel rate had changed and one entrance fee was missing. You found out when the supplier\u2019s bill arrived.' },
  { title: 'The profit nobody knows', text: 'The year was busy. Which trips made money? The answer is spread over emails, chats and spreadsheets.' },
]

interface Screen { src: string; alt: string; w: number; h: number }
interface Step { label: string; title: string; text: string; points: string[]; screen?: Screen; phones?: Screen[] }

const PHONE = { w: 640, h: 1313 }

const steps: Step[] = [
  {
    label: 'Answer first',
    title: 'Every message in one inbox, with a reply drafted for you',
    text: 'WhatsApp and Gmail come together in one place for the whole team. Copilot drafts the answer from your own knowledge and approved prices. You check it, change it and send it.',
    points: [
      'Type rough notes, and Polish turns them into a finished message in the client\u2019s language',
      'Read foreign messages in your own language',
      'Client voice notes arrive already written out',
      'Chats from the AI concierge on your website arrive here too. When your team answers, the AI stops',
      'See every email exactly as it will arrive before it goes, and who on your team answered',
    ],
    screen: { src: '/screens/inbox-copilot.webp', alt: 'The Autoura WhatsApp inbox with a customer conversation and a reply drafted by Copilot, ready to use', w: 1600, h: 1110 },
  },
  {
    label: 'Lose nothing',
    title: 'See every request, and who is still waiting',
    text: 'Each enquiry becomes a card on the sales board. Cards move by themselves when you reply, send a quote or receive a deposit, so nobody has to keep it up to date.',
    points: [
      'Customers who wait too long turn amber, then red, and someone on your team gets a task',
      'The same customer is one person, whether they write by WhatsApp, email or on your website',
      'See who opened the quote and who accepted it',
      'Learn why requests are lost, and find the ones that have gone quiet',
    ],
    screen: { src: '/screens/sales-board.webp', alt: 'The Autoura sales board with columns for new requests, conversations, quotes and deposits', w: 1600, h: 965 },
  },
  {
    label: 'Quote correctly',
    title: 'Prices come from your own rates, not from memory',
    text: 'Start the quote from the chat, or paste a conversation, and AI lays out the days. Agree them with the customer first if you like, then the Quote Builder prices each one from your hotels, cruises, guides, transport and entrance fees, for the right season and group size.',
    points: [
      'A missing rate is flagged, never guessed',
      'Warnings for a night with no hotel, a wrong hotel name or a very long drive',
      'Your cost, markup and selling price on one screen',
      'Child prices by age, and a markup for each type of service',
      'Agree the days first: a plan with no price and up to three options, and only the one they choose is priced',
      'The trip\u2019s costs as a spreadsheet, or saved to your Google Drive',
    ],
    screen: { src: '/screens/quote-builder.webp', alt: 'The Autoura Quote Builder pricing a day in Cairo, with transport, guide, hotel and entrance fees', w: 1600, h: 1290 },
  },
  {
    label: 'Let them say yes',
    title: 'Send a page they want to open, not just a PDF',
    text: 'Your customer gets a beautiful web page in your colours, with your logo and their whole trip, day by day. One button says \u201cAccept this quote\u201d, and the booking is made.',
    points: [
      'They can accept, ask a question or say it is not for them',
      'You see when they open it',
      'They said yes in a message instead? One click makes the booking',
      'Up to three other versions to choose from: other hotels, without hotels, or a guide in another language',
      'In their own language: 11 languages, every sentence checked against your English and approved by you',
      'A PDF is there too, for those who prefer it, and the quote email comes in your look as well',
      'Hotel names can stay hidden until the deposit is paid: they see \u201cyour 4-star hotel in Cairo\u201d',
    ],
    screen: { src: '/screens/quote-page.webp', alt: 'A customer\u2019s quote page in the agency\u2019s own colours, titled Cairo, Aswan and the Nile', w: 1600, h: 1075 },
    phones: [{ src: '/screens/quote-page-price.webp', alt: 'The price and the Accept this quote button on a phone', ...PHONE }],
  },
  {
    label: 'Run the trip',
    title: 'Suppliers confirm online, and customers see their trip on one page',
    text: 'Send a supplier a link. They accept, decline or name the car and guide, with no login and no app. After booking, the customer\u2019s quote link becomes their trip page.',
    points: [
      'Ask hotels, cruises, transport and guides for rates in one click, with their answers matched to the trip',
      'Reply deadlines, and who could cover when someone says no',
      'One list per trip of what is still missing, with a bell each morning',
      'Payments, guide and driver contacts, live updates and chat for the traveller',
      'Tasks, departures and daily limits for your own team',
    ],
    phones: [
      { src: '/screens/supplier-answer.webp', alt: 'A supplier\u2019s booking request on a phone, with Accept and Decline buttons', w: 640, h: 919 },
      { src: '/screens/trip-page-phone.webp', alt: 'A traveller\u2019s trip page on a phone, with the booking and payments', ...PHONE },
    ],
  },
  {
    label: 'Know your profit, earn the review',
    title: 'Know what each trip makes, then ask for the review',
    text: 'Invoices, payments, supplier bills and expenses belong to the trip, so its profit is there before departure and after. When the trip is over, Autoura reminds you to ask for a review, with the message ready.',
    points: [
      'See who owes you, and what each supplier is owed and by when, with a monthly statement to send them',
      'Upload a supplier\u2019s bill, and AI fills in the fields',
      'Work in several currencies',
    ],
    screen: { src: '/screens/profit-and-loss.webp', alt: 'The Autoura profit and loss report, with revenue, expenses, profit and margin for each trip', w: 1600, h: 951 },
  },
]

// Live trip operations: the office, the field and the traveller on one live picture (docs/on-the-ground).
const groundPoints = [
  { title: 'In the office', screen: { src: '/screens/ground-office.webp', alt: 'The ops view on a phone: three trips running today, each with its latest update and unread messages', ...PHONE }, text: 'See every trip running today, live, from your desk or your phone. A tap from the field reaches your phone at once, and the traveller\u2019s messages wait in one place.' },
  { title: 'In the field', screen: { src: '/screens/ground-field.webp', alt: 'A guide\u2019s staff link on a phone, with buttons for Departed, Arrived, Picked up, Running late and more', ...PHONE }, text: 'Guides, drivers, airport and hotel staff get a private link, with no app and no login. One tap says \u201cpicked up\u201d, \u201carrived\u201d or \u201crunning late\u201d. What they pay from the trip cash they send from the same phone, or as a receipt photo on WhatsApp.' },
  { title: 'With the traveller', screen: { src: '/screens/ground-traveller.webp', alt: 'The traveller\u2019s trip page on a phone: their guide and driver, with you today, and the live updates', ...PHONE }, text: 'Their trip page shows who is with them today and the latest updates, with a chat to your office and a button to report a problem.' },
]

const agentPoints = [
  { title: 'They prepare', text: 'Each agent has a job: ask suppliers for rates, chase what each trip still needs, follow up customers who went quiet, or write to past clients about a new trip.' },
  { title: 'You approve', text: 'What it wants to send waits for a person. Approve it, and the app sends exactly that.' },
  { title: 'You stay in control', text: 'You choose what each agent may see and do, and its work is recorded.' },
]

const featureGroups = [
  {
    icon: MessageSquare, title: 'Messages',
    bullets: ['WhatsApp with photos, files and voice notes', 'Gmail with signatures, templates and scheduled sending', 'Alerts on your phone and computer', 'One list of leads from WhatsApp, email and your website', 'WhatsApp\u2019s 24-hour rule and STOP requests handled for you', 'A report of how fast each enquiry is answered', 'Past clients to write to again, and who came back'],
  },
  {
    icon: DollarSign, title: 'Rates and pricing',
    bullets: ['15 rate categories, from hotels to tipping', 'AI reads a supplier\u2019s rate sheet, and you check it before saving', 'Seasonal rates chosen by travel date', 'EU and non-EU rates for hotels and Nile cruises', 'Sales and coupon codes on chosen tours, never below your cost', 'Import and export in spreadsheets'],
  },
  {
    icon: Map, title: 'Tours and itineraries',
    bullets: ['Your standard days, ready to reuse', 'A library of your own descriptions', 'AI that writes the trip\u2019s story for you to approve', 'Driving times between cities', 'Extras your customers can add'],
  },
  {
    icon: Handshake, title: 'Travel partners (B2B)',
    bullets: ['Rate sheets for groups of 1 to 10', 'Your margin for each partner', 'Partner quotes from the same Quote Builder', 'A trip page without prices, for a partner to show their own customer'],
  },
  {
    icon: Truck, title: 'Operations',
    bullets: ['A calendar of every trip, guide and vehicle', 'Supplier vouchers, ready to send', 'Tasks created from the trip', 'Daily limits that prevent overbooking', 'Passport and traveller details from the customer', 'Rooming lists for each hotel and cruise', 'Trip cash for guides and representatives, with receipts'],
  },
  {
    icon: BarChart3, title: 'Money',
    bullets: ['Invoices, deposits, discounts and receipts', 'Payment reminders', 'Supplier payments by due date, bills and commissions', 'Profit for each trip, and money in and out by month'],
  },
  {
    icon: Globe, title: 'Your website',
    bullets: ['Your tours and an enquiry form on the website you already have', 'Or a website built from your tours, on your own domain', 'An AI concierge that chats with visitors, on request', 'Set up together with our team'],
  },
  {
    icon: Users, title: 'Your team',
    bullets: ['Five roles, so each person sees what they need', 'Several companies with one login', 'What needs attention today, on one dashboard', 'Support chat inside the app'],
  },
  {
    icon: Plug, title: 'Connections',
    bullets: ['Webhooks that tell your own systems what happened', 'An API, on request', 'Your own web address for customer pages, on request'],
  },
]

const setupSteps = [
  { title: 'Send us what you have', text: 'Hotel contracts, guide prices, entrance fees, your usual tours. Spreadsheets and PDFs are fine.' },
  { title: 'We load it with you', text: 'Your rates and tours go in together with our team, and you check the prices.' },
  { title: 'Quote your next real request', text: 'You start with a customer who is waiting, not with a test.' },
]

const testimonials = [
  {
    quote: 'I used to spend 3–4 hours building one itinerary. Now I generate a draft in 5 minutes and spend my time actually selling.',
    author: 'Fathi Ismail', company: 'ATS, Japan',
  },
  {
    quote: 'The WhatsApp AI parsing changed everything. Clients message at midnight with abbreviations only we understand. By morning, I have a structured itinerary, with what the AI understood spelled out for me to check.',
    author: 'Hussein Farouk', company: '',
  },
  {
    quote: 'For the first time, I know my actual margin on each tour before it departs. Not estimated. Not averaged. The actual number — with commissions, supplier costs, and currency conversion included.',
    author: 'Basem Samir', company: 'Capital Travel',
  },
]

const CTA = 'Apply for the Assisted Pilot'

function ScreenImage({ screen, className = '', eager = false }: { screen: Screen; className?: string; eager?: boolean }) {
  return (
    <img
      src={screen.src}
      alt={screen.alt}
      width={screen.w}
      height={screen.h}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={`h-auto border border-[#D6D2CA] bg-white ${className}`}
    />
  )
}

/** A step's pictures: a wide screen, phones, or a screen with a phone in front. */
function StepScreens({ step }: { step: Step }) {
  if (!step.screen) {
    return (
      <div className="flex items-start justify-center gap-4 sm:gap-6">
        {step.phones?.map((p, i) => (
          <ScreenImage key={p.src} screen={p} className={`w-[46%] max-w-[250px] rounded-[20px] shadow-[0_16px_40px_rgba(17,23,16,0.12)] ${i === 0 ? 'mt-10' : ''}`} />
        ))}
      </div>
    )
  }
  const phone = step.phones?.[0]
  return (
    <div className={`relative ${phone ? 'pb-10 pr-6 sm:pr-10' : ''}`}>
      <ScreenImage screen={step.screen} className="w-full rounded-xl shadow-[0_16px_40px_rgba(17,23,16,0.10)]" />
      {phone && <ScreenImage screen={phone} className="absolute bottom-0 right-0 w-[27%] rounded-[16px] shadow-[0_16px_40px_rgba(17,23,16,0.22)]" />}
    </div>
  )
}

export default function AutouraHomepage() {
  const [isLoaded, setIsLoaded] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  // Check authentication and redirect if needed
  useEffect(() => {
    const checkAuthAndRedirect = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.user) {
        const { data: memberData } = await currentMembership<{ tenant_id: string; role: string }>(
          supabase as unknown as MembershipDb,
          session.user.id,
          'tenant_id, role',
        )
        if (memberData?.tenant_id) {
          const { data: featuresData } = await supabase
            .from('tenant_features')
            .select('onboarding_completed')
            .eq('tenant_id', memberData.tenant_id)
            .single()
          if (featuresData && !featuresData.onboarding_completed && ['owner', 'admin'].includes(String(memberData.role))) {
            router.push('/onboarding')
          } else {
            router.push('/dashboard')
          }
        }
      }
    }
    checkAuthAndRedirect()
  }, [router, supabase])
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [videoModalOpen, setVideoModalOpen] = useState(false)

  useEffect(() => {
    setIsLoaded(true)
  }, [])

  // Close video modal on Escape key
  useEffect(() => {
    if (!videoModalOpen) return
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVideoModalOpen(false)
    }
    document.addEventListener('keydown', handleEsc)
    // Prevent body scroll when modal is open
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleEsc)
      document.body.style.overflow = ''
    }
  }, [videoModalOpen])

  return (
    <div className="min-h-screen bg-[#F5F3EF] overflow-x-hidden">

      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-[#F5F3EF] border-b border-[#E8E5DF]">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-[10px]">
            <img src="/get-autoura-logo.png" alt="Autoura" className="h-9 w-auto max-w-none object-contain" />
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-sm font-medium text-[#555] hover:text-[#111710] transition-colors">Features</a>
            <a href="#how-it-works" className="text-sm font-medium text-[#555] hover:text-[#111710] transition-colors">How It Works</a>
            <Link href="/pricing" className="text-sm font-medium text-[#555] hover:text-[#111710] transition-colors">Pricing</Link>
            <Link href="/integrations" className="text-sm font-medium text-[#555] hover:text-[#111710] transition-colors">Integrations</Link>
            <Link href="/docs" className="text-sm font-medium text-[#555] hover:text-[#111710] transition-colors">Docs</Link>
            <Link href="/blog" className="text-sm font-medium text-[#555] hover:text-[#111710] transition-colors">Blog</Link>
            <Link href="/about" className="text-sm font-medium text-[#555] hover:text-[#111710] transition-colors">About</Link>
            <Link href="/login" className="text-sm font-medium text-[#555] hover:text-[#111710] transition-colors">Login</Link>
            <a
              href="/contact"
              className="px-5 py-[9px] bg-primary-600 text-white text-sm font-semibold rounded-[9px] hover:bg-primary-700 transition-all hover:shadow-[0_4px_16px_rgba(59,94,46,0.22)]"
            >
              Apply for the Assisted Pilot
            </a>
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden p-2 text-stone-600 hover:text-stone-900"
          >
            {mobileMenuOpen ? <XIcon className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden px-6 pt-4 pb-2 border-t border-[#D6D2CA] space-y-3">
            <a href="#features" className="block text-sm text-[#555] hover:text-[#111710] py-2">Features</a>
            <a href="#how-it-works" className="block text-sm text-[#555] hover:text-[#111710] py-2">How It Works</a>
            <Link href="/pricing" className="block text-sm text-[#555] hover:text-[#111710] py-2">Pricing</Link>
            <Link href="/integrations" className="block text-sm text-[#555] hover:text-[#111710] py-2">Integrations</Link>
            <Link href="/docs" className="block text-sm text-[#555] hover:text-[#111710] py-2">Docs</Link>
            <Link href="/blog" className="block text-sm text-[#555] hover:text-[#111710] py-2">Blog</Link>
            <Link href="/about" className="block text-sm text-[#555] hover:text-[#111710] py-2">About</Link>
            <Link href="/login" className="block text-sm text-[#555] hover:text-[#111710] py-2">Login</Link>
            <a
              href="/contact"
              className="block w-full px-4 py-2 bg-primary-600 text-white text-sm font-semibold rounded-[9px] text-center hover:bg-primary-700"
            >
              Apply for the Assisted Pilot
            </a>
          </div>
        )}
      </nav>

      {/* Hero */}
      <section className="pt-32 sm:pt-40 px-5 sm:px-6">
        <div className={`max-w-[880px] mx-auto text-center transition-all duration-700 ease-out ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'}`}>
          <p className="inline-flex items-center gap-2 text-[13px] sm:text-sm font-semibold text-primary-800 bg-[#E9EFDC] border border-primary-300 rounded-full px-4 py-1.5 mb-6">
            <BadgeCheck className="w-[18px] h-[18px] text-primary-600 shrink-0" aria-hidden />{TECH_PROVIDER}
          </p>
          <p className="text-sm font-semibold text-primary-600 mb-5">Software for travel agencies, tour operators and DMCs</p>
          <h1 className="text-[38px] sm:text-[52px] md:text-[64px] font-extrabold text-[#111710] leading-[1.08] tracking-[-0.03em] mb-6 [text-wrap:balance]">
            Run your whole travel agency from one place
          </h1>
          <p className="text-[18px] sm:text-[20px] leading-[1.6] text-[#4F4F48] max-w-[640px] mx-auto mb-9 [text-wrap:pretty]">
            From the first message to the five-star review. Answer faster, quote correctly, look after every trip and know what you earn.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-[14px] mb-8">
            <Link href="/contact" className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-[14px] bg-primary-600 text-white text-[15px] font-semibold rounded-[9px] hover:bg-primary-700 transition-colors">
              {CTA} <ArrowRight className="w-4 h-4" aria-hidden />
            </Link>
            <button
              type="button"
              onClick={() => setVideoModalOpen(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-[14px] bg-white text-[#111710] text-[15px] font-semibold rounded-[9px] border border-[#D6D2CA] hover:border-[#a9a59c] transition-colors"
            >
              <Play className="w-4 h-4 text-primary-600" aria-hidden /> Watch the video
            </button>
          </div>
          <ul className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-2 sm:gap-8 text-sm text-[#5A5A52]">
            {trustSignals.map(signal => (
              <li key={signal} className="flex items-center gap-2"><Check className="w-4 h-4 text-primary-600 shrink-0" aria-hidden />{signal}</li>
            ))}
          </ul>
        </div>

        <div className="relative max-w-[1120px] mx-auto mt-12 sm:mt-16 pb-12 sm:pb-16 sm:pr-10">
          <ScreenImage eager screen={{ src: '/screens/sales-board-full.webp', alt: 'Autoura on a computer: the sales board, with the menu for messages, quotes, trips and money', w: 2000, h: 1194 }}
            className="w-full rounded-xl sm:rounded-2xl shadow-[0_24px_60px_rgba(17,23,16,0.14)]" />
          <ScreenImage eager screen={{ src: '/screens/quote-page-phone.webp', alt: 'The same trip as the customer sees it on a phone, in the agency\u2019s own colours', ...PHONE }}
            className="absolute bottom-0 right-0 w-[24%] max-w-[230px] rounded-[14px] sm:rounded-[22px] shadow-[0_24px_60px_rgba(17,23,16,0.3)]" />
        </div>
        <p className="text-center text-xs text-[#6B6B63] pb-14 sm:pb-20">Real screens from Autoura. The agency, customers and prices are made up.</p>
      </section>

      {/* The problem */}
      <section className="py-16 sm:py-24 px-5 sm:px-6 bg-[#111710]">
        <div className="max-w-[1120px] mx-auto">
          <h2 className="text-[28px] sm:text-[40px] font-bold text-white leading-[1.15] tracking-[-0.02em] max-w-[640px] mb-10 sm:mb-14 [text-wrap:balance]">
            Agencies rarely lose money on the trip. They lose it in between
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 sm:gap-10">
            {problems.map(p => (
              <div key={p.title} className="border-t border-white/25 pt-5">
                <h3 className="text-lg font-semibold text-white mb-2">{p.title}</h3>
                <p className="text-[15px] leading-relaxed text-stone-300">{p.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* The journey */}
      <section id="how-it-works" className="scroll-mt-16 py-16 sm:py-28 px-5 sm:px-6">
        <div className="max-w-[1120px] mx-auto">
          <div className="max-w-[640px] mb-14 sm:mb-20">
            <h2 className="text-[28px] sm:text-[44px] font-bold text-[#111710] leading-[1.12] tracking-[-0.02em] mb-4 [text-wrap:balance]">One customer, followed from hello to thank you</h2>
            <p className="text-[17px] leading-relaxed text-[#4F4F48]">Everything your team does for a customer happens in the same place, so anyone can see what was promised and what comes next.</p>
          </div>
          <ol className="space-y-20 sm:space-y-28">
            {steps.map((step, i) => (
              <li key={step.label}>
                <AnimatedSection>
                  <div className={`flex flex-col ${i % 2 === 0 ? 'lg:flex-row' : 'lg:flex-row-reverse'} gap-8 lg:gap-14 lg:items-center`}>
                    <div className="lg:w-[38%] min-w-0">
                      <p className="text-sm font-semibold text-primary-600 mb-3"><span className="tabular-nums">{i + 1}.</span> {step.label}</p>
                      <h3 className="text-[23px] sm:text-[28px] font-bold text-[#111710] leading-[1.2] tracking-[-0.01em] mb-4 [text-wrap:balance]">{step.title}</h3>
                      <p className="text-[16px] leading-relaxed text-[#4F4F48] mb-5">{step.text}</p>
                      <ul className="space-y-2.5">
                        {step.points.map(point => (
                          <li key={point} className="flex items-start gap-2.5 text-[15px] leading-snug text-[#33382F]">
                            <Check className="w-4 h-4 text-primary-600 mt-0.5 shrink-0" aria-hidden /><span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="lg:w-[62%] min-w-0"><StepScreens step={step} /></div>
                  </div>
                </AnimatedSection>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* The agency's own WhatsApp number */}
      <section id="whatsapp" className="scroll-mt-16 py-16 sm:py-24 px-5 sm:px-6 bg-[#111710]">
        <div className="max-w-[1120px] mx-auto">
          <div className="max-w-[680px] mb-10 sm:mb-14">
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#111710] bg-[#E9EFDC] rounded-full px-4 py-1.5 mb-5">
              <BadgeCheck className="w-[18px] h-[18px] text-primary-600 shrink-0" aria-hidden />{TECH_PROVIDER}
            </p>
            <h2 className="text-[28px] sm:text-[40px] font-bold text-white leading-[1.15] tracking-[-0.02em] [text-wrap:balance]">Your agency&rsquo;s own WhatsApp number, answered by your whole team</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 sm:gap-10 mb-10">
            {whatsappPoints.map(p => (
              <div key={p.title} className="border-t border-white/25 pt-5">
                <h3 className="text-lg font-semibold text-white mb-2">{p.title}</h3>
                <p className="text-[15px] leading-relaxed text-stone-300">{p.text}</p>
              </div>
            ))}
          </div>
          <Link href="/integrations" className="inline-flex items-center gap-2 text-[15px] font-semibold text-white underline underline-offset-4 hover:no-underline">
            What works with Autoura <ArrowRight className="w-4 h-4" aria-hidden />
          </Link>
          <p className="mt-8 text-xs text-stone-400">WhatsApp and Meta are trademarks of Meta Platforms, Inc.</p>
        </div>
      </section>

      {/* On the ground: live trip operations */}
      <section id="on-the-ground" className="scroll-mt-16 py-16 sm:py-24 px-5 sm:px-6 bg-white border-y border-[#E8E5DF]">
        <div className="max-w-[1120px] mx-auto">
          <div className="max-w-[680px] mb-10 sm:mb-14">
            <p className="text-sm font-semibold text-primary-600 mb-3">On the ground</p>
            <h2 className="text-[28px] sm:text-[40px] font-bold text-[#111710] leading-[1.15] tracking-[-0.02em] mb-4 [text-wrap:balance]">One live picture of every trip, shared by your office, your field team and the traveller</h2>
            <p className="text-[17px] leading-relaxed text-[#4F4F48]">Once a trip starts, everyone works from the same page. No app to install, and no group chats to chase.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 sm:gap-10 mb-10">
            {groundPoints.map(p => (
              <div key={p.title}>
                <ScreenImage screen={p.screen} className="w-[62%] max-w-[230px] mx-auto mb-8 rounded-[20px] shadow-[0_16px_40px_rgba(17,23,16,0.12)]" />
                <div className="border-t border-[#CFCABF] pt-5">
                <h3 className="text-lg font-semibold text-[#111710] mb-2">{p.title}</h3>
                <p className="text-[15px] leading-relaxed text-[#4F4F48]">{p.text}</p>
                </div>
              </div>
            ))}
          </div>
          <Link href="/docs/on-the-ground" className="inline-flex items-center gap-2 text-[15px] font-semibold text-primary-700 underline underline-offset-4 hover:no-underline">
            How it works on the ground <ArrowRight className="w-4 h-4" aria-hidden />
          </Link>
        </div>
      </section>

      {/* AI agents, on request */}
      <section className="py-16 sm:py-24 px-5 sm:px-6 bg-primary-800">
        <div className="max-w-[1120px] mx-auto">
          <div className="max-w-[680px] mb-10 sm:mb-14">
            <p className="inline-block text-sm font-semibold text-[#111710] bg-[#E9EFDC] rounded-full px-3 py-1 mb-5">Available on request</p>
            <h2 className="text-[28px] sm:text-[40px] font-bold text-white leading-[1.15] tracking-[-0.02em] mb-4 [text-wrap:balance]">When you are ready, add AI colleagues</h2>
            <p className="text-[17px] leading-relaxed text-white/85">Give an AI agent a seat in your company, like a new member of staff. It does the preparation, and your team makes the decisions.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 sm:gap-10 mb-10">
            {agentPoints.map(p => (
              <div key={p.title} className="border-t border-white/30 pt-5">
                <h3 className="text-lg font-semibold text-white mb-2">{p.title}</h3>
                <p className="text-[15px] leading-relaxed text-white/85">{p.text}</p>
              </div>
            ))}
          </div>
          <Link href="/docs/ai-agents" className="inline-flex items-center gap-2 text-[15px] font-semibold text-white underline underline-offset-4 hover:no-underline">
            How AI agents work <ArrowRight className="w-4 h-4" aria-hidden />
          </Link>
        </div>
      </section>

      {/* Everything else */}
      <section id="features" className="scroll-mt-16 py-16 sm:py-28 px-5 sm:px-6">
        <div className="max-w-[1120px] mx-auto">
          <h2 className="text-[28px] sm:text-[44px] font-bold text-[#111710] leading-[1.12] tracking-[-0.02em] max-w-[640px] mb-12 sm:mb-16 [text-wrap:balance]">Everything else your agency needs</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-12">
            {featureGroups.map(g => (
              <div key={g.title} className="border-t border-[#CFCABF] pt-5">
                <h3 className="flex items-center gap-2.5 text-lg font-semibold text-[#111710] mb-3"><g.icon className="w-5 h-5 text-primary-600" aria-hidden />{g.title}</h3>
                <ul className="space-y-2 text-[15px] leading-snug text-[#4F4F48]">
                  {g.bullets.map(b => <li key={b}>{b}</li>)}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-12 text-[15px] text-[#4F4F48]">
            Every plan has the same features. <Link href="/pricing" className="font-semibold text-primary-700 underline underline-offset-4 hover:no-underline">See the plans, and what Autoura does not do</Link>
          </p>
        </div>
      </section>

      {/* Getting started */}
      <section className="py-16 sm:py-24 px-5 sm:px-6 bg-white border-y border-[#E8E5DF]">
        <div className="max-w-[1120px] mx-auto">
          <div className="max-w-[680px] mb-10 sm:mb-14">
            <h2 className="text-[28px] sm:text-[40px] font-bold text-[#111710] leading-[1.15] tracking-[-0.02em] mb-4 [text-wrap:balance]">You do not start with an empty system</h2>
            <p className="text-[17px] leading-relaxed text-[#4F4F48]">Good quotes need good rates. Loading them is part of your onboarding, and we do it with you. We know Egypt best: its cities and travel shorthand are already built in. Other countries work with your own rates.</p>
          </div>
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-8 sm:gap-10">
            {setupSteps.map((p, i) => (
              <li key={p.title} className="border-t border-[#CFCABF] pt-5">
                <h3 className="text-lg font-semibold text-[#111710] mb-2"><span className="text-primary-600 tabular-nums">{i + 1}.</span> {p.title}</h3>
                <p className="text-[15px] leading-relaxed text-[#4F4F48]">{p.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-16 sm:py-28 px-5 sm:px-6">
        <div className="max-w-[1120px] mx-auto">
          <h2 className="text-[28px] sm:text-[40px] font-bold text-[#111710] leading-[1.15] tracking-[-0.02em] mb-10 sm:mb-14">What operators say</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {testimonials.map(q => (
              <figure key={q.author} className="bg-white rounded-2xl border border-[#E1DDD4] p-6 sm:p-7 flex flex-col">
                <blockquote className="text-[16px] leading-relaxed text-[#33382F] flex-1">&ldquo;{q.quote}&rdquo;</blockquote>
                <figcaption className="mt-6 text-sm">
                  <span className="block font-semibold text-[#111710]">{q.author}</span>
                  {q.company && <span className="text-[#5A5A52]">{q.company}</span>}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Final call */}
      <section className="pb-16 sm:pb-28 px-5 sm:px-6">
        <div className="max-w-[1120px] mx-auto bg-[#111710] rounded-2xl sm:rounded-3xl px-6 py-12 sm:p-16 text-center">
          <h2 className="text-[28px] sm:text-[44px] font-bold text-white leading-[1.12] tracking-[-0.02em] mb-4 [text-wrap:balance]">See it with your own tours and rates</h2>
          <p className="text-[17px] leading-relaxed text-stone-300 max-w-[560px] mx-auto mb-8">Tell us how your agency works today. We will show you how it would look in Autoura.</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-5">
            <Link href="/contact" className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-[14px] bg-white text-[#111710] text-[15px] font-semibold rounded-[9px] hover:bg-stone-200 transition-colors">
              {CTA} <ArrowRight className="w-4 h-4" aria-hidden />
            </Link>
            <Link href="/docs" className="text-[15px] font-medium text-stone-300 hover:text-white underline underline-offset-4">Read the documentation</Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 sm:py-12 px-4 sm:px-6 border-t border-stone-200">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-2">
              <img src="/get-autoura-logo.png" alt="Autoura" className="h-10 w-auto max-w-none object-contain" />
            </div>
            <div className="flex flex-wrap justify-center items-center gap-6 sm:gap-8 text-sm text-stone-500">
              <Link href="/pricing" className="hover:text-stone-700 transition-colors">Pricing</Link>
              <Link href="/about" className="hover:text-stone-700 transition-colors">About</Link>
              <Link href="/docs" className="hover:text-stone-700 transition-colors">Docs</Link>
              <Link href="/blog" className="hover:text-stone-700 transition-colors">Blog</Link>
              <Link href="/integrations" className="hover:text-stone-700 transition-colors">Integrations</Link>
              <Link href="/privacy" className="hover:text-stone-700 transition-colors">Privacy</Link>
              <CookieSettingsLink className="hover:text-stone-700 transition-colors" />
              <Link href="/terms" className="hover:text-stone-700 transition-colors">Terms</Link>
              <Link href="/contact" className="hover:text-stone-700 transition-colors">Contact</Link>
              <Link href="/supplier-login" className="hover:text-stone-700 transition-colors">Supplier sign-in</Link>
            </div>
            <p className="text-sm text-stone-400">
              © {new Date().getFullYear()} Autoura. Built in Cairo.
            </p>
          </div>
        </div>
      </footer>

      {/* Video Modal */}
      {videoModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center"
          onClick={() => setVideoModalOpen(false)}
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" />

          {/* Modal content */}
          <div
            className="relative w-full max-w-4xl mx-4 aspect-video rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <button
              onClick={() => setVideoModalOpen(false)}
              className="absolute -top-10 right-0 sm:-top-12 sm:-right-0 text-white/80 hover:text-white transition-colors z-10 flex items-center gap-1 text-sm"
            >
              <XIcon className="w-5 h-5" />
              <span className="hidden sm:inline">Close</span>
            </button>

            {/* YouTube embed */}
            <iframe
              src="https://www.youtube.com/embed/jUa1j1rvUeY?autoplay=1&rel=0&modestbranding=1"
              title="See How Autoura Works"
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}

      {/* Autoura Growth — Inbound Concierge launcher (GTM widget) */}
      <AutouraGrowthWidget />
    </div>
  )
}
