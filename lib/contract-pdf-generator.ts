// ============================================
// CONTRACT PDF GENERATOR (browser and server)
// ============================================
// On the agency's letterhead (lib/pdf-letterhead), like every other document:
// logo, name and tagline at the top; address, contacts, licence/tax numbers
// and the agency's note at the foot of every page — all from Settings →
// Organization. Was pdf-lib with its own header and a one-line footer.

import { applyDocumentFont, type JsPdfFont } from '@/lib/pdf/jspdf-font'
import jsPDF from 'jspdf'
import { formatDateOnly } from '@/lib/date-utils'
import { brandColorRgb, fetchLogoDataUrl, type CompanyIdentity } from '@/lib/company-identity'
import { drawLetterhead, drawContinuationHeader, drawFooters, footerReserve } from '@/lib/pdf-letterhead'
import {
  cancellationLines, contractPrice, defaultContractTerms, governingLawNote, standardTerms,
  type ContractSettings, type ContractTerms,
} from '@/lib/contract-terms'
import { CONTRACT_WORDS, contractDate, type ContractLanguage } from '@/lib/customer-language/contract-words'
import { documentText } from '@/lib/customer-language/document-words'

interface ContractData {
  /** The operator issuing the contract — the "Service Provider" party. This
   *  generator hardcoded Travel2Egypt there, i.e. named the wrong LEGAL PARTY
   *  on other tenants' contracts. Omitted fields omit their lines; a missing
   *  primaryColor keeps the original olive palette, a missing logoUrl keeps
   *  the text-only header. Server callers validate logoUrl (SSRF) first. */
  company?: Omit<CompanyIdentity, 'logoUrl' | 'primaryColor' | 'email' | 'phone' | 'website'> & {
    email?: string | null
    phone?: string | null
    website?: string | null
    primaryColor?: string | null
    logoUrl?: string | null
  }
  contractNumber: string
  contractDate: string
  clientName: string
  clientEmail?: string
  numTravelers: number
  /** "2 adults, 1 child (7)" when there are children. */
  party?: string | null
  tourName: string
  startDate: string
  endDate: string
  destinations: string
  /** null = no price yet: prints "To be confirmed". */
  totalCost: number | null
  currency: string
  /** Settings → Organization: the country and governing law the terms name. */
  settings?: ContractSettings
  /** What the operator set on the contract page. Each one left out falls
   *  back to lib/contract-terms' default, as the page itself starts. */
  terms?: Partial<ContractTerms>
  /** Noto Sans JP for non-Latin text (lib/pdf/jspdf-font); omitted = Helvetica. */
  font?: JsPdfFont | null
  /** The customer's; English when absent. */
  language?: ContractLanguage
}

