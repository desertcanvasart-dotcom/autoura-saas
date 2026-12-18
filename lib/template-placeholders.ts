// lib/template-placeholders.ts
import { DEFAULT_DEPOSIT_DUE_DAYS } from '@/lib/bookings/deposit-rule'
import { getCurrencySymbol } from '@/lib/currency'
import { escapeHtml } from '@/lib/html-escape'
// Utility functions for template placeholder replacement

/**
 * Extract all {{placeholder}} patterns from text
 */
export function getPlaceholders(text: string): string[] {
  const regex = /\{\{\s*(\w+)\s*\}\}/g
  const matches: string[] = []
  let match

  while ((match = regex.exec(text)) !== null) {
    if (!matches.includes(match[1])) {
      matches.push(match[1])
    }
  }

  return matches
}

/**
 * A template body ready for the HTML email editor. The starter templates
 * (lib/templates/starter-customer-templates.ts) are plain text with line
 * breaks; pasted into the editor as they were, every break vanished and the
 * email arrived as one paragraph. Plain text becomes paragraphs (escaped);
 * a body that is already HTML is left as it is. Placeholders survive both.
 */
export function templateBodyHtml(content: string): string {
  const text = String(content ?? '')
  if (/<(p|div|br|table|ul|ol|h[1-6]|span|a|strong|b|em|i)\b[^>]*>/i.test(text)) return text
  return text
    .replace(/\r\n/g, '\n')
    .trim()
    .split(/\n{2,}/)
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => `<p>${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`)
    .join('')
}

/** The {{placeholders}} still in a text — what nobody filled in. */
export function unfilledPlaceholders(...texts: Array<string | null | undefined>): string[] {
  return getPlaceholders(texts.filter(Boolean).join(' '))
}

/**
 * Replace all {{placeholder}} with actual values.
 *
 * `escape: true` HTML-escapes each value — for an HTML body. Values are
 * client, partner and typed-in text; pasted raw into the email body, a name
 * like "Smith & <b>Sons</b>" became markup (documents audit, round 12).
 * Plain-text uses (the subject) stay unescaped, or they would show "&amp;".
 */
export function replacePlaceholders(
  text: string,
  data: Record<string, string | undefined>,
  options: { escape?: boolean } = {}
): string {
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) => {
    const value = data[key]
    if (value === undefined) return match
    if (!options.escape) return value
    // In an HTML body a web address is a link the client can click (a
    // payment link, a trip page). Only http(s): anything else stays text.
    const url = safeUrl(value)
    return url ? `<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>` : escapeHtml(value)
  })
}

