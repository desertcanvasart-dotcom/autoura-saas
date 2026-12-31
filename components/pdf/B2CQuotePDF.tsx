import React from 'react'
import type { CompanyIdentity } from '@/lib/company-identity'
import { QuoteHeader, QuoteFooter, quotePalette, QUOTE_FOOTER_SPACE } from './QuoteLetterhead'
import { Document, Page, Text, View, StyleSheet, Image } from '@react-pdf/renderer'
import { quotePdfFont } from '@/lib/pdf/quote-fonts'
import { formatDateOnly } from '@/lib/date-utils'
import type { PdfStory } from '@/lib/trip-page/pdf-story'
import type { CustomerLanguage } from '@/lib/customer-language/languages'
import { LOCALES } from '@/lib/customer-language/locales'
import { PDF_WORDS, fill } from '@/lib/customer-language/words'
import { PAGE_WORDS } from '@/lib/customer-language/page-words'
import type { StandardItems } from '@/lib/customer-page/standard-lines'
import { pdfText } from '@/lib/customer-language/pdf-text'
import { moneyIn } from '@/lib/customer-language/money'

// Styles take the agency's brand colour (Settings → Organization); they were
// a fixed blue (B2C) / purple (B2B) whatever the agency's colours.
const makeStyles = ({ main, light }: { main: string; light: string }, font: string | string[]) => StyleSheet.create({
  page: {
    padding: 40,
    // Room for the letterhead footer on every page (QuoteLetterhead).
    paddingBottom: QUOTE_FOOTER_SPACE,
    fontSize: 10,
    fontFamily: font,
    backgroundColor: '#ffffff',
  },
  header: {
    marginBottom: 30,
    borderBottom: `2 solid ${main}`,
    paddingBottom: 15,
  },
  logo: {
    fontSize: 24,
    fontWeight: 'bold',
    color: main,
    marginBottom: 5,
  },
  companyInfo: {
    fontSize: 9,
    color: '#6b7280',
    marginBottom: 2,
  },
  quoteNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 10,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 10,
    borderBottom: '1 solid #e5e7eb',
    paddingBottom: 5,
  },
  row: {
    flexDirection: 'row',
    marginBottom: 5,
  },
  label: {
    width: '40%',
    fontSize: 9,
    color: '#6b7280',
  },
  value: {
    width: '60%',
    fontSize: 9,
    color: '#1f2937',
    fontWeight: 'bold',
  },
  table: {
    marginTop: 10,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottom: '1 solid #e5e7eb',
    paddingVertical: 8,
  },
  tableHeader: {
    backgroundColor: '#f3f4f6',
    borderBottom: `2 solid ${main}`,
    paddingVertical: 8,
  },
  tableCell: {
    fontSize: 9,
    paddingHorizontal: 5,
  },
  tableCellHeader: {
    fontSize: 9,
    fontWeight: 'bold',
    paddingHorizontal: 5,
    color: '#1f2937',
  },
  col60: {
    width: '60%',
  },
  col40: {
    width: '40%',
  },
  totalRow: {
    flexDirection: 'row',
    marginTop: 10,
    padding: 10,
    backgroundColor: light,
    borderRadius: 5,
  },
  totalLabel: {
    width: '60%',
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  totalValue: {
    width: '40%',
    fontSize: 14,
    fontWeight: 'bold',
    color: main,
    textAlign: 'right',
  },
  perPersonRow: {
    flexDirection: 'row',
    marginTop: 5,
    padding: 8,
    backgroundColor: '#f9fafb',
    borderRadius: 5,
  },
  perPersonLabel: {
    width: '60%',
    fontSize: 10,
    color: '#6b7280',
  },
  perPersonValue: {
    width: '40%',
    fontSize: 10,
    color: '#6b7280',
    textAlign: 'right',
  },
  notes: {
    marginTop: 10,
    padding: 10,
    backgroundColor: light,
    borderLeft: `3 solid ${main}`,
    borderRadius: 3,
  },
  notesText: {
    fontSize: 9,
    color: '#1f2937',
    lineHeight: 1.5,
  },
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 40,
    right: 40,
    textAlign: 'center',
    color: '#9ca3af',
    fontSize: 8,
    borderTop: '1 solid #e5e7eb',
    paddingTop: 10,
  },
  storyText: {
    fontSize: 10,
    color: '#374151',
    lineHeight: 1.5,
    marginBottom: 6,
  },
  storyDay: {
    marginTop: 6,
    marginBottom: 2,
  },
  storyDayTitle: {
    fontSize: 10,
    fontWeight: 'bold',
    color: main,
    marginBottom: 3,
  },
})

