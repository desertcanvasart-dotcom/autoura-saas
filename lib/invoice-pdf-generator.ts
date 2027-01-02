import { documentText, storedSentence } from '@/lib/customer-language/document-words'
import type { CustomerLanguage } from '@/lib/customer-language/languages'
import { tripCostBreakdown } from '@/lib/invoices/trip-cost-breakdown'
import { hasWideText } from '@/lib/pdf/line-units'
import { applyDocumentFont, type JsPdfFont } from '@/lib/pdf/jspdf-font'
import jsPDF from 'jspdf'
import { brandColorRgb, type CompanyIdentity } from './company-identity'
import { drawLetterhead, drawContinuationHeader, drawFooters, footerReserve } from './pdf-letterhead'

interface LineItem {
  description: string
  quantity: number
  unit_price: number
  amount: number
  /** An extra billed with the balance (lib/invoice-additions). */
  addition?: boolean
}

interface Invoice {
  id: string
  invoice_number: string
  invoice_type?: 'standard' | 'deposit' | 'final'
  deposit_percent?: number
  /** The whole trip's cost, when known. The breakdown otherwise works it back
   *  from deposit_percent — which was a guess for payment invoices (lib/payment-invoice). */
  trip_total?: number | null
  parent_invoice_id?: string | null
  client_name: string
  client_email: string
  line_items: LineItem[]
  subtotal: number
  tax_rate: number
  tax_amount: number
  discount_amount: number
  total_amount: number
  currency: string
  amount_paid: number
  balance_due: number
  status: string
  issue_date: string
  due_date: string
  notes: string | null
  payment_terms: string | null
  payment_instructions: string | null
}

/**
 * The agency's identity (Settings → Organization, lib/company-identity), plus
 * the older split address fields some callers still pass. Every line renders
 * only when present.
 */
export interface CompanyInfo extends CompanyIdentity {
  city?: string
  country?: string
  /** Older name for taxNumber. */
  taxId?: string
}

/** The letterhead identity: one address line, one tax number. */
function letterheadIdentity(company: CompanyInfo): CompanyIdentity {
  const address = [company.address, company.city, company.country].filter(Boolean).join(', ')
  return { ...company, address: address || undefined, taxNumber: company.taxNumber || company.taxId }
}

// The identity bug this replaced: the default here was Travel2Egypt with a
// FICTIONAL address ("123 Pyramids Road") and phone — so every tenant that did
// not pass a company printed another operator's name and made-up contact
// details on its invoices. The default is now blank: generators skip empty
// lines, and no line beats a wrong company. Callers pass the tenant's
// identity (lib/company-identity.ts).
const DEFAULT_COMPANY: CompanyInfo = { name: '' }

const INVOICE_COLORS: Record<string, [number, number, number]> = {
  deposit: [217, 119, 6], // Amber
  final: [5, 150, 105], // Emerald
  standard: [55, 65, 81], // Dark gray
}

