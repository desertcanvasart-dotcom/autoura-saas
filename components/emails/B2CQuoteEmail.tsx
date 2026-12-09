import { formatMoney } from '@/lib/currency-totals'
import { rowPrice, type PriceRow } from '@/lib/quotes/quote-travellers'
import React from 'react'
import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Text,
  Heading,
  Hr,
  Row,
  Column,
  Button,
} from '@react-email/components'
import { contactLine, emailDate, type QuoteEmailCompany } from './quote-email-company'

interface B2CQuoteEmailProps {
  clientName: string
  quoteNumber: string
  tripName: string
  /** Null when the trip has no dates yet: the row is left out. */
  startDate: string | null
  duration: number
  numTravelers: number
  pricePerPerson: number
  /** With children: who travels, and what each pays in place of one price per person. */
  party?: string | null
  priceRows?: PriceRow[] | null
  totalPrice: number
  currency: string
  validUntil?: string
  clientNotes?: string
  /** The quote's web page (/q/[token], migration 498), when the person
   *  sending chose to send it; the button is left out otherwise. */
  viewQuoteUrl?: string
  /** What this version leaves out or does differently (lib/quotes/variant-choices). */
  notes?: string[]
  /** What this price is, beside the other versions in the same email: "With hotels". */
  priceLabel?: string | null
  /** The other versions of the trip that go in this email, each with its own page. */
  otherPrices?: Array<{
    label: string
    quoteNumber: string
    totalPrice: number
    pricePerPerson: number
    priceRows: PriceRow[] | null
    currency: string
    notes: string[]
    url: string
  }>
  /** The PDF is attached to this email (the person chose PDF or Both). */
  pdfAttached?: boolean
  /** The company's main colour (its customer-page look), for the button. */
  accentColor?: string
  /** The tenant sending it (Settings → Organization). */
  company?: QuoteEmailCompany
}

