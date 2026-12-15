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
  Row,
  Column,
  Button,
  Img,
  Link,
  Preview,
} from '@react-email/components'
import { emailDate, type QuoteEmailCompany } from './quote-email-company'
import { MESSAGE_WORDS_EN, type MessageWords } from '@/lib/customer-language/message-words'
import { fill } from '@/lib/customer-language/words'
import { openingParagraphs } from '@/lib/quotes/send-wording'
import { DEFAULT_EMAIL_LOOK, EMAIL_PHOTO, type EmailLook } from '@/lib/customer-page/email-look'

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
  /** The company's own look, the same as the quote page's (lib/customer-page/email-look). */
  look?: EmailLook
  /** The tenant sending it (Settings → Organization). */
  company?: QuoteEmailCompany
  /** The sender's own greeting and first paragraph, in place of the standard
   *  ones (lib/quotes/send-wording); paragraphs split by a blank line. */
  opening?: string | null
  /** The customer's language (lib/customer-language/quote-message); English by default. */
  w?: MessageWords
  money?: (amount: unknown, currency: unknown) => string
  /** Dates in the language; null keeps the English formats. */
  locale?: string | null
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
  look = DEFAULT_EMAIL_LOOK,
  company,
  opening = null,
  w = MESSAGE_WORDS_EN,
  money = formatMoney,
  locale = null,
}: B2CQuoteEmailProps) {
  const st = styles(look)
  const start = emailDate(startDate, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }, locale ?? undefined)
  const hasContact = !!(company?.email || company?.phone || company?.website)
  const facts: Array<[string, string]> = [
    ...(start ? [[w.startDate, start] as [string, string]] : []),
    // No duration known (a calculator quote has no trip): no row, never "0 days".
    ...(duration > 0 ? [[w.duration, fill(w.nDays, { n: duration })] as [string, string]] : []),
    [w.travelers, party ?? (numTravelers === 1 ? w.onePerson : fill(w.nPeople, { n: numTravelers }))],
    [w.quoteNumber, quoteNumber],
  ]
  const fact = ([name, what]: [string, string], i: number) => (
    <Row key={name}>
      <Column style={{ ...st.factName, ...(i ? st.rule : {}) }}>{name}</Column>
      <Column style={{ ...st.factValue, ...(i ? st.rule : {}) }}>{what}</Column>
    </Row>
  )
  const prices = (rows: PriceRow[] | null | undefined, each: number, total: number, cur: string, totalName: string) => (
    <>
      {(rows ?? [{ label: w.pricePerPerson, count: 1, price: each }]).map((row, i) => (
        <Row key={i}>
          <Column style={st.factName}>{row.label}</Column>
          <Column style={st.factValue}>{rows ? rowPrice(row, v => money(v, cur)) : money(row.price, cur)}</Column>
        </Row>
      ))}
      <Row>
        <Column style={{ ...st.factName, opacity: 1, fontWeight: 'bold', verticalAlign: 'middle' }}>{totalName}</Column>
        <Column style={st.total}>{money(total, cur)}</Column>
      </Row>
    </>
  )
  const photo = look.photoUrl && (
    <Img src={look.photoUrl} width={EMAIL_PHOTO.width} alt="" style={{ display: 'block', width: '100%', height: 'auto' }} />
  )
  return (
    <Html>
      <Head>
        <meta name="color-scheme" content="light" />
      </Head>
      <Preview>{tripName}</Preview>
      <Body style={st.main}>
        <Container style={st.container}>
          {/* Whose email this is: the logo and name, as on the page the button opens. */}
          <Section style={st.header}>
            {look.logoUrl && <Img src={look.logoUrl} height={72} alt={company?.name ?? ''} style={st.logo} />}
            {company?.name && <Text style={st.companyName}>{company.name}</Text>}
            {company?.tagline && <Text style={st.tagline}>{company.tagline}</Text>}
          </Section>

          <Section style={st.card}>
            {photo && (viewQuoteUrl ? <Link href={viewQuoteUrl}>{photo}</Link> : photo)}

            <Section style={st.content}>
              <Text style={st.kicker}>{w.ready}</Text>
              <Heading as="h1" style={st.title}>{tripName}</Heading>
              {opening
                ? openingParagraphs(opening).map((p, i) => <Text key={i} style={{ ...st.text, whiteSpace: 'pre-line' }}>{p}</Text>)
                : <>
                    <Text style={st.text}>{fill(w.dear, { name: clientName })}</Text>
                    <Text style={st.text}>{w.thanks}</Text>
                  </>}
              {viewQuoteUrl && (
                <Text style={st.text}>
                  {otherPrices.length > 0
                    ? fill(w.pageMany, { n: otherPrices.length + 1 })
                    : w.pageOne}
                  {pdfAttached ? ` ${w.pdfAlso}` : ''}
                </Text>
              )}
              {!viewQuoteUrl && pdfAttached && <Text style={st.text}>{w.pdfAttached}</Text>}

              {/* The quote page first: the nicer first look (owner, 2026-12-04). One
                  button, and only to a page the recipient can open (/q/…): it once
                  linked the staff quote page, which sent everyone to /login. */}
              {viewQuoteUrl && (
                <Section style={st.buttonRow}>
                  <Button style={st.button} href={viewQuoteUrl}>{w.viewQuote}</Button>
                </Section>
              )}

              <Section style={st.facts}>{facts.map(fact)}</Section>

              <Section style={st.priceBox}>
                {prices(priceRows, pricePerPerson, totalPrice, currency, priceLabel ? fill(w.totalPriceOf, { label: priceLabel }) : w.totalPrice)}
                {notes.map(n => <Text key={n} style={st.note}>{n}</Text>)}
              </Section>

              {/* The other versions of the same trip, each with its own page. */}
              {otherPrices.map(o => (
                <Section key={o.quoteNumber} style={st.priceBox}>
                  <Text style={{ ...st.kicker, margin: '0 0 4px' }}>{w.or}</Text>
                  <Text style={st.version}>{o.label}</Text>
                  {prices(o.priceRows, o.pricePerPerson, o.totalPrice, o.currency, fill(w.totalPriceOf, { label: o.label }))}
                  {o.notes.map(n => <Text key={n} style={st.note}>{n}</Text>)}
                  <Text style={st.note}>
                    <Link href={o.url} style={st.link}>{w.viewVersion}</Link> {fill(w.quoteRef, { number: o.quoteNumber })}
                  </Text>
                </Section>
              ))}
              {otherPrices.length > 0 && <Text style={st.text}>{fill(w.acceptOne, { n: otherPrices.length + 1 })}</Text>}

              {validUntil && (
                <Text style={st.validity}>
                  {fill(w.validUntil, { date: new Date(validUntil).toLocaleDateString(locale ?? 'en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  }) })}
                </Text>
              )}

              {clientNotes && (
                <Section style={st.notes}>
                  <Text style={{ ...st.text, fontWeight: 'bold', margin: '0 0 4px' }}>{w.specialNotes}</Text>
                  <Text style={{ ...st.text, margin: '0', whiteSpace: 'pre-wrap' }}>{clientNotes}</Text>
                </Section>
              )}

              <Heading as="h2" style={st.h2}>{w.whatsNext}</Heading>
              {[w.next1, w.next2, w.next3].map(line => (
                <Text key={line} style={{ ...st.text, margin: '0 0 6px' }}>{line}</Text>
              ))}
            </Section>
          </Section>

          <Section style={st.footer}>
            <Text style={st.footerText}>{hasContact ? w.helpContact : w.help}</Text>
            {company?.email && <Text style={st.footerText}><Link href={`mailto:${company.email}`} style={st.footerLink}>{company.email}</Link></Text>}
            {company?.phone && <Text style={st.footerText}>{company.phone}</Text>}
            {company?.website && (
              <Text style={st.footerText}>
                <Link href={/^https?:\/\//i.test(company.website) ? company.website : `https://${company.website}`} style={st.footerLink}>
                  {company.website.replace(/^https?:\/\//i, '').replace(/\/$/, '')}
                </Link>
              </Text>
            )}
            {look.footerNote && <Text style={st.footerSmall}>{look.footerNote}</Text>}
            {company?.name && <Text style={st.footerSmall}>© {new Date().getFullYear()} {company.name}</Text>}
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

/** Every colour, typeface and corner is the company's (lib/customer-page/email-look). */
function styles({ palette: p, display, body, radius }: EmailLook) {
  const line = `1px solid ${p.band}`
  return {
    main: { backgroundColor: p.surface, color: p.ink, fontFamily: body, margin: '0', padding: '0' },
    container: { margin: '0 auto', padding: '0 0 24px', width: '100%', maxWidth: `${EMAIL_PHOTO.width}px` },
    header: { padding: '32px 24px 24px', textAlign: 'center' as const },
    logo: { display: 'block', margin: '0 auto 14px', height: '72px', width: 'auto', maxWidth: '240px' },
    companyName: { color: p.primary, fontFamily: display, fontSize: '26px', lineHeight: '32px', margin: '0' },
    tagline: { color: p.accent, fontSize: '14px', lineHeight: '20px', margin: '4px 0 0' },
    card: { backgroundColor: '#ffffff', borderRadius: radius },
    content: { padding: '32px 24px' },
    kicker: { color: p.accent, fontSize: '14px', lineHeight: '20px', margin: '0 0 8px' },
    title: { color: p.primary, fontFamily: display, fontSize: '30px', lineHeight: '38px', fontWeight: 'normal', margin: '0 0 24px' },
    h2: { color: p.primary, fontFamily: display, fontSize: '22px', lineHeight: '28px', fontWeight: 'normal', margin: '32px 0 12px' },
    text: { color: p.ink, fontSize: '16px', lineHeight: '26px', margin: '0 0 14px' },
    buttonRow: { padding: '14px 0 32px' },
    button: {
      backgroundColor: p.primary, borderRadius: radius, color: '#ffffff', fontSize: '16px', fontWeight: 'bold',
      textDecoration: 'none', textAlign: 'center' as const, display: 'inline-block', padding: '16px 36px',
    },
    facts: { margin: '0 0 24px' },
    rule: { borderTop: line },
    factName: { color: p.ink, opacity: 0.7, fontSize: '15px', lineHeight: '22px', padding: '10px 12px 10px 0', verticalAlign: 'top' as const },
    factValue: { color: p.ink, fontSize: '15px', lineHeight: '22px', padding: '10px 0', textAlign: 'right' as const, verticalAlign: 'top' as const },
    priceBox: { backgroundColor: p.band, borderRadius: radius, padding: '14px 20px', margin: '0 0 20px' },
    total: { color: p.primary, fontFamily: display, fontSize: '28px', lineHeight: '34px', padding: '8px 0', textAlign: 'right' as const, whiteSpace: 'nowrap' as const },
    version: { color: p.primary, fontFamily: display, fontSize: '20px', lineHeight: '26px', margin: '0 0 6px' },
    note: { color: p.ink, fontSize: '14px', lineHeight: '22px', margin: '8px 0' },
    link: { color: p.primary, textDecoration: 'underline' },
    validity: { color: p.accent, fontSize: '15px', lineHeight: '22px', margin: '0 0 20px' },
    notes: { borderLeft: `3px solid ${p.accent}`, padding: '2px 0 2px 16px', margin: '0 0 20px' },
    footer: { padding: '28px 24px 8px', textAlign: 'center' as const },
    footerText: { color: p.ink, fontSize: '14px', lineHeight: '22px', margin: '0 0 2px' },
    footerLink: { color: p.primary, textDecoration: 'underline' },
    footerSmall: { color: p.ink, opacity: 0.7, fontSize: '12px', lineHeight: '18px', margin: '12px 0 0' },
  }
}
