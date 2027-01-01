// app/components/ResourceAssignmentV2.tsx
'use client'

import { linkIn, msg } from '@/lib/i18n/core'
import { useEffect, useState, useCallback } from 'react'
import { useTripWords } from '@/components/itineraries/useTripWords'
import { 
  Users, Truck, Hotel, UtensilsCrossed, Ship, Plane, UserCheck,
  Check, AlertCircle, Loader2, MapPin, Clock, Plus, Trash2, Calendar,
  ChevronDown, ChevronUp, X, MessageCircle, Send, Filter, Anchor, Link2, Car, Mail, MoreHorizontal } from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import { formatPhoneForWhatsApp, generateWhatsAppLink } from '@/lib/communication-utils'
import { buildAssignmentMessage } from '@/lib/notify/assignment-message'
import { useTenant } from '@/app/contexts/TenantContext'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import HeaderMenu from '@/components/HeaderMenu'
import { useVocabulary } from '@/hooks/useVocabulary'
import { citiesOf, citiesLabel } from '@/lib/suppliers/supplier-cities'

// Types
interface Resource {
  id: string
  name: string
  phone?: string
  city?: string
  airport_location?: string
  route?: string
  hotel?: {
    id: string
    name: string
    city: string
  }
  [key: string]: any
}

interface AssignedResource {
  id: string
  itinerary_id: string
  itinerary_day_id?: string
  resource_type: string
  resource_id: string
  resource_name: string
  start_date: string
  end_date?: string
  notes?: string
  quantity: number
  cost_eur?: number
  cost_non_eur?: number
  status: string
}

interface Conflict {
  resource_id: string
  resource_name: string
  conflicting_itinerary: string
  dates: string
}

interface ResourceAssignmentV2Props {
  itineraryId: string
  startDate: string
  endDate: string
  numTravelers?: number
  clientName?: string
  tripName?: string
  onUpdate?: () => void
  /** The types this trip uses (lib/itineraries/coverage): only their tabs show
   *  until "More types" is pressed. Empty or absent: every type, as before. */
  types?: string[]
}

// City options for Egypt
const CITY_OPTIONS = [
  { value: 'all', label: 'All Cities' },
  { value: 'Cairo', label: 'Cairo' },
  { value: 'Giza', label: 'Giza' },
  { value: 'Luxor', label: 'Luxor' },
  { value: 'Aswan', label: 'Aswan' },
  { value: 'Alexandria', label: 'Alexandria' },
  { value: 'Hurghada', label: 'Hurghada' },
  { value: 'Sharm El Sheikh', label: 'Sharm El Sheikh' },
  { value: 'Dahab', label: 'Dahab' },
  { value: 'Marsa Alam', label: 'Marsa Alam' },
  { value: 'Siwa', label: 'Siwa' },
  { value: 'Fayoum', label: 'Fayoum' }
]

// Airport locations (using airport codes and names)
const AIRPORT_LOCATION_OPTIONS = [
  { value: 'all', label: 'All Airports' },
  { value: 'Cairo', label: 'Cairo (CAI)' },
  { value: 'Luxor', label: 'Luxor (LXR)' },
  { value: 'Aswan', label: 'Aswan (ASW)' },
  { value: 'Hurghada', label: 'Hurghada (HRG)' },
  { value: 'Sharm', label: 'Sharm El Sheikh (SSH)' },
  { value: 'Alexandria', label: 'Alexandria (HBE/ALY)' },
  { value: 'Marsa Alam', label: 'Marsa Alam (RMF)' }
]

// Cruise route options
const RESOURCE_STATES: Record<string, string> = { confirmed: msg('confirmed'), pending: msg('pending'), assigned: msg('assigned'), cancelled: msg('cancelled') }
const CRUISE_ROUTE_OPTIONS = [
  { value: 'all', label: msg('All Routes') },
  { value: 'luxor_aswan', label: msg('Luxor → Aswan (4 nights)') },
  { value: 'aswan_luxor', label: msg('Aswan → Luxor (3 nights)') },
  { value: 'round_trip', label: msg('Round Trip (7 nights)') }
]

