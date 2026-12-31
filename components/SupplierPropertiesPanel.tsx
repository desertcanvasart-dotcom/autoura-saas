'use client'

// ============================================
// The Properties tab of the supplier view modal
// ============================================
// Lists and edits the assets a supplier operates: ships, hotels, trains.
// This is where a cruise line's fleet or a hotel group's hotels live — the
// rate forms pick from here instead of typing a name into the rate row.
//
// Two "types" meet here and are deliberately named apart: the property's
// KIND (ship / hotel / train — structural, follows the supplier's roles) and
// a hotel's ACCOMMODATION TYPE (resort / camp / dahabiya… — the agency's own
// vocabulary, Settings → Your vocabulary). The rate form inherits the latter.

import { useCallback, useEffect, useState } from 'react'

import { Loader2, Pencil, Plus, Ship, Building2, TrainFront, Trash2, X, MapPin } from 'lucide-react'
import PositionPicker, { type PickedPosition } from '@/components/maps/PositionPicker'
import { googleMapsLink } from '@/lib/maps/position'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import CitySelect from '@/components/CitySelect'
import { supplierRefusal } from '@/components/suppliers/supplier-words'
import { VocabSelect, VocabLabel } from '@/components/vocabulary'
import {
  PROPERTY_TYPES,
  PROPERTY_TYPE_LABELS,
  propertyTypesForRoles,
  type PropertyType,
  type SupplierProperty,
} from '@/lib/supplier-properties'

const TYPE_ICONS: Record<PropertyType, typeof Ship> = {
  ship: Ship,
  hotel: Building2,
  train: TrainFront,
}

interface Props {
  supplierId: string
  /** Every role the supplier fills — decides which property types it can own. */
  supplierRoles: string[] | null | undefined
}

type Draft = {
  id?: string
  property_type: PropertyType
  name: string
  city: string
  category: string
  accommodation_type: string
  contact_name: string
  contact_phone: string
  contact_email: string
  /** Where it is (migration 495); null = not on the map. */
  position: PickedPosition | null
}

const EMPTY = (type: PropertyType): Draft => ({
  property_type: type, name: '', city: '', category: '', accommodation_type: '',
  contact_name: '', contact_phone: '', contact_email: '', position: null,
})