/** The value as a web address when it is exactly one http(s) address, else null. */
export function safeUrl(value: string): string | null {
  const v = value.trim()
  if (!/^https?:\/\/[^\s"'<>`]+$/i.test(v)) return null
  try {
    const u = new URL(v)
    return u.protocol === 'http:' || u.protocol === 'https:' ? v : null
  } catch {
    return null
  }
}

/** Today plus the agency's deposit days (the bookings' default when unset). */
export function depositDueDate(depositDueDays: number | null | undefined, today: Date = new Date()): Date {
  const days = typeof depositDueDays === 'number' && Number.isFinite(depositDueDays) && depositDueDays >= 0
    ? depositDueDays
    : DEFAULT_DEPOSIT_DUE_DAYS
  const d = new Date(today)
  d.setDate(d.getDate() + days)
  return d
}

/**
 * Format currency based on currency code
 */
function formatCurrency(amount: number | string | undefined, currency: string = 'EUR'): string {
  if (amount === undefined || amount === null) return ''
  const num = typeof amount === 'string' ? parseFloat(amount) : amount
  if (isNaN(num)) return ''
  
  return `${getCurrencySymbol(currency)}${num.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
}

/**
 * Format date in a readable format
 */
function formatDate(date: string | Date | undefined): string {
  if (!date) return ''
  const d = new Date(date)
  if (isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-US', { 
    month: 'long', 
    day: 'numeric', 
    year: 'numeric' 
  })
}

/**
 * Format date range
 */
function formatDateRange(startDate: string | Date | undefined, endDate: string | Date | undefined): string {
  if (!startDate || !endDate) return ''
  const start = new Date(startDate)
  const end = new Date(endDate)
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return ''
  
  const startMonth = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const endFormatted = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  
  return `${startMonth} - ${endFormatted}`
}

/**
 * Format payment status for display
 */
function formatPaymentStatus(status: string | undefined): string {
  if (!status) return ''
  const statusMap: Record<string, string> = {
    'not_paid': 'Not Paid',
    'deposit_paid': 'Deposit Paid',
    'partial_paid': 'Partially Paid',
    'fully_paid': 'Fully Paid',
    'overdue': 'Overdue',
  }
  return statusMap[status] || status.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
}

/**
 * Build placeholder data from client and trip info
 */
export function buildPlaceholderData(
  client?: {
    name?: string
    email?: string
    phone?: string
  },
  trip?: {
    name?: string
    startDate?: string | Date
    endDate?: string | Date
    totalDays?: number
    numAdults?: number
    numChildren?: number
    totalCost?: number
    depositAmount?: number
    balanceDue?: number
    totalPaid?: number
    currency?: string
    paymentStatus?: string
    itineraryCode?: string
  },
  company?: {
    name?: string
    agentName?: string
    email?: string
    phone?: string
    /** Settings → Organization → deposit due days. */
    depositDueDays?: number | null
  }
): Record<string, string> {
  const data: Record<string, string> = {}
  const currency = trip?.currency || 'EUR'

  // Client data
  if (client?.name) {
    data.client_name = client.name
    data.client_first_name = client.name.split(' ')[0]
  }
  if (client?.email) data.client_email = client.email
  if (client?.phone) data.client_phone = client.phone

  // Trip data
  if (trip?.name) data.trip_name = trip.name
  if (trip?.itineraryCode) {
    data.itinerary_code = trip.itineraryCode
    data.booking_ref = trip.itineraryCode
    data.confirmation_number = trip.itineraryCode
  }
  if (trip?.startDate) data.start_date = formatDate(trip.startDate)
  if (trip?.endDate) data.end_date = formatDate(trip.endDate)
  if (trip?.startDate && trip?.endDate) {
    data.trip_dates = formatDateRange(trip.startDate, trip.endDate)
  }
  if (trip?.totalDays) data.total_days = `${trip.totalDays} days`
  if (trip?.numAdults !== undefined) data.num_adults = trip.numAdults.toString()
  if (trip?.numChildren !== undefined) data.num_children = trip.numChildren.toString()
  if (trip?.numAdults !== undefined && trip?.numChildren !== undefined) {
    data.total_travelers = (trip.numAdults + trip.numChildren).toString()
  }

  // Financial data
  if (trip?.totalCost !== undefined) data.total = formatCurrency(trip.totalCost, currency)
  if (trip?.depositAmount !== undefined) data.deposit = formatCurrency(trip.depositAmount, currency)
  if (trip?.balanceDue !== undefined) data.balance = formatCurrency(trip.balanceDue, currency)
  if (trip?.totalPaid !== undefined) data.total_paid = formatCurrency(trip.totalPaid, currency)
  if (trip?.currency) data.currency = trip.currency
  if (trip?.paymentStatus) data.payment_status = formatPaymentStatus(trip.paymentStatus)

  // Company data
  if (company?.name) data.company_name = company.name
  if (company?.agentName) data.agent_name = company.agentName
  if (company?.email) data.company_email = company.email
  if (company?.phone) data.company_phone = company.phone

  // Dynamic dates
  data.today = formatDate(new Date())
  
  // Due dates on the agency's own terms. These were invented: the deposit
  // always "today + 7" and the balance always 14 days before departure,
  // contradicting the deposit days in Settings and the payment terms the
  // agency's documents print (lib/contract-terms: balance before the tour).
  data.deposit_due_date = formatDate(depositDueDate(company?.depositDueDays))
  if (trip?.startDate) data.final_payment_due = formatDate(trip.startDate)

  return data
}

// Placeholder reference for documentation
export const PLACEHOLDER_REFERENCE = [
  { key: 'client_name', label: 'Full Name', example: 'John Smith' },
  { key: 'client_first_name', label: 'First Name', example: 'John' },
  { key: 'client_email', label: 'Email', example: 'john@example.com' },
  { key: 'client_phone', label: 'Phone', example: '+1 234 567 8900' },
  { key: 'trip_name', label: 'Trip Name', example: 'Cairo & Luxor Adventure' },
  { key: 'itinerary_code', label: 'Booking Reference', example: 'EGY-2024-001' },
  { key: 'start_date', label: 'Start Date', example: 'January 15, 2025' },
  { key: 'end_date', label: 'End Date', example: 'January 22, 2025' },
  { key: 'trip_dates', label: 'Date Range', example: 'Jan 15 - Jan 22, 2025' },
  { key: 'total_days', label: 'Duration', example: '7 days' },
  { key: 'total', label: 'Total Cost', example: '€3,500' },
  { key: 'deposit', label: 'Deposit Amount', example: '€1,050' },
  { key: 'balance', label: 'Balance Due', example: '€2,450' },
  { key: 'deposit_due_date', label: 'Deposit Due Date', example: 'December 1, 2024' },
  { key: 'payment_link', label: 'Payment Link', example: 'https://pay.example.com/abc123' },
  { key: 'final_payment_due', label: 'Balance Due Date', example: 'January 1, 2025' },
  { key: 'company_name', label: 'Company Name', example: 'Your Company' },
  { key: 'agent_name', label: 'Agent Name', example: 'Islam' },
  { key: 'company_phone', label: 'Company Phone', example: '+20 2 1234 5678' },
  { key: 'company_email', label: 'Company Email', example: 'info@yourcompany.com' },
  // Partner & supplier correspondence (seeded lifecycle templates use these)
  { key: 'partner_name', label: 'Partner Contact', example: 'Maria' },
  { key: 'partner_company', label: 'Partner Company', example: 'Sunrise Travel GmbH' },
  { key: 'supplier_name', label: 'Supplier Name', example: 'Nile View Hotel' },
  { key: 'details', label: 'Details / Changes', example: 'Room type upgraded to suite' },
  // Booking specifics in supplier templates — typed in when sending
  { key: 'guest_name', label: 'Guest Name', example: 'Mr & Mrs Smith' },
  { key: 'num_guests', label: 'Number of Guests', example: '2 adults' },
  { key: 'check_in', label: 'Check-in / Embarkation', example: 'January 15, 2025' },
  { key: 'check_out', label: 'Check-out / Disembarkation', example: 'January 18, 2025' },
  { key: 'room_details', label: 'Rooms / Cabins', example: '1 double, sea view' },
  { key: 'meal_plan', label: 'Meal Plan', example: 'Half board' },
  // Rate requests to transport companies and guides (Ask for rates)
  { key: 'service_list', label: 'Lines or days asked about', example: '• Sun 14 Mar 2027, Luxor: Airport to hotel' },
  { key: 'requirements', label: 'Vehicle or language asked for', example: 'A vehicle for 4 people with luggage' },
  { key: 'nights', label: 'Nights', example: '4' },
  { key: 'service_date', label: 'Service Date', example: 'January 16, 2025' },
  { key: 'pickup_time', label: 'Pickup Time', example: '08:00' },
  { key: 'pickup_location', label: 'Pickup Location', example: 'Hotel lobby' },
  { key: 'dropoff_location', label: 'Drop-off Location', example: 'Cairo Airport' },
  { key: 'vehicle_type', label: 'Vehicle', example: 'Minivan' },
  { key: 'guide_language', label: 'Guide Language', example: 'Spanish' },
  // B2B partner templates — typed in when sending
  { key: 'group_name', label: 'Group Name', example: 'Sunrise Travel — Spring group' },
  { key: 'season', label: 'Season', example: 'Winter 2025/26' },
  { key: 'valid_until', label: 'Valid Until', example: 'April 30, 2026' },
  { key: 'due_date', label: 'Due Date', example: 'March 1, 2026' },
  { key: 'statement_period', label: 'Statement Period', example: 'January 2026' },
  { key: 'commission_amount', label: 'Commission Amount', example: '1,250.00' },
  // Internal (team) templates
  { key: 'team_member_name', label: 'Team Member', example: 'Sara' },
  { key: 'incident_time', label: 'Incident Date & Time', example: 'Jan 16, 14:30' },
  { key: 'actions_taken', label: 'Actions Taken', example: 'Replacement vehicle sent' },
  { key: 'follow_up', label: 'Follow-up / Next Steps', example: 'Call the client tomorrow' },
]