// Resource type configurations - using existing API endpoints
const RESOURCE_TYPES = [
  { 
    key: 'guide', 
    label: msg('Guides'),
    one: msg('Guide'),
    icon: Users, 
    color: 'blue',
    apiEndpoint: '/api/guides',
    nameField: 'name',
    phoneField: 'phone',
    // The guide's languages (in the agency's words) and every city it works
    // in — or "All cities" for a throughout guide (461).
    displayField: (r: any, lang: (k: string) => string = k => k) => `${r.name}${r.languages?.length ? ` (${r.languages.map(lang).join(', ')})` : ''}${citiesLabel(r) ? ` - ${citiesLabel(r)}` : ''}`,
    canNotify: true,
    filterType: 'city',
    cityField: 'city'
  },
  { 
    key: 'vehicle', 
    label: msg('Vehicles'),
    one: msg('Vehicle'),
    icon: Truck, 
    color: 'green',
    apiEndpoint: '/api/resources/vehicles',
    nameField: 'name',
    phoneField: 'default_driver_phone',
    displayField: (r: any) => `${r.name || r.vehicle_type || 'Vehicle'} - ${r.city || 'N/A'} (${r.passenger_capacity || '?'} pax)`,
    canNotify: false,
    filterType: 'city',
    cityField: 'city'
  },
  {
    key: 'driver',
    label: msg('Drivers'),
    one: msg('Driver'),
    icon: Car,
    color: 'teal',
    // Unified staff identity (mig 288): drivers ARE team_members rows with
    // staff_type='driver' — assigning one references the directory directly.
    apiEndpoint: '/api/team-members?staff_type=driver',
    nameField: 'name',
    phoneField: 'phone',
    displayField: (r: { name?: string; phone?: string }) => `${r.name}${r.phone ? ` · ${r.phone}` : ''}`,
    canNotify: true,
    allowManual: true
  },
  { 
    key: 'hotel', 
    label: msg('Hotels'),
    one: msg('Hotel'),
    icon: Hotel, 
    color: 'purple',
    apiEndpoint: '/api/resources/hotels/assignable',
    nameField: 'name',
    phoneField: 'phone',
    displayField: (r: any) => `${r.name}${r.city ? ` - ${r.city}` : ''}${r.star_rating ? ` ★${r.star_rating}` : ''}`,
    canNotify: false,
    filterType: 'city',
    cityField: 'city'
  },
  { 
    key: 'restaurant', 
    label: msg('Restaurants'),
    one: msg('Restaurant'),
    icon: UtensilsCrossed, 
    color: 'orange',
    apiEndpoint: '/api/resources/restaurants/assignable',
    nameField: 'name',
    phoneField: 'phone',
    displayField: (r: any) => `${r.name}${r.city ? ` - ${r.city}` : ''}${r.cuisine_type ? ` (${r.cuisine_type})` : ''}`,
    canNotify: true,
    filterType: 'city',
    cityField: 'city'
  },
  { 
    key: 'cruise', 
    label: msg('Cruises'),
    one: msg('Cruise'),
    icon: Ship, 
    color: 'indigo',
    apiEndpoint: '/api/cruises/assignable',
    nameField: 'name',
    phoneField: 'phone',
    displayField: (r: any) => {
      const routeLabels: Record<string, string> = {
        'luxor_aswan': 'Luxor → Aswan (4n)',
        'aswan_luxor': 'Aswan → Luxor (3n)',
        'round_trip': 'Round Trip (7n)'
      }
      const routeLabel = r.route ? routeLabels[r.route] || r.route : ''
      return `${r.name}${routeLabel ? ` • ${routeLabel}` : ''}`
    },
    canNotify: false,
    filterType: 'route',
    routeField: 'route'
  },
  { 
    key: 'airport_staff', 
    label: msg('Airport Staff'),
    one: msg('Airport Staff'),
    icon: Plane, 
    color: 'cyan',
    apiEndpoint: '/api/resources/airport-staff',
    nameField: 'name',
    phoneField: 'phone',
    displayField: (r: any) => `${r.name}${r.airport_location ? ` - ${r.airport_location}` : ''}${r.role ? ` (${r.role})` : ''}`,
    canNotify: true,
    allowManual: true,
    filterType: 'airport',
    cityField: 'airport_location'
  },
  { 
    key: 'hotel_staff', 
    label: msg('Hotel Staff'),
    one: msg('Hotel Staff'),
    icon: UserCheck, 
    color: 'pink',
    apiEndpoint: '/api/resources/hotel-staff',
    nameField: 'name',
    phoneField: 'phone',
    displayField: (r: any) => `${r.name}${r.hotel?.name ? ` - ${r.hotel.name}` : ''}${r.hotel?.city ? ` (${r.hotel.city})` : ''}${r.role ? ` • ${r.role}` : ''}`,
    canNotify: true,
    allowManual: true,
    filterType: 'hotelCity',
    cityField: 'hotel.city'
  }
]

/** Booked for a moment, not a stretch: their end date follows their start. */
const SINGLE_DAY_TYPES = new Set(['airport_staff', 'restaurant'])

const COLOR_CLASSES: Record<string, { bg: string, border: string, text: string, light: string }> = {
  blue: { bg: 'bg-blue-600', border: 'border-blue-200', text: 'text-blue-600', light: 'bg-blue-50' },
  green: { bg: 'bg-green-600', border: 'border-green-200', text: 'text-green-600', light: 'bg-green-50' },
  purple: { bg: 'bg-primary-600', border: 'border-primary-200', text: 'text-primary-600', light: 'bg-primary-50' },
  orange: { bg: 'bg-amber-600', border: 'border-amber-200', text: 'text-amber-600', light: 'bg-amber-50' },
  indigo: { bg: 'bg-primary-600', border: 'border-primary-200', text: 'text-primary-600', light: 'bg-primary-50' },
  cyan: { bg: 'bg-primary-600', border: 'border-primary-200', text: 'text-primary-600', light: 'bg-primary-50' },
  // Drivers are teal. Missing, the Drivers tab crashed the page the moment it
  // became active (COLOR_CLASSES['teal'].text on undefined) — live 2026-09-24.
  teal: { bg: 'bg-primary-600', border: 'border-primary-200', text: 'text-primary-600', light: 'bg-primary-50' },
  pink: { bg: 'bg-primary-600', border: 'border-primary-200', text: 'text-primary-600', light: 'bg-primary-50' }
}

