'use client'

import { pricedWithChildren } from '@/lib/quotes/quote-travellers'
import { CONTRACT_LANGUAGES, contractWords, contractDate, contractLanguage, contractPartyText, type ContractLanguage } from '@/lib/customer-language/contract-words'
import { loadDocumentLanguage } from '@/lib/customer-language/document-language'
import { moneyIn } from '@/lib/customer-language/money'
import { createClient } from '@/app/supabase'
import { fetchPack, packFor } from '@/lib/customer-language/packs'
import { effectiveItineraryTotal } from '@/lib/itinerary-client-total'
import { ownWords } from '@/lib/pdf/jspdf-font'
import { browserPdfFontFor } from '@/lib/pdf/jspdf-font-browser'
import { identityFromTenant } from '@/lib/company-identity'
import { DocumentLetterhead, DocumentFooter } from '@/components/documents/Letterhead'
import { todayLocal } from '@/lib/today'
import { useTenant } from '@/app/contexts/TenantContext'
import { useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import WhatsAppButton from '@/app/components/whatsapp/whatsapp-button'
import Link from 'next/link'
import { Download, Eye, Edit2, Plus, X, Loader2 } from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import { BackLink, TripBreadcrumb } from '@/components/nav/TripNav'
import { contractNumber, contractTravelers, contractDuration, contractDestinations } from '@/lib/contract-facts'
import {
  cancellationLines, contractPrice, contractSettingsFromTenant, defaultContractTerms, governingLawNote,
  paymentTermsText, standardTerms, type ContractTerms,
} from '@/lib/contract-terms'
import { useI18n } from '@/components/i18n/LanguageProvider'

/** The contract price: the services' client total, else the stored total; null = no price yet. */
function contractTotal(itin: { total_cost?: unknown; margin_percent?: unknown; sale?: unknown; itinerary_days?: { itinerary_services?: { total_cost: number | string | null; client_price?: number | string | null; markup_percent?: number | string | null }[] | null }[] }): number | null {
  const services = (itin.itinerary_days ?? []).flatMap(d => d.itinerary_services ?? [])
  const total = effectiveItineraryTotal(
    { total_cost: typeof itin.total_cost === 'number' ? itin.total_cost : null, margin_percent: itin.margin_percent, sale: itin.sale },
    services
  )
  return total > 0 ? total : null
}

// The fields an itinerary actually has (the old shape named num_travelers,
// tour_name, destinations and parsed_data — none of which exist).
interface Itinerary {
  id: string
  client_id?: string | null
  itinerary_code: string
  client_name: string
  client_email: string
  client_phone?: string
  trip_name?: string | null
  num_adults?: number | null
  num_children?: number | null
  child_ages?: unknown
  total_days?: number | null
  start_date: string
  end_date: string
  total_cost: number | null
  currency?: string | null
  itinerary_days?: {
    day_number?: number | null
    city?: string | null
    overnight_city?: string | null
    itinerary_services?: { total_cost: number | string | null; client_price?: number | string | null; markup_percent?: number | string | null }[] | null
  }[]
}

interface ContractData extends ContractTerms {
  contractNumber: string
  contractDate: string
  serviceProvider: string
  providerWebsite: string
  providerLocation: string
  clientName: string
  clientEmail: string
  numTravelers: number
  tourPackage: string
  startDate: string
  endDate: string
  duration: string
  destinations: string
  /** null = the trip has no price yet ("To be confirmed"), never NaN. */
  totalCost: number | null
}

/** The terms that nobody has typed over, moved from one default to another. */
function swapDefaults<T extends ContractTerms>(current: T, before: ContractTerms, after: ContractTerms): T {
  const next = { ...current }
  for (const key of Object.keys(after) as Array<keyof ContractTerms>) {
    if (JSON.stringify(current[key]) === JSON.stringify(before[key])) Object.assign(next, { [key]: after[key] })
  }
  return next
}

export default function ContractPage() {
  const { t } = useI18n()
  const { tenant } = useTenant()
  const params = useParams()
  const [itinerary, setItinerary] = useState<Itinerary | null>(null)
  const [loading, setLoading] = useState(true)
  const [editMode, setEditMode] = useState(true)
  const [saving, setSaving] = useState(false)
  // The contract's language: the client's, until the operator picks another.
  const [language, setLanguage] = useState<ContractLanguage>('en')
  const picked = useRef(false)
  const w = contractWords(language)

  const [contractData, setContractData] = useState<ContractData>({
    contractNumber: '',
    contractDate: todayLocal(),
    serviceProvider: tenant?.company_name || '',
    // The agency's own details (Settings → Organization) — these defaulted to
    // Travel2Egypt's website and city for every agency.
    providerWebsite: tenant?.company_website || '',
    providerLocation: tenant?.company_address || '',
    clientName: '',
    clientEmail: '',
    numTravelers: 2,
    tourPackage: '',
    startDate: '',
    endDate: '',
    duration: '',
    destinations: '',
    totalCost: null,
    // lib/contract-terms: the same defaults the PDF and the WhatsApp send
    // use. The country, the governing law and the deposit come from
    // Settings → Organization once the tenant loads (below).
    ...defaultContractTerms({}),
  })

  // The tenant often loads after the first render: fill the provider's own
  // fields then, without overwriting anything already typed.
  const settings = contractSettingsFromTenant(tenant)

  const changeLanguage = (next: ContractLanguage) => {
    if (next === language) return
    setContractData(prev => {
      const own = { ...settings, depositPercent: prev.depositPercentage }
      return swapDefaults(prev, defaultContractTerms(own, language), defaultContractTerms(own, next))
    })
    setLanguage(next)
  }

  useEffect(() => {
    if (!itinerary || !tenant?.id || picked.current) return
    let gone = false
    loadDocumentLanguage(createClient(), tenant.id, { clientId: itinerary.client_id, itineraryId: itinerary.id })
      .then(found => { if (!gone && !picked.current) changeLanguage(contractLanguage(found)) })
    return () => { gone = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- looked up once per trip, never over the operator's own choice
  }, [itinerary?.id, tenant?.id])

  useEffect(() => {
    if (!tenant) return
    // The operator's own deposit and country replace the generic defaults —
    // but only where nothing has been typed over them yet.
    const generic = defaultContractTerms({}, language)
    const own = defaultContractTerms(contractSettingsFromTenant(tenant), language)
    setContractData(prev => ({
      ...prev,
      serviceProvider: prev.serviceProvider || tenant.company_name || '',
      providerWebsite: prev.providerWebsite || tenant.company_website || '',
      providerLocation: prev.providerLocation || tenant.company_address || '',
      ...(prev.depositPercentage === generic.depositPercentage ? { depositPercentage: own.depositPercentage } : {}),
      ...(prev.paymentTerms === generic.paymentTerms ? { paymentTerms: own.paymentTerms } : {}),
    }))
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a language change moves the defaults itself (changeLanguage)
  }, [tenant])


  useEffect(() => {
    if (params.id) {
      fetchItinerary(params.id as string)
    }
  }, [params.id])

  const fetchItinerary = async (id: string) => {
    try {
      // ?include=days: the destinations are the trip's own cities.
      const response = await fetch(`/api/itineraries/${id}?include=days`)
      const data = await response.json()
      
      if (data.success) {
        const itin = data.data
        setItinerary(itin)
        
        setContractData(prev => ({
          ...prev,
          // From the itinerary itself (lib/contract-facts.ts) — these read
          // fields an itinerary does not have, then invented "Cairo, Luxor,
          // Aswan", "N/A", a blank traveller count and a 2025 number.
          contractNumber: contractNumber(itin.id),
          clientName: itin.client_name,
          clientEmail: itin.client_email || '',
          numTravelers: contractTravelers(itin) ?? 0,
          tourPackage: itin.trip_name || '',
          startDate: itin.start_date,
          endDate: itin.end_date,
          duration: contractDuration(itin) ?? '',
          destinations: contractDestinations(itin.itinerary_days ?? []),
          // The client total from the services, as the quote emails show
          // it — itineraries.total_cost is a cache that can be 0 or stale.
          totalCost: contractTotal(itin)
        }))
      }
    } catch (error) {
      console.error('Error fetching itinerary:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (field: keyof ContractData, value: any) => {
    setContractData(prev => ({ ...prev, [field]: value }))
  }

  // The payment-terms sentence names the deposit: when it is still the
  // sentence written for the old percentage, follow the new one.
  const handleDepositChange = (raw: string) => {
    const pct = Math.min(100, Math.max(0, parseInt(raw, 10) || 0))
    setContractData(prev => ({
      ...prev,
      depositPercentage: pct,
      paymentTerms: prev.paymentTerms === paymentTermsText(prev.depositPercentage, settings, language)
        ? paymentTermsText(pct, settings, language)
        : prev.paymentTerms,
    }))
  }

  // What the PDF and the WhatsApp send print: everything set on this page.
  const editedTerms: ContractTerms = {
    depositPercentage: contractData.depositPercentage,
    paymentTerms: contractData.paymentTerms,
    inclusions: contractData.inclusions.filter(i => i.trim()),
    exclusions: contractData.exclusions.filter(i => i.trim()),
    cancellation45Days: contractData.cancellation45Days,
    cancellation44to30Days: contractData.cancellation44to30Days,
    cancellation29to15Days: contractData.cancellation29to15Days,
    cancellation14to0Days: contractData.cancellation14to0Days,
    flightCancellation: contractData.flightCancellation,
    noShowPolicy: contractData.noShowPolicy,
    forceMajeure: contractData.forceMajeure,
    specialNotes: contractData.specialNotes,
  }

  const handleArrayChange = (field: 'inclusions' | 'exclusions', index: number, value: string) => {
    setContractData(prev => ({
      ...prev,
      [field]: prev[field].map((item, i) => i === index ? value : item)
    }))
  }

  const addArrayItem = (field: 'inclusions' | 'exclusions') => {
    setContractData(prev => ({
      ...prev,
      [field]: [...prev[field], '']
    }))
  }

  const removeArrayItem = (field: 'inclusions' | 'exclusions', index: number) => {
    setContractData(prev => ({
      ...prev,
      [field]: prev[field].filter((_, i) => i !== index)
    }))
  }

  // "2 adults, 1 child (7)", unless the number was changed on the contract.
  const party = itinerary && contractTravelers(itinerary) === contractData.numTravelers ? contractPartyText(itinerary, language) : null

  const handleDownloadPDF = async () => {
    setSaving(true)
    try {
      // Loaded on demand, so the PDF library is not in the first-load bundle.
      const { generateContractPDF } = await import('@/lib/contract-pdf-generator')

      // Use client-side PDF generation
      const pdfBytes = await generateContractPDF({
        company: { ...identityFromTenant(tenant), logoUrl: tenant?.logo_url },
        contractNumber: contractData.contractNumber,
        contractDate: contractData.contractDate,
        clientName: contractData.clientName,
        clientEmail: contractData.clientEmail,
        numTravelers: contractData.numTravelers,
        party,
        tourName: contractData.tourPackage,
        startDate: contractData.startDate,
        endDate: contractData.endDate,
        destinations: contractData.destinations,
        totalCost: contractData.totalCost,
        currency: itinerary?.currency || '',
        settings,
        language,
        terms: editedTerms,
        font: await browserPdfFontFor(contractData, editedTerms, settings, identityFromTenant(tenant), ownWords(language)),
      })
      
      // Download the PDF
      const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `contract-${contractData.contractNumber}.pdf`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error) {
      console.error('Error downloading PDF:', error)
      showToast('error', t('Failed to download contract'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="w-12 h-12 border-3 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-gray-500">{t('Loading contract...')}</p>
        </div>
      </div>
    )
  }

  if (!itinerary) {
    return (
      <div className="p-4 lg:p-6">
        <div className="max-w-3xl mx-auto text-center">
          <h1 className="text-2xl font-semibold text-gray-900 mb-3">{t('Itinerary Not Found')}</h1>
          <Link href="/itineraries" className="text-primary-600 hover:text-primary-700 text-sm">
            {t('← Back to Itineraries')}
          </Link>
        </div>
      </div>
    )
  }

  const tripRef = { id: itinerary.id, code: itinerary.itinerary_code, name: itinerary.trip_name ?? null }

  return (
    <div className="p-4 lg:p-6 bg-gray-50 min-h-screen">
      <div className="max-w-5xl mx-auto">
        
        <TripBreadcrumb itineraryId={itinerary.id} trip={tripRef} current={t('Contract')} />
        {/* COMPACT HEADER */}
        <div className="flex items-center justify-between mb-4">
          {/* A contract is its trip's: back goes to the trip, or wherever the
              user came from (the booking, the edit page). */}
          <BackLink fallbackHref={`/itineraries/${itinerary.id}`} fallbackLabel={tripRef.code || t('Trip')} trip={tripRef} />
          
          <div className="flex gap-2">
            <select
              aria-label={t('Contract language')}
              value={language}
              onChange={(e) => { picked.current = true; const next = e.target.value as ContractLanguage; void fetchPack(next).then(() => changeLanguage(next)) }}
              className="border border-gray-300 text-gray-700 px-2 py-1.5 rounded-md text-sm bg-white"
            >
              {CONTRACT_LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
            <button
              onClick={() => setEditMode(!editMode)}
              className="border border-gray-300 text-gray-700 px-3 py-1.5 rounded-md hover:bg-gray-50 flex items-center gap-1.5 text-sm font-medium"
            >
              {editMode ? <Eye className="w-4 h-4" /> : <Edit2 className="w-4 h-4" />}
              {editMode ? t('Preview') : t('Edit')}
            </button>
            
            <button
              onClick={handleDownloadPDF}
              disabled={saving}
              className="bg-primary-600 text-white px-3 py-1.5 rounded-md hover:bg-primary-700 flex items-center gap-1.5 text-sm font-medium disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t('Generating...')}
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  {t('Download PDF')}
                </>
              )}
            </button>

            {itinerary?.client_phone && !editMode && (
              <WhatsAppButton 
                itineraryId={params.id as string}
                type="contract"
                contractEdits={{ ...editedTerms, tourName: contractData.tourPackage, destinations: contractData.destinations, totalCost: contractData.totalCost, language }}
                clientPhone={itinerary.client_phone}
                clientName={itinerary.client_name}
                onSuccess={() => {
                  showToast('success', t('Contract sent via WhatsApp!'))
                }}
              />
            )}
          </div>
        </div>

        {/* COMPACT CONTRACT FORM/PREVIEW */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
          {/* Header: the agency's letterhead (Settings → Organization) */}
          <DocumentLetterhead company={identityFromTenant(tenant)} title={w.title} number={contractData.contractNumber} />
          <div className="p-6 space-y-6">

          {/* Title */}
          <div className="text-center border-b border-gray-200 pb-4">
            <h1 className="text-2xl font-semibold text-gray-900 mb-3">{w.title.toUpperCase()}</h1>
            {editMode ? (
              <div className="space-y-2 max-w-2xl mx-auto">
                <div className="flex items-center gap-3">
                  <label className="font-medium text-gray-700 w-32 text-right text-sm">{t('Contract Number:')}</label>
                  <input
                    type="text"
                    value={contractData.contractNumber}
                    onChange={(e) => handleChange('contractNumber', e.target.value)}
                    className="flex-1 px-2 py-1.5 border border-gray-300 rounded-md text-sm"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <label className="font-medium text-gray-700 w-32 text-right text-sm">{t('Contract Date:')}</label>
                  <input
                    type="date"
                    value={contractData.contractDate}
                    onChange={(e) => handleChange('contractDate', e.target.value)}
                    className="flex-1 px-2 py-1.5 border border-gray-300 rounded-md text-sm"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-0.5 text-xs text-gray-600">
                <p><strong>{w.contractNumber}:</strong> {contractData.contractNumber}</p>
                <p><strong>{w.date}:</strong> {contractDate(contractData.contractDate, language)}</p>
              </div>
            )}
          </div>

          {/* Parties */}
          <div>
            <h2 className="text-lg font-bold text-gray-900 mb-3">{w.parties.toUpperCase()}</h2>
            
            {editMode ? (
              <>
                <div className="mb-4 space-y-2">
                  <h3 className="font-semibold text-gray-900 mb-1.5 text-sm">{t('Service Provider:')}</h3>
                  <input
                    type="text"
                    value={contractData.serviceProvider}
                    onChange={(e) => handleChange('serviceProvider', e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-sm"
                    placeholder={t('Company Name')}
                  />
                  <input
                    type="text"
                    value={contractData.providerWebsite}
                    onChange={(e) => handleChange('providerWebsite', e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-sm"
                    placeholder={t('Website')}
                  />
                  <input
                    type="text"
                    value={contractData.providerLocation}
                    onChange={(e) => handleChange('providerLocation', e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-sm"
                    placeholder={t('Location')}
                  />
                </div>

                <div className="space-y-2">
                  <h3 className="font-semibold text-gray-900 mb-1.5 text-sm">{t('Client(s):')}</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-gray-600">{t('Primary Traveler Name')}</label>
                      <input
                        type="text"
                        value={contractData.clientName}
                        onChange={(e) => handleChange('clientName', e.target.value)}
                        className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-gray-600">{t('Email')}</label>
                      <input
                        type="email"
                        value={contractData.clientEmail}
                        onChange={(e) => handleChange('clientEmail', e.target.value)}
                        className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-sm"
                      />
                    </div>
                  </div>
                  <div className="w-40">
                    <label className="text-xs text-gray-600">{t('Number of Travelers')}</label>
                    <input
                      type="number"
                      value={contractData.numTravelers || ''}
                      onChange={(e) => handleChange('numTravelers', parseInt(e.target.value) || 0)}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-sm"
                      min="1"
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="mb-4">
                  <h3 className="font-semibold text-gray-900 mb-1 text-sm">{w.serviceProvider}:</h3>
                  <p className="text-sm text-gray-700">{contractData.serviceProvider}</p>
                  <p className="text-gray-600 text-xs">{w.website}: {contractData.providerWebsite}</p>
                  <p className="text-gray-600 text-xs">{contractData.providerLocation}</p>
                </div>

                <div>
                  <h3 className="font-semibold text-gray-900 mb-1 text-sm">{w.clients}:</h3>
                  <p className="text-sm text-gray-700"><strong>{w.primaryTraveller}:</strong> {contractData.clientName}</p>
                  {contractData.clientEmail && (
                    <p className="text-gray-600 text-xs">{contractData.clientEmail}</p>
                  )}
                  <p className="text-sm text-gray-700 mt-1"><strong>{w.travellerCount}:</strong> {party ?? w.persons(contractData.numTravelers)}</p>
                </div>
              </>
            )}
          </div>

          {/* Tour Details */}
          <div>
            <h2 className="text-lg font-bold text-gray-900 mb-3">{w.tourDetails.toUpperCase()}</h2>
            {editMode ? (
              <div className="space-y-2">
                <div>
                  <label className="text-xs text-gray-600">{t('Tour Package Name')}</label>
                  <input
                    type="text"
                    value={contractData.tourPackage}
                    onChange={(e) => handleChange('tourPackage', e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-gray-600">{t('Start Date')}</label>
                    <input
                      type="date"
                      value={contractData.startDate}
                      onChange={(e) => handleChange('startDate', e.target.value)}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-600">{t('End Date')}</label>
                    <input
                      type="date"
                      value={contractData.endDate}
                      onChange={(e) => handleChange('endDate', e.target.value)}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-gray-600">{t('Duration')}</label>
                  <input
                    type="text"
                    value={contractData.duration}
                    onChange={(e) => handleChange('duration', e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-sm"
                    placeholder={t('8 Days / 7 Nights')}
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-600">{t('Destinations')}</label>
                  <input
                    type="text"
                    value={contractData.destinations}
                    onChange={(e) => handleChange('destinations', e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-sm"
                    placeholder={t('Cairo, Luxor, Aswan')}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-1 text-sm text-gray-700">
                <p><strong>{w.tourPackage}:</strong> {contractData.tourPackage}</p>
                <p><strong>{w.startDate}:</strong> {contractDate(contractData.startDate, language)}</p>
                <p><strong>{w.endDate}:</strong> {contractDate(contractData.endDate, language)}</p>
                <p><strong>{w.duration}:</strong> {itinerary && contractData.duration === contractDuration(itinerary) ? w.days(parseInt(contractData.duration, 10)) : contractData.duration}</p>
                <p><strong>{w.destinations}:</strong> {contractData.destinations}</p>
              </div>
            )}
          </div>

          {/* Financial Terms */}
          <div>
            <h2 className="text-lg font-bold text-gray-900 mb-3">{w.financialTerms.toUpperCase()}</h2>
            {editMode ? (
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-gray-600">{t('Total Package Price ({currency})', { currency: itinerary?.currency || t('currency') })}</label>
                  <input
                    type="number"
                    value={contractData.totalCost ?? ''}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value)
                      handleChange('totalCost', Number.isFinite(v) ? v : null)
                    }}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-sm"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-600">{t('Deposit Percentage')}</label>
                  <input
                    type="number"
                    value={contractData.depositPercentage}
                    onChange={(e) => handleDepositChange(e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-sm"
                    min="0"
                    max="100"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-600">{t('Payment Terms')}</label>
                  <textarea
                    value={contractData.paymentTerms}
                    onChange={(e) => handleChange('paymentTerms', e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-sm"
                    rows={2}
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="bg-primary-50 border border-primary-200 rounded-md p-4 mb-3">
                  <p className="text-lg font-bold text-gray-900">
                    {w.totalPackagePrice}: <span className="text-primary-600">{contractPrice(contractData.totalCost, itinerary?.currency, language)}</span>
                  </p>
                  {contractData.numTravelers > 0 && contractData.totalCost !== null && (
                    <p className="text-gray-600 text-xs mt-1">
                      {/* With child prices, total ÷ travellers is nobody's price. */}
                      {pricedWithChildren(itinerary)
                        ? `(${w.forParty(party ?? w.persons(contractData.numTravelers))})`
                        : `(${w.perPerson(moneyIn(language)(contractData.totalCost / contractData.numTravelers, itinerary?.currency || 'EUR'), contractData.numTravelers)})`}
                    </p>
                  )}
                </div>

                <h3 className="font-semibold text-gray-900 mb-2 text-sm">{w.paymentSchedule.toUpperCase()}</h3>
                <div className="bg-gray-50 rounded-md p-3 text-xs text-gray-700">
                  <p>{contractData.paymentTerms}</p>
                </div>
              </>
            )}
          </div>

          {/* Inclusions */}
          <div>
            <h2 className="text-lg font-bold text-gray-900 mb-3">{w.inclusions.toUpperCase()}</h2>
            <h3 className="font-semibold text-gray-900 mb-2 text-sm">{w.included}</h3>
            {editMode ? (
              <div className="space-y-1.5">
                {contractData.inclusions.map((item, index) => (
                  <div key={index} className="flex gap-2">
                    <input
                      type="text"
                      value={item}
                      onChange={(e) => handleArrayChange('inclusions', index, e.target.value)}
                      className="flex-1 px-2 py-1.5 border border-gray-300 rounded-md text-xs"
                    />
                    <button
                      onClick={() => removeArrayItem('inclusions', index)}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded-md"
                      title={t('Remove')}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => addArrayItem('inclusions')}
                  className="px-3 py-1.5 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-xs flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  {t('Add Item')}
                </button>
              </div>
            ) : (
              <ul className="list-disc pl-5 space-y-1 text-gray-700 text-xs">
                {contractData.inclusions.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            )}

            <h3 className="font-semibold text-gray-900 mb-2 mt-4 text-sm">{w.notIncluded}</h3>
            {editMode ? (
              <div className="space-y-1.5">
                {contractData.exclusions.map((item, index) => (
                  <div key={index} className="flex gap-2">
                    <input
                      type="text"
                      value={item}
                      onChange={(e) => handleArrayChange('exclusions', index, e.target.value)}
                      className="flex-1 px-2 py-1.5 border border-gray-300 rounded-md text-xs"
                    />
                    <button
                      onClick={() => removeArrayItem('exclusions', index)}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded-md"
                      title={t('Remove')}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => addArrayItem('exclusions')}
                  className="px-3 py-1.5 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-xs flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  {t('Add Item')}
                </button>
              </div>
            ) : (
              <ul className="list-disc pl-5 space-y-1 text-gray-700 text-xs">
                {contractData.exclusions.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            )}
          </div>

          {/* Cancellation Policy */}
          <div>
            <h2 className="text-lg font-bold text-gray-900 mb-3">{w.cancellationPolicy.toUpperCase()}</h2>
            
            {editMode ? (
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-gray-600 font-medium">{t('45+ Days Before')}</label>
                  <textarea
                    value={contractData.cancellation45Days}
                    onChange={(e) => handleChange('cancellation45Days', e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-xs mt-1"
                    rows={2}
                  />
                </div>
                
                <div>
                  <label className="text-xs text-gray-600 font-medium">{t('44-30 Days Before')}</label>
                  <textarea
                    value={contractData.cancellation44to30Days}
                    onChange={(e) => handleChange('cancellation44to30Days', e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-xs mt-1"
                    rows={2}
                  />
                </div>
                
                <div>
                  <label className="text-xs text-gray-600 font-medium">{t('29-15 Days Before')}</label>
                  <textarea
                    value={contractData.cancellation29to15Days}
                    onChange={(e) => handleChange('cancellation29to15Days', e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-xs mt-1"
                    rows={2}
                  />
                </div>
                
                <div>
                  <label className="text-xs text-gray-600 font-medium">{t('14-0 Days Before')}</label>
                  <textarea
                    value={contractData.cancellation14to0Days}
                    onChange={(e) => handleChange('cancellation14to0Days', e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-xs mt-1"
                    rows={2}
                  />
                </div>
                
                <div>
                  <label className="text-xs text-gray-600 font-medium">{t('Flight Cancellation')}</label>
                  <textarea
                    value={contractData.flightCancellation}
                    onChange={(e) => handleChange('flightCancellation', e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-xs mt-1"
                    rows={2}
                  />
                </div>
                
                <div>
                  <label className="text-xs text-gray-600 font-medium">{t('No-Show Policy')}</label>
                  <textarea
                    value={contractData.noShowPolicy}
                    onChange={(e) => handleChange('noShowPolicy', e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-xs mt-1"
                    rows={2}
                  />
                </div>
                
                <div>
                  <label className="text-xs text-gray-600 font-medium">{t('Force Majeure')}</label>
                  <textarea
                    value={contractData.forceMajeure}
                    onChange={(e) => handleChange('forceMajeure', e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-xs mt-1"
                    rows={3}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <h3 className="font-semibold text-gray-900 mb-1.5 text-sm">{w.standardCancellation}</h3>
                  <div className="bg-gray-50 rounded-md p-3 space-y-1 text-xs text-gray-700">
                    <p>{w.cancellationIntro}</p>
                    {cancellationLines(contractData, language).map((l, i) => <p key={i}>• {l}</p>)}
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold text-gray-900 mb-1.5 text-sm">{w.flightPolicy}</h3>
                  <p className="text-xs text-gray-700 bg-gray-50 rounded-md p-3">
                    {contractData.flightCancellation}
                  </p>
                </div>

                <div>
                  <h3 className="font-semibold text-gray-900 mb-1.5 text-sm">{w.noShow}</h3>
                  <p className="text-xs text-gray-700 bg-gray-50 rounded-md p-3">
                    {contractData.noShowPolicy}
                  </p>
                </div>

                <div>
                  <h3 className="font-semibold text-gray-900 mb-1.5 text-sm">{w.forceMajeure}</h3>
                  <p className="text-xs text-gray-700 bg-gray-50 rounded-md p-3">
                    {contractData.forceMajeure}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Terms & Conditions */}
          <div>
            <h2 className="text-lg font-bold text-gray-900 mb-3">{w.terms.toUpperCase()}</h2>
            
            {/* lib/contract-terms: the same sections the PDF prints, naming the
                country and governing law from Settings → Organization. */}
            <div className="space-y-3 text-xs">
              {standardTerms(contractData.serviceProvider, settings, language).map((section, i) => (
                <div key={section.title}>
                  <h3 className="font-semibold text-gray-900 mb-1">{i + 1}. {section.title.toUpperCase()}</h3>
                  {section.text.length > 1 ? (
                    <div className="text-gray-700 space-y-0.5">
                      {section.text.map((line, j) => <p key={j}>• {line}</p>)}
                    </div>
                  ) : (
                    <p className="text-gray-700">{section.text[0]}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Special Notes */}
          <div>
            <h2 className="text-lg font-bold text-gray-900 mb-3">{w.specialNotes.toUpperCase()}</h2>
            
            {editMode ? (
              <div>
                <label className="text-xs text-gray-600">{t('Special Notes & Safety Information')}</label>
                <textarea
                  value={contractData.specialNotes}
                  onChange={(e) => handleChange('specialNotes', e.target.value)}
                  className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-xs mt-1"
                  rows={5}
                  placeholder={t('Add safety notes, practical tips, packing suggestions, etc.')}
                />
              </div>
            ) : (
              <div className="text-xs text-gray-700 whitespace-pre-line bg-gray-50 rounded-md p-3">
                {contractData.specialNotes}
              </div>
            )}
          </div>

          {/* Signatures */}
          <div className="border-t border-gray-200 pt-6">
            <h2 className="text-lg font-bold text-gray-900 mb-3">{w.signatures.toUpperCase()}</h2>
            <p className="text-xs text-gray-700 mb-6">
              {w.acceptance}
            </p>

            <div className="space-y-6">
              <div>
                <p className="font-semibold text-gray-900 mb-3 text-sm">{contractData.serviceProvider}</p>
                <div className="border-b border-gray-300 w-80 mb-1.5"></div>
                <p className="text-xs text-gray-600">{w.signatureDate}: _______________</p>
              </div>

              <div>
                <p className="font-semibold text-gray-900 mb-3 text-sm">{w.clientAcceptance}:</p>
                <div className="mb-5">
                  <p className="text-xs text-gray-700 mb-1.5">{contractData.clientName}</p>
                  <div className="border-b border-gray-300 w-80 mb-1.5"></div>
                  <p className="text-xs text-gray-600">{w.signatureDate}: _______________</p>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-gray-200">
              <p className="font-semibold text-gray-900 mb-1 text-sm">{w.effectiveDate}:</p>
              <p className="text-xs text-gray-700">{w.effectiveText}</p>
              
              <p className="font-semibold text-gray-900 mb-1 mt-3 text-sm">{w.expiration}:</p>
              <p className="text-xs text-gray-700">{w.expirationText.replace('{date}', contractDate(contractData.endDate, language))}</p>
              
              <p className="text-xs text-gray-500 italic mt-5">
                {governingLawNote(settings, language)}
              </p>
            </div>
          </div>
          </div>

          {/* Footer: Settings → Organization */}
          <div className="border-t border-gray-100 bg-gray-50/60 px-6 py-4">
            <DocumentFooter company={{ ...identityFromTenant(tenant), footerLabels: language !== 'en' ? { license: w.licenseNo, tax: String(packFor(language)?.document.taxNo ?? 'Tax No.') } : undefined }} />
          </div>
        </div>
      </div>
    </div>
  )
}