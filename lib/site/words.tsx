'use client'

// The public website's words. English is the key, as in the staff app, but
// the lists are its own (lib/site/<language>/<page>.json): the site speaks to
// a visitor, and a page's Spanish must be in the HTML the server sends, so a
// page under /es is handed its list by its route instead of fetching it.

import { createContext, useContext, useMemo } from 'react'
import { SITE_LANGUAGES, sitePath, type SiteLanguage } from './paths'

type Vars = Record<string, string | number>

export interface SiteWords {
  language: SiteLanguage
  /** The sentence in the page's language. */
  w: (english: string, vars?: Vars) => string
  /** The address of a site page in the page's language ('/pricing' → '/es/pricing'). */
  to: (path: string) => string
  /** This page in the other languages, for the switch in the footer. */
  others: Array<{ language: SiteLanguage; name: string; href: string }>
}

const fill = (text: string, vars?: Vars) =>
  vars ? text.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? String(vars[name]) : whole)) : text

function words(language: SiteLanguage, list: Record<string, string>, path: string): SiteWords {
  return {
    language,
    w: (english, vars) => fill(list[english] ?? english, vars),
    to: p => sitePath(p, language),
    others: (Object.keys(SITE_LANGUAGES) as SiteLanguage[])
      .filter(l => l !== language)
      .map(l => ({ language: l, name: SITE_LANGUAGES[l].name, href: sitePath(path, l) })),
  }
}

const Context = createContext<SiteWords | null>(null)

/** Wraps a page that is shown in a language other than English. `path` is the page's English address. */
export function SitePage({ language, list, path, children }: { language: SiteLanguage; list: Record<string, string>; path: string; children: React.ReactNode }) {
  const value = useMemo(() => words(language, list, path), [language, list, path])
  return <Context.Provider value={value}>{children}</Context.Provider>
}

/** `path` is the page's own English address, used when no language wraps it. */
export function useSite(path: string): SiteWords {
  const given = useContext(Context)
  return useMemo(() => given ?? words('en', {}, path), [given, path])
}

/** Marks a sentence kept in a list and shown later through w(), so the word-list test can see it. */
export const s = (english: string) => english

/** The other languages of this page, as small links. */
export function SiteLanguageLinks({ site, className }: { site: SiteWords; className?: string }) {
  return (
    <>
      {site.others.map(o => (
        <a key={o.language} href={o.href} lang={o.language} hrefLang={o.language} className={className}>{o.name}</a>
      ))}
    </>
  )
}
