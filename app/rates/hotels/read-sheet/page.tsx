'use client'

// ============================================
// Read a rate sheet (docs/plans/RATE-SHEET-READER.md, stage B: hotels)
// ============================================
// As for cruises. A hotel rate holds one price per date, so the person picks
// one room per hotel from the sheet.

import { useEffect, useMemo, useState } from 'react'
import { Building2 } from 'lucide-react'
import { useVocabulary } from '@/components/vocabulary'
import { HotelCheck } from '@/components/rates/sheet-reader/HotelCheck'
import { ReaderFrame } from '@/components/rates/sheet-reader/ReaderFrame'
import { SheetCompare } from '@/components/rates/sheet-reader/SheetCompare'
import { useSheetReader } from '@/components/rates/sheet-reader/useSheetReader'
import type { SheetOriginal } from '@/components/rates/sheet-reader/SheetSource'
import { useDestinationCities } from '@/hooks/useDestinationCities'
import { useRateCurrency } from '@/hooks/useRateCurrencySymbol'
import type { CityZone } from '@/lib/rates/city-zones'
import { hotelName, hotelSaveBody, hotelsOn, planHotels, startingHotelLink, type HotelLink, type HotelSheet, type SavedHotel } from '@/lib/rates/sheet-reader/hotel-plan'
import { useI18n } from '@/components/i18n/LanguageProvider'

export default function ReadHotelSheetPage() {
  const { t, tn } = useI18n()
  const { labelFor } = useVocabulary('board_basis')
  const boardLabel = (key: string) => t(labelFor(key))
  const { cities } = useDestinationCities()
  const { code: companyCurrency } = useRateCurrency()
  const reader = useSheetReader<HotelSheet, SavedHotel>('hotel')
  const { sheet, setSheet, allRates, supplierId, suppliers, answers, choices } = reader
  const [links, setLinks] = useState<Record<string, HotelLink>>({})
  const [zones, setZones] = useState<CityZone[]>([])
  useEffect(() => {
    fetch('/api/settings/zones').then(r => r.json()).then(j => { if (j?.success) setZones(j.data.zones) }).catch(() => { /* the server asks for the area */ })
  }, [])

  // A hotel saved without a supplier may be this one's.
  const ours = (all: SavedHotel[]) => all.filter(r => r.is_active !== false && (r.supplier_id === supplierId || !r.supplier_id))
  const rates = ours(allRates)
  const otherHotels = useMemo(() => Object.fromEntries(allRates.filter(r => r.is_active !== false && r.supplier_id && r.supplier_id !== supplierId)
    .map(r => [hotelName(r).toLowerCase(), suppliers?.find(s => s.id === r.supplier_id)?.name ?? t('another supplier')])), [allRates, supplierId, suppliers, t])
  const plan = sheet ? planHotels({ sheet, links, rates, zones, answers, companyCurrency, boardLabel, words: { t, tn } }) : []

  const read = (from: SheetOriginal) => reader.read(from, (got, data) =>
    setLinks(Object.fromEntries(hotelsOn(got).map(h => [h, startingHotelLink(got, h, ours(data), cities)]))))

  const save = () => {
    const nextLinks = { ...links }
    return reader.save(plan, {
      label: r => [r.name, r.city].filter(Boolean).join(', '),
      body: (r, periods) => hotelSaveBody(r, periods, answers.currency, supplierId),
      created: (r, saved) => {
        nextLinks[r.hotel] = { ...r.link, isNew: false, rateId: saved.id }
        return `${saved.id}|${r.hotel}`
      },
      reloaded: () => setLinks(nextLinks),
    })
  }

  return (
    <ReaderFrame reader={reader} plan={plan} icon={Building2} title={t('Hotels')} onRead={read} onSave={save}>
      {sheet && <>
        <HotelCheck sheet={sheet} onSheet={setSheet} answers={answers} onAnswers={reader.setAnswers} links={links}
          onLink={(h, l) => setLinks(prev => ({ ...prev, [h]: l }))} rates={rates} otherHotels={otherHotels} cities={cities} zones={zones} />
        <SheetCompare plan={plan} empty={t('Choose the hotel and one room above, and the comparison appears here.')}
          heading={r => ({ title: r.name || t('New hotel'), detail: [r.city, r.room, r.link.board && boardLabel(r.link.board)].filter(Boolean).join(' · ') })}
          choices={choices} onChoices={reader.setChoices} today={reader.today} locked={reader.busy === 'saving'} />
      </>}
    </ReaderFrame>
  )
}
