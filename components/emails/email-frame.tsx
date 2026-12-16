// ============================================
// The company's own frame around a quote email
// ============================================
// The client's and the partner's quote emails share it: logo and name, cover
// photo, contacts and licence line, in the company's colours
// (lib/customer-page/email-look).

import React from 'react'
import { Body, Container, Head, Html, Img, Link, Preview, Section, Text } from '@react-email/components'
import { EMAIL_PHOTO, type EmailLook } from '@/lib/customer-page/email-look'
import type { QuoteEmailCompany } from './quote-email-company'

export function EmailFrame({ look, company, preview, link, help, helpContact, children }: {
  look: EmailLook
  company?: QuoteEmailCompany
  /** The line a mailbox shows beside the subject. */
  preview: string
  /** Where the photo leads: a page the recipient can open. */
  link?: string
  /** The footer's line without, and with, the company's contacts below it. */
  help: string
  helpContact: string
  children: React.ReactNode
}) {
  const st = emailStyles(look)
  const hasContact = !!(company?.email || company?.phone || company?.website)
  const photo = look.photoUrl && (
    <Img src={look.photoUrl} width={EMAIL_PHOTO.width} alt="" style={{ display: 'block', width: '100%', height: 'auto' }} />
  )
  return (
    <Html>
      <Head>
        <meta name="color-scheme" content="light" />
      </Head>
      <Preview>{preview}</Preview>
      <Body style={st.main}>
        <Container style={st.container}>
          <Section style={st.header}>
            {look.logoUrl && <Img src={look.logoUrl} height={72} alt={company?.name ?? ''} style={st.logo} />}
            {company?.name && <Text style={st.companyName}>{company.name}</Text>}
            {company?.tagline && <Text style={st.tagline}>{company.tagline}</Text>}
          </Section>

          <Section style={st.card}>
            {photo && (link ? <Link href={link}>{photo}</Link> : photo)}
            {children}
          </Section>

          <Section style={st.footer}>
            <Text style={st.footerText}>{hasContact ? helpContact : help}</Text>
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
export function emailStyles({ palette: p, display, body, radius }: EmailLook) {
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
