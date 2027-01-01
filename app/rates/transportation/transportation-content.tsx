'use client'
// @bulk-import
import { cityOptionsFor } from '@/components/CitySelect'
import RatePageHeader from '@/components/rates/RatePageHeader'
import RateStats from '@/components/rates/RateStats'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { Edit2, Trash2, X, Car, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Building2, Copy, LayoutGrid, List, Table2 } from 'lucide-react'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import PreferredStar from '@/app/components/PreferredStar'
import { VocabSelect, VocabLabel } from '@/components/vocabulary'
import { useVocabulary } from '@/hooks/useVocabulary'
import { needsDestination } from '@/lib/vocabulary'
import { useDestinationCities } from '@/hooks/useDestinationCities'
import { ANY_ZONE, ANY_ZONE_LABEL, zoneLabel, zonesOfCity, type CityZone } from '@/lib/rates/city-zones'
import { useCurrency } from '@/hooks/useCurrency'
import RateCurrencyField, { rateCurrencyPatch } from '@/app/components/RateCurrencyField'
import { useRateCurrency, useRateRowFormat } from '@/hooks/useRateCurrencySymbol'
import { MAX_PEOPLE_PRICES, cleanPeoplePrices, isOnRequestVehicle, parsePeoplePrices } from '@/lib/pricing/people-prices'
import { useI18n } from '@/components/i18n/LanguageProvider'

interface TransportationRate {
  // The currency this row's amounts are in; blank means the tenant's.
  rate_currency?: string | null
  id: string
  route_name: string | null
  service_type: string
  /** A vehicle key from the tenant's vocabulary ('sedan'); older rows may carry a label. */
  vehicle_type: string
  capacity_min: number | null
  capacity_max: number | null
  /** A jeep: the whole car's price with 1 person, 2, 3 … (migration 566). */
  people_prices?: unknown
  city: string
  origin_city?: string | null
  destination_city?: string | null
  duration?: string | null
  /** The card's pickup area within its city (migration 471); empty = the city's default zone. */
  zone?: string | null
  /** The sights a sightseeing card covers (migration 471). */
  covers_sights?: string[] | null
  includes?: string | null
  /** The transport company this route is bought from (migration 355). */
  supplier_id?: string | null
  /** The default company when several price this route (migration 460). */
  is_preferred?: boolean | null
  base_rate_eur: number | null
  base_rate_non: number
  base_rate_non_eur?: number | null
  is_active: boolean
  created_at: string
  updated_at: string
}

/** A route as the page shows it: every vehicle priced on it (one row each,
 *  migration 337). `id` is the first row's, so selection and keys work. */
interface RouteGroup extends TransportationRate {
  rows: TransportationRate[]
  ids: string[]
  /** `from` … `eur`: a jeep's price with one person, and full. */
  vehicles: { key: string; eur: number; from?: number }[]
  /** How many companies price this same journey (1 = only this one). */
  companies?: number
}

type ViewMode = 'table' | 'cards' | 'compact'

/** The journey the engine matches on — two companies' routes with the same
 *  one answer the same question (the route's name is only a label). */
const journeyKeyOf = (r: TransportationRate) =>
  [r.service_type, r.city, r.origin_city ?? '', r.destination_city ?? '', r.duration ?? '', r.zone ?? ''].map(v => String(v).toLowerCase()).join('|')
// A route is one company's (migration 460): two companies pricing the same
// road are two routes, each with its own vehicles and prices.
const routeKeyOf = (r: TransportationRate) =>
  [journeyKeyOf(r), String(r.route_name ?? '').toLowerCase(), r.supplier_id ?? ''].join('|')

const chipFrom = (r: TransportationRate) => {
  const list = parsePeoplePrices(r.people_prices)
  return list ? { from: list[0] } : {}
}

function groupRoutes(rows: TransportationRate[]): RouteGroup[] {
  const groups = new Map<string, RouteGroup>()
  for (const r of rows) {
    const k = routeKeyOf(r)
    const g = groups.get(k)
    const chip = { key: String(r.vehicle_type || '').toLowerCase(), eur: Number(r.base_rate_eur) || 0, ...chipFrom(r) }
    if (g) { g.rows.push(r); g.ids.push(r.id); g.vehicles.push(chip); g.is_active = g.is_active || r.is_active; g.is_preferred = g.is_preferred || r.is_preferred === true }
    else groups.set(k, { ...r, is_preferred: r.is_preferred === true, rows: [r], ids: [r.id], vehicles: [chip] })
  }
  // Journeys more than one company prices — there the star picks the default.
  const companies = new Map<string, Set<string>>()
  for (const g of groups.values()) {
    const set = companies.get(journeyKeyOf(g)) ?? new Set<string>()
    set.add(g.supplier_id ?? '')
    companies.set(journeyKeyOf(g), set)
  }
  return [...groups.values()].map(g => ({ ...g, companies: companies.get(journeyKeyOf(g))?.size ?? 1 }))
}

// One entry per vehicle in the route-first form. Strings because they are
// text-input bound; blank rate = vehicle not offered on this route.
interface VehicleRateEntry {
  rate_eur: string
  rate_non_eur: string
  capacity_min: string
  capacity_max: string
  /** Used only when a day asks for it (a 4x4): the whole car's price with 1
   *  person, 2, 3 … up to Max Pax. */
  people?: string[]
}
interface VehicleClass { key: string; label: string; defMin: number; defMax: number; onRequest?: boolean }

/** The boxes a jeep shows: one per person it takes. */
const peopleBoxes = (v: VehicleRateEntry): string[] => {
  const seats = Math.min(Math.max(parseInt(v.capacity_max) || 1, 1), MAX_PEOPLE_PRICES)
  return Array.from({ length: seats }, (_, i) => v.people?.[i] ?? '')
}
const isOffered = (v: VehicleRateEntry | undefined, byPeople: boolean) =>
  !!v && (byPeople ? peopleBoxes(v).some(p => p.trim() !== '') : parseFloat(v.rate_eur) > 0)
const emptyVehicles = (classes: VehicleClass[]): Record<string, VehicleRateEntry> =>
  Object.fromEntries(
    classes.map((c) => [c.key, { rate_eur: '', rate_non_eur: '', capacity_min: String(c.defMin), capacity_max: String(c.defMax) }])
  )

interface FormData {
  route_name: string
  service_type: string
  city: string
  destination_city: string
  /** Pickup area within the city ('' = the city's default zone). */
  zone: string
  /** For sightseeing cards: the sights the price covers. */
  covers_sights: string[]
  vehicles: Record<string, VehicleRateEntry>
  supplier_id: string
  is_active: boolean
}

