// ============================================
// The frame of a customer page: the company's header and footer
// ============================================
// Looks like the company's own website (lib/customer-page/look.ts): its logo,
// the links in its header, its colours and typefaces. Server component.

import type { ReactNode } from 'react'
import { lookCssVars, waDigits, type CustomerLook } from '@/lib/customer-page/look'
import { lookFonts } from './fonts'
import s from './customer-page.module.css'

export { s as customerStyles }

export default function CustomerFrame({
  look, children, headerCta, staffPreview = false, words, lang,
}: {
  look: CustomerLook
  children: ReactNode
  /** The button at the right of the header (e.g. "Accept quote"). */
  headerCta?: ReactNode
  /** A signed-in member of the company is looking: say so on the page. */
  staffPreview?: boolean
  /** The footer's words in the page's language; English when not given. */
  words?: { questionsTitle: string; questionsText: string }
  /** The page's language, for the browser and screen readers. */
  lang?: string
}) {
  const fonts = lookFonts(look)
  const wa = waDigits(look.whatsapp ?? look.phone)
  const site = look.websiteUrl
  const siteHost = site ? site.replace(/^https:\/\//, '').replace(/\/$/, '') : null

  return (
    <div className={`${s.page} ${fonts.className}`} style={{ ...lookCssVars(look), ...fonts.style }} lang={lang}>
      {staffPreview && (
        <div className={s.staffBanner}>
          You are signed in to {look.companyName || 'this company'}: this is what your customer sees. Your visits are not counted.
        </div>
      )}
      <header className={s.header}>
        <div className={`${s.container} ${s.headerInner}`}>
          <a className={s.brand} href={site ?? '#'} aria-label={look.companyName || 'Home'}>
            {look.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- the company's own logo, any size
              <img className={s.brandLogo} src={look.logoUrl} alt="" />
            )}
            {look.companyName && <span className={s.brandName}>{look.companyName}</span>}
          </a>
          {look.nav.length > 0 && (
            <nav className={s.nav} aria-label={`${look.companyName} website`}>
              {look.nav.map(l => <a key={l.url} href={l.url}>{l.label}</a>)}
            </nav>
          )}
          {headerCta && <div className={s.headerCta}>{headerCta}</div>}
        </div>
      </header>

      <main>{children}</main>

      <footer className={`${s.dark} ${s.footer}`}>
        <div className={s.container}>
          <div className={s.footerGrid}>
            <div>
              <p className={s.eyebrow}>{look.companyName}</p>
              <h2 className={s.h2}>{words?.questionsTitle ?? 'Questions about your trip?'}</h2>
              <p style={{ margin: 0, maxWidth: '44ch', opacity: 0.85 }}>
                {words?.questionsText ?? 'Write to us any time. The people who planned this trip will answer.'}
              </p>
            </div>
            <div className={s.footerLinks}>
              {wa && <a href={`https://wa.me/${wa}`}>WhatsApp {look.whatsapp ?? look.phone}</a>}
              {look.email && <a href={`mailto:${look.email}`}>{look.email}</a>}
              {look.phone && look.phone !== look.whatsapp && <a href={`tel:${look.phone.replace(/\s+/g, '')}`}>{look.phone}</a>}
              {site && <a href={site}>{siteHost}</a>}
            </div>
          </div>
          <div className={s.footerBottom}>
            <span>© {new Date().getFullYear()} {look.companyName}{look.footerNote ? ` · ${look.footerNote}` : ''}</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