export function generateInvoicePDF(
  invoice: Invoice, 
  company: CompanyInfo = DEFAULT_COMPANY,
  font?: JsPdfFont | null,
  /** The customer's (lib/customer-language/document-language). */
  language: CustomerLanguage = 'en'
): jsPDF {
  const text = documentText(language)
  const { w, fill } = text
  const formatCurrency = (amount: number, currency: string) => text.money(amount, currency)
  const formatDate = (date: string) => text.date(date, { day: text.language === 'ja' ? 'numeric' : '2-digit', month: 'short', year: 'numeric' })
  const said = (sentence: string) => storedSentence(sentence, text.language)
  const paymentTerms = invoice.payment_terms ? said(invoice.payment_terms) : invoice.payment_terms

  const doc = new jsPDF()
  // Noto Sans JP when the document has text Helvetica cannot draw (lib/pdf/jspdf-font).
  applyDocumentFont(doc, font)
  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 20
  const contentWidth = pageWidth - (margin * 2)
  let y = margin

  // Colors
  // Tenant brand when set; the olive default otherwise (visual no-op for
  // unbranded tenants).
  const primaryColor: [number, number, number] = brandColorRgb(company, [100, 124, 71])
  const darkGray: [number, number, number] = [55, 65, 81]
  const mediumGray: [number, number, number] = [107, 114, 128]
  const lightGray: [number, number, number] = [243, 244, 246]
  const amberColor: [number, number, number] = [217, 119, 6]
  const emeraldColor: [number, number, number] = [5, 150, 105]

  // Get invoice type configuration
  const invoiceType = invoice.invoice_type || 'standard'
  const typeConfig = {
    label: invoiceType === 'deposit' ? w.depositInvoice : invoiceType === 'final' ? w.finalInvoice : w.invoice,
    color: INVOICE_COLORS[invoiceType] ?? INVOICE_COLORS.standard,
  }

  // ============================================
  // HEADER: the agency's letterhead (lib/pdf-letterhead) — logo, name and
  // tagline; the agency's details are in the footer on every page.
  // ============================================

  const identity = { ...letterheadIdentity(company), footerLabels: { license: w.licenseNo, tax: w.taxNo } }
  const pageHeight = doc.internal.pageSize.getHeight()
  const brand = { r: primaryColor[0], g: primaryColor[1], b: primaryColor[2] }
  y = drawLetterhead(doc, identity, brand, {
    title: typeConfig.label,
    number: invoice.invoice_number,
    dateLine: fill(w.issued, { date: formatDate(invoice.issue_date) }),
  }, margin)

  // Invoice type badge (for deposit/final)
  if (invoiceType !== 'standard' && invoice.deposit_percent) {
    doc.setFontSize(10)
    doc.setTextColor(...typeConfig.color)
    doc.setFont('helvetica', 'bold')
    const badgeText = invoiceType === 'deposit'
      ? fill(w.depositBadge, { p: invoice.deposit_percent })
      : fill(w.balanceBadge, { p: invoice.deposit_percent })
    doc.text(badgeText, pageWidth - margin, y - 2, { align: 'right' })
    y += 6
  }

  // Content stops above the footer; a new page starts with the brand bar.
  const bottomLimit = pageHeight - footerReserve(doc, identity, contentWidth) - 4
  const ensureSpace = (needed: number): boolean => {
    if (y + needed <= bottomLimit) return false
    doc.addPage()
    y = drawContinuationHeader(doc, brand)
    return true
  }

  // ============================================
  // TRIP COST BREAKDOWN (for deposit/final invoices)
  // ============================================

  if (invoiceType !== 'standard' && invoice.deposit_percent) {
    const { fullTripCost, depositAmount, balanceAmount } = tripCostBreakdown({
      invoiceType,
      totalAmount: invoice.total_amount,
      depositPercent: invoice.deposit_percent,
      currency: invoice.currency,
      lineItems: invoice.line_items,
      tripTotal: invoice.trip_total,
    })

    // Background box
    doc.setFillColor(250, 250, 250)
    doc.roundedRect(margin, y - 2, contentWidth, 28, 3, 3, 'F')
    doc.setDrawColor(229, 231, 235)
    doc.setLineWidth(0.3)
    doc.roundedRect(margin, y - 2, contentWidth, 28, 3, 3, 'S')

    // Title
    doc.setFontSize(9)
    doc.setTextColor(...darkGray)
    doc.setFont('helvetica', 'bold')
    doc.text(w.costBreakdown, margin + 5, y + 5)

    y += 12

    // Three columns
    const col1X = margin + 5
    const col2X = margin + contentWidth * 0.35
    const col3X = margin + contentWidth * 0.70

    doc.setFontSize(8)
    doc.setTextColor(...mediumGray)
    doc.setFont('helvetica', 'normal')
    doc.text(w.fullTripCost, col1X, y)
    doc.text(fill(w.depositShare, { p: invoice.deposit_percent }), col2X, y)
    doc.text(w.balance, col3X, y)

    y += 5

    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...darkGray)
    doc.text(formatCurrency(fullTripCost, invoice.currency), col1X, y)
    doc.setTextColor(...amberColor)
    doc.text(formatCurrency(depositAmount, invoice.currency), col2X, y)
    doc.setTextColor(...emeraldColor)
    doc.text(formatCurrency(balanceAmount, invoice.currency), col3X, y)

    y += 18
  }

  // ============================================
  // INVOICE INFO & CLIENT SECTION
  // ============================================

  const leftColX = margin
  const rightColX = pageWidth / 2 + 10

  // Invoice details (left)
  doc.setFontSize(10)
  doc.setTextColor(...mediumGray)
  doc.setFont('helvetica', 'bold')
  // The values sit after the longest label: 35 mm in English, more where the
  // words are longer.
  const valueX = leftColX + Math.max(35, ...[w.invoiceNumber, w.issueDate, w.dueDate, w.status].map(l => doc.getTextWidth(l) + 4))
  doc.text(w.invoiceNumber, leftColX, y)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...darkGray)
  doc.text(invoice.invoice_number, valueX, y)

  // Bill To (right)
  doc.setTextColor(...mediumGray)
  doc.setFont('helvetica', 'bold')
  doc.text(w.billTo, rightColX, y)

  y += 6

  doc.setTextColor(...mediumGray)
  doc.setFont('helvetica', 'bold')
  doc.text(w.issueDate, leftColX, y)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...darkGray)
  doc.text(formatDate(invoice.issue_date), valueX, y)

  // Client name
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...darkGray)
  doc.text(invoice.client_name, rightColX, y)

  y += 6

  doc.setTextColor(...mediumGray)
  doc.setFont('helvetica', 'bold')
  doc.text(w.dueDate, leftColX, y)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...darkGray)
  // No due date: the payment terms below say when. "On Arrival" contradicted
  // a final invoice's own "payable before the first day of service".
  const dueDateText = invoice.due_date ? formatDate(invoice.due_date) : (invoiceType === 'final' ? w.seeTerms : '-')
  doc.text(dueDateText, valueX, y)

  // Client email
  if (invoice.client_email) {
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(...mediumGray)
    doc.text(invoice.client_email, rightColX, y)
  }

  y += 6

  // Status badge
  doc.setTextColor(...mediumGray)
  doc.setFont('helvetica', 'bold')
  doc.text(w.status, leftColX, y)
  
  const statusColors: Record<string, [number, number, number]> = {
    draft: [107, 114, 128],
    sent: [59, 130, 246],
    viewed: [147, 51, 234],
    partial: [249, 115, 22],
    paid: [34, 197, 94],
    overdue: [239, 68, 68],
    cancelled: [107, 114, 128]
  }
  
  const statusColor = statusColors[invoice.status] || statusColors.draft
  doc.setTextColor(...statusColor)
  doc.setFont('helvetica', 'bold')
  const statusText = w.statuses[invoice.status] ?? invoice.status.toUpperCase()
  doc.text(statusText, valueX, y)

  // Invoice type badge (next to status)
  if (invoiceType !== 'standard') {
    doc.setTextColor(...typeConfig.color)
    doc.text(`• ${w.types[invoiceType]}`, valueX + Math.max(25, doc.getTextWidth(statusText) + 4), y)
  }

  y += 12

  // ============================================
  // LINE ITEMS TABLE
  // ============================================

  const colDescription = margin + 3
  const colUnitPrice = margin + contentWidth * 0.70
  // Clear of the "Unit Price" heading, which is longer in some languages.
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  const colQty = Math.min(margin + contentWidth * 0.55, colUnitPrice - doc.getTextWidth(w.unitPrice) - 8)
  const colAmount = margin + contentWidth * 0.88

  // Drawn again at the top of a continuation page.
  const drawTableHeader = () => {
    doc.setFillColor(...primaryColor)
    doc.rect(margin, y, contentWidth, 10, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(9)
    doc.setFont('helvetica', 'bold')
    doc.text(w.description, colDescription, y + 7)
    doc.text(w.qty, colQty, y + 7, { align: 'center' })
    doc.text(w.unitPrice, colUnitPrice, y + 7, { align: 'right' })
    doc.text(w.amount, colAmount, y + 7, { align: 'right' })
    y += 10
  }

  ensureSpace(30)
  drawTableHeader()

  // Table rows
  doc.setTextColor(...darkGray)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)

  const lineItems = invoice.line_items || []
  
  lineItems.forEach((item, index) => {
    if (ensureSpace(10)) drawTableHeader()
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    // Alternate row background
    if (index % 2 === 0) {
      doc.setFillColor(...lightGray)
      doc.rect(margin, y, contentWidth, 10, 'F')
    }

    // Truncate long descriptions
    let description = said(item.description)
    if (description.length > 50) {
      description = description.substring(0, 47) + '...'
    }
    // Japanese and Chinese characters are twice as wide as Latin ones.
    if (hasWideText(description)) {
      const room = colQty - colDescription - 8
      const lines = doc.splitTextToSize(description, room) as string[]
      if (lines.length > 1) description = `${(doc.splitTextToSize(description, room - 4) as string[])[0]}…`
    }

    doc.setTextColor(...darkGray)
    doc.text(description, colDescription, y + 7)
    doc.text(String(item.quantity), colQty, y + 7, { align: 'center' })
    doc.text(formatCurrency(item.unit_price, invoice.currency), colUnitPrice, y + 7, { align: 'right' })
    doc.setFont('helvetica', 'bold')
    doc.text(formatCurrency(item.amount, invoice.currency), colAmount, y + 7, { align: 'right' })
    doc.setFont('helvetica', 'normal')

    y += 10
  })

  // Closing rule (a box around the rows cannot span a page break)
  doc.setDrawColor(...mediumGray)
  doc.setLineWidth(0.1)
  doc.line(margin, y, pageWidth - margin, y)

  y += 10
  ensureSpace(55)

  // ============================================
  // TOTALS SECTION
  // ============================================

  const totalsX = margin + contentWidth * 0.55
  const totalsValueX = margin + contentWidth - 3

  // Subtotal
  doc.setFontSize(10)
  doc.setTextColor(...mediumGray)
  doc.setFont('helvetica', 'normal')
  doc.text(w.subtotal, totalsX, y)
  doc.setTextColor(...darkGray)
  doc.text(formatCurrency(invoice.subtotal, invoice.currency), totalsValueX, y, { align: 'right' })
  y += 6

  // Tax (if applicable)
  if (Number(invoice.tax_amount) > 0) {
    doc.setTextColor(...mediumGray)
    doc.text(fill(w.tax, { p: invoice.tax_rate }), totalsX, y)
    doc.setTextColor(...darkGray)
    doc.text(formatCurrency(invoice.tax_amount, invoice.currency), totalsValueX, y, { align: 'right' })
    y += 6
  }

  // Discount (if applicable)
  if (Number(invoice.discount_amount) > 0) {
    doc.setTextColor(...mediumGray)
    doc.text(w.discount, totalsX, y)
    doc.setTextColor(34, 197, 94) // Green
    doc.text(`-${formatCurrency(invoice.discount_amount, invoice.currency)}`, totalsValueX, y, { align: 'right' })
    y += 6
  }

  // Total line
  doc.setDrawColor(...primaryColor)
  doc.setLineWidth(0.5)
  doc.line(totalsX, y, pageWidth - margin, y)
  y += 8

  // Total - with type-specific label
  doc.setFontSize(12)
  doc.setTextColor(...darkGray)
  doc.setFont('helvetica', 'bold')
  
  let totalLabel = w.total
  if (invoiceType === 'deposit') {
    totalLabel = w.depositAmount
  } else if (invoiceType === 'final') {
    totalLabel = w.balanceDue
  }
  
  doc.text(totalLabel, totalsX, y)
  doc.setTextColor(...typeConfig.color)
  doc.text(formatCurrency(invoice.total_amount, invoice.currency), totalsValueX, y, { align: 'right' })
  y += 10

  // Amount Paid
  if (Number(invoice.amount_paid) > 0) {
    doc.setFontSize(10)
    doc.setTextColor(...mediumGray)
    doc.setFont('helvetica', 'normal')
    doc.text(w.amountPaid, totalsX, y)
    doc.setTextColor(34, 197, 94)
    doc.text(formatCurrency(invoice.amount_paid, invoice.currency), totalsValueX, y, { align: 'right' })
    y += 6
  }

  // Balance Due
  if (Number(invoice.balance_due) > 0) {
    doc.setFontSize(11)
    doc.setTextColor(...darkGray)
    doc.setFont('helvetica', 'bold')
    doc.text(w.balanceDue, totalsX, y)
    doc.setTextColor(239, 68, 68) // Red
    doc.text(formatCurrency(invoice.balance_due, invoice.currency), totalsValueX, y, { align: 'right' })
    y += 6
  } else if (invoice.status === 'paid') {
    doc.setFontSize(11)
    doc.setTextColor(34, 197, 94) // Green
    doc.setFont('helvetica', 'bold')
    doc.text(w.paidInFull, totalsValueX, y, { align: 'right' })
    y += 6
  }

  y += 15

  // ============================================
  // PAYMENT TERMS & NOTES
  // ============================================

  if (paymentTerms || invoice.payment_instructions || invoice.notes) {
    // Divider
    doc.setDrawColor(...lightGray)
    doc.setLineWidth(0.5)
    doc.line(margin, y, pageWidth - margin, y)
    y += 10

    if (paymentTerms) {
      ensureSpace(doc.splitTextToSize(paymentTerms, contentWidth).length * 4 + 13)
      doc.setFontSize(9)
      doc.setTextColor(...primaryColor)
      doc.setFont('helvetica', 'bold')
      doc.text(w.paymentTerms, margin, y)
      y += 5
      doc.setTextColor(...mediumGray)
      doc.setFont('helvetica', 'normal')
      const termsLines = doc.splitTextToSize(paymentTerms, contentWidth)
      doc.text(termsLines, margin, y)
      y += termsLines.length * 4 + 8
    }

    if (invoice.payment_instructions) {
      ensureSpace(doc.splitTextToSize(invoice.payment_instructions, contentWidth).length * 4 + 13)
      doc.setFontSize(9)
      doc.setTextColor(...primaryColor)
      doc.setFont('helvetica', 'bold')
      doc.text(w.paymentInstructions, margin, y)
      y += 5
      doc.setTextColor(...mediumGray)
      doc.setFont('helvetica', 'normal')
      const instructionLines = doc.splitTextToSize(invoice.payment_instructions, contentWidth)
      doc.text(instructionLines, margin, y)
      y += instructionLines.length * 4 + 8
    }

    if (invoice.notes) {
      ensureSpace(doc.splitTextToSize(invoice.notes, contentWidth).length * 4 + 13)
      doc.setFontSize(9)
      doc.setTextColor(...primaryColor)
      doc.setFont('helvetica', 'bold')
      doc.text(w.notes, margin, y)
      y += 5
      doc.setTextColor(...mediumGray)
      doc.setFont('helvetica', 'normal')
      const notesLines = doc.splitTextToSize(invoice.notes, contentWidth)
      doc.text(notesLines, margin, y)
      y += notesLines.length * 4 + 8
    }
  }

  // ============================================
  // IMPORTANT NOTICE FOR DEPOSIT INVOICES
  // ============================================

  if (invoiceType === 'deposit') {
    ensureSpace(30)
    y += 5
    doc.setFillColor(254, 243, 199) // Light amber
    doc.roundedRect(margin, y, contentWidth, 20, 2, 2, 'F')
    doc.setDrawColor(...amberColor)
    doc.setLineWidth(0.3)
    doc.roundedRect(margin, y, contentWidth, 20, 2, 2, 'S')

    doc.setFontSize(9)
    doc.setTextColor(...amberColor)
    doc.setFont('helvetica', 'bold')
    doc.text(w.importantNotice, margin + 5, y + 7)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(146, 64, 14)
    doc.text(doc.splitTextToSize(w.depositNotice, contentWidth - 10), margin + 5, y + 13)
    
    y += 25
  }

  if (invoiceType === 'final') {
    ensureSpace(30)
    y += 5
    doc.setFillColor(209, 250, 229) // Light emerald
    doc.roundedRect(margin, y, contentWidth, 20, 2, 2, 'F')
    doc.setDrawColor(...emeraldColor)
    doc.setLineWidth(0.3)
    doc.roundedRect(margin, y, contentWidth, 20, 2, 2, 'S')

    doc.setFontSize(9)
    doc.setTextColor(...emeraldColor)
    doc.setFont('helvetica', 'bold')
    doc.text(w.balancePayment, margin + 5, y + 7)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(6, 95, 70)
    // It said "Payable in cash upon arrival in Cairo" on every agency's invoice.
    doc.text(doc.splitTextToSize(w.finalNotice, contentWidth - 10), margin + 5, y + 13)
    
    y += 25
  }

  // ============================================
  // CLOSING LINE, then the letterhead footer on every page
  // ============================================

  ensureSpace(12)
  y += 6
  doc.setFontSize(9)
  doc.setTextColor(...mediumGray)
  doc.setFont('helvetica', 'normal')
  doc.text(company.name ? fill(w.thanks, { company: company.name }) : w.thanksNoName, pageWidth / 2, y, { align: 'center' })

  drawFooters(doc, identity, brand, invoice.invoice_number, margin, w.page)

  return doc
}

export function downloadInvoicePDF(invoice: Invoice, company?: CompanyInfo, font?: JsPdfFont | null, language: CustomerLanguage = 'en'): void {
  const pdf = generateInvoicePDF(invoice, company, font, language)
  
  // Include invoice type in filename
  const typePrefix = invoice.invoice_type && invoice.invoice_type !== 'standard' 
    ? `_${invoice.invoice_type.toUpperCase()}` 
    : ''
  const filename = `${invoice.invoice_number}${typePrefix}_${invoice.client_name.replace(/\s+/g, '_')}.pdf`
  
  pdf.save(filename)
}