'use client'

import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/app/contexts/AuthContext'
import { useTenant } from '@/app/contexts/TenantContext'
import { createClient } from '@/app/supabase'
import {
  DICTIONARY_AREAS,
  REMEMBERED_LANGUAGE as STORED,
  msg,
  UI_LANGUAGES,
  isUiLanguage,
  resolveUiLanguage,
  translate,
  translatePlural,
  type Dictionary,
  type UiLanguage,
  type Vars,
} from '@/lib/i18n/core'
import { joinLists } from '@/lib/i18n/lists'
import { formatDate, formatScreenMoney } from '@/lib/i18n/format'

// Which language the staff screens are in, and their t(). The choice is kept
// with the person's login (user_metadata.ui_language) and remembered in the
// browser so the sign-in page can use it too. See lib/i18n/core.ts.

export interface I18n {
  language: UiLanguage
  locale: string
  t: (english: string, vars?: Vars, context?: string) => string
  tn: (count: number, forms: { one: string; other: string }, vars?: Vars) => string
  /** A date or time as this language writes it. */
  date: (value: string | number | Date | null | undefined, options?: Intl.DateTimeFormatOptions) => string
  money: (amount: unknown, currency: unknown) => string
  setLanguage: (language: UiLanguage) => Promise<void>
}

const english = (dict: Dictionary, language: UiLanguage): Omit<I18n, 'setLanguage'> => ({
  language,
  locale: UI_LANGUAGES[language].locale,
  t: (text, vars, context) => translate(dict, text, vars, context),
  tn: (count, forms, vars) => translatePlural(dict, language, count, forms, vars),
  date: (value, options) => formatDate(value, language, options),
  money: (amount, currency) => formatScreenMoney(amount, currency, language),
})

// Outside the provider (tests, a traveller's page) everything is English.
const LanguageContext = createContext<I18n>({ ...english({}, 'en'), setLanguage: async () => {} })

export const useI18n = () => useContext(LanguageContext)

// What the screen is in now, for a window drawn in a React root of its own
// (components/inbox/AppEmailPreview), which cannot see the provider.
let onScreen: I18n | null = null
export function ScreenLanguage({ children }: { children: React.ReactNode }) {
  const outside = useI18n()
  return <LanguageContext.Provider value={onScreen ?? outside}>{children}</LanguageContext.Provider>
}

// The browser tab's titles. The server writes them in English, before it can
// know the reader's language, so the screen says them again in its own.
const TAB_TITLES = new Set([
  msg('Autoura — Run Your Whole Travel Agency from One Place'), msg('Ops'), msg('Page not found'),
  msg('Supplier sign-in'), msg('Trip cash'), msg('Your bookings'),
])

const loaded = new Map<UiLanguage, Promise<Dictionary>>()

function loadDictionary(language: UiLanguage): Promise<Dictionary> {
  let pending = loaded.get(language)
  if (!pending) {
    pending = Promise.all(
      DICTIONARY_AREAS.map(async area => {
        const res = await fetch(`/locales/${language}/${area}.json`)
        if (!res.ok) throw new Error(`No ${language} ${area} list (${res.status})`)
        return (await res.json()) as Dictionary
      }),
    ).then(lists => joinLists(lists, language))
    // A failed load is tried again next time, not remembered.
    pending.catch(() => loaded.delete(language))
    loaded.set(language, pending)
  }
  return pending
}

function readStored(): UiLanguage | null {
  try {
    const asked = new URLSearchParams(window.location.search).get('lang')
    if (isUiLanguage(asked)) localStorage.setItem(STORED, asked)
    const value = localStorage.getItem(STORED)
    return isUiLanguage(value) ? value : null
  } catch {
    return null
  }
}

function store(language: UiLanguage) {
  try { localStorage.setItem(STORED, language) } catch { /* storage blocked */ }
}

/**
 * `enabled` is false on pages that are not the staff app: they stay English.
 * `pageLanguage` is the language of a public site page that has its own (/es).
 */
export function LanguageProvider({ enabled, pageLanguage = 'en', children }: { enabled: boolean; pageLanguage?: string; children: React.ReactNode }) {
  const { user } = useAuth()
  const { tenant } = useTenant()
  const personal: unknown = user?.user_metadata?.ui_language
  // Saved at sign-up (migration 229); the Tenant type does not list it.
  const company: unknown = (tenant as { locale?: unknown } | null)?.locale

  // Read after mount: the server has no storage, and guessing would make the
  // first client render disagree with the HTML.
  const [remembered, setRemembered] = useState<UiLanguage | null>(null)
  useEffect(() => { setRemembered(readStored()) }, [])

  // Until the login and company are known, the last language used here.
  const known = Boolean(user) && (isUiLanguage(personal) || Boolean(tenant))
  const chosen = known ? resolveUiLanguage(personal, company) : (remembered ?? 'en')
  useEffect(() => {
    if (!known) return
    store(chosen)
    setRemembered(chosen)
  }, [known, chosen])

  const wanted: UiLanguage = enabled ? chosen : 'en'
  const [current, setCurrent] = useState<{ language: UiLanguage; dict: Dictionary }>({ language: 'en', dict: {} })
  useEffect(() => {
    let live = true
    if (wanted === 'en') {
      setCurrent({ language: 'en', dict: {} })
    } else {
      loadDictionary(wanted)
        .then(dict => { if (live) setCurrent({ language: wanted, dict }) })
        .catch(error => console.error('Language list not loaded:', error))
    }
    return () => { live = false }
  }, [wanted])

  // A page that is not at a language's own address but is written in one (a
  // blog post) names it on its outer element; read again on each new page.
  const pathname = usePathname()
  useEffect(() => {
    const named = document.querySelector('[data-page-language]')?.getAttribute('data-page-language')
    document.documentElement.lang = enabled ? current.language : (named || pageLanguage)
  }, [enabled, current.language, pageLanguage, pathname])

  // Each title this screen translated, to put the English back with the language.
  const titles = useRef(new Map<string, string>())
  useEffect(() => {
    const said = titles.current
    const apply = () => {
      const now = document.title
      if (current.language === 'en') {
        const english = said.get(now)
        if (english) document.title = english
        return
      }
      // "Ops · Autoura": the page's own words, then the product's name.
      const [name, ...rest] = now.split(' · ')
      if (!TAB_TITLES.has(name)) return
      const own = [translate(current.dict, name), ...rest].join(' · ')
      if (own === now) return
      said.set(own, now)
      document.title = own
    }
    apply()
    const watch = new MutationObserver(apply)
    watch.observe(document.head, { childList: true, subtree: true, characterData: true })
    return () => watch.disconnect()
  }, [current])

  const value = useMemo<I18n>(() => ({
    ...english(current.dict, current.language),
    setLanguage: async language => {
      if (user) {
        const { error } = await createClient().auth.updateUser({ data: { ui_language: language } })
        if (error) throw error
      }
      store(language)
      setRemembered(language)
    },
  }), [current, user])

  useEffect(() => { onScreen = value }, [value])

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
