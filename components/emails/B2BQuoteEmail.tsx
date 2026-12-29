import { formatMoney } from '@/lib/currency-totals'
import { isOnRequest, listedSizes, ON_REQUEST, type PriceTable } from '@/lib/quotes/price-table'
import React from 'react'
import { Button, Column, Heading, Row, Section, Text } from '@react-email/components'
import { DEFAULT_EMAIL_LOOK, type EmailLook } from '@/lib/customer-page/email-look'
import { EmailFrame, emailStyles } from './email-frame'
import { emailDate, type QuoteEmailCompany } from './quote-email-company'

interface B2BQuoteEmailProps {
  partnerName: string
  contactName?: string
  quoteNumber: string
  tripName: string
  /** Null when the trip has no dates yet: the row is left out. */
  startDate: string | null
  duration: number
  tier: string
  tourLeaderIncluded: boolean
  pricingTable: PriceTable
  currency: string
  validFrom?: string
  validUntil?: string
  season?: string
  /** A page the recipient can open without an account. None exists yet:
   *  the quote is the attached PDF, and the button is left out. */
  viewQuoteUrl?: string
  /** The PDF with the whole table is attached. */
  pdfAttached?: boolean
  /** The company's own look (lib/customer-page/email-look). */
  look?: EmailLook
  /** The tenant sending it (Settings → Organization). */
  company?: QuoteEmailCompany
}

export default function B2BQuoteEmail({
  partnerName,
  contactName,
  quoteNumber,
  tripName,
  startDate,
  duration,
  tier,
  tourLeaderIncluded,
  pricingTable,
  currency,
  validFrom,
  validUntil,
  season,
  viewQuoteUrl,
  pdfAttached = false,
  look = DEFAULT_EMAIL_LOOK,
  company,
}: B2BQuoteEmailProps) {
  const st = emailStyles(look)
  const short = (d?: string) => emailDate(d, { month: 'short', day: 'numeric', year: 'numeric' })
  const start = emailDate(startDate, { year: 'numeric', month: 'long', day: 'numeric' })
  const from = short(validFrom)
  const until = short(validUntil)
  const paxCounts = listedSizes(pricingTable)
  const minPax = paxCounts[0]
  const maxPax = paxCounts[paxCounts.length - 1]
  // The first five group sizes and the largest; the PDF has them all.
  const shown = paxCounts.length > 6 ? [...paxCounts.slice(0, 5), maxPax] : paxCounts
  const facts: Array<[string, string]> = [
    ['Partner', partnerName],
    ...(start ? [['Start date', start] as [string, string]] : []),
    // No duration known (a calculator quote has no trip): no row, never "0 days".
    ...(duration > 0 ? [['Duration', duration === 1 ? '1 day' : `${duration} days`] as [string, string]] : []),
    ['Service level', tier ? tier.charAt(0).toUpperCase() + tier.slice(1) : 'Standard'],
    ['Tour leader', tourLeaderIncluded ? 'Included (+1)' : 'Not included'],
    ...(season ? [['Season', season] as [string, string]] : []),
    ...(from || until ? [['Rates valid', [from && `from ${from}`, until && `until ${until}`].filter(Boolean).join(' ')] as [string, string]] : []),
    ['Quote number', quoteNumber],
  ]
  const help = 'Questions about this rate sheet? Reply to this email.'

  return (
    <EmailFrame look={look} company={company} preview={`Rate sheet: ${tripName}`} link={viewQuoteUrl}
      help={help} helpContact="Questions about this rate sheet? Reply to this email or contact us at:">
      <Section style={st.content}>
        <Text style={st.kicker}>Partner rate sheet</Text>
        <Heading as="h1" style={st.title}>{tripName}</Heading>
        <Text style={st.text}>Dear {contactName || partnerName},</Text>
        <Text style={st.text}>
          Here are your partner rates for this itinerary.{pdfAttached ? ' The full rate sheet is attached as a PDF.' : ''}
        </Text>

        {/* Only to a page the recipient can open. It linked the staff quote
            page, which sent every client and partner to /login. */}
        {viewQuoteUrl && (
          <Section style={st.buttonRow}>
            <Button style={st.button} href={viewQuoteUrl}>View the rate sheet</Button>
          </Section>
        )}

        <Section style={st.facts}>
          {facts.map(([name, what], i) => (
            <Row key={name}>
              <Column style={{ ...st.factName, ...(i ? st.rule : {}) }}>{name}</Column>
              <Column style={{ ...st.factValue, ...(i ? st.rule : {}) }}>{what}</Column>
            </Row>
          ))}
        </Section>

        {paxCounts.length > 0 && (
          <Section style={st.priceBox}>
            <Text style={st.version}>Rates for {minPax === maxPax ? minPax : `${minPax} to ${maxPax}`} {maxPax === 1 ? 'person' : 'people'}</Text>
            <Row>
              <Column style={{ ...st.factName, width: '30%' }}>Group</Column>
              <Column style={{ ...st.factValue, opacity: 0.7, width: '35%' }}>Per person</Column>
              <Column style={{ ...st.factValue, opacity: 0.7, width: '35%' }}>Total</Column>
            </Row>
            {shown.map(pax => (
              <Row key={pax}>
                <Column style={{ ...st.factName, opacity: 1, width: '30%' }}>{pax}</Column>
                <Column style={{ ...st.factValue, color: look.palette.primary, fontWeight: 'bold', width: '35%' }}>{isOnRequest(pricingTable[pax]) ? ON_REQUEST : formatMoney(pricingTable[pax].pp, currency)}</Column>
                <Column style={{ ...st.factValue, width: '35%' }}>{isOnRequest(pricingTable[pax]) ? '' : formatMoney(pricingTable[pax].total, currency)}</Column>
              </Row>
            ))}
            {shown.length < paxCounts.length && (
              <Text style={st.note}>{pdfAttached ? 'The other group sizes are in the PDF.' : 'Ask us for the other group sizes.'}</Text>
            )}
            {tourLeaderIncluded && <Text style={st.note}>The tour leader (+1) is included in all prices.</Text>}
          </Section>
        )}
      </Section>
    </EmailFrame>
  )
}
