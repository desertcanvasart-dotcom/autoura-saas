// ============================================
// PDF GENERATOR - ITINERARY QUOTE
// File: lib/pdf-generator.ts
// ============================================

import { pricedWithChildren, tripPartyText } from '@/lib/quotes/quote-travellers'
import { roundLinesToTotal } from '@/lib/currency-totals'
import { readStandardLines, standardItems } from '@/lib/customer-page/standard-lines'
import { applyDocumentFont, type JsPdfFont } from '@/lib/pdf/jspdf-font'
import { jsPDF } from 'jspdf'
import { ownHotelsNote, readOwnHotels } from '@/lib/quotes/own-hotels'
import { overnightProperty, overnightLabel, propertyFromService } from '@/lib/itineraries/overnight-property'
import type { PdfNameMask } from '@/lib/customer-page/property-names'
import { formatDateOnly } from '@/lib/date-utils'
import { identityFooterLine, brandColorRgb, tint, type CompanyIdentity } from './company-identity'
import { effectiveItineraryTotal, serviceClientPrice, type PricedService } from '@/lib/itinerary-client-total'
import { dayDrives, documentDriveLine, ticketLine } from '@/lib/maps/day-drives'
import type { RoadTimeRow } from '@/lib/maps/road-times'
import { cleanServiceName, sayer, type TripWording } from '@/lib/itineraries/wording'

// ============================================
// TYPES
// ============================================

interface Service {
  id: string
  service_type: string
  service_name: string
  /** The hotel or ship for an accommodation/cruise line. */
  supplier_name?: string | null
  quantity: number
  rate_eur?: number
  rate_non_eur?: number
  total_cost: number
  notes?: string
}

interface DayWithServices {
  id: string
  day_number: number
  date: string
  city: string
  title: string
  description: string
  overnight_city: string
  /** How the day moves, for its road line (lib/maps/day-drives). */
  intercity?: string | null
  transport_type?: string | null
  is_cruise_day?: boolean | null
  day_type?: string | null
  services?: Service[]
}

interface Itinerary {
  id: string
  itinerary_code: string
  client_name: string
  client_email?: string
  client_phone?: string
  trip_name: string
  start_date: string
  end_date: string
  total_days: number
  num_adults: number
  num_children: number
  currency: string
  total_cost: number
  status: string
  notes?: string
  tier?: string
  /** The nights the customer books themselves (514). */
  own_hotels?: unknown
}

interface AggregatedService {
  name: string
  type: string
  quantity: number
  total: number
  rate: number
}

interface PDFOptions {
  showPricingBreakdown?: boolean  // true = show service breakdown, false = total only
  showServiceDetails?: boolean    // show individual service lines
  /** Noto Sans JP for non-Latin text (lib/pdf/jspdf-font); omitted = Helvetica. */
  font?: JsPdfFont | null
  /** The company's own road times (migration 497) for the days' "About 3h30
   *  by road from Luxor" line (lib/maps/day-drives); the shared figures apply
   *  without them. */
  roadTimes?: RoadTimeRow[]
  /** Hotel and ship names written as their category until the deposit,
   *  worked out on the server (GET /api/itineraries/[id]/hotel-names?pdf=1,
   *  lib/customer-page/property-names). Omitted = names, as for the team. */
  nameMask?: PdfNameMask | null
  /** tenants.customer_page: the company's own included / not included lines
   *  for every trip (lib/customer-page/standard-lines). */
  customerPage?: unknown
  /** The customer's language, once every sentence is approved
   *  (GET /api/itineraries/[id]/language). Omitted = English. */
  wording?: TripWording | null
}

/**
 * The trip with the server's categories in place of hotel and ship names,
 * before anything is drawn: the overview's Overnight column, the day text and
 * the price breakdown all read from these, so none can print a name. A night
 * line the mask does not know (added since it was read) prints as "Hotel" /
 * "Nile cruise", never its name.
 */