const initialFormData: FormData = {
  route_name: '',
  service_type: 'airport_transfer',
  city: '',
  destination_city: '',
  zone: '',
  covers_sights: [],
  vehicles: {},
  supplier_id: '',
  is_active: true
}

interface Supplier {
  id: string
  name: string
  city?: string | null
}



const ITEMS_PER_PAGE_OPTIONS = [10, 25, 50, 100]

export default function TransportationContent() {
  const { t, tn } = useI18n()
  const dialog = useConfirmDialog()
  const { cities: cityOptions } = useDestinationCities()
  const { loading: currencyLoading } = useCurrency()

  const { fmtRate } = useRateRowFormat()
  // The agency's vehicles (Settings → Your vocabulary), with their passenger bands.
  const { items: vehicleItems } = useVocabulary('vehicle_type')
  const vehicleClasses = useMemo<VehicleClass[]>(() => vehicleItems.map(v => ({
    key: v.key, label: v.label,
    defMin: Number(v.meta?.min_pax ?? 1) || 1, defMax: Number(v.meta?.max_pax ?? 4) || 4,
    onRequest: isOnRequestVehicle(v),
  })), [vehicleItems])
  const [rates, setRates] = useState<TransportationRate[]>([])
  const routes = useMemo(() => groupRoutes(rates), [rates])
  const [loading, setLoading] = useState(true)
  // ?q= opens the list filtered (the Rates check page links each finding here).
  const searchParams = useSearchParams()
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get('q') ?? '')
  const [cityFilter, setCityFilter] = useState('')
  const [serviceTypeFilter, setServiceTypeFilter] = useState('')
  const [vehicleTypeFilter, setVehicleTypeFilter] = useState('')
  const [showInactive, setShowInactive] = useState(false)
  const [viewMode, setViewMode] = useState<ViewMode>('table')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingRate, setEditingRate] = useState<RouteGroup | null>(null)
  // Which currency this rate's amounts are entered in ('' = EUR default)
  const [rateCurrency, setRateCurrency] = useState('')
  // Labels must name the currency the amounts are actually in (C3.4b).
  const { symbol: rateSymbol } = useRateCurrency(rateCurrency)
  const [formData, setFormData] = useState<FormData>(initialFormData)
  // Transport companies — the supplier types that behave as transport_company
  // (Settings → Your vocabulary), active only.
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  // The agency's zones (Settings → Zones) and fee-sheet sights, for the card's
  // Pickup area and Sights covered (migration 471).
  const [zones, setZones] = useState<CityZone[]>([])
  const [feeSights, setFeeSights] = useState<{ attraction_name: string; city: string | null }[]>([])
  const [sightDraft, setSightDraft] = useState('')
  useEffect(() => {
    fetch('/api/settings/zones').then(r => r.json()).then(j => { if (j?.success) setZones(j.data.zones) }).catch(() => {})
    fetch('/api/attraction-aliases').then(r => r.json()).then(j => { if (j?.success) setFeeSights(j.data.fees ?? []) }).catch(() => {})
  }, [])
  const addSight = (word: string) => {
    const w = word.trim()
    if (!w) return
    const hit = feeSights.find(f => f.attraction_name.toLowerCase() === w.toLowerCase())?.attraction_name ?? w
    setFormData(prev => prev.covers_sights.some(x => x.toLowerCase() === hit.toLowerCase()) ? prev : { ...prev, covers_sights: [...prev.covers_sights, hit] })
    setSightDraft('')
  }
  const supplierName = (id?: string | null) => (id && suppliers.find(s => s.id === id)?.name) || null
  // The star — only on a journey several companies price; it picks which one
  // the engine charges (migration 460). Without it the engine shows a gap.
  const preferredStar = (rate: RouteGroup, className?: string) => (rate.companies ?? 1) > 1 ? (
    <PreferredStar
      table="transportation_rates"
      id={rate.id}
      ids={rate.ids}
      preferred={rate.is_preferred}
      among={t('transport companies price this same route')}
      className={className}
      onToggled={async r => {
        if (!r.ok) await dialog.alert(t('Could not update'), t(r.error || 'Please try again.'), 'warning')
        fetchRates()
      }}
    />
  ) : null
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkDeleting, setBulkDeleting] = useState(false)

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(25)

  const fetchRates = useCallback(async () => {
    try {
      const params = new URLSearchParams()
      if (cityFilter) params.append('city', cityFilter)
      if (serviceTypeFilter) params.append('serviceType', serviceTypeFilter)
      // vehicleType is filtered CLIENT-side: the API's eq('vehicle_type')
      // would exclude wide rows (vehicle_type is NULL on route-level rows).
      if (!showInactive) params.append('activeOnly', 'true')
      
      const response = await fetch(`/api/resources/transportation?${params}`)
      if (response.ok) {
        const data = await response.json()
        setRates(data)
      }
    } catch (error) {
      console.error('Error fetching transportation rates:', error)
    } finally {
      setLoading(false)
    }
  }, [cityFilter, serviceTypeFilter, vehicleTypeFilter, showInactive])

  useEffect(() => {
    fetchRates()
  }, [fetchRates])

  useEffect(() => {
    let cancelled = false
    fetch('/api/suppliers?type=transport_company&status=active')
      .then(r => r.json())
      .then(d => { if (!cancelled) setSuppliers(Array.isArray(d?.data) ? d.data : Array.isArray(d) ? d : []) })
      .catch(err => console.error('Error fetching transport suppliers:', err))
    return () => { cancelled = true }
  }, [])

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1)
    // A selection made under one filter must not carry into another,
    // or a bulk action hits invisible, stale rows.
    setSelectedIds(new Set())
  }, [searchTerm, cityFilter, serviceTypeFilter, vehicleTypeFilter, showInactive, itemsPerPage])

  // Check if service type needs destination city
  // The agency's journey types (Settings → Your vocabulary); each carries
  // whether it needs a destination city (meta.needs_destination).
  const { items: serviceTypeItems } = useVocabulary('transport_service_type')
  const needsDestinationCity = (serviceType: string) => needsDestination(serviceTypeItems, serviceType)

  // Route-level code — one row per route now, so no vehicle suffix.
  const generateServiceCode = (city: string, serviceType: string, destinationCity?: string) => {
    if (!city) return ''
    const cityCode = city.toUpperCase().replace(/\s+/g, '-')
    const typeCode = serviceType.toUpperCase().replace(/_/g, '-')

    // For intercity, include destination
    if (needsDestinationCity(serviceType) && destinationCity) {
      const destCode = destinationCity.toUpperCase().replace(/\s+/g, '-')
      return `${cityCode}-TO-${destCode}`
    }

    return `${cityCode}-${typeCode}`
  }

  const handleVehicleFieldChange = (cls: string, field: Exclude<keyof VehicleRateEntry, 'people'>, value: string) => {
    setFormData(prev => ({
      ...prev,
      vehicles: { ...prev.vehicles, [cls]: { ...prev.vehicles[cls], [field]: value } }
    }))
  }

  const setPeoplePrice = (cls: string, at: number, value: string) => {
    setFormData(prev => {
      const people = [...(prev.vehicles[cls]?.people ?? [])]
      people[at] = value
      return { ...prev, vehicles: { ...prev.vehicles, [cls]: { ...prev.vehicles[cls], people: Array.from(people, p => p ?? '') } } }
    })
  }
  /** Priced by the people in it: a jeep, or a card that already is. */
  const byPeople = (c: VehicleClass) => c.onRequest === true || formData.vehicles[c.key]?.people !== undefined

  const handleCityChange = (city: string) => {
    setFormData(prev => ({
      ...prev,
      city,
      // An area and its sights belong to one city: a new city starts with none.
      ...(prev.city === city ? {} : { zone: '', covers_sights: [] }),
      route_name: prev.route_name || generateServiceCode(city, prev.service_type, prev.destination_city)
    }))
  }

  const handleDestinationCityChange = (destinationCity: string) => {
    setFormData(prev => ({
      ...prev,
      destination_city: destinationCity,
      route_name: generateServiceCode(prev.city, prev.service_type, destinationCity)
    }))
  }

  const handleServiceTypeChange = (serviceType: string) => {
    const needsDest = needsDestinationCity(serviceType)
    setFormData(prev => ({
      ...prev,
      service_type: serviceType,
      destination_city: needsDest ? prev.destination_city : '',
      route_name: generateServiceCode(prev.city, serviceType, needsDest ? prev.destination_city : '')
    }))
  }

  // Load a route's rows into the vehicle grid: every vehicle in the agency's
  // list, filled where the route prices it. A row whose vehicle is no longer
  // in the list still shows, so editing never silently drops it.
  const rowToVehicles = (group: RouteGroup): Record<string, VehicleRateEntry> => {
    const vehicles = emptyVehicles(vehicleClasses)
    for (const r of group.rows) {
      const key = String(r.vehicle_type || '').toLowerCase()
      const cls = vehicleClasses.find(c => c.key === key)
      const list = parsePeoplePrices(r.people_prices)
      const seats = r.capacity_max ?? cls?.defMax ?? 4
      // A jeep with one price so far: that price for every number of people.
      const people = list?.map(String)
        ?? (cls?.onRequest && Number(r.base_rate_eur) > 0 ? Array.from({ length: seats }, () => String(r.base_rate_eur)) : undefined)
      vehicles[key] = {
        ...(people ? { people } : {}),
        rate_eur: Number(r.base_rate_eur) > 0 ? String(r.base_rate_eur) : '',
        rate_non_eur: r.base_rate_non_eur != null ? String(r.base_rate_non_eur) : '',
        capacity_min: r.capacity_min != null ? String(r.capacity_min) : String(cls?.defMin ?? 1),
        capacity_max: r.capacity_max != null ? String(r.capacity_max) : String(cls?.defMax ?? 4),
      }
    }
    return vehicles
  }
  /** The grid's rows: the agency's vehicles, plus any vehicle a route still carries. */
  const gridClasses = (vehicles: Record<string, VehicleRateEntry>): VehicleClass[] => [
    ...vehicleClasses,
    ...Object.keys(vehicles).filter(k => !vehicleClasses.some(c => c.key === k)).map(k => ({ key: k, label: k, defMin: 1, defMax: 4, onRequest: isOnRequestVehicle({ key: k }) })),
  ]

  const openAddModal = () => {
    setEditingRate(null)
    setRateCurrency('')
    setFormData({ ...initialFormData, vehicles: emptyVehicles(vehicleClasses) })
    setError(null)
    setIsModalOpen(true)
  }

  const openEditModal = (rate: RouteGroup) => {
    setEditingRate(rate)
    setRateCurrency((rate as { rate_currency?: string | null }).rate_currency || '')
    setError(null)
    setFormData({
      route_name: rate.route_name || '',
      service_type: rate.service_type,
      city: rate.city,
      destination_city: rate.destination_city || '',
      zone: rate.zone || '',
      covers_sights: rate.covers_sights ?? [],
      vehicles: rowToVehicles(rate),
      supplier_id: rate.supplier_id || '',
      is_active: rate.is_active
    })
    setIsModalOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)

    // Validation
    if (!formData.city) {
      setError(t('Please select a departure city'))
      setSaving(false)
      return
    }

    // Validate destination city for intercity services
    if (needsDestinationCity(formData.service_type) && !formData.destination_city) {
      setError(t('Please select a destination city for intercity/city transfer services'))
      setSaving(false)
      return
    }

    if (needsDestinationCity(formData.service_type) && formData.city === formData.destination_city) {
      setError(t('Departure and destination cities must be different'))
      setSaving(false)
      return
    }

    const classes = gridClasses(formData.vehicles)
    const offeredClasses = classes.filter(c => isOffered(formData.vehicles[c.key], byPeople(c)))
    if (offeredClasses.length === 0) {
      setError(t('Enter a rate for at least one vehicle (leave others blank if not offered)'))
      setSaving(false)
      return
    }
    const missing = offeredClasses.filter(byPeople).map(c => cleanPeoplePrices(peopleBoxes(formData.vehicles[c.key]), t(c.label), t)).find(r => !r.ok)
    if (missing && !missing.ok) {
      setError(missing.error)
      setSaving(false)
      return
    }
    const badCapacity = offeredClasses.find(c => {
      const v = formData.vehicles[c.key]
      const min = parseInt(v.capacity_min)
      const max = parseInt(v.capacity_max)
      return Number.isFinite(min) && Number.isFinite(max) && min > max
    })
    if (badCapacity) {
      setError(t('{vehicle}: capacity min cannot exceed max', { vehicle: t(badCapacity.label) }))
      setSaving(false)
      return
    }

    try {
      // One row per offered vehicle. The route endpoint updates the route's
      // existing rows in place, adds new vehicles and removes the ones left
      // blank. Single-rate entry: the EUR rate is mirrored server-side.
      const submitData = {
        route_name: formData.route_name,
        service_type: formData.service_type,
        city: formData.city,
        destination_city: formData.destination_city,
        // An intercity card is a road, priced by its route — no area or sights.
        zone: needsDestinationCity(formData.service_type) ? '' : formData.zone,
        covers_sights: needsDestinationCity(formData.service_type) ? [] : formData.covers_sights,
        supplier_id: formData.supplier_id || null,
        is_active: formData.is_active,
        ...rateCurrencyPatch(rateCurrency, editingRate?.rate_currency),
        vehicles: offeredClasses.map(c => ({
          vehicle_type: c.key, ...formData.vehicles[c.key], people: undefined,
          ...(byPeople(c) ? { people_prices: peopleBoxes(formData.vehicles[c.key]) } : {}),
        })),
        existing_ids: editingRate?.ids ?? [],
      }
      const response = await fetch('/api/resources/transportation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(submitData)
      })

      const result = await response.json()

      if (response.ok) {
        setIsModalOpen(false)
        fetchRates()
      } else {
        setError(t(result.error || 'Failed to save transportation rate'))
      }
    } catch (error) {
      console.error('Error saving transportation rate:', error)
      setError(t('Failed to save transportation rate. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (rate: RouteGroup) => {
    const confirmed = await dialog.confirmDelete(t('Transportation Rate', undefined, 'delete'),
      t('Are you sure you want to delete "{name}" ({vehicles})? This action cannot be undone.', { name: rate.route_name || rate.city, vehicles: tn(rate.ids.length, { one: '{count} vehicle', other: '{count} vehicles' }) })
    )

    if (!confirmed) return

    try {
      // A route is its rows: delete every vehicle on it.
      const responses = await Promise.all(rate.ids.map(id => fetch(`/api/resources/transportation/${id}`, { method: 'DELETE' })))
      const response = responses.find(r => !r.ok) ?? responses[0]

      if (response.ok) {
        fetchRates()
        await dialog.alert(t('Deleted'), t('Transportation rate has been deleted.'), 'success')
      } else {
        await dialog.alert(t('Error'), t('Failed to delete transportation rate. Please try again.'), 'warning')
      }
    } catch (error) {
      console.error('Error deleting transportation rate:', error)
      await dialog.alert(t('Error'), t('Failed to delete transportation rate. Please try again.'), 'warning')
    }
  }

  // Bulk selection handlers
  const handleSelectRate = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const handleSelectAll = () => {
    if (filteredRates.length > 0 && filteredRates.every(r => selectedIds.has(r.id))) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filteredRates.map(r => r.id)))
    }
  }

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return

    const confirmed = await dialog.confirmDelete(t('Transportation Rates', undefined, 'delete'),
      tn(selectedIds.size, { one: 'Delete {count} selected rate(s)? This action cannot be undone.', other: 'Delete {count} selected rate(s)? This action cannot be undone.' })
    )

    if (!confirmed) return

    setBulkDeleting(true)
    try {
      // Selection is by ROUTE; each route is its rows.
      const ids = Array.from(selectedIds)
      const rowIdsOf = (routeId: string) => routes.find(r => r.id === routeId)?.ids ?? [routeId]
      const results = await Promise.allSettled(
        ids.map(async routeId => {
          const rs = await Promise.all(rowIdsOf(routeId).map(id => fetch(`/api/resources/transportation/${id}`, { method: 'DELETE' })))
          return rs.find(r => !r.ok) ?? rs[0]
        })
      )
      const deletedIds = ids.filter((_, i) => {
        const result = results[i]
        return result.status === 'fulfilled' && result.value.ok
      })

      fetchRates()
      setSelectedIds(prev => {
        const next = new Set(prev)
        deletedIds.forEach(id => next.delete(id))
        return next
      })

      if (deletedIds.length === ids.length) {
        await dialog.alert(t('Deleted'), tn(deletedIds.length, { one: '{count} transportation rate(s) have been deleted.', other: '{count} transportation rate(s) have been deleted.' }), 'success')
      } else {
        await dialog.alert(t('Partial Delete'),
          t('Deleted {done} of {total} — {failed} failed. Please try again.', { done: deletedIds.length, total: ids.length, failed: ids.length - deletedIds.length }),
          'warning'
        )
      }
    } catch (error) {
      console.error('Error bulk deleting transportation rates:', error)
      await dialog.alert(t('Error'), t('Failed to delete transportation rates. Please try again.'), 'warning')
    } finally {
      setBulkDeleting(false)
    }
  }

  // Clone a rate - copy all fields to form and open modal for new entry
  const handleClone = (rate: RouteGroup) => {
    setRateCurrency((rate as { rate_currency?: string | null }).rate_currency || '')
    setEditingRate(null)
    setError(null)
    setFormData({
      route_name: (rate.route_name || '') + ' (copy)',
      service_type: rate.service_type,
      city: rate.city,
      destination_city: rate.destination_city || '',
      zone: rate.zone || '',
      covers_sights: rate.covers_sights ?? [],
      vehicles: rowToVehicles(rate),
      supplier_id: rate.supplier_id || '',
      is_active: rate.is_active
    })
    setIsModalOpen(true)
  }

  // Export filtered rates to CSV
  // Import rates from CSV file
  // Filter rates
  const filteredRates = routes.filter(rate => {
    const matchesSearch =
      (rate.route_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      rate.city.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rate.vehicles.some(v => v.key.includes(searchTerm.toLowerCase())) ||
      (rate.destination_city && rate.destination_city.toLowerCase().includes(searchTerm.toLowerCase()))
    if (!matchesSearch) return false
    if (vehicleTypeFilter) {
      // The filter value is a vocabulary KEY ('sedan'); rows store keys, older rows may carry the label.
      if (!rate.vehicles.some(v => v.key === vehicleTypeFilter.toLowerCase())) return false
    }
    return true
  })

  // Pagination calculations
  const totalItems = filteredRates.length
  const totalPages = Math.ceil(totalItems / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems)
  const paginatedRates = filteredRates.slice(startIndex, endIndex)

  // Pagination handlers
  const goToPage = (page: number) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)))
  }

  const goToFirstPage = () => goToPage(1)
  const goToLastPage = () => goToPage(totalPages)
  const goToPrevPage = () => goToPage(currentPage - 1)
  const goToNextPage = () => goToPage(currentPage + 1)

  // Shared pagination bar — reused across table/cards/compact views
  const paginationBar = totalItems > 0 ? (
    <div className="flex flex-wrap items-center justify-between gap-y-2 px-4 py-3 border-t border-gray-200 bg-gray-50">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500">{t('Show', undefined, 'pager')}</span>
          <select
            value={itemsPerPage}
            onChange={(e) => setItemsPerPage(Number(e.target.value))}
            className="px-2 py-1 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 bg-white"
          >
            {ITEMS_PER_PAGE_OPTIONS.map(option => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
          <span className="text-sm text-gray-500">{t('per page')}</span>
        </div>
        <span className="text-sm text-gray-500">
          {t('Showing {from}-{to} of {total} rates', { from: startIndex + 1, to: endIndex, total: totalItems })}
        </span>
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={goToFirstPage}
          disabled={currentPage === 1}
          className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          title={t('First page')}
        >
          <ChevronsLeft className="h-4 w-4" />
        </button>
        <button
          onClick={goToPrevPage}
          disabled={currentPage === 1}
          className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          title={t('Previous page')}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {/* Page numbers */}
        <div className="flex items-center gap-1 mx-2">
          {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
            let pageNum: number
            if (totalPages <= 5) {
              pageNum = i + 1
            } else if (currentPage <= 3) {
              pageNum = i + 1
            } else if (currentPage >= totalPages - 2) {
              pageNum = totalPages - 4 + i
            } else {
              pageNum = currentPage - 2 + i
            }

            return (
              <button
                key={pageNum}
                onClick={() => goToPage(pageNum)}
                className={`min-w-[32px] h-8 px-2 text-sm rounded-md transition-colors ${
                  currentPage === pageNum
                    ? 'bg-primary-500 text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {pageNum}
              </button>
            )
          })}
        </div>

        <button
          onClick={goToNextPage}
          disabled={currentPage === totalPages}
          className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          title={t('Next page')}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <button
          onClick={goToLastPage}
          disabled={currentPage === totalPages}
          className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          title={t('Last page')}
        >
          <ChevronsRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  ) : null

  // Stats
  const totalRates = routes.length
  const activeRates = routes.filter(r => r.is_active).length
  const inactiveRates = totalRates - activeRates
  const uniqueCities = [...new Set(rates.map(r => r.city))].length
  const uniqueVehicleTypes = [...new Set(rates.map(r => String(r.vehicle_type || '').toLowerCase()).filter(Boolean))].length

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
      </div>
    )
  }

  return (
    <>
    <RatePageHeader
      icon={Car}
      title={t('Transportation')}
      subtitle={`${tn(totalRates, { one: '{count} rate', other: '{count} rates' })} · ${tn(uniqueCities, { one: '{count} city', other: '{count} cities' })}`}
      table="transportation_rates"
      onImported={fetchRates}
      addLabel={t('Add rate')}
      onAdd={openAddModal}
    />
    <div className="p-6 space-y-4">
      <RateStats stats={[
        { label: t('Rates'), value: totalRates },
        { label: t('Active', undefined, 'several'), value: activeRates, tone: 'green' },
        { label: t('Inactive', undefined, 'several'), value: inactiveRates },
        { label: t('Cities'), value: uniqueCities },
        { label: t('Vehicle types'), value: uniqueVehicleTypes },
      ]} />

      {/* Search and Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 max-w-xs">
          <input
            type="text"
            placeholder={t('Search rates...')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-3 pr-3 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
          />
        </div>

        <div className="relative">
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="appearance-none pl-3 pr-8 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500 bg-white"
          >
            <option value="">{t('All Cities')}</option>
            {cityOptionsFor(cityOptions, cityFilter || '').map(city => (
              <option key={city} value={city}>{city}</option>
            ))}
          </select>
          <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
        </div>

        <div className="relative">
          <VocabSelect kind="transport_service_type" value={serviceTypeFilter} onChange={setServiceTypeFilter} placeholder={t("All Service Types")}
            className="appearance-none pl-3 pr-8 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500 bg-white" />
          <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
        </div>

        <div className="relative">
          <VocabSelect kind="vehicle_type" value={vehicleTypeFilter} onChange={setVehicleTypeFilter} placeholder={t('All Vehicles')}
            className="appearance-none pl-3 pr-8 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500 bg-white" />
          <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
        </div>

        <button
          onClick={() => setShowInactive(!showInactive)}
          className={`px-3 py-1.5 text-sm rounded-md border transition-colors ${
            showInactive 
              ? 'bg-gray-100 border-gray-300 text-gray-700' 
              : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
          }`}
        >
          {showInactive ? t('Hide Inactive') : t('Show Inactive')}
        </button>

        {/* View Toggle */}
        <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1 ml-auto">
          <button
            onClick={() => setViewMode('table')}
            className={`p-1.5 rounded ${viewMode === 'table' ? 'bg-white shadow text-primary-500' : 'text-gray-500 hover:text-gray-700'}`}
            title={t('Table View')}
          >
            <Table2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewMode('cards')}
            className={`p-1.5 rounded ${viewMode === 'cards' ? 'bg-white shadow text-primary-500' : 'text-gray-500 hover:text-gray-700'}`}
            title={t('Card View')}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewMode('compact')}
            className={`p-1.5 rounded ${viewMode === 'compact' ? 'bg-white shadow text-primary-500' : 'text-gray-500 hover:text-gray-700'}`}
            title={t('Compact View')}
          >
            <List className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bulk action bar */}
      {selectedIds.size > 0 && (
        <div className="flex items-center gap-3 px-4 py-2 bg-red-50 border border-red-200 rounded-md">
          <span className="text-sm font-medium text-gray-700">{t('{count} selected', { count: selectedIds.size })}</span>
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            className="text-sm text-gray-500 hover:text-gray-700 underline"
          >
            {t('Clear selection')}
          </button>
          <button
            type="button"
            onClick={handleBulkDelete}
            disabled={bulkDeleting}
            className="ml-auto flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white text-sm rounded-md hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Trash2 className="h-4 w-4" />
            {bulkDeleting ? t('Deleting...') : t('Delete Selected')}
          </button>
        </div>
      )}

      {/* TABLE VIEW — one row per route, vehicles as chips */}
      {viewMode === 'table' && (
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <th className="w-10 px-4 py-2">
                <input
                  type="checkbox"
                  checked={filteredRates.length > 0 && filteredRates.every(r => selectedIds.has(r.id))}
                  onChange={handleSelectAll}
                  className="h-4 w-4 text-primary-500 border-gray-300 rounded focus:ring-primary-500"
                  aria-label={t('Select all rates')}
                />
              </th>
              <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-4 py-2">{t('Route Name')}</th>
              <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-4 py-2">{t('Service Type')}</th>
              <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-4 py-2">{t('Vehicles & Rates')}</th>
              <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-4 py-2">{t('Route')}</th>
              <th className="text-center text-xs font-medium text-gray-500 uppercase tracking-wider px-4 py-2">{t('Status')}</th>
              <th className="text-right text-xs font-medium text-gray-500 uppercase tracking-wider px-4 py-2">{t('Actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {paginatedRates.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-gray-500">
                  {t('No transportation rates found')}
                </td>
              </tr>
            ) : (
              paginatedRates.map((rate) => {
                const isIntercity = needsDestinationCity(rate.service_type)
                return (
                  <tr key={rate.id} className="hover:bg-gray-50">
                    <td className="w-10 px-4 py-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(rate.id)}
                        onChange={() => handleSelectRate(rate.id)}
                        onClick={(e) => e.stopPropagation()}
                        className="h-4 w-4 text-primary-500 border-gray-300 rounded focus:ring-primary-500"
                        aria-label={t('Select {name}', { name: rate.route_name || rate.city })}
                      />
                    </td>
                    <td className="px-4 py-2">
                      <span className="text-sm font-medium text-gray-900">{rate.route_name || '—'}</span>
                      {(supplierName(rate.supplier_id) || (rate.companies ?? 1) > 1) && (
                        <p className="text-xs text-gray-500">
                          {supplierName(rate.supplier_id) || t('No supplier')}
                          {(rate.companies ?? 1) > 1 && (
                            <span className={rate.is_preferred ? 'text-amber-600' : 'text-gray-400'}>
                              {' · '}{rate.is_preferred ? t('preferred of {count} companies on this route', { count: rate.companies ?? 1 }) : t('one of {count} companies on this route', { count: rate.companies ?? 1 })}
                            </span>
                          )}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      <span className="text-sm text-gray-600">
                        <VocabLabel kind="transport_service_type" value={rate.service_type} />
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      {/* One cell per route: every offered vehicle with its rate.
                          Legacy tall rows fall back to their single vehicle. */}
                      <div className="flex flex-wrap gap-1">
                        {rate.vehicles.length > 0 ? rate.vehicles.map(chip => (
                          <span key={chip.key} className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-gray-100 rounded text-xs text-gray-700">
                            <span className="font-medium"><VocabLabel kind="vehicle_type" value={chip.key} /></span>
                            <span>{chip.from !== undefined ? `${fmtRate(chip.from, rate, 0)} – ` : ''}{fmtRate(chip.eur, rate, 0)}</span>
                          </span>
                        )) : <span className="text-sm text-gray-400">—</span>}
                      </div>
                    </td>
                    <td className="px-4 py-2">
                      {isIntercity && rate.destination_city ? (
                        <div className="flex items-center gap-1 text-sm">
                          <span className="text-gray-900">{rate.city}</span>
                          <span className="text-gray-400">→</span>
                          <span className="text-gray-900">{rate.destination_city}</span>
                        </div>
                      ) : (
                        <span className="text-sm text-gray-600">
                          {rate.city}
                          {rate.zone && <span className="block text-xs text-gray-500">{rate.zone === ANY_ZONE ? t(ANY_ZONE_LABEL) : zoneLabel(zones, rate.city, rate.zone)}</span>}
                          {(rate.covers_sights?.length ?? 0) > 0 && (
                            <span className="block text-xs text-gray-400" title={rate.covers_sights!.join(', ')}>{tn(rate.covers_sights!.length, { one: '{count} sight', other: '{count} sights' })}</span>
                          )}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-center">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                        rate.is_active 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-gray-100 text-gray-600'
                      }`}>
                        {rate.is_active ? t('Active') : t('Inactive')}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {preferredStar(rate, 'p-1')}
                        <button
                          type="button"
                          onClick={() => openEditModal(rate)}
                          className="p-1 text-gray-400 hover:text-primary-500 transition-colors"
                          title={t('Edit')}
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleClone(rate)}
                          className="p-1 text-gray-500 hover:text-green-600 hover:bg-green-50 rounded"
                          title={t('Duplicate')}
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(rate)}
                          className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                          title={t('Delete')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>

        {paginationBar}
      </div>
      )}

      {/* CARDS VIEW — one card per route */}
      {viewMode === 'cards' && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginatedRates.length === 0 ? (
              <div className="col-span-full bg-white rounded-lg border border-gray-200 px-4 py-8 text-center text-sm text-gray-500">
                {t('No transportation rates found')}
              </div>
            ) : paginatedRates.map((rate) => {
              const isIntercity = needsDestinationCity(rate.service_type)
              return (
                <div key={rate.id} className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden hover:shadow-lg transition-shadow">
                  <div className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-gray-900 truncate">{rate.route_name || '—'}</h3>
                        <p className="text-xs text-gray-500">
                          <VocabLabel kind="transport_service_type" value={rate.service_type} />
                        </p>
                      </div>
                      <span className={`flex-shrink-0 px-2 py-0.5 rounded-full text-xs font-medium ${
                        rate.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                      }`}>
                        {rate.is_active ? t('Active') : t('Inactive')}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 text-sm mb-3">
                      {isIntercity && rate.destination_city ? (
                        <>
                          <span className="text-gray-900">{rate.city}</span>
                          <span className="text-gray-400">→</span>
                          <span className="text-gray-900">{rate.destination_city}</span>
                        </>
                      ) : (
                        <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs">{rate.city}</span>
                      )}
                    </div>

                    {(supplierName(rate.supplier_id) || (rate.companies ?? 1) > 1) && (
                      <div className="flex items-center gap-2 text-sm text-gray-600 mb-3">
                        <Building2 className="w-4 h-4" />
                        <span className="truncate">{supplierName(rate.supplier_id) || t('No supplier')}</span>
                        {preferredStar(rate, 'p-0.5 ml-auto')}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1 pt-3 border-t border-gray-100">
                      {rate.vehicles.length > 0 ? rate.vehicles.map(chip => (
                        <span key={chip.key} className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-gray-100 rounded text-xs text-gray-700">
                          <span className="font-medium"><VocabLabel kind="vehicle_type" value={chip.key} /></span>
                          <span>{chip.from !== undefined ? `${fmtRate(chip.from, rate, 0)} – ` : ''}{fmtRate(chip.eur, rate, 0)}</span>
                        </span>
                      )) : <span className="text-sm text-gray-400">—</span>}
                    </div>
                  </div>

                  <div className="flex border-t border-gray-200 divide-x divide-gray-200">
                    <button
                      onClick={() => openEditModal(rate)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 text-sm text-gray-600 hover:bg-gray-50 transition-colors"
                    >
                      <Edit2 className="w-4 h-4" />
                      {t('Edit')}
                    </button>
                    <button
                      onClick={() => handleClone(rate)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 text-sm text-green-600 hover:bg-green-50 transition-colors"
                    >
                      <Copy className="w-4 h-4" />
                      {t('Clone')}
                    </button>
                    <button
                      onClick={() => handleDelete(rate)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      {t('Delete')}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          {totalItems > 0 && (
            <div className="mt-4 bg-white rounded-lg border border-gray-200 overflow-hidden">
              {paginationBar}
            </div>
          )}
        </>
      )}

      {/* COMPACT VIEW — dense one-line rows */}
      {viewMode === 'compact' && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="divide-y divide-gray-100">
            {paginatedRates.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-gray-500">{t('No transportation rates found')}</div>
            ) : paginatedRates.map((rate) => {
              const isIntercity = needsDestinationCity(rate.service_type)
              return (
                <div key={rate.id} className="flex items-center justify-between px-4 py-2 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${rate.is_active ? 'bg-green-500' : 'bg-gray-300'}`} />
                    <span className="text-sm font-medium text-gray-900 truncate">{rate.route_name || '—'}</span>
                    <span className="hidden md:inline text-xs text-gray-500">
                      <VocabLabel kind="transport_service_type" value={rate.service_type} />
                    </span>
                    {isIntercity && rate.destination_city ? (
                      <span className="hidden lg:flex items-center gap-1 text-xs text-gray-600">
                        {rate.city} <span className="text-gray-400">→</span> {rate.destination_city}
                      </span>
                    ) : (
                      <span className="hidden md:inline px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs">{rate.city}</span>
                    )}
                    {supplierName(rate.supplier_id) && (
                      <span className="hidden lg:flex items-center gap-1 text-xs text-gray-500">
                        <Building2 className="w-3 h-3" />
                        <span className="truncate max-w-[140px]">{supplierName(rate.supplier_id)}</span>
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="hidden sm:flex flex-wrap justify-end gap-1 max-w-[280px]">
                      {rate.vehicles.slice(0, 4).map(chip => (
                        <span key={chip.key} className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-gray-100 rounded text-xs text-gray-700">
                          <span className="font-medium"><VocabLabel kind="vehicle_type" value={chip.key} /></span>
                          <span>{chip.from !== undefined ? `${fmtRate(chip.from, rate, 0)} – ` : ''}{fmtRate(chip.eur, rate, 0)}</span>
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      {preferredStar(rate, 'p-1')}
                      <button
                        onClick={() => openEditModal(rate)}
                        className="p-1 text-gray-400 hover:text-primary-500 transition-colors"
                        title={t('Edit')}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleClone(rate)}
                        className="p-1 text-gray-400 hover:text-green-600 transition-colors"
                        title={t('Duplicate')}
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(rate)}
                        className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                        title={t('Delete')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {paginationBar}
        </div>
      )}

      {/* Add/Edit Modal — route once, vehicle-rate grid */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">
                {editingRate ? t('Edit Transportation Rate') : t('Add Transportation Rate')}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {/* Error Message */}
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm">
                  {error}
                </div>
              )}

              {/* Basic Info */}
              <div className="space-y-4">
                <h3 className="text-sm font-medium text-gray-700 border-b pb-2">{t('Basic Information')}</h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1.5">
                      {t('Service Type')} <span className="text-red-500">*</span>
                    </label>
                    <VocabSelect kind="transport_service_type" value={formData.service_type} onChange={handleServiceTypeChange} placeholder={null} required
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500" />
                  </div>

                </div>

                {/* Route - Departure & Destination */}
                <div className={`grid gap-4 ${needsDestinationCity(formData.service_type) ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1.5">
                      {needsDestinationCity(formData.service_type) ? t('Departure City') : t('City')} <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={formData.city}
                      onChange={(e) => handleCityChange(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
                    >
                      <option value="">{t('Select City')}</option>
                      {cityOptionsFor(cityOptions, formData.city || '').map(city => (
                        <option key={city} value={city}>{city}</option>
                      ))}
                    </select>
                  </div>

                  {needsDestinationCity(formData.service_type) && (
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1.5">
                        {t('Destination City')} <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={formData.destination_city}
                        onChange={(e) => handleDestinationCityChange(e.target.value)}
                        required
                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
                      >
                        <option value="">{t('Select Destination')}</option>
                        {cityOptions.filter(city => city !== formData.city).map(city => (
                          <option key={city} value={city}>{city}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {!needsDestinationCity(formData.service_type) && formData.city && (
                  <div className="space-y-4">
                    {zonesOfCity(zones, formData.city).length > 0 && (
                      <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1.5">{t('Pickup area')}</label>
                        <select
                          name="zone"
                          value={formData.zone}
                          onChange={e => setFormData(prev => ({ ...prev, zone: e.target.value }))}
                          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
                        >
                          <option value="">{zonesOfCity(zones, formData.city).find(z => z.is_default)?.label ?? formData.city} {t("(the city's default)")}</option>
                          {zonesOfCity(zones, formData.city).filter(z => !z.is_default).sort((a, b) => a.rank - b.rank).map(z => (
                            <option key={z.key} value={z.key}>{z.label}</option>
                          ))}
                          <option value={ANY_ZONE}>{t('{area} (same price from every area)', { area: t(ANY_ZONE_LABEL) })}</option>
                        </select>
                        <p className="mt-1 text-xs text-gray-500">
                          {formData.zone === ANY_ZONE
                            ? t('One price for hotels anywhere in {city}. A card for a particular area, if there is one, still wins for hotels there.', { city: formData.city })
                            : t('The area of {city} whose hotels this price is for. Each area is its own card, or choose {area}.', { city: formData.city, area: t(ANY_ZONE_LABEL) })}
                        </p>
                      </div>
                    )}
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1.5">{t('Sights covered')} <span className="text-gray-400 font-normal">{t('(sightseeing cards only)')}</span></label>
                      {formData.covers_sights.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {formData.covers_sights.map(sight => (
                            <span key={sight} className="inline-flex items-center gap-1 px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded">
                              {sight}
                              <button type="button" aria-label={t('Remove {name}', { name: sight })} onClick={() => setFormData(prev => ({ ...prev, covers_sights: prev.covers_sights.filter(x => x !== sight) }))} className="text-gray-400 hover:text-red-600"><X className="w-3 h-3" /></button>
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="flex gap-2">
                        <input
                          list="card-sight-names"
                          value={sightDraft}
                          onChange={e => setSightDraft(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addSight(sightDraft) } }}
                          placeholder={t('Add a sight from your fee sheet')}
                          aria-label={t('Sight covered')}
                          className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
                        />
                        <button type="button" onClick={() => addSight(sightDraft)} disabled={!sightDraft.trim()}
                          className="px-3 py-2 text-sm border border-gray-200 rounded-md hover:bg-gray-50 disabled:opacity-40">{t('Add')}</button>
                      </div>
                      <datalist id="card-sight-names">
                        {feeSights
                          .filter(f => !f.city || f.city.trim().toLowerCase() === formData.city.trim().toLowerCase())
                          .map(f => <option key={f.attraction_name} value={f.attraction_name} />)}
                      </datalist>
                      <p className="mt-1 text-xs text-gray-500">{t('For a sightseeing price (e.g. East Bank: Karnak, Luxor Temple). Leave empty for a transfer.')}</p>
                    </div>
                  </div>
                )}

                {/* Show route preview for intercity */}
                {needsDestinationCity(formData.service_type) && formData.city && formData.destination_city && (
                  <div className="flex items-center gap-2 px-3 py-2 bg-blue-50 border border-blue-100 rounded-md">
                    <span className="text-sm text-blue-700">{t('Route:')}</span>
                    <span className="text-sm font-medium text-blue-900">{formData.city}</span>
                    <span className="text-blue-400">→</span>
                    <span className="text-sm font-medium text-blue-900">{formData.destination_city}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1.5">
                      {t('Route Name')}
                    </label>
                    <input
                      type="text"
                      value={formData.route_name}
                      onChange={(e) => setFormData(prev => ({ ...prev, route_name: e.target.value }))}
                      placeholder={t('Auto-generated from city & type')}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
                    />
                  </div>

                </div>
              </div>

              {/* Vehicle rates — one row per class, the whole route in one save.
                  Blank EUR rate = vehicle not offered on this route. */}
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b pb-2">
                  <h3 className="text-sm font-medium text-gray-700">{t('Vehicle Rates')}</h3>
                  <span className="text-xs text-gray-400">{t('EUR base · leave blank if a vehicle is not offered')}</span>
                </div>

                <RateCurrencyField compact className="mb-2 max-w-xs" value={rateCurrency} onChange={setRateCurrency} />

                <div className="border border-gray-200 rounded-md overflow-hidden">
                  <table className="w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="text-left text-xs font-medium text-gray-500 px-3 py-2">{t('Vehicle')}</th>
                        <th className="text-left text-xs font-medium text-gray-500 px-3 py-2">{t('Rate ({currency})', { currency: rateSymbol })}</th>
                        <th className="text-left text-xs font-medium text-gray-500 px-3 py-2">{t('Min Pax')}</th>
                        <th className="text-left text-xs font-medium text-gray-500 px-3 py-2">{t('Max Pax')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {gridClasses(formData.vehicles).map(cls => {
                        const v = formData.vehicles[cls.key] ?? { rate_eur: '', rate_non_eur: '', capacity_min: String(cls.defMin), capacity_max: String(cls.defMax) }
                        const offered = isOffered(v, byPeople(cls))
                        if (byPeople(cls)) return (
                          <tr key={cls.key} className={offered ? 'bg-white' : 'bg-gray-50/50'}>
                            <td className="px-3 py-1.5 align-top">
                              <span className={`text-sm font-medium ${offered ? 'text-gray-900' : 'text-gray-400'}`}>{t(cls.label)}</span>
                            </td>
                            <td className="px-3 py-1.5" colSpan={2}>
                              <div className="flex flex-wrap gap-2">
                                {peopleBoxes(v).map((price, i) => (
                                  <label key={i} className="block text-xs text-gray-500">
                                    {i === 0 ? t('1 person') : tn(i + 1, { one: '{count} person', other: '{count} people' })}
                                    <input
                                      type="number" step="0.01" min="0" placeholder="—"
                                      value={price}
                                      onChange={(e) => setPeoplePrice(cls.key, i, e.target.value)}
                                      className="block w-20 px-2 py-1 text-sm text-gray-900 border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-primary-500"
                                    />
                                  </label>
                                ))}
                              </div>
                              <p className="text-xs text-gray-500 mt-1">{t('The price of the whole car, not per person. A bigger group takes more cars. Used only on days that ask for it.')}</p>
                            </td>
                            <td className="px-3 py-1.5 align-top">
                              <input
                                type="number" min="1" max={MAX_PEOPLE_PRICES} aria-label={t('{vehicle}: most people in one car', { vehicle: t(cls.label) })}
                                value={v.capacity_max}
                                onChange={(e) => handleVehicleFieldChange(cls.key, 'capacity_max', e.target.value)}
                                className="w-16 px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-primary-500"
                              />
                            </td>
                          </tr>
                        )
                        return (
                          <tr key={cls.key} className={offered ? 'bg-white' : 'bg-gray-50/50'}>
                            <td className="px-3 py-1.5">
                              <span className={`text-sm font-medium ${offered ? 'text-gray-900' : 'text-gray-400'}`}>{t(cls.label)}</span>
                            </td>
                            <td className="px-3 py-1.5">
                              <input
                                type="number" step="0.01" min="0" placeholder="—"
                                value={v.rate_eur}
                                onChange={(e) => handleVehicleFieldChange(cls.key, 'rate_eur', e.target.value)}
                                className="w-24 px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-primary-500"
                              />
                            </td>
                            <td className="px-3 py-1.5">
                              <input
                                type="number" min="1"
                                value={v.capacity_min}
                                onChange={(e) => handleVehicleFieldChange(cls.key, 'capacity_min', e.target.value)}
                                className="w-16 px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-primary-500"
                              />
                            </td>
                            <td className="px-3 py-1.5">
                              <input
                                type="number" min="1"
                                value={v.capacity_max}
                                onChange={(e) => handleVehicleFieldChange(cls.key, 'capacity_max', e.target.value)}
                                className="w-16 px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-primary-500"
                              />
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Additional Info */}
              <div className="space-y-4">
                <h3 className="text-sm font-medium text-gray-700 border-b pb-2">{t('Additional Information')}</h3>
                
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{t('Transport company')}</label>
                  <select
                    value={formData.supplier_id}
                    onChange={(e) => setFormData(prev => ({ ...prev, supplier_id: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white"
                  >
                    <option value="">{t('No supplier linked')}</option>
                    {suppliers.map(s => (
                      <option key={s.id} value={s.id}>{s.name}{s.city ? ` — ${s.city}` : ''}</option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-gray-400">
                    {t('Who drives this route. Only suppliers whose type behaves as a transport company are listed; add one under Contacts → Suppliers. Several companies can price the same route: add each as its own route with its own company, then star the one to use by default.')}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="is_active"
                    checked={formData.is_active}
                    onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                    className="h-4 w-4 text-primary-500 border-gray-300 rounded focus:ring-primary-500"
                  />
                  <label htmlFor="is_active" className="text-sm text-gray-600">
                    {t('Active (available for booking)')}
                  </label>
                </div>
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 transition-colors"
                >
                  {t('Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm bg-primary-500 text-white rounded-md hover:bg-primary-700 transition-colors disabled:opacity-50 min-w-[100px]"
                >
                  {saving ? t('Saving...') : editingRate ? t('Update Rate') : t('Add Rate')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    </>
  )
}