interface B2CQuotePDFProps {
  /** The company's own lines for every trip (lib/customer-page/standard-lines). */
  standard?: StandardItems
  /** The agency (Settings → Organization), logo as a data: URL. */
  company?: CompanyIdentity
  /** The trip page's approved story, still true to the trip (lib/trip-page/pdf-story). None: no section. */
  story?: PdfStory | null
  /** The customer's language (lib/customer-language/quote-pdf): English unless every sentence is approved in it. */
  language?: CustomerLanguage
  /** The approved translation of each sentence the PDF prints; as written when none. */
  tx?: (s: string | null | undefined) => string
  quote: {
    quote_number: string
    num_travelers: number
    tier: string
    selling_price: number
    price_per_person: number
    /** b2c_quotes.child_prices; price_per_person is then the adult's. */
    child_prices?: unknown
    /** What is different in this version of the trip (517). */
    variant_choices?: unknown
    total_cost: number
    margin_percent: number
    currency: string
    cost_breakdown: Record<string, number>
    valid_until: string | null
    sale?: unknown
    created_at: string
    client_notes: string | null
    clients: {
      full_name: string
      email: string
      phone: string
      nationality: string
    } | null
    itineraries: {
      itinerary_code: string
      trip_name: string
      start_date: string
      end_date: string
      total_days: number
      /** The nights the customer books themselves (514). */
      own_hotels?: unknown
    } | null
  }
}

const asIs = (s: string | null | undefined) => (s ?? '').trim()