export function applyPdfNameMask(itinerary: Itinerary, days: DayWithServices[], mask: PdfNameMask | null | undefined): { itinerary: Itinerary; days: DayWithServices[] } {
  if (!mask) return { itinerary, days }
  return {
    itinerary: { ...itinerary, trip_name: mask.tripName ?? itinerary.trip_name },
    days: days.map(d => {
      const md = mask.days[d.id]
      return {
        ...d,
        ...(md ? { title: md.title ?? d.title, description: md.description ?? d.description, overnight_city: md.overnight_city ?? d.overnight_city } : {}),
        services: (d.services ?? []).map(sv => {
          const ms = mask.services[sv.id]
          if (ms) return { ...sv, service_name: ms.service_name ?? sv.service_name, supplier_name: ms.supplier_name ?? sv.supplier_name }
          const night = propertyFromService(sv as never)
          if (!night) return sv
          const generic = night.kind === 'cruise' ? 'Nile cruise' : 'Hotel'
          return { ...sv, service_name: generic, supplier_name: generic }
        }),
      }
    }),
  }
}

const DEFAULT_OPTIONS: PDFOptions = {
  showPricingBreakdown: false,
  showServiceDetails: true
}

// ============================================
// HELPER FUNCTIONS
// ============================================

/** The inclusions a trip's services stand for, in a fixed order. */
export function tripInclusions(services: Array<{ service_type?: string | null; service_name?: string | null }>): string[] {
  const types = new Set(services.map(s => String(s.service_type ?? '').toLowerCase()))
  const has = (...t: string[]) => t.some(x => types.has(x))
  const out: string[] = []
  if (has('accommodation', 'hotel')) out.push('Accommodation as listed in the itinerary')
  if (has('cruise')) out.push('Cruise as listed in the itinerary')
  if (has('transportation', 'transport', 'transfer')) out.push('Transport for the transfers and tours listed')
  if (has('guide')) out.push('Guiding for the tours listed')
  if (has('entrance', 'entrance_fee', 'activity', 'tour', 'excursion')) out.push('Entrance fees for the sites listed')
  if (has('meal', 'breakfast', 'lunch', 'dinner')) out.push('Meals as listed in the itinerary')
  if (has('flight')) out.push('Flights as listed in the itinerary')
  if (services.some(s => /\bwater\b/i.test(String(s.service_name ?? '')) || String(s.service_type ?? '').toLowerCase() === 'water')) out.push('Bottled water')
  return out
}

/**
 * Format date for display
 */
function formatDate(dateStr: string, locale: string): string {
  if (!dateStr) return ''
  return formatDateOnly(dateStr, locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })
}

/**
 * Format short date (day + month only)
 */
function formatShortDate(dateStr: string, locale: string): string {
  if (!dateStr) return ''
  return formatDateOnly(dateStr, locale, {
    day: 'numeric',
    month: 'short'
  })
}

/**
 * Draw a simple table
 */