export async function generateContractPDF(data: ContractData): Promise<Uint8Array> {
  const language = data.language ?? 'en'
  const w = CONTRACT_WORDS[language]
  const footer = documentText(language).w
  const c = data.company
  const company: CompanyIdentity = {
    footerLabels: { license: footer.licenseNo, tax: footer.taxNo },
    name: c?.name || '',
    email: c?.email || undefined,
    phone: c?.phone || undefined,
    website: c?.website || undefined,
    primaryColor: c?.primaryColor || undefined,
    tagline: c?.tagline,
    address: c?.address,
    licenseNumber: c?.licenseNumber,
    taxNumber: c?.taxNumber,
    footerText: c?.footerText,
    logoDataUrl: c?.logoDataUrl ?? (await fetchLogoDataUrl(c?.logoUrl)),
  }

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  // Noto Sans JP when the document has text Helvetica cannot draw (lib/pdf/jspdf-font).
  applyDocumentFont(pdf, data.font)
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const margin = 18
  const contentWidth = pageWidth - margin * 2

  const settings = data.settings ?? {}
  const given = Object.fromEntries(Object.entries(data.terms ?? {}).filter(([, v]) => v !== undefined && v !== null))
  const terms: ContractTerms = { ...defaultContractTerms(settings, language), ...given }

  const [br, bg, bb] = brandColorRgb(company, [100, 124, 71])
  const brand = { r: br, g: bg, b: bb }
  const issued = contractDate(data.contractDate, language)

  let y = drawLetterhead(pdf, company, brand, { title: w.title, number: data.contractNumber, dateLine: w.dated.replace('{date}', issued) }, margin)

  const bottomLimit = pageHeight - footerReserve(pdf, company, contentWidth) - 4
  const ensureSpace = (needed: number) => {
    if (y + needed > bottomLimit) {
      pdf.addPage()
      y = drawContinuationHeader(pdf, brand)
    }
  }

  // `keepWith`: room for what must follow the heading on the same page.
  const heading = (text: string, keepWith = 8) => {
    ensureSpace(8 + keepWith)
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(10)
    pdf.setTextColor(br, bg, bb)
    pdf.text(text.toUpperCase(), margin, y)
    pdf.setDrawColor(230, 230, 230)
    pdf.setLineWidth(0.3)
    pdf.line(margin, y + 2, pageWidth - margin, y + 2)
    y += 8
  }

  // The values sit after the labels: 42 mm in English, more where the words
  // are longer.
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(9.5)
  const valueX = margin + Math.max(42, ...[w.serviceProvider, w.licenseNo, w.totalPrice].map(l => pdf.getTextWidth(l) + 4))

  const line = (label: string, value: string, opts: { muted?: boolean } = {}) => {
    pdf.setFontSize(9.5)
    pdf.setFont('helvetica', 'normal')
    const wrapped = pdf.splitTextToSize(value, pageWidth - margin - valueX) as string[]
    ensureSpace(wrapped.length * 5 + 1)
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(9.5)
    pdf.setTextColor(110, 110, 110)
    pdf.text(label, margin, y)
    pdf.setFont('helvetica', 'normal')
    pdf.setTextColor(opts.muted ? 100 : 30, opts.muted ? 100 : 30, opts.muted ? 100 : 30)
    pdf.text(wrapped, valueX, y)
    y += wrapped.length * 5 + 1
  }

  // Parties
  heading(w.parties)
  line(w.serviceProvider, company.name || w.noOperator)
  if (company.address) line(w.address, company.address.replace(/\s*\n\s*/g, ', '), { muted: true })
  if (company.licenseNumber) line(w.licenseNo, company.licenseNumber, { muted: true })
  y += 3
  line(w.client, data.clientName)
  if (data.clientEmail) line(w.email, data.clientEmail, { muted: true })
  line(w.travellers, data.party ?? w.persons(data.numTravelers))
  y += 6

  // Tour details
  heading(w.tourDetails)
  line(w.tour, data.tourName)
  line(w.dates, `${formatDateOnly(data.startDate, w.locale)} – ${formatDateOnly(data.endDate, w.locale)}`)
  line(w.destinations, data.destinations)
  y += 6

  // Financial terms
  heading(w.financialTerms)
  ensureSpace(10)
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(9.5)
  pdf.setTextColor(110, 110, 110)
  pdf.text(w.totalPrice, margin, y)
  pdf.setFontSize(13)
  pdf.setTextColor(br, bg, bb)
  pdf.text(contractPrice(data.totalCost, data.currency, language), valueX, y + 0.5)
  y += 7
  line(w.payment, terms.paymentTerms)
  y += 6

  const bullets = (title: string, items: string[]) => {
    heading(title)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(9.5)
    pdf.setTextColor(30, 30, 30)
    for (const item of items) {
      const wrapped = pdf.splitTextToSize(item, contentWidth - 8) as string[]
      ensureSpace(wrapped.length * 5)
      pdf.text('•', margin + 1, y)
      pdf.text(wrapped, margin + 6, y)
      y += wrapped.length * 5
    }
    y += 6
  }
  const paragraph = (text: string) => {
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(9.5)
    pdf.setTextColor(30, 30, 30)
    for (const para of text.split('\n').filter(t => t.trim())) {
      const wrapped = pdf.splitTextToSize(para, contentWidth) as string[]
      ensureSpace(wrapped.length * 5)
      pdf.text(wrapped, margin, y)
      y += wrapped.length * 5 + 1
    }
    y += 5
  }

  if (terms.inclusions.length) bullets(w.inclusions, terms.inclusions)
  if (terms.exclusions.length) bullets(w.exclusions, terms.exclusions)

  bullets(w.cancellationPolicy, cancellationLines(terms, language))
  if (terms.flightCancellation.trim()) { heading(w.flightCancellation); paragraph(terms.flightCancellation) }
  if (terms.noShowPolicy.trim()) { heading(w.noShow); paragraph(terms.noShowPolicy) }
  if (terms.forceMajeure.trim()) { heading(w.forceMajeure); paragraph(terms.forceMajeure) }

  heading(w.terms)
  standardTerms(company.name, settings, language).forEach((section, i) => {
    ensureSpace(12)
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(9.5)
    pdf.setTextColor(30, 30, 30)
    pdf.text(`${i + 1}. ${section.title.toUpperCase()}`, margin, y)
    y += 5
    paragraph(section.text.length > 1 ? section.text.map(t => `• ${t}`).join('\n') : section.text[0])
    y -= 3
  })
  y += 3

  if (terms.specialNotes.trim()) { heading(w.specialNotes); paragraph(terms.specialNotes) }

  // Signatures
  heading(w.signatures, 30)
  y += 12
  const sigWidth = (contentWidth - 16) / 2
  pdf.setDrawColor(170, 170, 170)
  pdf.setLineWidth(0.3)
  pdf.line(margin, y, margin + sigWidth, y)
  pdf.line(pageWidth - margin - sigWidth, y, pageWidth - margin, y)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(8.5)
  pdf.setTextColor(110, 110, 110)
  pdf.text(company.name ? `${w.serviceProvider} — ${company.name}` : w.serviceProvider, margin, y + 5)
  pdf.text(w.client, pageWidth - margin - sigWidth, y + 5)
  pdf.text(`${w.signatureDate}: ______________`, margin, y + 11)
  pdf.text(`${w.signatureDate}: ______________`, pageWidth - margin - sigWidth, y + 11)
  y += 20
  const note = pdf.splitTextToSize(governingLawNote(settings, language), contentWidth) as string[]
  ensureSpace(note.length * 4.5)
  pdf.setFont('helvetica', 'italic')
  pdf.setFontSize(8.5)
  pdf.text(note, margin, y)

  drawFooters(pdf, company, brand, data.contractNumber, margin, footer.page)

  return new Uint8Array(pdf.output('arraybuffer'))
}