const B2CQuotePDF: React.FC<B2CQuotePDFProps> = ({ quote, company = { name: '' }, story = null, standard, language = 'en', tx = asIs }) => {
  // Korean and Chinese need their own face (lib/pdf/quote-fonts).
  const font = quotePdfFont(language)
  const styles = makeStyles(quotePalette(company), font)
  const w = PDF_WORDS[language]
  const locale = LOCALES[language]
  // Prices as the language writes them (in Spanish, the euro sign after "1.200,00").
  const money = (n: unknown) => moneyIn(language)(n, quote.currency)
  // The PDF's own text (lib/customer-language/pdf-text): the same list the
  // sender approves in the customer's language.
  const text = pdfText(quote, story, standard)
  const includedLabels = text.included.map(tx)
  const priceRows = text.priceRows
  const sale = text.sale && tx(text.sale)
  const ownHotels = text.ownHotels && tx(text.ownHotels)
  // Calendar dates as dates: toLocaleDateString() with no locale printed
  // "11/8/2026" on the server, and a UTC parse moves a date-only value.
  const day = (d: string | null | undefined) => formatDateOnly(d, locale, { day: 'numeric', month: 'long', year: 'numeric' })
  const label = (s: string) => (language === 'ja' || language === 'zh' ? `${s}：` : `${s}:`)

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Footer on every page — declared first, so it repeats from page 1 */}
        <QuoteFooter company={company} pageLabel={w.page} font={font} />
        {/* Header */}
        <QuoteHeader
          company={company}
          font={font}
          title={w.quotation}
          number={quote.quote_number}
          date={fill(w.issued, { date: new Date(quote.created_at).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }) })}
        />

        {/* Client Information */}
        {quote.clients && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{w.clientInformation}</Text>
            <View style={styles.row}>
              <Text style={styles.label}>{label(w.name)}</Text>
              <Text style={styles.value}>{quote.clients.full_name}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>{label(w.email)}</Text>
              <Text style={styles.value}>{quote.clients.email || w.notProvided}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>{label(w.phone)}</Text>
              <Text style={styles.value}>{quote.clients.phone || w.notProvided}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>{label(w.nationality)}</Text>
              <Text style={styles.value}>{quote.clients.nationality || w.notSpecified}</Text>
            </View>
          </View>
        )}

        {/* Trip Information */}
        {quote.itineraries && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{w.tripDetails}</Text>
            <View style={styles.row}>
              <Text style={styles.label}>{label(w.tripName)}</Text>
              <Text style={styles.value}>{tx(quote.itineraries.trip_name)}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>{label(w.duration)}</Text>
              <Text style={styles.value}>{quote.itineraries.total_days === 1 ? w.oneDay : fill(w.days, { n: quote.itineraries.total_days })}</Text>
            </View>
            {/* A trip with no dates yet: no row, never 1/1/1970. */}
            {quote.itineraries.start_date && (
              <View style={styles.row}>
                <Text style={styles.label}>{label(w.startDate)}</Text>
                <Text style={styles.value}>{day(quote.itineraries.start_date)}</Text>
              </View>
            )}
            {quote.itineraries.end_date && (
              <View style={styles.row}>
                <Text style={styles.label}>{label(w.endDate)}</Text>
                <Text style={styles.value}>{day(quote.itineraries.end_date)}</Text>
              </View>
            )}
            <View style={styles.row}>
              <Text style={styles.label}>{label(w.travellers)}</Text>
              <Text style={styles.value}>{text.party ? tx(text.party) : quote.num_travelers === 1 ? w.onePerson : fill(w.persons, { n: quote.num_travelers })}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>{label(w.serviceLevel)}</Text>
              <Text style={styles.value}>{tx(text.tier)}</Text>
            </View>
          </View>
        )}

        {/* Your journey: the approved story (stage E), as on the trip page. */}
        {story && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{w.yourJourney}</Text>
            {(story.opening ?? []).map((p, i) => (
              <Text key={`o${i}`} style={styles.storyText}>{tx(p)}</Text>
            ))}
            {story.days.map(d => (
              <View key={d.dayNumber} style={styles.storyDay} wrap={d.paragraphs.join(' ').length > 900}>
                <Text style={styles.storyDayTitle}>
                  {fill(w.day, { n: d.dayNumber })}{d.date ? ` · ${day(d.date)}` : ''} — {tx(d.title)}
                </Text>
                {d.paragraphs.map((p, i) => (
                  <Text key={i} style={styles.storyText}>{tx(p)}</Text>
                ))}
              </View>
            ))}
          </View>
        )}

        {/* Price. The client's copy: what is included, and the price — never
            the operator's cost per category. This table listed the net
            supplier sums (cost_breakdown), which add up to total_cost, right
            above the selling price: the margin, worked out for the client. */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{w.price}</Text>

          {includedLabels.length > 0 && (
            <View style={styles.row}>
              <Text style={styles.label}>{label(w.includes)}</Text>
              <Text style={styles.value}>{includedLabels.join(', ')}</Text>
            </View>
          )}

          {ownHotels && (
            <View style={styles.row}>
              <Text style={styles.label}>{label(w.hotels)}</Text>
              <Text style={styles.value}>{w.ownHotels} {ownHotels}</Text>
            </View>
          )}

          {text.variants.map(n => (
            <View key={n.heading} style={styles.row}>
              <Text style={styles.label}>{label(tx(n.heading))}</Text>
              <Text style={styles.value}>{tx(n.text)}</Text>
            </View>
          ))}

          {sale && (
            <View style={styles.row}>
              <Text style={styles.label}>{label(w.sale)}</Text>
              <Text style={styles.value}>{sale}</Text>
            </View>
          )}

          {/* Total Price */}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>{w.totalPrice}</Text>
            <Text style={styles.totalValue}>
              {money(quote.selling_price)}
            </Text>
          </View>

          {/* Per Person Price: with children, what each traveller pays */}
          {priceRows ? priceRows.map((row, i) => (
            <View key={i} style={styles.perPersonRow}>
              <Text style={styles.perPersonLabel}>{tx(row.label)}</Text>
              <Text style={styles.perPersonValue}>{row.price === 0 ? w.free : money(row.price)}</Text>
            </View>
          )) : <View style={styles.perPersonRow}>
            <Text style={styles.perPersonLabel}>
              {quote.num_travelers === 1 ? w.pricePerPersonOne : fill(w.pricePerPerson, { n: quote.num_travelers })}
            </Text>
            <Text style={styles.perPersonValue}>
              {money(quote.price_per_person)}
            </Text>
          </View>}
        </View>

        {/* The company's own included / not included lines, in the quote page's words */}
        {([['whatIncluded', text.standard.included], ['whatNotIncluded', text.standard.notIncluded]] as const).map(([title, items]) => items.length > 0 && (
          <View key={title} style={styles.section}>
            <Text style={styles.sectionTitle} minPresenceAhead={30}>{PAGE_WORDS[language][title]}</Text>
            {items.map(c => (
              <View key={c.heading} style={styles.row} wrap={false}>
                <Text style={styles.label}>{tx(c.heading)}</Text>
                <Text style={styles.value}>{c.text ? tx(c.text) : ''}</Text>
              </View>
            ))}
          </View>
        ))}

        {/* Client Notes */}
        {quote.client_notes && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{w.additionalInformation}</Text>
            <View style={styles.notes}>
              <Text style={styles.notesText}>{tx(text.clientNotes)}</Text>
            </View>
          </View>
        )}

        {/* Quote Validity — kept on one page with its heading */}
        <View style={styles.section} wrap={false}>
          <Text style={styles.sectionTitle}>{w.quoteValidity}</Text>
          <View style={styles.row}>
            <Text style={styles.label}>{label(w.quoteDate)}</Text>
            <Text style={styles.value}>{day(quote.created_at)}</Text>
          </View>
          {quote.valid_until && (
            <View style={styles.row}>
              <Text style={styles.label}>{label(w.validUntil)}</Text>
              <Text style={styles.value}>{day(quote.valid_until)}</Text>
            </View>
          )}
        </View>

      </Page>
    </Document>
  )
}

export default B2CQuotePDF
