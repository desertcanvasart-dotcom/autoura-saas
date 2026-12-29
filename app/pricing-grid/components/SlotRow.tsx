'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { SlotDefinition, SlotValue, RateOption, PassportType } from '../types'
import { citiesOf, facetsOf, filterOptions, humanize, onePerRoute, optionCities, routeKey, routeLabel, vehicleLabel, FACET_LABEL, type FacetField } from '../lib/option-filters'
import { optionItems } from '../lib/option-item'
import { optionNote } from '../lib/expired-notes'
import BigGroupVehicles from './BigGroupVehicles'
import { MAX_GUIDES, addSecondGuide, secondGuideOptions } from '../lib/two-guides'

/** Single-choice services picked from the filtered list rather than a plain
 *  select: every hotel of the tier, every guide, every cruise and cabin —
 *  and water, so every service reads the same way. */
const PICKER_SLOTS = new Set(['accommodation', 'guide', 'cruise', 'water'])

/** Rates reach the grid in the run currency (EUR); one place writes them. */
const money = (n: number) => `€${n.toFixed(2)}`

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
}

export default function SlotRow({ definition, value, options, allOptions, passport, onChange, hidden, onApplyToAllDays, pax = 2, date, guideCities, guideMealDefault }: SlotRowProps) {
  const [search, setSearch] = useState('')
  const [cityFilter, setCityFilter] = useState('')
  const [facetFilters, setFacetFilters] = useState<Partial<Record<FacetField, string>>>({})
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [addingGuide, setAddingGuide] = useState(false)

  // An open list closes on a click anywhere outside this service, or Escape.
  const area = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!isDropdownOpen) return
    const close = () => { setIsDropdownOpen(false); setAddingGuide(false) }
    const onDown = (e: PointerEvent) => { if (!area.current?.contains(e.target as Node)) close() }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [isDropdownOpen])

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
  const expiredNote = (rateId: string) => optionNote(guides.find(o => o.id === rateId) ?? options.find(o => o.id === rateId), date)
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
              <div className="border border-gray-200 rounded-md bg-white shadow-lg mt-1">
                <div className="flex flex-wrap items-center gap-1.5 px-2 py-1.5 border-b border-gray-100">
                  <select
                    value={cityFilter}
                    onChange={(e) => setCityFilter(e.target.value)}
                    aria-label="City"
                    className="px-1.5 py-0.5 text-xs border border-gray-200 rounded bg-white focus:outline-none focus:ring-1 focus:ring-blue-300"
                  >
                    <option value="">This day&rsquo;s cities</option>
                    <option value="*">All cities</option>
                    {citiesOf(allPool).map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  {facets.map(f => (
                    <select
                      key={f.field}
                      value={facetFilters[f.field] ?? ''}
                      onChange={(e) => setFacetFilters(prev => ({ ...prev, [f.field]: e.target.value }))}
                      aria-label={FACET_LABEL[f.field]}
                      className="px-1.5 py-0.5 text-xs border border-gray-200 rounded bg-white focus:outline-none focus:ring-1 focus:ring-blue-300"
                    >
                      <option value="">Any {FACET_LABEL[f.field]}</option>
                      {f.values.map(v => <option key={v} value={v}>{f.field === 'service_type' ? humanize(v) : v}</option>)}
                    </select>
                  ))}
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search…"
                    aria-label="Search"
                    className="flex-1 min-w-[8rem] px-1.5 py-0.5 text-xs border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-300"
                  />
                </div>
                {definition.slotId === 'accommodation' && !search && cityFilter === '' && (
                  <div className="px-2 py-1 text-xs text-gray-400 border-b border-gray-50">
                    Hotels of this trip&rsquo;s level. Search to find any hotel, at any level.
                  </div>
                )}
                {isRoute && (
                  <div className="px-2 py-1 text-xs text-gray-400 border-b border-gray-50">
                    Each route once, at the vehicle for {pax} pax — the vehicle follows the group size.
                  </div>
                )}
                <div className="max-h-[280px] overflow-y-auto">
                  {dropdownOptions.length === 0 && (
                    <div className="text-xs text-gray-400 px-2 py-2">No matching options — try All cities</div>
                  )}
                  {dropdownOptions.slice(0, 100).map(opt => {
                    const isSelected = isChosen(opt)
                    const vehicle = isRoute ? vehicleLabel(opt.name) : null
                    const kind = isRoute && opt.service_type ? humanize(opt.service_type) : null
                    const where = showCity ? optionCities(opt).filter((c, i, a) => a.findIndex(x => x.toLowerCase() === c.toLowerCase()) === i).join(isGuide ? ', ' : ' → ') : ''
                    return (
                      <label
                        key={opt.id}
                        className={`flex items-start gap-2 px-2 py-1 text-xs cursor-pointer hover:bg-blue-50 ${
                          isSelected ? 'bg-blue-50/70 font-medium' : ''
                        }`}
                      >
                        <input
                          type={multi ? 'checkbox' : 'radio'}
                          checked={isSelected}
                          onChange={() => onPick(opt)}
                          className="w-3 h-3 mt-0.5 text-blue-600 rounded"
                        />
                        <span className="flex-1 min-w-0">
                          <span className="block truncate" title={opt.name}>{isRoute ? routeLabel(opt.name) : opt.name}</span>
                          {optionNote(opt, date) && <span className="block text-amber-800">{optionNote(opt, date)}</span>}
                          {(vehicle || kind || where || (!multi && opt.details)) && (
                            <span className="block truncate text-xs text-gray-400 font-normal">
                              {[vehicle, kind, !multi ? opt.details : null, where].filter(Boolean).join(' · ')}
                            </span>
                          )}
                        </span>
                        <span className="text-gray-500 whitespace-nowrap">{money(opt[rateKey])}</span>
                      </label>
                    )
                  })}
                  {dropdownOptions.length > 100 && (
                    <div className="text-xs text-gray-400 px-2 py-1 border-t border-gray-100">
                      +{dropdownOptions.length - 100} more — narrow by city, type or search
                    </div>
                  )}
                </div>
              </div>
  )

  const unselectedCount = dayPool.filter(o => !isChosen(o)).length
  const hasValue = slotCost > 0

  return (
    <div className={`flex items-stretch border-b border-gray-50 min-h-[40px] transition-colors ${
      hasValue ? 'hover:bg-blue-50/30' : 'hover:bg-gray-50/50'
    }`}>
      {/* Label */}
      <div className="w-[140px] min-w-[140px] flex items-center gap-1.5 px-3 py-1.5 border-r border-gray-50">
        <span className="text-sm opacity-70">{definition.icon}</span>
        <span className={`text-xs font-medium ${hasValue ? 'text-gray-700' : 'text-gray-600'}`}>
          {definition.label}
        </span>
      </div>

      {/* Selection Area */}
      <div ref={area} className="flex-1 px-3 py-1 border-r border-gray-50">
        {definition.selectionMode === 'custom' ? (
          <input
            type="number"
            min={0}
            step={0.01}
            value={value.customAmount || ''}
            onChange={(e) => onChange({ ...value, customAmount: parseFloat(e.target.value) || 0 })}
            placeholder="Enter amount..."
            className="w-full px-2 py-0.5 text-xs border border-gray-200 rounded-md bg-gray-50 focus:bg-white focus:ring-1 focus:ring-blue-200 transition-all"
          />
        ) : PICKER_SLOTS.has(definition.slotId) ? (
          /* Single choice from the filtered list (hotel, guide); a guide may have a second */
          (() => {
            const selected = value.selectedItems[0]
            // A hotel's second item is its single supplement, not a choice.
            const chosen = isGuide ? value.selectedItems : value.selectedItems.slice(0, 1)
            const openList = (second: boolean) => {
              setIsDropdownOpen(!isDropdownOpen || second !== addingGuide)
              setAddingGuide(second)
              setSearch('')
              if (second !== addingGuide) setCityFilter('')
            }
            return (
              <div className="space-y-0.5">
                {chosen.map((item, i) => (
                  <span
                    key={`${item.rateId}-${i}`}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 text-xs bg-blue-50 text-blue-700 rounded cursor-pointer hover:bg-red-50 hover:text-red-600 transition-colors"
                    onClick={() => {
                      setIsDropdownOpen(false)
                      if (chosen.length > 1) onChange({ ...value, selectedItems: chosen.filter((_, n) => n !== i) })
                      else selectSingle(null)
                    }}
                    title={`${item.name} — click to remove`}
                  >
                    {item.name.length > 60 ? item.name.substring(0, 60) + '…' : item.name}
                    {' '}{money(item[rateKey])}
                    {expiredNote(item.rateId) && <span className="ml-1 rounded bg-amber-100 px-1 font-medium text-amber-900">{expiredNote(item.rateId)}</span>}
                    <span className="font-bold ml-0.5 text-xs">×</span>
                  </span>
                ))}
                {guides.length > 0 && chosen.length < MAX_GUIDES && (
                  <button
                    type="button"
                    onClick={() => openList(false)}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-xs text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                  >
                    {isDropdownOpen && !adding ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    {selected ? `Change (${options.length} here)` : `Select… (${options.length} here)`}
                  </button>
                )}
                {isGuide && chosen.length === 1 && guides.length > 1 && (
                  <button
                    type="button"
                    onClick={() => openList(true)}
                    className="ml-1 text-xs text-blue-600 hover:text-blue-800 hover:underline whitespace-nowrap"
                    title="For a day in two cities, with a guide in each"
                  >
                    Add a second guide
                  </button>
                )}
                {guides.length === 0 && !selected && (
                  <span className="text-xs text-gray-300 px-1 italic">No options</span>
                )}
                {onApplyToAllDays && selected && (
                  <button
                    type="button"
                    onClick={onApplyToAllDays}
                    className="ml-1 text-xs text-blue-600 hover:text-blue-800 hover:underline whitespace-nowrap"
                    title="Put this on every day of the trip"
                  >
                    Apply to all days
                  </button>
                )}
                {isDropdownOpen && renderPanel(opt => {
                  if (adding) onChange({ ...value, selectedItems: addSecondGuide(value.selectedItems, opt, guides, guideCities ?? []), customAmount: 0 })
                  else selectSingle(opt)
                  setIsDropdownOpen(false)
                  setAddingGuide(false)
                }, false)}
              </div>
            )
          })()
        ) : definition.selectionMode === 'single' || definition.selectionMode === 'auto' ? (
          (() => {
            const selected = value.selectedItems[0]
            const selectedInOptions = selected && options.some(o => o.id === selected.rateId)
            const displayOpts = selected && !selectedInOptions
              ? [{ id: selected.rateId, name: selected.name, rateEur: selected.rateEur, rateNonEur: selected.rateNonEur } as RateOption, ...options]
              : options
            return (
              <div className="flex items-center gap-2">
              <select
                value={selected?.rateId || ''}
                onChange={(e) => {
                  const opt = displayOpts.find(o => o.id === e.target.value)
                    || (allOptions || []).find(o => o.id === e.target.value)
                    || null
                  selectSingle(opt)
                }}
                className={`w-full px-2 py-0.5 text-xs border rounded-md transition-all ${
                  selected ? 'border-gray-200 bg-white' : 'border-gray-100 bg-gray-50 text-gray-400'
                } focus:bg-white focus:ring-1 focus:ring-blue-200`}
              >
                <option value="">— Select —</option>
                {displayOpts.map(opt => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name} — {money(opt[rateKey])}
                    {opt.details ? ` (${opt.details})` : ''}
                  </option>
                ))}
              </select>
              {onApplyToAllDays && selected && (
                <button
                  type="button"
                  onClick={onApplyToAllDays}
                  className="shrink-0 text-xs text-blue-600 hover:text-blue-800 hover:underline whitespace-nowrap"
                  title="Put this on every day of the trip"
                >
                  Apply to all days
                </button>
              )}
              </div>
            )
          })()
        ) : (
          /* Multi-select */
          <div className="space-y-0.5">
            {value.selectedItems.length > 0 && (
              // Each pick is a tag; only its × takes it off (a click on the
              // name took meals off by mistake, 2026-12-19). Meals put the
              // guide's meal on a line of its own under the tag (guide-meals.ts).
              <div className={guideMealDefault !== undefined ? 'flex flex-col items-start gap-1' : 'flex flex-wrap gap-1'}>
                {value.selectedItems.map((item, i) => {
                  const remove = () => onChange({ ...value, selectedItems: value.selectedItems.filter((_, n) => n !== i) })
                  const tag = (
                    <span className="inline-flex max-w-full items-center gap-1 px-1.5 py-0.5 text-xs bg-blue-50 text-blue-700 rounded" title={item.name}>
                      <span className="truncate">
                        {(() => {
                          const shown = isRoute ? routeLabel(item.name) : item.name
                          return shown.length > 48 ? shown.substring(0, 48) + '…' : shown
                        })()}
                        {' '}{money(item[rateKey])}
                        {item.pricingBasis === 'per_person' && <span className="opacity-70">/person</span>}
                        {item.pricingBasis === 'per_unit' && (
                          <span className="opacity-70">/unit{item.unitCapacity ? ` of ${item.unitCapacity}` : ''}</span>
                        )}
                      </span>
                      {expiredNote(item.rateId) && <span className="ml-1 rounded bg-amber-100 px-1 font-medium text-amber-900">{expiredNote(item.rateId)}</span>}
                      <button type="button" onClick={remove} aria-label={`Remove ${item.name}`} title="Remove"
                        className="shrink-0 rounded px-0.5 font-bold text-xs hover:bg-red-100 hover:text-red-600">×</button>
                    </span>
                  )
                  if (guideMealDefault === undefined) {
                    return (
                      <div key={`${item.rateId}-${i}`} className="max-w-full">
                        {tag}
                        {isRoute && <BigGroupVehicles item={item} routes={guides} pax={pax} priceOf={o => money(o[rateKey])}
                          onChange={next => onChange({ ...value, selectedItems: value.selectedItems.map((it, n) => (n === i ? next : it)) })} />}
                      </div>
                    )
                  }
                  // The guide's portion of this meal, for a restaurant that
                  // does not feed the guide.
                  const on = item.guideMeal ?? guideMealDefault
                  const toggle = () => onChange({ ...value, selectedItems: value.selectedItems.map((it, n) => n === i ? { ...it, guideMeal: !on } : it) })
                  return (
                    <div key={`${item.rateId}-${i}`} className="max-w-full">
                      {tag}
                      <div className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap pl-1.5 text-[11px] text-gray-500">
                        <span>Guide&rsquo;s meal:</span>
                        <button type="button" aria-pressed={on} onClick={toggle}
                          title={on ? 'The guide\u2019s meal is paid: click to take it off' : 'This restaurant does not feed the guide: pay the guide\u2019s meal'}
                          className={`shrink-0 whitespace-nowrap rounded border px-1.5 leading-4 ${on ? 'border-green-600 bg-green-600 text-white' : 'border-gray-300 bg-white text-gray-700 hover:border-blue-400 hover:text-blue-700'}`}>
                          {on ? '\u2713 Added' : '+ Add'}
                        </button>
                        {!on && <span className="hidden text-gray-400 sm:inline">when the restaurant does not feed the guide</span>}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {options.length > 0 && (
              <button
                type="button"
                onClick={() => { setIsDropdownOpen(!isDropdownOpen); setSearch('') }}
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-xs text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
              >
                {isDropdownOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                {value.selectedItems.length === 0 ? 'Select...' : `Change (${unselectedCount} more)`}
              </button>
            )}
            {options.length === 0 && (guides.length > 0 || value.selectedItems.length === 0) && (
              guides.length > 0 ? (
                <button
                  type="button"
                  onClick={() => { setIsDropdownOpen(!isDropdownOpen); setSearch(''); setCityFilter('*') }}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-xs text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                >
                  {isDropdownOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  {value.selectedItems.length > 0 ? 'Choose from all cities' : <>None for this day&rsquo;s city: choose from all</>}
                </button>
              ) : <span className="text-xs text-gray-400 px-1 italic">None in your rates yet</span>
            )}

            {isDropdownOpen && (
              renderPanel(toggleItem, true)
            )}
          </div>
        )}
      </div>

      {/* Cost */}
      <div className="w-[90px] min-w-[90px] flex items-center justify-end px-3 py-1.5">
        <span className={`text-xs font-bold tabular-nums ${
          slotCost > 0 ? 'text-green-600' : 'text-gray-200'
        }`}>
          {money(slotCost)}
        </span>
      </div>
    </div>
  )
}
