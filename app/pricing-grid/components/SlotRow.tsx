'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import type { SlotDefinition, SlotValue, RateOption, PassportType, SelectedItem } from '../types'
import { citiesOf, facetsOf, filterOptions, humanize, onePerRoute, optionCities, routeKey, routeLabel, vehicleLabel, FACET_LABEL, type FacetField } from '../lib/option-filters'
import { optionItems } from '../lib/option-item'
import { optionNote } from '../lib/expired-notes'
import BigGroupVehicles from './BigGroupVehicles'
import { msg } from '@/lib/i18n/core'
import { useGridWords } from '../useGridWords'
import { MAX_GUIDES, addSecondGuide, secondGuideOptions } from '../lib/two-guides'

/** Single-choice services picked from the filtered list rather than a plain
 *  select: every hotel of the tier, every guide, every cruise and cabin —
 *  and water, so every service reads the same way. */
const PICKER_SLOTS = new Set(['accommodation', 'guide', 'cruise', 'water'])

const ANY_FACET: Record<FacetField, string> = {
  service_type: msg('Any type'), category: msg('Any category'), language: msg('Any language'), board_basis: msg('Any board'),
}

interface SlotRowProps {
  definition: SlotDefinition
  value: SlotValue
  options: RateOption[]
  allOptions?: RateOption[]
  passport: PassportType
  onChange: (value: SlotValue) => void
  hidden?: boolean
  /** Offered on daily items (water): copy this selection to every day. */
  onApplyToAllDays?: () => void
  /** Group size: the transport list shows each route at the vehicle that seats it. */
  pax?: number
  /** Meals only: whether a meal buys the guide's portion when nobody ticked
   *  it (guide-meals.ts) — shows the "+ guide" tick on each meal. */
  guideMealDefault?: boolean
  /** The date of the day: a price used outside its dates says so. */
  date?: string | null
  /** Guide only: the cities the day touches, for a second guide (two-guides.ts). */
  guideCities?: string[]
  /** Just added to the day: its list opens at once, ready to pick from. */
  startOpen?: boolean
}

/** An action on a service line: out of sight until the line is pointed at,
 *  reached by keyboard or open; always there where nothing can be pointed at
 *  (a phone) and on a line with nothing picked yet. */
const QUIET = 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100'
const ACTION = 'whitespace-nowrap rounded-md border border-gray-200 bg-white px-2 py-0.5 text-xs font-medium text-gray-700 hover:border-gray-300 hover:bg-gray-50'

