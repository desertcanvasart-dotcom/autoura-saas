'use client'

// A phrase on a page drawn by the server, which cannot ask for the reader's
// language itself: <Say text={msg('For {name}')} vars={{ name }} />.

import type { ReactNode } from 'react'
import { SentenceWith } from '@/components/tours/SentenceWith'
import { useI18n } from '@/components/i18n/LanguageProvider'
import type { Vars } from '@/lib/i18n/core'

export default function Say({ text, vars, days, parts }: {
  text: string
  vars?: Vars
  /** Dates in the sentence, written the reader's way. */
  days?: Record<string, { value: string; options: Intl.DateTimeFormatOptions }>
  /** Links and the like in the sentence. */
  parts?: Record<string, ReactNode>
}) {
  const { t, date } = useI18n()
  const dated = Object.fromEntries(Object.entries(days ?? {}).map(([name, d]) => [name, date(d.value, d.options)]))
  return <SentenceWith text={t(text, { ...vars, ...dated })} parts={parts ?? {}} />
}
