import { documentText } from '@/lib/customer-language/document-words'
import type { CustomerLanguage } from '@/lib/customer-language/languages'
import { applyDocumentFont, type JsPdfFont } from '@/lib/pdf/jspdf-font'
import { brandColorRgb, type CompanyIdentity } from './company-identity'
import { drawLetterhead, drawFooters } from './pdf-letterhead'
import { jsPDF } from 'jspdf'

interface ReceiptData {
  receiptNumber: string
  invoiceNumber: string
  /** What invoiceNumber is: 'Invoice' (default) or 'Itinerary' for a trip payment. */
  referenceLabel?: string
  clientName: string
  clientEmail: string
  paymentDate: string
  paymentMethod: string
  amount: number
  currency: string
  transactionRef: string | null
  notes: string | null
}

interface Invoice {
  invoice_number: string
  client_name: string
  total_amount: number
  currency: string
}

export function generateReceiptPDF(receipt: ReceiptData, invoice: Invoice, company: CompanyIdentity = { name: '' }, font?: JsPdfFont | null, language: CustomerLanguage = 'en'): jsPDF {
  const text = documentText(language)
  const { w, fill } = text
  const identity: CompanyIdentity = { ...company, footerLabels: { license: w.licenseNo, tax: w.taxNo } }
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  })
  // Noto Sans JP when the document has text Helvetica cannot draw (lib/pdf/jspdf-font).
  applyDocumentFont(doc, font)

  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 20
  let y = margin

  // Header: the agency's letterhead (Settings → Organization)
  const [br, bg, bb] = brandColorRgb(company, [100, 124, 71])
  const brand = { r: br, g: bg, b: bb }
  const paidOn = text.date(receipt.paymentDate, { day: 'numeric', month: 'long', year: 'numeric' })
  y = drawLetterhead(doc, identity, brand, { title: w.receipt, number: receipt.receiptNumber, dateLine: fill(w.paidOn, { date: paidOn }) }, margin)
  y += 4

  // Client info
  doc.setFontSize(12)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(40, 40, 40)
  doc.text(w.receivedFrom, margin, y)

  y += 8
  doc.setFont('helvetica', 'normal')
  doc.text(receipt.clientName, margin, y)
  
  if (receipt.clientEmail) {
    y += 6
    doc.setFontSize(10)
    doc.setTextColor(100, 100, 100)
    doc.text(receipt.clientEmail, margin, y)
  }

  y += 20

  // Payment details box
  doc.setFillColor(br + (255 - br) * 0.94, bg + (255 - bg) * 0.94, bb + (255 - bb) * 0.94)
  doc.roundedRect(margin, y, pageWidth - 2 * margin, 50, 3, 3, 'F')

  y += 10
  doc.setFontSize(11)
  doc.setTextColor(40, 40, 40)
  
  doc.setFont('helvetica', 'bold')
  doc.text(w.paymentDetails, margin + 10, y)

  y += 10
  doc.setFont('helvetica', 'normal')
  // A trip payment's reference is the itinerary code — it was labelled "Invoice".
  const reference = receipt.referenceLabel === 'Itinerary' ? w.referenceItinerary : receipt.referenceLabel === 'Booking' ? w.referenceBooking : w.referenceInvoice
  doc.text(`${reference}: ${receipt.invoiceNumber}`, margin + 10, y)
  
  y += 7
  doc.text(`${w.paymentMethod}: ${text.method(receipt.paymentMethod)}`, margin + 10, y)

  if (receipt.transactionRef) {
    y += 7
    doc.text(`${w.transactionRef}: ${receipt.transactionRef}`, margin + 10, y)
  }

  y += 25

  // Amount
  
  doc.setFillColor(br, bg, bb)
  doc.roundedRect(margin, y, pageWidth - 2 * margin, 25, 3, 3, 'F')

  doc.setFontSize(12)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(255, 255, 255)
  doc.text(w.amountReceived, margin + 10, y + 10)
  
  doc.setFontSize(18)
  doc.text(text.money(receipt.amount, receipt.currency), pageWidth - margin - 10, y + 15, { align: 'right' })

  y += 40

  // Notes
  if (receipt.notes) {
    doc.setFontSize(10)
    doc.setTextColor(100, 100, 100)
    doc.setFont('helvetica', 'normal')
    doc.text(`${w.notes}:`, margin, y)
    y += 6
    const noteLines = (doc.splitTextToSize(receipt.notes, pageWidth - 2 * margin) as string[]).slice(0, 6)
    doc.text(noteLines, margin, y)
    y += noteLines.length * 5 + 10
  }

  // Thank you
  y += 10
  doc.setFontSize(11)
  doc.setTextColor(br, bg, bb)
  doc.setFont('helvetica', 'bold')
  doc.text(w.thanksForPayment, pageWidth / 2, y, { align: 'center' })

  // Footer: the agency's details (Settings → Organization)
  drawFooters(doc, identity, brand, receipt.receiptNumber, margin, w.page)

  return doc
}

export function downloadReceiptPDF(receipt: ReceiptData, invoice: Invoice, company: CompanyIdentity = { name: '' }, font?: JsPdfFont | null, language: CustomerLanguage = 'en') {
  const doc = generateReceiptPDF(receipt, invoice, company, font, language)
  doc.save(`Receipt-${receipt.receiptNumber}.pdf`)
}
// The receipt-number rule lives in ./receipt-number (no jspdf) so pages can
// show the number without pulling the PDF library into their first load.
export { receiptNumberFor } from './receipt-number'