export default function SlotRow({ definition, value, options, allOptions, passport, onChange, hidden, onApplyToAllDays, pax = 2, date, guideCities, guideMealDefault, startOpen = false }: SlotRowProps) {
  const { t, signed, noteWords } = useGridWords()
  /** Rates reach the grid in the run currency (EUR); one place writes them. */
  const money = (n: number) => signed(n, 'EUR')
  const [search, setSearch] = useState('')
  const [cityFilter, setCityFilter] = useState(startOpen && options.length === 0 ? '*' : '')
  const [facetFilters, setFacetFilters] = useState<Partial<Record<FacetField, string>>>({})
  const [isDropdownOpen, setIsDropdownOpen] = useState(startOpen)
  const [addingGuide, setAddingGuide] = useState(false)

  // An open list closes on a click anywhere outside this service, or Escape.
  const area = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!isDropdownOpen) return
    const close = () => { setIsDropdownOpen(false); setAddingGuide(false) }
    // Closed once the press has done its work: closing on the way down moved
    // the page up under the pointer, and the click was lost.
    const onUp = () => { setTimeout(close, 0) }
    const onDown = (e: PointerEvent) => { if (!area.current?.contains(e.target as Node)) document.addEventListener('pointerup', onUp, { once: true }) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('keydown', onKey)
    }
  }, [isDropdownOpen])

  // An open list is brought clear of the price bar at the foot of the page.
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => { if (isDropdownOpen) panel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [isDropdownOpen])

  if (hidden) return null

  const rateKey = passport === 'eu' ? 'rateEur' : 'rateNonEur'

  const slotCost = definition.selectionMode === 'custom'
    ? value.customAmount
    : value.selectedItems.reduce((sum, item) => sum + item[rateKey], 0)

  // Transport: each route once, at the vehicle for the group (option-filters.ts).
  const isRoute = definition.slotId === 'route'
  const isGuide = definition.slotId === 'guide'
  const guides = allOptions || options
  const adding = isGuide && addingGuide && value.selectedItems.length === 1
  const dayPool = isRoute ? onePerRoute(options, pax)
    : adding ? secondGuideOptions(guides, value.selectedItems[0], guideCities ?? [])
    : options
  const allPool = isRoute ? onePerRoute(guides, pax)
    : adding ? guides.filter(g => g.id !== value.selectedItems[0].rateId)
    : guides
  const expiredNote = (rateId: string) => optionNote(guides.find(o => o.id === rateId) ?? options.find(o => o.id === rateId), date, noteWords)
  const facets = facetsOf(allPool)
  const dropdownOptions = filterOptions(dayPool, allPool, { city: cityFilter, facets: facetFilters, search })
  // Guides all read "English (egyptologist)": the city tells them apart.
  const showCity = cityFilter === '*' || !!search || isGuide
  // A route is chosen whatever vehicle it was saved with.
  const sameEntry = (rateId: string, opt: RateOption) =>
    isRoute ? routeKey({ id: rateId } as RateOption) === routeKey(opt) : rateId === opt.id
  const isChosen = (opt: RateOption) => value.selectedItems.some(i => sameEntry(i.rateId, opt))

  const toggleItem = (opt: RateOption) => {
    const existing = value.selectedItems.find(i => sameEntry(i.rateId, opt))
    if (existing) {
      onChange({ ...value, selectedItems: value.selectedItems.filter(i => !sameEntry(i.rateId, opt)) })
    } else {
      onChange({
        ...value,
        selectedItems: [...value.selectedItems, {
          rateId: opt.id,
          name: opt.name,
          rateEur: opt.rateEur,
          rateNonEur: opt.rateNonEur,
          // Consolidation Phase B (rich gate): propagate the rate row's
          // service_type / pricing_class so the gate can do type-aware
          // checks (route segments) and class-aware checks (mandatory
          // entrance fees). Optional — older RateOption payloads won't
          // carry these and the gate falls through to its count-based path.
          serviceType: opt.service_type,
          pricingClass: opt.pricing_class,
          ...(opt.pricing_basis ? { pricingBasis: opt.pricing_basis, unitCapacity: opt.unit_capacity ?? null } : {}),
          ...(opt.tip_role ? { tipRole: opt.tip_role } : {}),
          ...(opt.child_discount_percent !== undefined ? { childDiscountPercent: opt.child_discount_percent } : {}),
        }]
      })
    }
  }

  const selectSingle = (opt: RateOption | null) => {
    // A choice made in the row replaces any hidden custom amount — the
    // calculator prefers a custom amount, so a leftover one made the row's
    // choice count for nothing (hydrate-rates.ts).
    if (!opt) {
      onChange({ ...value, selectedItems: [], customAmount: 0 })
      return
    }
    const items = optionItems(definition.slotId, opt)
    onChange({ ...value, selectedItems: items, customAmount: 0 })
  }

  // The filter panel shared by every list: city, the list's own filters
  // (type, category, language, board), search (option-filters.ts).
  const renderPanel = (onPick: (opt: RateOption) => void, multi: boolean) => (
              <div ref={panel} className="mt-2 mb-1 scroll-mb-28 scroll-mt-16 rounded-lg border border-gray-200 bg-white shadow-lg">
                <div className="flex flex-wrap items-center gap-1.5 px-2 py-1.5 border-b border-gray-100">
                  <select
                    value={cityFilter}
                    onChange={(e) => setCityFilter(e.target.value)}
                    aria-label={t('City')}
                    className="px-2 py-1 text-sm border border-gray-200 rounded bg-white focus:outline-none focus:ring-1 focus:ring-blue-300"
                  >
                    <option value="">{t('This day’s cities')}</option>
                    <option value="*">{t('All cities')}</option>
                    {citiesOf(allPool).map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  {facets.map(f => (
                    <select
                      key={f.field}
                      value={facetFilters[f.field] ?? ''}
                      onChange={(e) => setFacetFilters(prev => ({ ...prev, [f.field]: e.target.value }))}
                      aria-label={t(FACET_LABEL[f.field])}
                      className="px-2 py-1 text-sm border border-gray-200 rounded bg-white focus:outline-none focus:ring-1 focus:ring-blue-300"
                    >
                      <option value="">{t(ANY_FACET[f.field])}</option>
                      {f.values.map(v => <option key={v} value={v}>{t(f.field === 'service_type' ? humanize(v) : v)}</option>)}
                    </select>
                  ))}
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t('Search…')}
                    aria-label={t('Search')}
                    className="flex-1 min-w-[8rem] px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-300"
                  />
                </div>
                {definition.slotId === 'accommodation' && !search && cityFilter === '' && (
                  <div className="px-2 py-1 text-xs text-gray-500 border-b border-gray-50">
                    {t('Hotels of this trip’s level. Search to find any hotel, at any level.')}
                  </div>
                )}
                {isRoute && (
                  <div className="px-2 py-1 text-xs text-gray-500 border-b border-gray-50">
                    {t('Each route once, at the vehicle for {pax} pax — the vehicle follows the group size.', { pax })}
                  </div>
                )}
                <div className="max-h-[280px] overflow-y-auto">
                  {dropdownOptions.length === 0 && (
                    <div className="text-xs text-gray-500 px-2 py-2">{t('No matching options — try All cities')}</div>
                  )}
                  {dropdownOptions.slice(0, 100).map(opt => {
                    const isSelected = isChosen(opt)
                    const vehicle = isRoute ? vehicleLabel(opt.name) : null
                    const kind = isRoute && opt.service_type ? t(humanize(opt.service_type)) : null
                    const where = showCity ? optionCities(opt).filter((c, i, a) => a.findIndex(x => x.toLowerCase() === c.toLowerCase()) === i).join(isGuide ? ', ' : ' → ') : ''
                    return (
                      <label
                        key={opt.id}
                        className={`flex items-start gap-2 px-3 py-1.5 text-sm cursor-pointer hover:bg-gray-50 ${
                          isSelected ? 'bg-primary-50 font-medium' : ''
                        }`}
                      >
                        <input
                          type={multi ? 'checkbox' : 'radio'}
                          checked={isSelected}
                          onChange={() => onPick(opt)}
                          className="w-3.5 h-3.5 mt-0.5 text-blue-600 rounded"
                        />
                        <span className="flex-1 min-w-0">
                          <span className="block truncate" title={opt.name}>{isRoute ? routeLabel(opt.name) : opt.name}</span>
                          {optionNote(opt, date, noteWords) && <span className="block text-xs text-amber-800">{optionNote(opt, date, noteWords)}</span>}
                          {(vehicle || kind || where || (!multi && opt.details)) && (
                            <span className="block truncate text-xs text-gray-500 font-normal">
                              {[vehicle, kind, !multi ? opt.details : null, where].filter(Boolean).join(' · ')}
                            </span>
                          )}
                        </span>
                        <span className="text-gray-600 whitespace-nowrap tabular-nums">{money(opt[rateKey])}</span>
                      </label>
                    )
                  })}
                  {dropdownOptions.length > 100 && (
                    <div className="text-xs text-gray-500 px-2 py-1 border-t border-gray-100">
                      {t('+{count} more — narrow by city, type or search', { count: dropdownOptions.length - 100 })}
                    </div>
                  )}
                </div>
              </div>
  )

  const picked = value.selectedItems.length > 0
  const quiet = picked && !isDropdownOpen ? QUIET : ''
  const several = value.selectedItems.length > 1
  const closeList = () => { setIsDropdownOpen(false); setAddingGuide(false) }

  // One pick, as words: its name (a click opens the list), its price when the
  // line has several, and an × that alone takes it off (a click on the name
  // took meals off by mistake, 2026-12-19).
  const pickLine = (item: SelectedItem, i: number, remove: (() => void) | null, openList?: () => void) => {
    const shown = isRoute ? routeLabel(item.name) : item.name
    const note = expiredNote(item.rateId)
    return (
      <div key={`${item.rateId}-${i}`} className="flex max-w-full flex-wrap items-baseline gap-x-2 text-sm leading-6">
        {openList && remove
          ? <button type="button" onClick={openList} title={item.name} className="min-w-0 text-left text-gray-900 hover:underline underline-offset-2">{shown}</button>
          : <span className={`min-w-0 ${remove ? 'text-gray-900' : 'text-gray-500'}`} title={item.name}>{shown}</span>}
        {(several || item.pricingBasis === 'per_person' || item.pricingBasis === 'per_unit') && (
          <span className="tabular-nums text-xs text-gray-500">
            {item.pricingBasis === 'per_person' ? t('{price} a person', { price: money(item[rateKey]) })
              : item.pricingBasis !== 'per_unit' ? money(item[rateKey])
                : item.unitCapacity ? t('{price} each, seats {seats}', { price: money(item[rateKey]), seats: item.unitCapacity })
                  : t('{price} each', { price: money(item[rateKey]) })}
          </span>
        )}
        {note && <span className="rounded bg-amber-100 px-1.5 text-xs font-medium text-amber-900">{note}</span>}
        {remove && (
          <button type="button" onClick={remove} aria-label={t('Remove {name}', { name: item.name })} title={t('Remove')}
            className={`self-center rounded p-0.5 text-gray-400 hover:bg-red-50 hover:text-red-600 ${quiet}`}><X className="h-3.5 w-3.5" aria-hidden /></button>
        )}
      </div>
    )
  }

  // The picks on the left, what can be done with them on the right, the open
  // list under both.
  const body = (picks: ReactNode, actions: ReactNode, list: ReactNode) => (
    <>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0 flex-1">{picks}</div>
        <div className={`flex flex-wrap items-center gap-1.5 ${quiet}`}>{actions}</div>
      </div>
      {list}
    </>
  )

  const applyToAll = onApplyToAllDays && picked && (
    <button type="button" onClick={onApplyToAllDays} className={ACTION} title={t('Put this on every day of the trip')}>{t('Apply to all days')}</button>
  )

  const custom = () => (
    <input
      type="number"
      min={0}
      step={0.01}
      value={value.customAmount || ''}
      onChange={(e) => onChange({ ...value, customAmount: parseFloat(e.target.value) || 0 })}
      placeholder={t('Enter amount')}
      aria-label={t(definition.label)}
      className="w-40 rounded-md border border-gray-200 bg-white px-2 py-1 text-sm focus:ring-1 focus:ring-primary-200"
    />
  )

  // Single choice from the filtered list (hotel, guide); a guide may have a second.
  const picker = () => {
    // A hotel's second item is its single supplement, not a choice.
    const chosen = isGuide ? value.selectedItems : value.selectedItems.slice(0, 1)
    const openList = (second: boolean) => {
      setIsDropdownOpen(!isDropdownOpen || second !== addingGuide)
      setAddingGuide(second)
      setSearch('')
      if (second !== addingGuide) setCityFilter('')
    }
    const canChange = guides.length > 0 && chosen.length < MAX_GUIDES
    return body(
      <>
        {value.selectedItems.map((item, i) => pickLine(item, i, i < chosen.length ? () => {
          closeList()
          if (chosen.length > 1) onChange({ ...value, selectedItems: chosen.filter((_, n) => n !== i) })
          else selectSingle(null)
        } : null, canChange ? () => openList(false) : undefined))}
        {!picked && <span className="text-sm leading-6 text-gray-400">{guides.length === 0 ? t('None in your rates yet') : t('Nothing picked yet')}</span>}
      </>,
      <>
        {canChange && (
          <button type="button" onClick={() => openList(false)} aria-expanded={isDropdownOpen && !adding} className={ACTION} title={t('{count} for this day', { count: options.length })}>
            {isDropdownOpen && !adding ? t('Close') : picked ? t('Change') : t('Choose')}
          </button>
        )}
        {isGuide && chosen.length === 1 && guides.length > 1 && (
          <button type="button" onClick={() => openList(true)} aria-expanded={isDropdownOpen && adding} className={ACTION} title={t('For a day in two cities, with a guide in each')}>
            {isDropdownOpen && adding ? t('Close') : t('Add a second guide')}
          </button>
        )}
        {applyToAll}
      </>,
      isDropdownOpen && renderPanel(opt => {
        if (adding) onChange({ ...value, selectedItems: addSecondGuide(value.selectedItems, opt, guides, guideCities ?? []), customAmount: 0 })
        else selectSingle(opt)
        closeList()
      }, false),
    )
  }

  const plainSelect = () => {
    const selected = value.selectedItems[0]
    const selectedInOptions = selected && options.some(o => o.id === selected.rateId)
    const displayOpts = selected && !selectedInOptions
      ? [{ id: selected.rateId, name: selected.name, rateEur: selected.rateEur, rateNonEur: selected.rateNonEur } as RateOption, ...options]
      : options
    return (
      <div className="flex items-center gap-2">
        <select
          value={selected?.rateId || ''}
          aria-label={t(definition.label)}
          onChange={(e) => {
            const opt = displayOpts.find(o => o.id === e.target.value)
              || (allOptions || []).find(o => o.id === e.target.value)
              || null
            selectSingle(opt)
          }}
          className={`w-full min-w-0 rounded-md border border-gray-200 bg-white px-2 py-1 text-sm focus:ring-1 focus:ring-primary-200 ${selected ? 'text-gray-900' : 'text-gray-500'}`}
        >
          <option value="">{t('Choose…')}</option>
          {displayOpts.map(opt => (
            <option key={opt.id} value={opt.id}>
              {opt.name} — {money(opt[rateKey])}
              {opt.details ? ` (${opt.details})` : ''}
            </option>
          ))}
        </select>
        {applyToAll}
      </div>
    )
  }

  const multi = () => {
    // Nothing for this day's city: the list opens on every city.
    const elsewhere = options.length === 0
    const openList = () => {
      setIsDropdownOpen(!isDropdownOpen)
      setSearch('')
      if (elsewhere) setCityFilter('*')
    }
    const canChange = options.length > 0 || guides.length > 0
    return body(
      <>
        {value.selectedItems.map((item, i) => {
          const remove = () => onChange({ ...value, selectedItems: value.selectedItems.filter((_, n) => n !== i) })
          const line = pickLine(item, i, remove, canChange ? openList : undefined)
          if (isRoute) {
            return (
              <div key={`${item.rateId}-${i}`}>
                {line}
                <BigGroupVehicles item={item} routes={guides} pax={pax} priceOf={o => money(o[rateKey])}
                  onChange={next => onChange({ ...value, selectedItems: value.selectedItems.map((it, n) => (n === i ? next : it)) })} />
              </div>
            )
          }
          if (guideMealDefault === undefined) return line
          // The guide's portion of this meal, for a restaurant that does not
          // feed the guide (guide-meals.ts).
          const on = item.guideMeal ?? guideMealDefault
          const toggle = () => onChange({ ...value, selectedItems: value.selectedItems.map((it, n) => n === i ? { ...it, guideMeal: !on } : it) })
          return (
            <div key={`${item.rateId}-${i}`}>
              {line}
              <div className="flex items-center gap-1.5 whitespace-nowrap text-xs text-gray-500">
                <span>{t('Guide’s meal:')}</span>
                <button type="button" aria-pressed={on} onClick={toggle}
                  title={on ? t('The guide’s meal is paid: click to take it off') : t('This restaurant does not feed the guide: pay the guide’s meal')}
                  className={`rounded-md border px-1.5 leading-5 ${on ? 'border-primary-600 bg-primary-50 text-primary-700' : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50'}`}>
                  {on ? `✓ ${t('Added')}` : `+ ${t('Add')}`}
                </button>
              </div>
            </div>
          )
        })}
        {!picked && <span className="text-sm leading-6 text-gray-400">{!canChange ? t('None in your rates yet') : elsewhere ? t('None for this day’s city') : t('Nothing picked yet')}</span>}
      </>,
      canChange && (
        <button type="button" onClick={openList} aria-expanded={isDropdownOpen} className={ACTION}
          title={elsewhere ? t('From all cities') : t('{count} more for this day', { count: unselectedCount })}>
          {isDropdownOpen ? t('Close') : elsewhere ? t('Choose from all cities') : picked ? t('Change') : t('Choose')}
        </button>
      ),
      isDropdownOpen && renderPanel(toggleItem, true),
    )
  }

  const unselectedCount = dayPool.filter(o => !isChosen(o)).length

  return (
    <div className={`group grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 px-5 py-2 sm:grid-cols-[7rem_minmax(0,1fr)_5.5rem] ${isDropdownOpen ? 'bg-gray-900/[0.03]' : 'hover:bg-gray-900/[0.03]'}`}>
      <span className="text-sm font-medium leading-6 text-gray-700">{t(definition.label)}</span>
      <div ref={area} className="order-last col-span-2 min-w-0 sm:order-none sm:col-span-1">
        {definition.selectionMode === 'custom' ? custom()
          : PICKER_SLOTS.has(definition.slotId) ? picker()
          : definition.selectionMode === 'single' || definition.selectionMode === 'auto' ? plainSelect()
          : multi()}
      </div>
      <span className={`text-right text-sm leading-6 tabular-nums ${slotCost > 0 ? 'text-gray-900' : 'text-gray-400'}`}>{money(slotCost)}</span>
    </div>
  )
}