function drawTable(
  doc: jsPDF,
  startY: number,
  headers: string[],
  rows: string[][],
  colWidths: number[],
  margin: number,
  brand: [number, number, number],
  brandTintLight: [number, number, number]
): number {
  const rowHeight = 8
  const headerHeight = 10
  const width = colWidths.reduce((a, b) => a + b, 0)
  const pageHeight = doc.internal.pageSize.getHeight()
  let y = startY
  let segmentStart = startY
  let x = margin + 2

  // The header row, drawn again at the top of every page the table runs onto.
  const drawHeader = () => {
    doc.setFillColor(...brand)
    doc.rect(margin, y, width, headerHeight, 'F')
    doc.setFontSize(9)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(255, 255, 255)
    x = margin + 2
    headers.forEach((header, i) => {
      doc.text(header, x, y + 7)
      x += colWidths[i]
    })
    y += headerHeight
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(60, 60, 60)
  }
  // The border around the rows on the current page. It was drawn once, at the
  // end, from the first page's top — a negative-height frame on the last page
  // and none on the first when the table broke across pages.
  const drawBorder = () => {
    doc.setDrawColor(200, 200, 200)
    doc.setLineWidth(0.3)
    doc.rect(margin, segmentStart, width, y - segmentStart)
  }

  drawHeader()

  rows.forEach((row, rowIndex) => {
    // A long service list continues on a new page instead of running off it.
    if (y + rowHeight > pageHeight - 20) {
      drawBorder()
      doc.addPage()
      y = margin
      segmentStart = y
      drawHeader()
    }
    // Alternate row background
    if (rowIndex % 2 === 0) {
      doc.setFillColor(...brandTintLight)
      doc.rect(margin, y, width, rowHeight, 'F')
    }

    x = margin + 2
    doc.setFontSize(9)
    row.forEach((cell, i) => {
      // Truncate if too long
      const maxWidth = colWidths[i] - 4
      let text = cell || ''
      while (doc.getTextWidth(text) > maxWidth && text.length > 0) {
        text = text.slice(0, -1)
      }
      if (text !== cell && text.length > 0) {
        text = text.slice(0, -2) + '..'
      }
      doc.text(text, x, y + 5.5)
      x += colWidths[i]
    })

    y += rowHeight
  })

  drawBorder()

  return y + 5
}

// ============================================
// MAIN EXPORT FUNCTION
// ============================================