export default function B2CQuoteEmail({
  clientName,
  quoteNumber,
  tripName,
  startDate,
  duration,
  numTravelers,
  pricePerPerson,
  party,
  priceRows,
  totalPrice,
  currency,
  validUntil,
  clientNotes,
  viewQuoteUrl,
  notes = [],
  priceLabel,
  otherPrices = [],
  pdfAttached = true,
  accentColor,
  company,
}: B2CQuoteEmailProps) {
  const ctaStyle = accentColor && /^#[0-9a-fA-F]{6}$/.test(accentColor) ? { ...button, backgroundColor: accentColor } : button
  const start = emailDate(startDate, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  const contact = contactLine(company)
  return (
    <Html>
      <Head />
      <Body style={main}>
        <Container style={container}>
          {/* Header */}
          <Section style={header}>
            {company?.name && <Heading style={companyName}>{company.name}</Heading>}
            {company?.tagline && <Text style={tagline}>{company.tagline}</Text>}
          </Section>

          {/* Greeting */}
          <Section style={content}>
            <Heading style={h1}>Your Travel Quote is Ready!</Heading>
            <Text style={text}>Dear {clientName},</Text>
            <Text style={text}>
              Thank you for your interest in travelling with us. We&apos;re excited to present your personalized travel quote.
            </Text>
            {viewQuoteUrl && (
              <Text style={text}>
                {otherPrices.length > 0
                  ? `The ${otherPrices.length + 1} versions of your trip, day by day, with their prices and what is included, are on one page. You can switch between them and accept one.`
                  : 'Your trip, day by day, with its price and what is included, is on your own quote page.'}
                {pdfAttached ? ' The full quote is also attached as a PDF.' : ''}
              </Text>
            )}
          </Section>

          {/* The quote page first: the nicer first look (owner, 2026-12-04). */}
          {viewQuoteUrl && (
            <Section style={buttonSection}>
              <Button style={ctaStyle} href={viewQuoteUrl}>
                View your quote
              </Button>
            </Section>
          )}

          {/* Quote Summary */}
          <Section style={quoteBox}>
            <Row>
              <Column>
                <Text style={label}>Quote Number</Text>
                <Text style={value}>{quoteNumber}</Text>
              </Column>
            </Row>
            <Hr style={divider} />

            <Row>
              <Column>
                <Text style={label}>Trip</Text>
                <Text style={value}>{tripName}</Text>
              </Column>
            </Row>

            <Row>
              {start && (
                <Column>
                  <Text style={label}>Start Date</Text>
                  <Text style={value}>{start}</Text>
                </Column>
              )}
              {/* No duration known (a calculator quote has no trip): no row, never "0 days". */}
              {duration > 0 && (
                <Column>
                  <Text style={label}>Duration</Text>
                  <Text style={value}>{duration} days</Text>
                </Column>
              )}
            </Row>

            <Row>
              <Column>
                <Text style={label}>Travelers</Text>
                <Text style={value}>{party ?? `${numTravelers} ${numTravelers === 1 ? 'person' : 'people'}`}</Text>
              </Column>
            </Row>

            <Hr style={divider} />

            {/* Pricing */}
            {(priceRows ?? [{ label: 'Price Per Person', count: 1, price: pricePerPerson }]).map((row, i) => (
              <Row key={i}>
                <Column>
                  <Text style={label}>{row.label}</Text>
                  <Text style={priceText}>{priceRows ? rowPrice(row, v => formatMoney(v, currency)) : formatMoney(row.price, currency)}</Text>
                </Column>
              </Row>
            ))}

            <Row>
              <Column>
                <Text style={label}>{priceLabel ? `Total Price: ${priceLabel}` : 'Total Price'}</Text>
                <Text style={totalPriceText}>{formatMoney(totalPrice, currency)}</Text>
              </Column>
            </Row>

            {notes.map(n => <Text key={n} style={{ ...text, margin: '15px 0 0 0' }}>{n}</Text>)}

            {validUntil && (
              <>
                <Hr style={divider} />
                <Text style={validityText}>
                  This quote is valid until {new Date(validUntil).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })}
                </Text>
              </>
            )}
          </Section>

          {/* The other versions of the same trip, each with its own page. */}
          {otherPrices.map(o => (
            <Section key={o.quoteNumber} style={quoteBox}>
              <Text style={label}>Or</Text>
              <Text style={value}>{o.label}</Text>
              {o.notes.map(n => <Text key={n} style={{ ...text, margin: '0 0 10px 0' }}>{n}</Text>)}
              {(o.priceRows ?? [{ label: 'Price Per Person', count: 1, price: o.pricePerPerson }]).map((row, i) => (
                <React.Fragment key={i}>
                  <Text style={label}>{row.label}</Text>
                  <Text style={priceText}>{o.priceRows ? rowPrice(row, v => formatMoney(v, o.currency)) : formatMoney(row.price, o.currency)}</Text>
                </React.Fragment>
              ))}
              <Text style={label}>{`Total Price: ${o.label}`}</Text>
              <Text style={totalPriceText}>{formatMoney(o.totalPrice, o.currency)}</Text>
              <Text style={{ ...text, margin: '15px 0 0 0' }}>
                <a href={o.url}>View this version</a> (quote {o.quoteNumber})
              </Text>
            </Section>
          ))}
          {otherPrices.length > 0 && <Text style={text}>You can accept one of these {otherPrices.length + 1} prices.</Text>}

          {/* Client Notes */}
          {clientNotes && (
            <Section style={notesSection}>
              <Text style={notesLabel}>Special Notes:</Text>
              <Text style={notesText}>{clientNotes}</Text>
            </Section>
          )}

          {/* The button links only a page the recipient can open (/q/…): it
              once linked the staff quote page, which sent everyone to /login. */}
          {viewQuoteUrl && (
            <Section style={buttonSection}>
              <Button style={ctaStyle} href={viewQuoteUrl}>
                Open your quote page
              </Button>
            </Section>
          )}
          {!viewQuoteUrl && pdfAttached && (
            <Section style={content}>
              <Text style={text}>Your detailed quote is attached as a PDF.</Text>
            </Section>
          )}

          {/* Next Steps */}
          <Section style={content}>
            <Heading style={h2}>What's Next?</Heading>
            <Text style={text}>
              • Review your detailed itinerary and what is included
            </Text>
            <Text style={text}>
              • Ask us any questions - we're here to help!
            </Text>
            <Text style={text}>
              • Ready to book? Let us know and we'll get started
            </Text>
          </Section>

          {/* Footer */}
          <Section style={footer}>
            <Hr style={divider} />
            <Text style={footerText}>
              {contact ? 'Need assistance? Reply to this email or contact us at:' : 'Need assistance? Reply to this email.'}
            </Text>
            {contact && <Text style={footerText}>{contact}</Text>}
            {company?.name && (
              <Text style={footerTextSmall}>
                © {new Date().getFullYear()} {company.name}
              </Text>
            )}
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

// Styles
const main = {
  backgroundColor: '#f6f9fc',
  fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Ubuntu,sans-serif',
}

const container = {
  backgroundColor: '#ffffff',
  margin: '0 auto',
  padding: '20px 0',
  maxWidth: '600px',
}

const header = {
  backgroundColor: '#3b82f6',
  padding: '30px 20px',
  textAlign: 'center' as const,
}

const companyName = {
  color: '#ffffff',
  fontSize: '32px',
  fontWeight: 'bold',
  margin: '0 0 5px 0',
  letterSpacing: '2px',
}

const tagline = {
  color: '#e0e7ff',
  fontSize: '14px',
  margin: '0',
}

const content = {
  padding: '30px 20px',
}

const h1 = {
  color: '#1f2937',
  fontSize: '24px',
  fontWeight: 'bold',
  margin: '0 0 20px 0',
}

const h2 = {
  color: '#1f2937',
  fontSize: '20px',
  fontWeight: 'bold',
  margin: '0 0 15px 0',
}

const text = {
  color: '#4b5563',
  fontSize: '16px',
  lineHeight: '24px',
  margin: '0 0 10px 0',
}

const quoteBox = {
  backgroundColor: '#f9fafb',
  border: '2px solid #e5e7eb',
  borderRadius: '8px',
  padding: '20px',
  margin: '0 20px 20px 20px',
}

const label = {
  color: '#6b7280',
  fontSize: '12px',
  fontWeight: '600',
  textTransform: 'uppercase' as const,
  letterSpacing: '0.5px',
  margin: '0 0 5px 0',
}

const value = {
  color: '#1f2937',
  fontSize: '16px',
  fontWeight: '500',
  margin: '0 0 15px 0',
}

const priceText = {
  color: '#3b82f6',
  fontSize: '20px',
  fontWeight: 'bold',
  margin: '0 0 15px 0',
}

const totalPriceText = {
  color: '#1f2937',
  fontSize: '28px',
  fontWeight: 'bold',
  margin: '0',
}

const divider = {
  borderColor: '#e5e7eb',
  margin: '15px 0',
}

const validityText = {
  color: '#f59e0b',
  fontSize: '14px',
  fontWeight: '600',
  margin: '10px 0 0 0',
  textAlign: 'center' as const,
}

const notesSection = {
  backgroundColor: '#eff6ff',
  border: '1px solid #bfdbfe',
  borderRadius: '8px',
  padding: '15px 20px',
  margin: '0 20px 20px 20px',
}

const notesLabel = {
  color: '#1e40af',
  fontSize: '14px',
  fontWeight: '600',
  margin: '0 0 8px 0',
}

const notesText = {
  color: '#1e3a8a',
  fontSize: '14px',
  lineHeight: '20px',
  margin: '0',
  whiteSpace: 'pre-wrap' as const,
}

const buttonSection = {
  padding: '0 20px 30px 20px',
  textAlign: 'center' as const,
}

const button = {
  backgroundColor: '#3b82f6',
  borderRadius: '8px',
  color: '#ffffff',
  fontSize: '16px',
  fontWeight: 'bold',
  textDecoration: 'none',
  textAlign: 'center' as const,
  display: 'inline-block',
  padding: '14px 40px',
  cursor: 'pointer',
}

const footer = {
  padding: '20px',
}

const footerText = {
  color: '#6b7280',
  fontSize: '14px',
  lineHeight: '20px',
  textAlign: 'center' as const,
  margin: '5px 0',
}

const footerTextSmall = {
  color: '#9ca3af',
  fontSize: '12px',
  textAlign: 'center' as const,
  margin: '15px 0 0 0',
}
