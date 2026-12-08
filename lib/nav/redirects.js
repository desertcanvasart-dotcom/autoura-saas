// Old addresses → their new homes, for bookmarks and links in sent emails.
// Permanent (308). next.config.js serves these; lib/__tests__/nav-redirects
// checks every source is gone from app/ and every destination exists.
//
// CommonJS: next.config.js loads it with require.

/** Settings tabs that became their own pages: /settings?tab=<tab>. */
const SETTINGS_TABS = {
  profile: '/settings/profile',
  email: '/settings/email',
  notifications: '/settings/notifications',
  preferences: '/settings/pricing',
}

/** @type {Array<{ source: string, destination: string }>} */
const MOVED = [
  // Setup pages that left the main sidebar for the Settings area.
  { source: '/templates', destination: '/settings/message-templates' },
  { source: '/content-library/prompts', destination: '/settings/ai-prompts' },
  { source: '/content-library/rules', destination: '/settings/writing-rules' },
  { source: '/content-library', destination: '/settings/content-library' },
  { source: '/content-library/:id', destination: '/settings/content-library/:id' },
  { source: '/copilot-knowledge', destination: '/settings/copilot-knowledge' },
  { source: '/approvals', destination: '/settings/approvals' },
  { source: '/users', destination: '/settings/team' },
  { source: '/team-members', destination: '/settings/staff-directory' },
  { source: '/settings/tenant', destination: '/settings/company' },
  { source: '/settings/attraction-aliases', destination: '/settings/attraction-names' },
  // Work pages that were filed under /settings.
  { source: '/settings/capacity', destination: '/departures?view=capacity' },
  { source: '/settings/copilot-analytics', destination: '/reports?tab=copilot' },
  // Merged into Reports' tabs.
  { source: '/analytics', destination: '/reports?tab=analytics' },
  { source: '/financial-reports', destination: '/reports?tab=finance' },
  { source: '/copilot-analytics', destination: '/reports?tab=copilot' },
  // Merged into the Inbox's channel tabs.
  { source: '/conversations', destination: '/inbox?channel=all' },
  { source: '/whatsapp-inbox', destination: '/inbox?channel=whatsapp' },
  // The two quote lists, now tabs of /quotes (each quote keeps its address).
  { source: '/quotes/b2c', destination: '/quotes?tab=b2c' },
  { source: '/quotes/b2b', destination: '/quotes?tab=b2b' },
  // Client follow-ups, now a tab of Tasks.
  { source: '/followups', destination: '/tasks?type=follow-up' },
  // The capacity calendar, now a view of Departures.
  { source: '/departures/capacity', destination: '/departures?view=capacity' },
  // The supplier network search, now a tab of Suppliers.
  { source: '/network-suppliers', destination: '/suppliers?tab=network' },
  // Receivables, now the Unpaid tab of Invoices.
  { source: '/accounts-receivable', destination: '/invoices?tab=unpaid' },
  // Receipts, now a tab of Payments.
  { source: '/receipts', destination: '/payments?tab=receipts' },
  // Supplier invoices and Payables, now the two tabs of Supplier bills (each
  // supplier invoice keeps its address, /supplier-invoices/<id>).
  { source: '/supplier-invoices', destination: '/supplier-bills' },
  { source: '/accounts-payable', destination: '/supplier-bills?tab=payables' },
  // Signatures, now a tab of Email & signature.
  { source: '/settings/email-signatures', destination: '/settings/email?tab=signatures' },
  // Transport packages, removed 2026-12-05: transport rates by pickup area
  // price the same days (lib/pricing/cruise-stops).
  { source: '/b2b/pricing-rules', destination: '/rates/transportation' },
  { source: '/docs/b2b-pricing-rules', destination: '/docs/tours-rates' },
]

function navRedirects() {
  return [
    ...Object.entries(SETTINGS_TABS).map(([tab, destination]) => ({
      source: '/settings',
      has: [{ type: 'query', key: 'tab', value: tab }],
      destination,
      permanent: true,
    })),
    ...MOVED.map(r => ({ ...r, permanent: true })),
    // Bare /settings opens the Account group, which everyone has. Here and
    // not only in app/settings/page.tsx: the middleware's admin-only
    // '/settings' rule would turn a manager away before the page ran.
    { source: '/settings', destination: '/settings/profile', permanent: false },
  ]
}

module.exports = { MOVED, SETTINGS_TABS, navRedirects }
