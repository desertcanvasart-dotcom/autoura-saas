'use client'

// ============================================
// Read a rate sheet (docs/plans/RATE-SHEET-READER.md, stage A: cruises)
// ============================================
// A supplier's PDF, picture or message → a table to check beside the original
// → a comparison with the saved rates → saved rate by rate. Nothing reaches
// the rates without the person's Save.

import { useMemo, useState } from 'react'
import { Ship } from 'lucide-react'
import { VocabLabel, useVocabulary } from '@/components/vocabulary'
import { CruiseCheck } from '@/components/rates/sheet-reader/CruiseCheck'
import { ReaderFrame } from '@/components/rates/sheet-reader/ReaderFrame'
import { SheetCompare } from '@/components/rates/sheet-reader/SheetCompare'
import { useSheetWords } from '@/components/rates/sheet-reader/useSheetWords'
import { useSheetReader } from '@/components/rates/sheet-reader/useSheetReader'
import type { SheetOriginal } from '@/components/rates/sheet-reader/SheetSource'
import { useRateCurrency } from '@/hooks/useRateCurrencySymbol'
import { resolveVocabularyKey } from '@/lib/vocabulary'
import { cabinNameVariants, type CruiseSheet } from '@/lib/rates/sheet-reader/cruise-sheet'
import { cabinKey, planRates, saveBody, startingLink, type SavedCruise, type ShipLink } from '@/lib/rates/sheet-reader/cruise-plan'

export default function ReadCruiseSheetPage() {
  const { t, words, sailingText } = useSheetWords()
  const { items: cabinTypes, labelFor: cabinLabel } = useVocabulary('cruise_cabin')
  const { code: companyCurrency } = useRateCurrency()
  const reader = useSheetReader<CruiseSheet, SavedCruise>('cruise')
  const { sheet, setSheet, allRates, supplierId, suppliers, answers, choices } = reader
  const [links, setLinks] = useState<Record<string, ShipLink>>({})
  const [cabins, setCabins] = useState<Record<string, string>>({})

  const rates = useMemo(() => allRates.filter(r => r.supplier_id === supplierId), [allRates, supplierId])
  const otherShips = useMemo(() => Object.fromEntries(allRates.filter(r => r.is_active !== false && r.supplier_id !== supplierId)
    .map(r => [r.ship_name.trim().toLowerCase(), suppliers?.find(s => s.id === r.supplier_id)?.name ?? t('another supplier')])), [allRates, supplierId, suppliers, t])
  const plan = useMemo(() => (sheet ? planRates({ sheet, links, cabins, rates, answers, companyCurrency, words }) : []), [sheet, links, cabins, rates, answers, companyCurrency, words])

  const read = (from: SheetOriginal) => reader.read(from, (got, data) => {
    const own = data.filter(r => r.supplier_id === supplierId)
    setLinks(Object.fromEntries([...new Set(got.lines.map(l => l.ship))].map(s => [s, startingLink(got, s, own)])))
    setCabins(Object.fromEntries(got.lines.map(l => [cabinKey(l.ship, l.cabin), cabinNameVariants(l.cabin).map(v => resolveVocabularyKey(cabinTypes, v)).find(Boolean) ?? ''])))
  })

  const save = () => {
    const nextLinks = { ...links }
    return reader.save(plan, {
      label: r => `${r.link.name}, ${t(cabinLabel(r.cabin))}, ${sailingText(r.sailing)}`,
      body: (r, periods) => saveBody(r, periods, answers.currency, supplierId),
      created: (r, saved) => {
        for (const [k, l] of Object.entries(nextLinks)) if (l.isNew && l.name === r.link.name) nextLinks[k] = { ...l, name: saved.ship_name || l.name, isNew: false }
        return saved.id
      },
      reloaded: () => setLinks(nextLinks),
    })
  }

  return (
    <ReaderFrame reader={reader} plan={plan} icon={Ship} title={t('Nile cruises')} onRead={read} onSave={save}>
      {sheet && <>
        <CruiseCheck sheet={sheet} onSheet={setSheet} answers={answers} onAnswers={reader.setAnswers} links={links}
          onLink={(s, l) => setLinks(prev => ({ ...prev, [s]: l }))} onShip={(s, name) => setLinks(prev => ({ ...prev, [s]: startingLink(sheet, s, rates, name) }))}
          cabins={cabins} onCabin={(k, c) => setCabins(prev => ({ ...prev, [k]: c }))} rates={rates} otherShips={otherShips} />
        <SheetCompare plan={plan} empty={t('Choose the ship, its cruises and your cabin types above, and the comparison appears here.')}
          heading={r => ({ title: <VocabLabel kind="cruise_cabin" value={r.cabin} />, detail: `${r.link.name} · ${sailingText(r.sailing)}` })}
          choices={choices} onChoices={reader.setChoices} today={reader.today} locked={reader.busy === 'saving'} />
      </>}
    </ReaderFrame>
  )
}