export default function SupplierPropertiesPanel({ supplierId, supplierRoles }: Props) {
  const i18n = useI18n()
  const { t } = i18n

  const allowedTypes = propertyTypesForRoles(supplierRoles)
  // Roles decide the kinds on offer; a supplier with no matching role (older
  // data) may still add any kind.
  const kindChoices: PropertyType[] = allowedTypes.length ? allowedTypes : [...PROPERTY_TYPES]
  const [properties, setProperties] = useState<SupplierProperty[]>([])
  const [loading, setLoading] = useState(true)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [onlyMissing, setOnlyMissing] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/suppliers/${supplierId}/properties`)
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.success) setProperties(data.data || [])
      else setError(data.error || msg('Could not load properties'))
    } catch {
      setError(msg('Could not load properties'))
    } finally {
      setLoading(false)
    }
  }, [supplierId])

  useEffect(() => { void load() }, [load])

  const save = async () => {
    if (!draft || saving) return
    setSaving(true)
    setError(null)
    try {
      const url = draft.id
        ? `/api/suppliers/${supplierId}/properties/${draft.id}`
        : `/api/suppliers/${supplierId}/properties`
      const res = await fetch(url, {
        method: draft.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...draft,
          position: undefined,
          lat: draft.position?.lat ?? null,
          lng: draft.position?.lng ?? null,
          position_source: draft.position?.position_source ?? null,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        setError(data.error || msg('Could not save the property'))
        return
      }
      setDraft(null)
      await load()
    } finally {
      setSaving(false)
    }
  }

  const remove = async (p: SupplierProperty) => {
    setError(null)
    const res = await fetch(`/api/suppliers/${supplierId}/properties/${p.id}`, { method: 'DELETE' })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.success) {
      setError(data.error || msg('Could not delete the property'))
      return
    }
    await load()
  }

  if (loading) {
    return <div className="flex items-center justify-center py-8"><Loader2 className="w-6 h-6 text-primary-600 animate-spin" /></div>
  }

  return (
    <div className="space-y-4">
      {error && <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{supplierRefusal(i18n, error)}</div>}

      {properties.length === 0 && !draft && (
        <div className="text-center py-6 text-gray-500">
          <Ship className="w-10 h-10 text-gray-300 mx-auto mb-2" />
          <p className="text-sm">{t('No properties yet. Add the ships, hotels or trains this supplier operates.')}</p>
        </div>
      )}

      {properties.length > 0 && (
        <div className="flex items-center justify-end gap-2 text-xs text-gray-600">
          <span>{t('{missing} of {total} not on the map', { missing: properties.filter(p => p.lat == null).length, total: properties.length })}</span>
          <label className="inline-flex items-center gap-1">
            <input type="checkbox" checked={onlyMissing} onChange={e => setOnlyMissing(e.target.checked)} /> {t('Missing only')}
          </label>
        </div>
      )}

      {properties.length > 0 && (
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50">
              <th className="text-left px-3 py-2 text-xs font-semibold text-gray-600">{t('Name')}</th>
              <th className="text-left px-3 py-2 text-xs font-semibold text-gray-600">{t('Kind')}</th>
              <th className="text-left px-3 py-2 text-xs font-semibold text-gray-600">{t('City')}</th>
              <th className="text-left px-3 py-2 text-xs font-semibold text-gray-600">{t('Map')}</th>
              <th className="text-left px-3 py-2 text-xs font-semibold text-gray-600">{t('Contact')}</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {properties.filter(p => !onlyMissing || p.lat == null).map(p => {
              const Icon = TYPE_ICONS[p.property_type] ?? Ship
              return (
                <tr key={p.id} className={`border-t border-gray-100 ${p.is_active ? '' : 'opacity-50'}`}>
                  <td className="px-3 py-2 text-sm font-medium flex items-center gap-2">
                    <Icon className="w-4 h-4 text-gray-400" /> {p.name}
                    {p.category && <span className="px-1.5 py-0.5 bg-gray-100 rounded text-xs text-gray-600"><VocabLabel kind="tier" value={p.category} /></span>}
                  </td>
                  <td className="px-3 py-2 text-sm text-gray-600">
                    {t(PROPERTY_TYPE_LABELS[p.property_type] ?? p.property_type)}
                    {p.property_type === 'hotel' && p.accommodation_type && (
                      <span className="text-xs text-gray-400 block"><VocabLabel kind="hotel_property_type" value={p.accommodation_type} /></span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-sm text-gray-600">{p.city || '—'}</td>
                  <td className="px-3 py-2 text-sm">
                    {p.lat != null && p.lng != null
                      ? <a href={googleMapsLink({ lat: p.lat, lng: p.lng })} target="_blank" rel="noopener noreferrer" title={t('On the map: check it')} className="inline-flex text-emerald-600"><MapPin className="w-4 h-4" /></a>
                      : <span className="text-xs text-amber-700" title={t('Not on the map yet')}>{t('Missing')}</span>}
                  </td>
                  <td className="px-3 py-2 text-sm text-gray-600">
                    {p.contact_name || '—'}
                    {p.contact_phone && <span className="text-xs text-gray-400 block">{p.contact_phone}</span>}
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    <button type="button" onClick={() => setDraft({
                      id: p.id, property_type: p.property_type, name: p.name,
                      city: p.city || '', category: p.category || '', accommodation_type: p.accommodation_type || '',
                      contact_name: p.contact_name || '', contact_phone: p.contact_phone || '', contact_email: p.contact_email || '',
                      position: p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng, position_source: (p.position_source as PickedPosition['position_source']) || 'pin' } : null,
                    })} className="p-1.5 text-gray-400 hover:text-primary-600" title={t('Edit')}>
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button type="button" onClick={() => void remove(p)} className="p-1.5 text-gray-400 hover:text-red-600" title={t('Delete')}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {draft ? (
        <div className="border border-gray-200 rounded-lg p-4 space-y-3 bg-gray-50">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-gray-900">{draft.id ? t('Edit property') : t('Add property')}</h4>
            <button type="button" onClick={() => setDraft(null)} className="p-1 text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {/* The property's KIND. A supplier with one role has one possible
                answer, so the field is not shown; it is fixed once saved. */}
            {kindChoices.length > 1 && (
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">{t('Kind')}</label>
                <select
                  value={draft.property_type}
                  onChange={e => setDraft({ ...draft, property_type: e.target.value as PropertyType, accommodation_type: '' })}
                  disabled={!!draft.id}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                >
                  {kindChoices.map(pt => (
                    <option key={pt} value={pt}>{t(PROPERTY_TYPE_LABELS[pt])}</option>
                  ))}
                </select>
              </div>
            )}
            <div className={kindChoices.length > 1 ? '' : 'col-span-2'}>
              <label className="block text-xs font-medium text-gray-600 mb-1">{t('Name *')}</label>
              <input value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg" />
            </div>
            {draft.property_type === 'hotel' && (
              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-600 mb-1">{t('Accommodation type')}</label>
                {/* The agency's words (Settings → Your vocabulary → Accommodation
                    types). Hotel rates picked from this property inherit it. */}
                <VocabSelect kind="hotel_property_type" value={draft.accommodation_type} onChange={accommodation_type => setDraft({ ...draft, accommodation_type })} placeholder={t('Not classified')} />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">{t('City')}</label>
              <CitySelect value={draft.city} onChange={city => setDraft({ ...draft, city })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">{t('Category')}</label>
              {/* The property's tier, in the agency's words (Settings → Your vocabulary). */}
              <VocabSelect kind="tier" value={draft.category} onChange={category => setDraft({ ...draft, category })} placeholder={t('Select Category...')} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">{t('Contact name')}</label>
              <input value={draft.contact_name} onChange={e => setDraft({ ...draft, contact_name: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">{t('Contact phone')}</label>
              <input value={draft.contact_phone} onChange={e => setDraft({ ...draft, contact_phone: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">{t('Contact email')}</label>
              <input type="email" value={draft.contact_email} onChange={e => setDraft({ ...draft, contact_email: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">{t('Where it is')}</label>
              <PositionPicker value={draft.position} onChange={position => setDraft({ ...draft, position })} name={draft.name} city={draft.city} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDraft(null)} className="px-3 py-1.5 text-sm text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50">{t('Cancel')}</button>
            <button type="button" onClick={() => void save()} disabled={saving || !draft.name.trim()} className="px-3 py-1.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50 flex items-center gap-2">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {t('Save')}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setDraft(EMPTY(allowedTypes[0] ?? 'ship'))}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-primary-600 border border-primary-200 rounded-lg hover:bg-primary-50"
        >
          <Plus className="w-4 h-4" /> {t('Add property')}
        </button>
      )}
    </div>
  )
}
