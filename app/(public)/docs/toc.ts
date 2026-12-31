// ============================================
// The docs table of contents — ONE list, two renderers
// ============================================
// The index page (/docs) rendered its own grouped CATEGORIES and the sidebar
// (layout.tsx) rendered its own flat NAV_ITEMS. Two copies drift: they were
// already in different orders, grouped differently, and NAV_ITEMS had dropped
// the Integrations entry the index still showed. Same cure as travel-ops-pro:
// one list here, every renderer reads it.
//
// The groups mirror the app's sidebar sections (lib/nav/config.ts MAIN_NAV) —
// Home (the untitled top group: Dashboard, Reports) · Communicate · Sell ·
// Operate · Products · Suppliers & Rates · Contacts · Finance — then Settings,
// the app's Settings area, so the operator reads the same map in the docs and
// in the app. Communicate sits second, straight under Home, as it does in the
// app, and holds Concierge Leads (the "Leads" link). The Content Library lives
// in Settings › AI & content, so it is filed under Settings here. Getting
// Started is the one docs-only group. Each page's previous / next links are read from this order
// (pager.tsx).
//
// app/(public)/docs/__tests__/docs-toc.test.ts pins the /docs entries to the
// page directories on disk, in both directions.

import {
  Banknote,
  HandCoins,
  ListChecks,
  Mail,
  MailQuestion,
  Route,
  UsersRound,
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  Calculator,
  CalendarCheck,
  CalendarRange,
  CheckSquare,
  ClipboardList,
  ConciergeBell,
  FileCheck,
  FileInput,
  FileText,
  FolderOpen,
  Globe,
  Handshake,
  Kanban,
  LayoutDashboard,
  Library,
  Lightbulb,
  Link2,
  MailCheck,
  MailPlus,
  Map,
  Radio,
  MessageCircle,
  MessagesSquare,
  MonitorSmartphone,
  Rocket,
  Settings,
  Sparkles,
  Tag,
  TrendingUp,
  Upload,
  UserCog,
  Users,
  Wallet,
  Wand2,
  Languages,
} from 'lucide-react'

export interface DocItem {
  href: string
  icon: typeof Rocket
  title: string
  description: string
  /** Shorter sidebar label where the full title would crowd it. */
  navLabel?: string
}

export interface DocCategory {
  label: string
  items: DocItem[]
}