export function generateItineraryPDF(
  itinerary: Itinerary, 
  days: DayWithServices[],
  options: PDFOptions = DEFAULT_OPTIONS,
  // The operator whose document this is. Blank = no line, never a default
  // brand — this generator used to print Travel2Egypt on every tenant's
  // itineraries (lib/company-identity.ts has the story).
  company: CompanyIdentity = { name: '' }
): jsPDF {


  const opts = { ...DEFAULT_OPTIONS, ...options }
  ;({ itinerary, days } = applyPdfNameMask(itinerary, days ?? [], opts.nameMask))
  const { phrase, say, lines: sayLines, title, road, party, locale, money } = sayer(opts.wording)
  // The currency's own decimals and separators — "JPY450000.00" was the yen
  // total, beside an email body reading "¥450,000".
  const formatCurrency = (amount: number, code: string) => money(Number(amount), code)

  // Tenant brand when set; the existing olive otherwise, with the light panel
  // tints derived from whatever the brand is so panels always match.
  const brand = brandColorRgb(company, [100, 124, 71])
  const brandTintLight = tint(brand, 0.93)   // was 248,250,245
  const brandTintPanel = tint(brand, 0.9)    // was 245,247,241

  try {
    if (!itinerary) {
      throw new Error('Itinerary data is required')
    }

    if (!days || !Array.isArray(days)) {
      days = []
    }

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    })
    // Noto Sans JP when the document has text Helvetica cannot draw (lib/pdf/jspdf-font).
    applyDocumentFont(doc, opts.font)

    const pageWidth = doc.internal.pageSize.getWidth()
    const pageHeight = doc.internal.pageSize.getHeight()
    const margin = 15
    const contentWidth = pageWidth - 2 * margin
    let yPos = margin

    const currency = itinerary.currency || 'EUR'

    // ============================================
    // HEADER
    // ============================================

    doc.setFontSize(24)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...brand)
    let headerNameX = margin
    if (company.logoDataUrl) {
      try {
        doc.addImage(company.logoDataUrl, margin, yPos - 2, 14, 14)
        headerNameX = margin + 17
      } catch { /* bad image data — text-only header */ }
    }
    if (company.name) doc.text(company.name, headerNameX, yPos + 8)

    doc.setFontSize(10)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(100, 100, 100)
    doc.text(phrase('Quote: {code}', { code: itinerary.itinerary_code || 'N/A' }), pageWidth - margin, yPos + 5, { align: 'right' })
    doc.text(phrase('Date: {date}', { date: formatDate(new Date().toISOString(), locale) }), pageWidth - margin, yPos + 10, { align: 'right' })

    yPos += 20

    // Divider
    doc.setDrawColor(100, 124, 71)
    doc.setLineWidth(0.5)
    doc.line(margin, yPos, pageWidth - margin, yPos)

    yPos += 10

    // ============================================
    // TRIP TITLE
    // ============================================

    doc.setFontSize(18)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(40, 40, 40)
    doc.text(itinerary.trip_name ? say(itinerary.trip_name) : phrase('Tour Package'), margin, yPos)

    yPos += 10

    // ============================================
    // TRIP INFO
    // ============================================

    doc.setFontSize(10)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(80, 80, 80)

    const infoLines = [
      phrase('Client: {name}', { name: itinerary.client_name || 'N/A' }),
      phrase('Travel Dates: {from} - {to}', { from: formatDate(itinerary.start_date, locale), to: formatDate(itinerary.end_date, locale) }),
      phrase('Duration: {n} days', { n: itinerary.total_days || 0 }),
      phrase('Travelers: {who}', { who: party(tripPartyText(itinerary) ?? `${itinerary.num_adults || 0} adult${(itinerary.num_adults || 0) > 1 ? 's' : ''}${(itinerary.num_children || 0) > 0 ? `, ${itinerary.num_children} child${(itinerary.num_children || 0) > 1 ? 'ren' : ''}` : ''}`) }),
    ]

    if (itinerary.tier) {
      infoLines.push(phrase('Package: {tier} Tier', { tier: say(itinerary.tier.charAt(0).toUpperCase() + itinerary.tier.slice(1)) }))
    }

    infoLines.forEach(line => {
      doc.text(line, margin, yPos)
      yPos += 5
    })

    yPos += 10

    // ============================================
    // ITINERARY OVERVIEW TABLE
    // ============================================

    if (days.length > 0) {
      doc.setFontSize(14)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...brand)
      doc.text(phrase('ITINERARY OVERVIEW'), margin, yPos)

      yPos += 8

      const night = (day: DayWithServices) => {
        const property = overnightProperty(day.services as never)
        const label = overnightLabel(property, day.overnight_city)
        if (!property) return say(label)
        return label === property.name ? say(label) : `${say(property.name)}, ${say(day.overnight_city.trim())}`
      }

      // Build table data - clean the titles to avoid "Day X: Day X:"
      const daysData = days.map(day => [
        phrase('Day {n}', { n: day.day_number || '?' }),
        formatShortDate(day.date, locale),
        title(day.title, day.day_number),
        // The hotel or ship, not just the city (lib/itineraries/overnight-property).
        night(day)
      ])

      yPos = drawTable(doc, yPos, ['Day', 'Date', 'Activities', 'Overnight'].map(h => phrase(h)), daysData, [20, 25, 90, 45], margin, brand, brandTintLight)

      yPos += 5
    }

    // ============================================
    // DAY DETAILS
    // ============================================

    // A new page when the next line would cross the footer. Only the start of
    // each block was checked, so a long day description or a long list ran
    // past the footer and off the page — text the client never saw.
    const FOOTER_SPACE = 20
    const ensureRoom = (height: number) => {
      if (yPos + height > pageHeight - FOOTER_SPACE) {
        doc.addPage()
        yPos = margin
      }
    }

    // "About 3h30 by road from Luxor" under the days that drive.
    const roadLines = new Map<number, string>()
    const driveDays = days.map(d => ({ ...d, ticket: (d.services ?? []).some(sv => ticketLine(sv.service_type)) }))
    for (const drive of dayDrives(driveDays, opts.roadTimes ?? [])) {
      const line = documentDriveLine(drive)
      if (line) roadLines.set(drive.day_number, line)
    }

    days.forEach((day, index) => {
      if (yPos > pageHeight - 60) {
        doc.addPage()
        yPos = margin
      }

      // Day header box
      doc.setFillColor(...brandTintPanel)
      doc.rect(margin, yPos - 3, contentWidth, 10, 'F')

      doc.setFontSize(11)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(74, 92, 53)

      // FIX: Clean the title to avoid "Day X: Day X:" duplication
      const cleanedTitle = title(day.title, day.day_number)
      doc.text(`${phrase('Day {n}', { n: day.day_number || index + 1 })}: ${cleanedTitle}`, margin + 3, yPos + 3)

      doc.setFontSize(9)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(120, 120, 120)
      doc.text(formatShortDate(day.date, locale), pageWidth - margin - 3, yPos + 3, { align: 'right' })

      yPos += 12

      const roadLine = roadLines.get(day.day_number)
      if (roadLine) {
        doc.setFontSize(8)
        doc.setFont('helvetica', 'italic')
        doc.setTextColor(110, 110, 110)
        doc.text(road(roadLine), margin + 5, yPos)
        yPos += 5
      }

      // Description
      if (day.description) {
        doc.setFontSize(9)
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(60, 60, 60)

        const lines = doc.splitTextToSize(sayLines(day.description), contentWidth - 10) as string[]
        for (const line of lines) {
          ensureRoom(4)
          doc.text(line, margin + 5, yPos)
          yPos += 4
        }
        yPos += 5
      }

      yPos += 5
    })

    // ============================================
    // PRICING SUMMARY
    // ============================================

    if (yPos > pageHeight - 100) {
      doc.addPage()
      yPos = margin
    }

    doc.setFontSize(14)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...brand)
    doc.text(phrase('PRICING SUMMARY'), margin, yPos)

    yPos += 8

    // Show service breakdown only if enabled
    if (opts.showPricingBreakdown && opts.showServiceDetails) {
      // Aggregate services across all days — at the CLIENT's price. This
      // printed each line's total_cost, the supplier cost, under a TOTAL PRICE
      // that is the client's: the lines summed to 2,400 under a 3,000 total,
      // so the client could read the margin and every supplier rate.
      const marginPercent = (itinerary as { margin_percent?: unknown }).margin_percent
      const serviceMap = new Map<string, AggregatedService>()

      days.forEach((day) => {
        if (!day.services || !Array.isArray(day.services)) return

        day.services
          .filter((s) => s && serviceClientPrice(s as PricedService, marginPercent) > 0)
          .forEach((service) => {
            const name = cleanServiceName(service.service_name, service.service_type)
            const key = `${service.service_type}-${name}`
            const price = serviceClientPrice(service as PricedService, marginPercent)

            if (serviceMap.has(key)) {
              const existing = serviceMap.get(key)!
              existing.quantity += service.quantity || 0
              existing.total += price
              existing.rate = existing.quantity > 0 ? existing.total / existing.quantity : existing.total
            } else {
              const qty = service.quantity || 1
              const total = price
              serviceMap.set(key, {
                name,
                type: service.service_type,
                quantity: qty,
                total,
                rate: qty > 0 ? total / qty : total
              })
            }
          })
      })

      // Rounded together, so the rows add up to the total box: rounded one by
      // one, yen rows summed to a few yen off the TOTAL PRICE.
      const services = Array.from(serviceMap.values())
      const rowTotals = roundLinesToTotal(services.map(s => s.total), currency)
      const serviceRows = services.map((s, i) => [
        say(s.name),
        s.quantity.toString(),
        formatCurrency(s.quantity > 0 ? rowTotals[i] / s.quantity : rowTotals[i], currency),
        formatCurrency(rowTotals[i], currency)
      ])

      if (serviceRows.length > 0) {
        yPos = drawTable(doc, yPos, ['Service', 'Qty', 'Rate', 'Total'].map(h => phrase(h)), serviceRows, [85, 20, 35, 40], margin, brand, brandTintLight)
      } else {
        doc.setFontSize(10)
        doc.setFont('helvetica', 'italic')
        doc.setTextColor(150, 150, 150)
        doc.text(phrase('No services calculated yet'), margin, yPos)
        yPos += 10
      }
    } else {
      // Total only - no breakdown
      doc.setFontSize(10)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(80, 80, 80)
      doc.text(phrase('Package includes all services as per itinerary.'), margin, yPos)
      yPos += 10
    }

    // ============================================
    // TOTAL BOX
    // ============================================

    yPos += 5
    // The total box (22 mm) and the per-person line below it stay on one page:
    // they were drawn wherever the table ended, on top of the footer or off
    // the page — a client PDF without its total.
    ensureRoom(22 + 10)
    // The services' client total, as the itinerary page and the client email
    // show it: the stored total_cost is a cache that is often 0, so the
    // email said EUR 3,000 while the attached PDF said EUR 0.00.
    const totalPrice = effectiveItineraryTotal(
      { total_cost: itinerary.total_cost ?? null, margin_percent: (itinerary as { margin_percent?: unknown }).margin_percent, sale: (itinerary as { sale?: unknown }).sale },
      days.flatMap(day => (day.services || []) as PricedService[])
    )
    const totalPax = (itinerary.num_adults || 0) + (itinerary.num_children || 0)

    doc.setFillColor(...brand)
    doc.roundedRect(pageWidth - margin - 80, yPos, 80, 22, 2, 2, 'F')

    doc.setFontSize(9)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(255, 255, 255)
    doc.text(phrase('TOTAL PRICE'), pageWidth - margin - 75, yPos + 7)

    doc.setFontSize(16)
    doc.setFont('helvetica', 'bold')
    doc.text(formatCurrency(totalPrice, currency), pageWidth - margin - 5, yPos + 17, { align: 'right' })

    yPos += 32

    // Per person cost (if multiple travelers). Not with child prices: the
    // average is nobody's price.
    if (!pricedWithChildren(itinerary) && totalPax > 1 && totalPrice > 0) {
      doc.setFontSize(9)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(100, 100, 100)
      const perPerson = totalPrice / totalPax
      doc.text(phrase('({amount} per person)', { amount: formatCurrency(perPerson, currency) }), pageWidth - margin, yPos, { align: 'right' })
      yPos += 10
    }

    // ============================================
    // INCLUSIONS
    // ============================================

    if (yPos > pageHeight - 70) {
      doc.addPage()
      yPos = margin
    }

    // What THIS trip includes, read off its services. The list was fixed —
    // a private vehicle, an English-speaking guide, entrance fees, bottled
    // water — printed on a hotel-only trip as much as a full tour.
    const tripServices = days.flatMap(d => (d.services || []) as Array<{ service_type?: string | null; service_name?: string | null }>)
    const standard = standardItems(readStandardLines(opts.customerPage), tripServices.map(s => s.service_type))
    const line = (c: { heading: string; text: string | null }) => (c.text ? `${say(c.heading)}: ${say(c.text)}` : say(c.heading))
    const own = new Set(standard.included.map(c => c.heading.toLowerCase()))
    const inclusions = [...tripInclusions(tripServices).filter(i => !own.has(i.toLowerCase())).map(i => phrase(i)), ...standard.included.map(line)]

    if (inclusions.length > 0) {
      doc.setFontSize(12)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...brand)
      doc.text(phrase('INCLUSIONS'), margin, yPos)
      yPos += 6

      doc.setFontSize(9)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(60, 60, 60)
      inclusions.flatMap(item => doc.splitTextToSize(`• ${item}`, pageWidth - margin * 2 - 3) as string[]).forEach(text => {
        ensureRoom(5)
        doc.text(text, margin + 3, yPos)
        yPos += 5
      })
      yPos += 6
    }

    // ============================================
    // EXCLUSIONS
    // ============================================

    ensureRoom(6 + 4 * 5)
    doc.setFontSize(12)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...brand)
    doc.text(phrase('EXCLUSIONS'), margin, yPos)
    yPos += 6

    doc.setFontSize(9)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(60, 60, 60)

    const ownHotels = ownHotelsNote(readOwnHotels(itinerary.own_hotels))
    const exclusions = [
      ...(ownHotels ? [`${phrase('Hotels: you book your own.')} ${say(ownHotels)}`] : []),
      phrase('International flights'),
      phrase('Travel insurance'),
      phrase('Personal expenses and tips (optional)'),
      ...standard.notIncluded.map(line),
      phrase('Any items not mentioned in inclusions')
    ]

    exclusions.flatMap(item => doc.splitTextToSize(`• ${item}`, pageWidth - margin * 2 - 3) as string[]).forEach(line => {
      ensureRoom(5)
      doc.text(line, margin + 3, yPos)
      yPos += 5
    })

    yPos += 6

    // ============================================
    // PAYMENT TERMS
    // ============================================

    if (yPos > pageHeight - 35) {
      doc.addPage()
      yPos = margin
    }

    if (company.paymentTerms) {
      doc.setFontSize(12)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...brand)
      doc.text(phrase('PAYMENT TERMS'), margin, yPos)
      yPos += 6
    }

    doc.setFontSize(9)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(60, 60, 60)

    // The agency's own deposit and terms (Settings → Organization). This
    // printed "30% deposit… balance due 14 days before arrival" for everyone.
    const terms = company.paymentTerms ? (doc.splitTextToSize(opts.wording?.paymentTerms ?? company.paymentTerms, contentWidth - 6) as string[]) : []
    terms.forEach(term => {
      ensureRoom(5)
      doc.text(term, margin + 3, yPos)
      yPos += 5
    })

    // ============================================
    // FOOTER ON ALL PAGES
    // ============================================

    const totalPages = doc.getNumberOfPages()
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i)
      const footerY = pageHeight - 10

      doc.setDrawColor(200, 200, 200)
      doc.setLineWidth(0.3)
      doc.line(margin, footerY - 5, pageWidth - margin, footerY - 5)

      doc.setFontSize(8)
      doc.setTextColor(150, 150, 150)
      const footerLine = identityFooterLine(company)
      if (footerLine) doc.text(footerLine, pageWidth / 2, footerY, { align: 'center' })
      doc.text(phrase('Page {n} of {total}', { n: i, total: totalPages }), pageWidth - margin, footerY, { align: 'right' })
    }


    return doc

  } catch (error) {
    console.error('❌ PDF Generation Error:', error)
    throw error
  }
}

// ============================================
// DOWNLOAD HELPER
// ============================================

export function downloadItineraryPDF(
  itinerary: Itinerary, 
  days: DayWithServices[], 
  filename?: string,
  options?: PDFOptions
): void {
  const doc = generateItineraryPDF(itinerary, days, options)
  const clientName = (itinerary.client_name || 'Client').replace(/\s+/g, '_')
  const defaultFilename = `${itinerary.itinerary_code}_${clientName}.pdf`
  doc.save(filename || defaultFilename)
}

// ============================================
// CONVENIENCE EXPORTS
// ============================================

// Download with full breakdown
export function downloadWithBreakdown(itinerary: Itinerary, days: DayWithServices[], filename?: string): void {
  downloadItineraryPDF(itinerary, days, filename, { showPricingBreakdown: true, showServiceDetails: true })
}

// Download with total only (no service breakdown; the default)
export function downloadTotalOnly(itinerary: Itinerary, days: DayWithServices[], filename?: string): void {
  downloadItineraryPDF(itinerary, days, filename, { showPricingBreakdown: false, showServiceDetails: false })
}