export default function ResourceAssignmentV2({
  itineraryId,
  startDate,
  endDate,
  numTravelers,
  clientName,
  tripName,
  onUpdate,
  types
}: ResourceAssignmentV2Props) {
  const { t, tn, language, shortDay } = useTripWords()
  const dialog = useConfirmDialog()
  const { tenant } = useTenant()
  const { labelFor: languageLabel } = useVocabulary('guide_language')
  const [activeTab, setActiveTab] = useState('guide')
  const [showAllTypes, setShowAllTypes] = useState(false)
  // Changing an assignment's dates in place (PATCH /api/itinerary-resources).
  const [editingDates, setEditingDates] = useState<{ id: string; start: string; end: string } | null>(null)
  const [savingDates, setSavingDates] = useState(false)
  const usedTypes = (types ?? []).filter(used => RESOURCE_TYPES.some(r => r.key === used))
  const limited = usedTypes.length > 0 && !showAllTypes
  const visibleTypes = limited ? RESOURCE_TYPES.filter(r => usedTypes.includes(r.key) || r.key === activeTab) : RESOURCE_TYPES
  // Open on the trip's first used type once it is known, unless one was picked.
  const [tabPicked, setTabPicked] = useState(false)
  const usedKey = usedTypes.join(',')
  useEffect(() => {
    const used = usedKey ? usedKey.split(',') : []
    if (!tabPicked && used.length > 0 && !used.includes(activeTab)) setActiveTab(used[0])
  }, [usedKey, tabPicked, activeTab])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Filter states for modal
  const [modalCityFilter, setModalCityFilter] = useState('all')
  const [modalRouteFilter, setModalRouteFilter] = useState('all')
  const [modalAirportFilter, setModalAirportFilter] = useState('all')

  // Available resources from each table
  const [availableResources, setAvailableResources] = useState<Record<string, Resource[]>>({})

  // Assigned resources for this itinerary
  const [assignedResources, setAssignedResources] = useState<AssignedResource[]>([])

  // Conflicts
  const [conflicts, setConflicts] = useState<Conflict[]>([])

  // Add resource modal
  const [showAddModal, setShowAddModal] = useState(false)
  const [addFormData, setAddFormData] = useState({
    resource_id: '',
    start_date: startDate,
    end_date: endDate,
    notes: '',
    quantity: 1
  })
  // Drivers, airport and hotel staff are often hired case by case — someone
  // from outside who is not in the directory. They can be typed in for this
  // trip only; nothing is added to the directory.
  const [manualMode, setManualMode] = useState(false)
  const [manualName, setManualName] = useState('')
  const [manualPhone, setManualPhone] = useState('')

  // WhatsApp sending state
  const [sendingWhatsApp, setSendingWhatsApp] = useState<string | null>(null)
  // Staff tap-link: POST is idempotent, so copying twice is safe.
  const [copyingLink, setCopyingLink] = useState<string | null>(null)
  const [linkCopied, setLinkCopied] = useState<Set<string>>(new Set())
  const [whatsAppSent, setWhatsAppSent] = useState<Set<string>>(new Set())

  // Reset filters when modal opens or tab changes
  const resetModalFilters = () => {
    setModalCityFilter('all')
    setModalRouteFilter('all')
    setModalAirportFilter('all')
  }

  // Fetch all data on mount
  useEffect(() => {
    fetchAllData()
  }, [itineraryId, startDate, endDate])

  const fetchAllData = async () => {
    setLoading(true)
    try {
      await Promise.all([
        fetchAvailableResources(),
        fetchAssignedResources(),
        fetchConflicts()
      ])
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
    }
  }
  const fetchAvailableResources = async () => {
    const resources: Record<string, Resource[]> = {}

    for (const type of RESOURCE_TYPES) {
      try {
        const response = await fetch(`${type.apiEndpoint}${type.apiEndpoint.includes('?') ? '&' : '?'}is_active=true`)

        // Handle 404 or other errors gracefully
        if (!response.ok) {

          resources[type.key] = []
          continue
        }

        const data = await response.json()
        resources[type.key] = Array.isArray(data) ? data : (data.data || [])
      } catch (error) {

        resources[type.key] = []
      }
    }

    setAvailableResources(resources)
  }

  const fetchAssignedResources = async () => {
    try {
      const response = await fetch(`/api/itinerary-resources?itinerary_id=${itineraryId}`)
      const data = await response.json()

      if (data.success) {
        setAssignedResources(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching assigned resources:', error)
    }
  }

  const fetchConflicts = async () => {
    try {
      const response = await fetch(`/api/itinerary-resources/conflicts?itinerary_id=${itineraryId}`)
      const data = await response.json()

      if (data.success) {
        setConflicts(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching conflicts:', error)
    }
  }

  // Get filtered resources for the modal dropdown
  const getFilteredResourcesForModal = (): Resource[] => {
    const resources = availableResources[activeTab] || []
    const typeConfig = RESOURCE_TYPES.find(r => r.key === activeTab)

    if (!typeConfig) return resources

    // Filter based on resource type
    switch (typeConfig.filterType) {
      case 'city':
        // For guides, vehicles, hotels, restaurants
        if (modalCityFilter === 'all') return resources
        // A supplier works in its base city, the others it lists, or
        // everywhere (461): match any of them, never just the base.
        if (modalCityFilter === 'none') {
          return resources.filter(r => !r.works_all_cities && citiesOf({ city: r[typeConfig.cityField || 'city'], other_cities: r.other_cities }).length === 0)
        }
        return resources.filter(r => r.works_all_cities ||
          citiesOf({ city: r[typeConfig.cityField || 'city'], other_cities: r.other_cities })
            .some(c => c.toLowerCase().includes(modalCityFilter.toLowerCase())))

      case 'airport':
        // For airport staff - filter by airport_location
        if (modalAirportFilter === 'all') return resources
        return resources.filter(r => {
          const location = r.airport_location?.toLowerCase() || ''
          return location.includes(modalAirportFilter.toLowerCase())
        })

      case 'hotelCity':
        // For hotel staff - filter by hotel.city
        if (modalCityFilter === 'all') return resources
        return resources.filter(r => {
          const hotelCity = r.hotel?.city?.toLowerCase() || ''
          return hotelCity.includes(modalCityFilter.toLowerCase())
        })

      case 'route':
        // For cruises - filter by route
        if (modalRouteFilter === 'all') return resources
        return resources.filter(r => r.route === modalRouteFilter)

      default:
        return resources
    }
  }

  // Get unique values for filter dropdowns
  const getUniqueAirportLocations = (): string[] => {
    const resources = availableResources['airport_staff'] || []
    const locations = new Set<string>()
    resources.forEach(r => {
      if (r.airport_location) locations.add(r.airport_location)
    })
    return Array.from(locations).sort()
  }

  const getUniqueHotelCities = (): string[] => {
    const resources = availableResources['hotel_staff'] || []
    const cities = new Set<string>()
    resources.forEach(r => {
      if (r.hotel?.city) cities.add(r.hotel.city)
    })
    return Array.from(cities).sort()
  }

  const getUniqueCruiseRoutes = (): string[] => {
    const resources = availableResources['cruise'] || []
    const routes = new Set<string>()
    resources.forEach(r => {
      if (r.route) routes.add(r.route)
    })
    return Array.from(routes)
  }

  const getUniqueCities = (type: string): string[] => {
    const resources = availableResources[type] || []
    const typeConfig = RESOURCE_TYPES.find(r => r.key === type)
    const cityField = typeConfig?.cityField || 'city'

    const cities = new Set<string>()
    resources.forEach(r => {
      for (const city of citiesOf({ city: r[cityField], other_cities: r.other_cities })) cities.add(city)
    })
    return Array.from(cities).sort()
  }

  const handleAddResource = async () => {
    const manual = manualMode && Boolean(RESOURCE_TYPES.find(r => r.key === activeTab)?.allowManual)
    if (manual && !manualName.trim()) {
      showToast('error', t('Please enter a name'))
      return
    }
    if (!manual && !addFormData.resource_id) {
      showToast('error', t('Please select a resource'))
      return
    }

    setSaving(true)
    try {
      const activeType = RESOURCE_TYPES.find(r => r.key === activeTab)
      const filteredResources = getFilteredResourcesForModal()
      const selectedResource = filteredResources.find(r => r.id === addFormData.resource_id)

      // Build resource name with location info
      let resourceName = selectedResource?.[activeType?.nameField || 'name'] || 'Unknown'

      // Add location context to the name
      if (activeTab === 'airport_staff' && selectedResource?.airport_location) {
        resourceName += ` (${selectedResource.airport_location})`
      } else if (activeTab === 'hotel_staff' && selectedResource?.hotel?.name) {
        resourceName += ` - ${selectedResource.hotel.name}`
      } else if (activeTab === 'cruise' && selectedResource?.route) {
        const routeLabels: Record<string, string> = {
          'luxor_aswan': 'Luxor → Aswan',
          'aswan_luxor': 'Aswan → Luxor',
          'round_trip': 'Round Trip'
        }
        resourceName += ` (${routeLabels[selectedResource.route] || selectedResource.route})`
      } else if (selectedResource?.city && ['guide', 'vehicle', 'hotel', 'restaurant'].includes(activeTab)) {
        resourceName += ` (${selectedResource.city})`
      }

      // Someone typed in by hand has no directory row: a fresh id stands in
      // (resource_id has no foreign key), and the name carries the phone so
      // it is on the trip for whoever reads it.
      let resourceId = addFormData.resource_id
      if (manual) {
        resourceId = crypto.randomUUID()
        const phone = manualPhone.trim()
        resourceName = `${manualName.trim()}${phone ? ` · ${phone}` : ''} (outside)`
      }

      const response = await fetch('/api/itinerary-resources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itinerary_id: itineraryId,
          resource_type: activeTab,
          resource_id: resourceId,
          resource_name: resourceName,
          start_date: addFormData.start_date,
          end_date: addFormData.end_date,
          notes: addFormData.notes,
          quantity: addFormData.quantity,
          status: 'confirmed'
        })
      })

      const data = await response.json()

      if (data.success) {
        await fetchAssignedResources()
        await fetchConflicts()
        setShowAddModal(false)
        resetAddForm()
        if (onUpdate) onUpdate()
      } else {
        showToast('error', t(data.error || 'Failed to add resource'))
      }
    } catch (error) {
      console.error('Error adding resource:', error)
      showToast('error', t('Failed to add resource'))
    } finally {
      setSaving(false)
    }
  }

  const handleSaveDates = async () => {
    if (!editingDates) return
    setSavingDates(true)
    try {
      const res = await fetch(`/api/itinerary-resources?id=${editingDates.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ start_date: editingDates.start, end_date: editingDates.end }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) throw new Error(t(data.error || 'Could not change the dates'))
      setEditingDates(null)
      await fetchAssignedResources()
      await fetchConflicts()
      if (onUpdate) onUpdate()
    } catch (err) {
      showToast('error', err instanceof Error ? t(err.message) : t('Could not change the dates'))
    } finally {
      setSavingDates(false)
    }
  }

  const handleRemoveResource = async (resourceId: string) => {
    if (!(await dialog.confirm({ message: t('Remove this resource assignment?'), variant: 'danger', confirmText: t('Delete') }))) return

    try {
      const response = await fetch(`/api/itinerary-resources?id=${resourceId}`, {
        method: 'DELETE'
      })

      const data = await response.json()

      if (data.success) {
        await fetchAssignedResources()
        await fetchConflicts()
        if (onUpdate) onUpdate()
      } else {
        showToast('error', t(data.error || 'Failed to remove resource'))
      }
    } catch (error) {
      console.error('Error removing resource:', error)
      showToast('error', t('Failed to remove resource'))
    }
  }

  // WhatsApp notification handler
  const handleCopyStaffLink = async (resourceId: string) => {
    setCopyingLink(resourceId)
    try {
      const res = await fetch(`/api/itinerary-resources/${resourceId}/staff-link`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok || !data.success || !data.url) throw new Error(t(data.error || 'Failed'))
      await navigator.clipboard.writeText(linkIn(data.url, language))
      setLinkCopied(prev => new Set([...prev, resourceId]))
      setTimeout(() => {
        setLinkCopied(prev => { const n = new Set(prev); n.delete(resourceId); return n })
      }, 3000)
    } catch (err) {
      alert(t(err instanceof Error ? err.message : 'Could not create the staff link'))
    } finally {
      setCopyingLink(null)
    }
  }

  // Hand the tap-link over on the OFFICE's own WhatsApp (wa.me deep link) —
  // our API never sends, so no template approval and no auto-send risk. The
  // staff-link POST returns the assignee's contact alongside the URL.
  const handleWhatsAppStaffLink = async (resource: AssignedResource) => {
    const resourceId = resource.id
    setCopyingLink(resourceId)
    // Open the tab SYNCHRONOUSLY, inside the click's gesture stack — a
    // window.open after an await is popup-blocked on Safari, leaving a
    // silently dead button. The blank tab gets the wa.me URL (or closes)
    // once the fetch resolves.
    const waTab = window.open('', '_blank')
    try {
      const res = await fetch(`/api/itinerary-resources/${resourceId}/staff-link`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok || !data.success || !data.url) throw new Error(t(data.error || 'Failed'))
      const phone = data.contact?.phone as string | undefined
      if (!phone) {
        waTab?.close()
        try {
          await navigator.clipboard.writeText(linkIn(data.url, language))
          showToast('error', t('No phone number on file for this person — link copied instead'))
        } catch {
          showToast('error', t('No phone number on file for this person'))
        }
        return
      }
      // The whole assignment, not just the link: this is usually the first
      // the person hears of it (Meta blocks our number from starting the
      // chat without an approved template — this goes from the office's own).
      const text = buildAssignmentMessage({
        name: (data.contact?.name as string | undefined) ?? resource.resource_name,
        agency: tenant?.company_name,
        tripName,
        clientName,
        startDate: resource.start_date,
        endDate: resource.end_date,
        travelers: numTravelers,
        notes: resource.notes,
        url: linkIn(data.url, language),
      }, { t, tn, language })
      // formatPhoneForWhatsApp normalizes local numbers ('01…' -> '201…');
      // a raw digit-strip mints dead wa.me links for most Egyptian entries.
      const waUrl = generateWhatsAppLink(formatPhoneForWhatsApp(phone, tenant?.operating_country), text)
      if (waTab) waTab.location.href = waUrl
      else window.location.href = waUrl
    } catch (err) {
      waTab?.close()
      showToast('error', err instanceof Error ? t(err.message) : t('Could not create the staff link'))
    } finally {
      setCopyingLink(null)
    }
  }

  // The same brief by email, from the office's own mail app (mailto) — like
  // the wa.me handoff, nothing is sent by our servers. With no address on
  // file, the brief is copied so it can be pasted anywhere.
  const handleEmailBrief = async (resource: AssignedResource) => {
    setCopyingLink(resource.id)
    try {
      const res = await fetch(`/api/itinerary-resources/${resource.id}/staff-link`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok || !data.success || !data.url) throw new Error(t(data.error || 'Failed'))
      const text = buildAssignmentMessage({
        name: (data.contact?.name as string | undefined) ?? resource.resource_name,
        agency: tenant?.company_name,
        tripName,
        clientName,
        startDate: resource.start_date,
        endDate: resource.end_date,
        travelers: numTravelers,
        notes: resource.notes,
        url: linkIn(data.url, language),
      }, { t, tn, language })
      const email = data.contact?.email as string | undefined
      if (!email) {
        try {
          await navigator.clipboard.writeText(text)
          showToast('error', t('No email on file for this person — the brief is copied instead'))
        } catch {
          showToast('error', t('No email on file for this person'))
        }
        return
      }
      const subject = tripName ? t('Assignment: {name}', { name: tripName }) : t('Assignment')
      window.location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`
    } catch (err) {
      showToast('error', err instanceof Error ? t(err.message) : t('Could not prepare the brief'))
    } finally {
      setCopyingLink(null)
    }
  }

  const handleSendWhatsApp = async (resource: AssignedResource) => {
    const typeConfig = RESOURCE_TYPES.find(r => r.key === resource.resource_type)
    if (!typeConfig?.canNotify) return

    setSendingWhatsApp(resource.id)

    try {
      let endpoint = ''
      let body: any = {}

      if (resource.resource_type === 'guide') {
        endpoint = '/api/whatsapp/notify-guide'
        body = { 
          itineraryId, 
          guideId: resource.resource_id 
        }
      } else if (['restaurant', 'airport_staff', 'hotel_staff', 'driver'].includes(resource.resource_type)) {
        endpoint = '/api/whatsapp/notify-resource'
        body = {
          itineraryId,
          resourceId: resource.resource_id,
          resourceType: resource.resource_type,
          resourceName: resource.resource_name,
          startDate: resource.start_date,
          endDate: resource.end_date,
          notes: resource.notes
        }
      } else {

        return
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })

      const data = await response.json()

      if (data.success) {
        if (data.warning) showToast('warning', t(data.warning))
        setWhatsAppSent(prev => new Set([...prev, resource.id]))
        setTimeout(() => {
          setWhatsAppSent(prev => {
            const newSet = new Set(prev)
            newSet.delete(resource.id)
            return newSet
          })
        }, 3000)
      } else {
        showToast('error', t(data.error || 'Failed to send WhatsApp notification'))
      }
    } catch (error) {
      console.error('Error sending WhatsApp:', error)
      showToast('error', t('Failed to send WhatsApp notification'))
    } finally {
      setSendingWhatsApp(null)
    }
  }

  const resetAddForm = () => {
    setAddFormData({
      resource_id: '',
      start_date: startDate,
      // An airport meeting or a restaurant meal is one day, not the trip:
      // defaulting them to the whole trip put the arrival's airport staff on
      // every day.
      end_date: SINGLE_DAY_TYPES.has(activeTab) ? startDate : endDate,
      notes: '',
      quantity: 1
    })
    setManualMode(false)
    setManualName('')
    setManualPhone('')
    resetModalFilters()
  }

  const getResourcesForType = (type: string) => {
    return assignedResources.filter(r => r.resource_type === type)
  }

  const getConflictsForType = (type: string) => {
    return conflicts.filter(c => 
      assignedResources.some(r => r.resource_type === type && r.resource_id === c.resource_id)
    )
  }

  const formatDate = (dateStr: string) => {
    return shortDay(dateStr)
  }

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-8 h-8 text-primary-600 animate-spin" />
          <span className="ml-3 text-gray-600">{t('Loading resources...')}</span>
        </div>
      </div>
    )
  }

  const activeTypeConfig = RESOURCE_TYPES.find(r => r.key === activeTab)!
  // "Add Guide", "Añadir guía": Spanish keeps its nouns small inside a sentence.
  const many = t(activeTypeConfig.label).toLowerCase()
  const one = language === 'en' ? activeTypeConfig.one : t(activeTypeConfig.one).toLowerCase()
  const activeColor = COLOR_CLASSES[activeTypeConfig.color] ?? COLOR_CLASSES.blue
  const activeResources = getResourcesForType(activeTab)
  const activeConflicts = getConflictsForType(activeTab)
  const filteredAvailableResources = getFilteredResourcesForModal()
  const allAvailableForType = availableResources[activeTab] || []

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-gray-900">{t('Resource Assignment')}</h3>
          <p className="text-sm text-gray-500 mt-0.5">
            {formatDate(startDate)} - {formatDate(endDate)} • {tn(numTravelers ?? 0, { one: '{count} traveler', other: '{count} travelers' })}
          </p>
        </div>
        {conflicts.length > 0 && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-100 text-amber-700 rounded-lg text-sm">
            <AlertCircle className="w-4 h-4" />
            <span className="font-medium">{tn(conflicts.length, { one: '{count} Conflict', other: '{count} Conflicts' })}</span>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 overflow-x-auto">
        <div className="flex min-w-max">
          {visibleTypes.map((type) => {
            const Icon = type.icon
            const count = getResourcesForType(type.key).length
            const hasConflict = getConflictsForType(type.key).length > 0
            const isActive = activeTab === type.key
            const colorClass = COLOR_CLASSES[type.color] ?? COLOR_CLASSES.blue

            return (
              <button
                key={type.key}
                onClick={() => { setActiveTab(type.key); setTabPicked(true) }}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  isActive 
                    ? `${colorClass.text} border-current` 
                    : 'text-gray-500 border-transparent hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t(type.label)}</span>
                {count > 0 && (
                  <span className={`px-1.5 py-0.5 text-xs rounded-full ${
                    isActive ? colorClass.light + ' ' + colorClass.text : 'bg-gray-100 text-gray-600'
                  }`}>
                    {count}
                  </span>
                )}
                {hasConflict && (
                  <span className="w-2 h-2 bg-amber-500 rounded-full"></span>
                )}
              </button>
            )
          })}
          {usedTypes.length > 0 && usedTypes.length < RESOURCE_TYPES.length && (
            <button
              type="button"
              onClick={() => setShowAllTypes(v => !v)}
              className="px-4 py-3 text-xs font-medium text-gray-500 hover:text-gray-700 whitespace-nowrap"
            >
              {showAllTypes ? t('Fewer types') : t('More types')}
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="p-6">
        {/* Conflicts Warning */}
        {activeConflicts.length > 0 && (
          <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-amber-800">{t('Scheduling Conflicts Detected')}</p>
                <ul className="mt-2 text-sm text-amber-700 space-y-1">
                  {activeConflicts.map((conflict, idx) => (
                    <li key={idx}>
                      <strong>{conflict.resource_name}</strong> {t('is also booked for {trip} ({dates})', { trip: conflict.conflicting_itinerary, dates: conflict.dates })}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Assigned Resources List */}
        {activeResources.length > 0 ? (
          <div className="space-y-3 mb-4">
            {activeResources.map((resource) => {
              const typeConfig = RESOURCE_TYPES.find(r => r.key === resource.resource_type)
              // Typed in by hand: no record, so no number to message. The staff
              // link still works for them.
              const inDirectory = !typeConfig?.allowManual ||
                (availableResources[resource.resource_type] || []).some(r => r.id === resource.resource_id)
              const canNotify = (typeConfig?.canNotify || false) && inDirectory
              const isSending = sendingWhatsApp === resource.id
              const wasSent = whatsAppSent.has(resource.id)

              return (
                <div 
                  key={resource.id}
                  className={`p-4 rounded-lg border ${activeColor.border} ${activeColor.light}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-900">{resource.resource_name}</span>
                        {resource.quantity > 1 && (
                          <span className="text-xs bg-gray-200 text-gray-700 px-1.5 py-0.5 rounded">
                            ×{resource.quantity}
                          </span>
                        )}
                        <span className={`text-xs px-2 py-0.5 rounded-full ${
                          resource.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                          resource.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {t(RESOURCE_STATES[resource.status] ?? resource.status)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 mt-1 text-sm text-gray-600">
                        {editingDates?.id === resource.id ? (
                          <span className="flex flex-wrap items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5" />
                            <input
                              type="date" value={editingDates.start} min={startDate} max={endDate}
                              onChange={e => {
                                const start = e.target.value
                                setEditingDates(d => d && ({ ...d, start, end: SINGLE_DAY_TYPES.has(resource.resource_type) || d.end < start ? start : d.end }))
                              }}
                              className="px-2 py-1 text-sm border border-gray-300 rounded" aria-label={t('Start date')}
                            />
                            <span>–</span>
                            <input
                              type="date" value={editingDates.end} min={editingDates.start} max={endDate}
                              onChange={e => setEditingDates(d => d && ({ ...d, end: e.target.value }))}
                              className="px-2 py-1 text-sm border border-gray-300 rounded" aria-label={t('End date')}
                            />
                            <button type="button" onClick={handleSaveDates} disabled={savingDates} className="px-2 py-1 text-xs font-medium bg-primary-600 text-white rounded hover:bg-primary-700 disabled:opacity-50">
                              {savingDates ? t('Saving…') : t('Save')}
                            </button>
                            <button type="button" onClick={() => setEditingDates(null)} className="px-2 py-1 text-xs text-gray-600 hover:bg-gray-100 rounded">{t('Cancel')}</button>
                          </span>
                        ) : (
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatDate(resource.start_date)}
                            {resource.end_date && resource.end_date !== resource.start_date && (
                              <> - {formatDate(resource.end_date)}</>
                            )}
                          </span>
                        )}
                        {resource.notes && (
                          <span className="text-gray-500 truncate max-w-xs">• {resource.notes}</span>
                        )}
                      </div>
                    </div>

                    {/* Actions: one Send brief menu, the staff link, and Remove
                        out of the way in ⋯ (the itinerary page redesign). */}
                    <div className="flex items-center gap-2">
                      <HeaderMenu
                        label={isSending ? t('Sending…') : wasSent ? t('Sent') : copyingLink === resource.id ? t('Preparing…') : t('Send brief')}
                        icon={isSending || copyingLink === resource.id ? <Loader2 className="w-4 h-4 animate-spin" /> : wasSent ? <Check className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                        items={[
                          canNotify && {
                            label: t('Notify on WhatsApp'),
                            icon: <MessageCircle className="w-4 h-4" />,
                            onSelect: () => handleSendWhatsApp(resource),
                            disabled: isSending,
                            title: t('Send the assignment from the agency’s WhatsApp number'),
                          },
                          {
                            label: t('Send via my WhatsApp'),
                            icon: <MessageCircle className="w-4 h-4" />,
                            onSelect: () => handleWhatsAppStaffLink(resource),
                            disabled: copyingLink === resource.id,
                            title: t('Open your own WhatsApp with the assignment and check-in link typed in — works for anyone, no Meta template needed'),
                          },
                          {
                            label: t('Send by email'),
                            icon: <Mail className="w-4 h-4" />,
                            onSelect: () => handleEmailBrief(resource),
                            disabled: copyingLink === resource.id,
                            title: t('Open your email with the assignment and check-in link written in'),
                          },
                        ]}
                      />

                      {/* Staff tap-link: copies the no-login checkpoint URL */}
                      <button
                        onClick={() => handleCopyStaffLink(resource.id)}
                        disabled={copyingLink === resource.id}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                          linkCopied.has(resource.id)
                            ? 'bg-green-100 text-green-700'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        } disabled:opacity-50`}
                        title={t('Copy staff tap-link (no login needed)')}
                      >
                        {linkCopied.has(resource.id) ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
                        <span className="hidden sm:inline">
                          {linkCopied.has(resource.id) ? t('Copied!') : t('Staff link')}
                        </span>
                      </button>

                      <HeaderMenu
                        icon={<MoreHorizontal className="w-4 h-4" />}
                        ariaLabel={t('More actions')}
                        items={[
                          { label: t('Change dates'), icon: <Calendar className="w-4 h-4" />, onSelect: () => setEditingDates({ id: resource.id, start: resource.start_date.slice(0, 10), end: (resource.end_date || resource.start_date).slice(0, 10) }) },
                          { label: t('Remove'), icon: <Trash2 className="w-4 h-4" />, onSelect: () => handleRemoveResource(resource.id), danger: true },
                        ]}
                      />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500 mb-4">
            <activeTypeConfig.icon className="w-12 h-12 mx-auto mb-3 text-gray-300" />
            <p>{t('No {what} assigned yet', { what: many })}</p>
          </div>
        )}

        {/* Add Button */}
        <button
          onClick={() => {
            resetAddForm()
            setShowAddModal(true)
          }}
          className={`w-full py-3 border-2 border-dashed rounded-lg flex items-center justify-center gap-2 text-sm font-medium transition-colors ${activeColor.border} ${activeColor.text} hover:${activeColor.light}`}
        >
          <Plus className="w-4 h-4" />
          {t('Add {what}', { what: one })}
        </button>

        {/* Available count */}
        <p className="text-xs text-gray-500 mt-2 text-center">
          {t('{n} {what} available', { n: allAvailableForType.length, what: many })}
        </p>
      </div>

      {/* Add Resource Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">
                {t('Add {what}', { what: one })}
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-2 text-gray-400 hover:text-gray-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">

              {/* ===== FILTER SECTION ===== */}

              {/* City Filter - for guides, vehicles, hotels, restaurants */}
              {activeTypeConfig.filterType === 'city' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <MapPin className="w-4 h-4 inline mr-1.5 text-gray-400" />
                    {t('Filter by City')}
                  </label>
                  <select
                    value={modalCityFilter}
                    onChange={(e) => {
                      setModalCityFilter(e.target.value)
                      setAddFormData({ ...addFormData, resource_id: '' })
                    }}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                  >
                    <option value="all">{t('All Cities')} ({allAvailableForType.length})</option>
                    <option value="none">{t('No City Assigned')} ({allAvailableForType.filter(r => !r[activeTypeConfig.cityField || 'city']).length})</option>
                     {getUniqueCities(activeTab).map((city) => {
                      const count = allAvailableForType.filter(r => r[activeTypeConfig.cityField || 'city'] === city).length
                      return (
                        <option key={city} value={city}>
                          {city} ({count})
                        </option>
                      )
                    })}
                  </select>
                </div>
              )}

              {/* Airport Location Filter - for airport staff */}
              {activeTypeConfig.filterType === 'airport' && !manualMode && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <Plane className="w-4 h-4 inline mr-1.5 text-gray-400" />
                    {t('Filter by Airport')}
                  </label>
                  <select
                    value={modalAirportFilter}
                    onChange={(e) => {
                      setModalAirportFilter(e.target.value)
                      setAddFormData({ ...addFormData, resource_id: '' })
                    }}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                  >
                    <option value="all">{t('All Airports')} ({allAvailableForType.length})</option>
                    {getUniqueAirportLocations().map((location) => {
                      const count = allAvailableForType.filter(r => r.airport_location === location).length
                      return (
                        <option key={location} value={location}>
                          {location} ({count})
                        </option>
                      )
                    })}
                  </select>
                </div>
              )}

              {/* Hotel City Filter - for hotel staff */}
              {activeTypeConfig.filterType === 'hotelCity' && !manualMode && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <Hotel className="w-4 h-4 inline mr-1.5 text-gray-400" />
                    {t('Filter by Hotel City')}
                  </label>
                  <select
                    value={modalCityFilter}
                    onChange={(e) => {
                      setModalCityFilter(e.target.value)
                      setAddFormData({ ...addFormData, resource_id: '' })
                    }}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                  >
                    <option value="all">{t('All Cities')} ({allAvailableForType.length})</option>
                    {getUniqueHotelCities().map((city) => {
                      const count = allAvailableForType.filter(r => r.hotel?.city === city).length
                      return (
                        <option key={city} value={city}>
                          {city} ({count})
                        </option>
                      )
                    })}
                  </select>
                </div>
              )}

              {/* Route Filter - for cruises */}
              {activeTypeConfig.filterType === 'route' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <Anchor className="w-4 h-4 inline mr-1.5 text-gray-400" />
                    {t('Filter by Route')}
                  </label>
                  <select
                    value={modalRouteFilter}
                    onChange={(e) => {
                      setModalRouteFilter(e.target.value)
                      setAddFormData({ ...addFormData, resource_id: '' })
                    }}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                  >
                    <option value="all">{t('All Routes')} ({allAvailableForType.length})</option>
                    {/* Every route the cruises actually sail — a route written
                        in its own words is offered too, not hidden. */}
                    {getUniqueCruiseRoutes().sort().map((value) => {
                      const label = CRUISE_ROUTE_OPTIONS.find(o => o.value === value)?.label ?? value
                      const count = allAvailableForType.filter(r => r.route === value).length
                      return (
                        <option key={value} value={value}>
                          {t(label)} ({count})
                        </option>
                      )
                    })}
                  </select>
                </div>
              )}

              {/* ===== RESOURCE SELECTION ===== */}
              {activeTypeConfig.allowManual && manualMode ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      {t('Name *')}
                    </label>
                    <input
                      type="text"
                      value={manualName}
                      onChange={(e) => setManualName(e.target.value)}
                      placeholder={t('e.g. Ahmed Hassan')}
                      autoFocus
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      {t('Phone')} <span className="font-normal text-gray-400">{t('(optional)')}</span>
                    </label>
                    <input
                      type="tel"
                      value={manualPhone}
                      onChange={(e) => setManualPhone(e.target.value)}
                      placeholder="+20 100 000 0000"
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                    />
                  </div>
                  <p className="text-xs text-gray-500">
                    {t('For this trip only — they won’t be added to your directory. WhatsApp notify isn’t available for them; use the staff link instead.')}
                  </p>
                  <button
                    type="button"
                    onClick={() => setManualMode(false)}
                    className="text-sm font-medium text-primary-700 hover:underline"
                  >
                    {t('← Choose from your list instead')}
                  </button>
                </div>
              ) : (
              <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {t('Select {what}', { what: one })} *
                  </label>
                  <select
                    value={addFormData.resource_id}
                    onChange={(e) => setAddFormData({ ...addFormData, resource_id: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                  >
                    <option value="">{t('Choose...')}</option>
                    {filteredAvailableResources.map((resource) => (
                      <option key={resource.id} value={resource.id}>
                        {(activeTypeConfig.displayField as (r: Resource, lang: (k: string) => string) => string)(resource, languageLabel)}
                      </option>
                    ))}
                  </select>
                  {filteredAvailableResources.length === 0 && (
                    <p className="text-sm text-amber-600 mt-2">
                      {t('No {what} found for this filter. Try selecting a different option.', { what: many })}
                    </p>
                  )}
                  {(modalCityFilter !== 'all' || modalAirportFilter !== 'all' || modalRouteFilter !== 'all') && filteredAvailableResources.length > 0 && (
                    <p className="text-xs text-gray-500 mt-1">
                      {t('Showing {shown} of {total}', { shown: filteredAvailableResources.length, total: allAvailableForType.length })}
                    </p>
                  )}
                </div>
              )}
              {activeTypeConfig.allowManual && !manualMode && (
                <button
                  type="button"
                  onClick={() => { setManualMode(true); setAddFormData({ ...addFormData, resource_id: '' }) }}
                  className="-mt-2 text-sm font-medium text-primary-700 hover:underline"
                >
                  {t('Not in the list? Enter a name manually')}
                </button>
              )}

              {/* Date Range */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {t('Start Date')}
                  </label>
                  <input
                    type="date"
                    value={addFormData.start_date}
                    onChange={(e) => {
                      const start = e.target.value
                      // One-day roles move with their start; nothing ends before it starts.
                      const end = SINGLE_DAY_TYPES.has(activeTab) || addFormData.end_date < start ? start : addFormData.end_date
                      setAddFormData({ ...addFormData, start_date: start, end_date: end })
                    }}
                    min={startDate}
                    max={endDate}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {t('End Date')}
                  </label>
                  <input
                    type="date"
                    value={addFormData.end_date}
                    onChange={(e) => setAddFormData({ ...addFormData, end_date: e.target.value })}
                    min={addFormData.start_date}
                    max={endDate}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                  />
                </div>
              </div>

              {/* Quantity (for hotels/vehicles) */}
              {['hotel', 'vehicle'].includes(activeTab) && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {t('Quantity')} {activeTab === 'hotel' ? t('(rooms)') : t('(vehicles)')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={addFormData.quantity}
                    onChange={(e) => setAddFormData({ ...addFormData, quantity: parseInt(e.target.value) || 1 })}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                  />
                </div>
              )}

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Notes')}
                </label>
                <textarea
                  rows={2}
                  value={addFormData.notes}
                  onChange={(e) => setAddFormData({ ...addFormData, notes: e.target.value })}
                  placeholder={t('Special requirements, room type, meal preferences...')}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50">
              <button
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors"
              >
                {t('Cancel')}
              </button>
              <button
                onClick={handleAddResource}
                disabled={saving || (manualMode ? !manualName.trim() : !addFormData.resource_id)}
                className={`px-6 py-2 text-white rounded-lg font-medium flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${activeColor.bg} hover:opacity-90`}
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t('Adding...')}
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    {t('Add {what}', { what: one })}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}