export const CATEGORIES: DocCategory[] = [
  {
    label: 'Getting Started',
    items: [
      { href: '/docs/getting-started', icon: Rocket, title: 'Getting Started', description: 'Sign up or accept an invitation, complete onboarding, find your way around the sidebar, top bar and ⌘K, and understand your role.' },
      { href: '/docs/workflows', icon: Lightbulb, title: 'Workflows & Tips', description: 'End-to-end workflows — from a WhatsApp enquiry to a paid, completed trip, quotes, leads, Copilot, expenses, payments, partners and tasks — and the shortcuts that speed them, ⌘K included.' },
    ],
  },
  {
    label: 'Home',
    items: [
      { href: '/docs/dashboard', icon: LayoutDashboard, title: 'Dashboard', description: 'Your home base: Needs attention (trip checks, supplier payments due, trip cash), departures, outstanding balances, replies needed, and quotes awaiting clients.' },
      { href: '/docs/analytics-reports', icon: BarChart3, title: 'Reports', description: 'One page, three tabs: Analytics (what was booked, what needs attention, requests to bookings), Finance (sold, received, owed both ways, profit by trip and money by month, with CSV) and Copilot, plus follow-up and past-client results.' },
    ],
  },
  {
    label: 'Communicate',
    items: [
      { href: '/docs/communication', icon: MessageCircle, title: 'Communication', description: 'The Inbox and its All, Email and WhatsApp tabs, website chat, WhatsApp’s 24 hours, templates and STOP, voice notes (played, transcribed and sent), sending and downloading files, Polish, blocking a number, AI translation, email signatures, a preview before every email, who answered, and parsing a request into a trip plan or the Quote Builder.' },
      { href: '/docs/chat-to-booking', icon: MessagesSquare, title: 'From Chat to Booking', description: 'How a conversation becomes a booking: your website’s chat answered from the Inbox, trip details read from the chat for you to confirm, a quote from the chat, the booking on Accept, and tasks when a request goes quiet.' },
      { href: '/docs/concierge-leads', icon: ConciergeBell, title: 'Leads', description: 'One list of everyone who enquired — AI Concierge briefs and new email, WhatsApp and website enquiries, your own site’s form included — by source and by stage (Lead or Customer); triage briefs and turn them into itineraries.' },
      { href: '/docs/copilot', icon: Sparkles, title: 'AI Copilot', description: 'Review and send AI-drafted replies from the sidebar, your knowledge base and writing rules, the automatic answer to group day tour requests, and Copilot in Reports.' },
      { href: '/docs/message-templates', icon: MailPlus, title: 'Message Templates', description: 'Create and send pre-designed messages via WhatsApp, email, and SMS with placeholder auto-fill.' },
      { href: '/docs/emails', icon: Mail, title: 'Emails You Send', description: 'Every email Autoura sends to customers, partners and suppliers: which mailbox sends it, the preview before it goes, the few that send by themselves, and the email in your company’s look.' },
    ],
  },
  {
    label: 'Sell',
    items: [
      { href: '/docs/sales-board', icon: Kanban, title: 'Sales Board', description: 'Every trip request on one board, from the first message to the finished trip: who is waiting, which quotes are out, the trip details read from the chat, and why requests are lost.' },
      { href: '/docs/trip-plans', icon: Route, title: 'Trip Plans', description: 'Agree the days before the price: a plan with no price, up to three options, sent as a web page or PDF; the customer answers, and you price the one they choose.' },
      { href: '/docs/itinerary-creation', icon: Wand2, title: 'Itinerary Creation', description: 'Plan the days first with no price, or build and price trips in the Quote Builder: paste a request, upload a file, or load an itinerary.' },
      { href: '/docs/itineraries', icon: Map, title: 'Itineraries', description: 'Build and edit priced trips day by day, with drag-and-drop reordering, shareable client links, and PDF export.' },
      { href: '/docs/b2c-pricing', icon: Calculator, title: 'B2C Pricing', description: 'How the Quote Builder prices a trip from your rates and markup, the B2C quotes it makes, and the trip’s costs as an Excel sheet or in Google Drive.' },
      { href: '/docs/b2b-pricing', icon: Briefcase, title: 'B2B Pricing', description: 'The B2B Calculator: price a tour programme for partners, with a rate sheet for 1–10 travellers, tour leader and single supplement.' },
      { href: '/docs/b2b-quotes', icon: FileCheck, title: 'B2B Quotes', description: 'Partner rate sheets: save, send by email or WhatsApp, export as PDF, and convert to bookings.' },
      { href: '/docs/b2b-import', icon: FileInput, title: 'Converting Itineraries to B2B', description: 'Turn standard itineraries into B2B quotes, templates, and partner rate sheets.' },
      { href: '/docs/quote-trip-page', icon: MonitorSmartphone, title: 'Quote & Trip Page', description: 'The web page your customer opens: read the quote, accept it or ask a question. After booking, the same link shows payments, guide and driver, documents and chat. Your look, your included lines, and the quote email.' },
      { href: '/docs/customer-language', icon: Languages, title: 'Customer Language', description: 'Send a customer quote in their language: the PDF, quote page, trip page and message, in 11 languages. Every sentence is checked against the English and approved by you first.' },
      { href: '/docs/bookings', icon: CalendarCheck, title: 'Bookings', description: 'Bookings from accepted quotes or confirmed itineraries: the trip check, travellers and flights, payments and part-paid deposits, suppliers, rooming lists, trip cash, extras and the traveller portal.' },
      { href: '/docs/extras', icon: Sparkles, title: 'Extras & Upgrades', description: 'Add-ons and upgrades on top of a trip — at a set price or cost plus margin, on B2B quotes and bookings, requested from the traveller portal, or picked up from WhatsApp and email chats.' },
    ],
  },
  {
    label: 'Operate',
    items: [
      { href: '/docs/tasks-departures', icon: CheckSquare, title: 'Tasks, Departures & Capacity', description: 'Tasks and its Follow-ups tab, who sees which tasks, operations tasks from a trip, asking hotels, transport and guides for rates, and Departures with its List and Capacity views.' },
      { href: '/docs/trip-check', icon: ListChecks, title: 'Trip Check', description: 'One list per trip of what still has to be done (payments, travellers, flights, suppliers), the morning bell, and an agent or a person to chase it.' },
      { href: '/docs/followups-reminders', icon: Bell, title: 'Follow-ups & Reminders', description: 'Follow-ups scheduled on a client and assigned to a teammate, the Follow-ups tab of Tasks, the weekly payment reminder emails for unpaid invoices, and where the AI agent’s enquiry follow-ups fit.' },
      { href: '/docs/resources-documents', icon: FolderOpen, title: 'Resources & Documents', description: 'Assign guides, drivers, vehicles and hotels to a trip, and generate and send vouchers and service orders.' },
      { href: '/docs/on-the-ground', icon: Radio, title: 'On the Ground', description: 'Live trip operations: staff links for guides and drivers, every trip running today on the dashboard and the ops view, and the traveller\u2019s live updates, chat and Report a problem.' },
      { href: '/docs/trip-cash', icon: Banknote, title: 'Trip Cash', description: 'The cash a guide, representative or driver carries: what they were given, what they spent with receipts, their own link, receipt photos on WhatsApp, and settling after the trip.' },
      { href: '/docs/supplier-answers', icon: MailCheck, title: 'Supplier Answers', description: 'Ask a driver, guide or hotel to confirm with a link. They accept, decline or name the car on their phone, and you see what is covered.' },
    ],
  },
  {
    label: 'Products',
    items: [
      { href: '/docs/tour-programs', icon: ClipboardList, title: 'Tour Manager', description: 'Your tour catalogue: create, duplicate or import tours, edit their days, add variations by tier, and browse them in Tour Inventory.' },
      { href: '/docs/importing-tours', icon: Upload, title: 'Importing Tours', description: 'The two-sheet procedure — the tour and its day-by-day itinerary — in order, with the rules the import enforces: every meal and every day\'s sightseeing stated, nothing guessed.' },
      { href: '/docs/website', icon: Globe, title: 'Your Website', description: 'Show your tours on the website you already have, or on a complete website built from them: pages, prices, texts, languages, domain and enquiries.' },
    ],
  },
  {
    label: 'Suppliers & Rates',
    items: [
      { href: '/docs/suppliers', icon: Building2, title: 'Suppliers', description: 'Your supplier directory and the shared Autoura network: several roles per supplier, a SUP-#### code each, their hotels, ships and trains, contracts, and import / export that updates by code.' },
      { href: '/docs/supplier-rates', icon: MailQuestion, title: 'Asking Suppliers for Rates', description: 'Ask hotels, Nile cruises, transport companies and guides for rates and availability from a trip, with replies matched, reminders, and an AI agent that can do it for you.' },
      { href: '/docs/tours-rates', icon: Globe, title: 'Tours & Rates', description: 'The fifteen rate sheets — land packages included — and the Rates overview: what each rate holds, transport by the hotel’s area and the sights a card covers, which card a quote uses, its currency, EU and non-EU prices, and CSV import.' },
      { href: '/docs/bulk-csv', icon: Upload, title: 'Bulk Import (CSV)', description: 'Sample, export, import — and how the supplier, property and rate sheets each match rows, treat blank cells and refuse what they cannot read.' },
    ],
  },
  {
    label: 'Contacts',
    items: [
      { href: '/docs/clients', icon: Users, title: 'Clients (CRM)', description: 'Your travellers: leads and customers, how they connect to their conversations and requests, the New Client wizard, the profile with its trips, notes, follow-ups and communication log, past clients to write to again, and who may edit or delete.' },
      { href: '/docs/partners', icon: Handshake, title: 'Partners', description: 'The tour operators and agencies you sell to: a code, a currency and a default margin each, which the B2B Calculator and Quote Builder apply.' },
      { href: '/docs/team-members', icon: UserCog, title: 'Staff Directory', description: 'The Team link: the guides, drivers and office staff trips, tasks and chats are assigned to. Not logins.' },
    ],
  },
  {
    label: 'Finance',
    items: [
      { href: '/docs/invoices-payments', icon: FileText, title: 'Invoices & Payments', description: 'Invoices (All, Unpaid), Payments (Payments, Receipts) and Supplier bills (To pay, Bills, Payables) — statuses, what clients owe, what you owe each supplier and by when, and bills read by AI, matched to expenses, approved and paid.' },
      { href: '/docs/supplier-payments', icon: HandCoins, title: 'Supplier Payments', description: 'What you owe each supplier and by when: due dates from their terms, Mark paid with proof, reminders, and a monthly statement to send them.' },
      { href: '/docs/expenses-commissions', icon: Wallet, title: 'Expenses & Commissions', description: 'Trip expenses, approvals and CSV export; commissions generated from a trip or added by hand. Trip money only, no office costs.' },
      { href: '/docs/profit-loss', icon: TrendingUp, title: 'Profit & Loss', description: 'What each trip earned (invoices net of tax, or the quote), cost and paid in commission — trip by trip and in your agency’s currency.' },
    ],
  },
  {
    label: 'Settings',
    items: [
      { href: '/docs/team-settings', icon: Settings, title: 'Team & Settings', description: 'The Settings area and its groups: your profile, email and notifications; Company, Team & roles, Supplier network and Billing; Pricing defaults and Currencies & rates; Destinations, Day blocks, Zones, Attraction names; Copilot, WhatsApp and blocked numbers; Webhooks, Google Drive, Seats and AI agents.' },
      { href: '/docs/vocabulary', icon: BookOpen, title: 'Your Vocabulary', description: 'The 41 lists behind your dropdowns — tiers, supplier types, vehicles and more: rename, add, hide, reorder, delete or reset them.' },
      { href: '/docs/seasonal-premiums', icon: CalendarRange, title: 'Seasonal Premiums', description: 'Your peak dates as a premium on the selling price after margin, matched by departure date; applied in the B2B Calculator and every B2C quote.' },
      { href: '/docs/sales-coupons', icon: Tag, title: 'Sales and Coupons', description: 'Take money off chosen tours for a while, or give customers a code: never below your cost, never on peak dates, and never on partner prices.' },
      { href: '/docs/content-library', icon: Library, title: 'Content Library', description: 'Settings › AI & content: reusable destination content, AI prompts, and house writing rules for generated itineraries.' },
      { href: '/docs/activity-summary', icon: Activity, title: 'Team Activity', description: 'Optional, transparent activity summaries: last seen, focused time, and work counts per member.' },
      { href: '/docs/ai-team', icon: UsersRound, title: 'AI Team: Seats, Jobs & Approvals', navLabel: 'AI Team', description: 'Seats held by people or AI agents, the jobs an agent can do (supplier rates, trip checks, enquiry follow-ups, past clients), and Approvals, where a person says yes before anything is sent.' },
      { href: '/docs/ai-agents', icon: Bot, title: 'AI Agents & Webhooks', navLabel: 'AI Agents', description: 'Give your own AI agent a seat: a token with the permissions you choose to read leads, quotes, bookings and messages, add leads and notes, draft replies and quotes, move bookings on and record payments, every call logged. Agents in Autoura ask suppliers for rates, chase trip checks, follow up enquiries and write to past clients, through Approvals. And webhooks that tell your systems when a lead, quote, booking or payment changes.' },
      { href: '/integrations', icon: Link2, title: 'Integrations', description: 'WhatsApp (on Autoura’s account) and your own Gmail for the inbox, your own AI agents through the API or working inside Autoura, and webhooks, all live today. Google Drive for cost sheets on request. Accounting sync (QuickBooks, Xero) is planned for the first quarter of 2027.' },
    ],
  },
]
