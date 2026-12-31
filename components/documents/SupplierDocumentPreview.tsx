'use client'

// The voucher as the supplier receives it, laid out like its PDF. In English
// whatever language the screen is in, like the PDF (lib/supplier-document-pdf).

import { identityFromTenant } from '@/lib/company-identity'
import { DocumentLetterhead, DocumentFooter, brandColor } from '@/components/documents/Letterhead'
import { formatDateOnly, daysBetween } from '@/lib/date-utils'
import { VOUCHER_VEHICLE_TYPES } from '@/lib/documents/vehicle-types'
import { msg } from '@/lib/i18n/core'

export interface SupplierDocument {
  id: string
  document_type: string
  document_number: string
  supplier_name: string
  supplier_contact_name?: string
  supplier_contact_email?: string
  supplier_contact_phone?: string
  supplier_address?: string
  client_name: string
  client_nationality?: string
  num_adults: number
  num_children: number
  city?: string
  service_date?: string
  check_in?: string
  check_out?: string
  pickup_time?: string
  pickup_location?: string
  dropoff_location?: string
  vehicle_type?: string
  driver_name?: string
  services: any[]
  currency: string
  total_cost: number
  payment_terms?: string
  special_requests?: string
  internal_notes?: string
  status: string
  sent_at?: string | null
  confirmed_at?: string | null
  created_at: string
  itinerary?: {
    id: string
    itinerary_code: string
    trip_name: string
  }
}

const LABEL = 'text-xs font-semibold uppercase tracking-[0.12em]'

const PAYMENT_TERMS: Record<string, string> = {
  prepaid: 'Prepaid',
  credit: 'Credit terms',
  on_service: 'Pay on service date',
  commission: 'Commission based',
  pay_direct: 'Pay direct',
}

/** What each kind of document is called. */
export const DOCUMENT_TITLES: Record<string, string> = {
  hotel_voucher: msg('Hotel Voucher'),
  service_order: msg('Service Order'),
  transport_voucher: msg('Transport Voucher'),
  activity_voucher: msg('Activity Voucher'),
  guide_assignment: msg('Guide Assignment'),
  cruise_voucher: msg('Cruise Voucher')
}

export function SupplierDocumentPreview({ document, tenant }: {
  document: SupplierDocument
  tenant: Parameters<typeof identityFromTenant>[0]
}) {
  const company = identityFromTenant(tenant)
  const accent = brandColor(company)
  const totalPax = document.num_adults + (document.num_children || 0)
  const longDate = (d?: string) => d ? formatDateOnly(d, 'en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : '—'
  const isStay = document.document_type === 'hotel_voucher' || document.document_type === 'cruise_voucher' || !!document.check_in
  const nights = document.check_in && document.check_out ? daysBetween(document.check_in, document.check_out) : 0
  const dateCells: { label: string; value: string }[] = isStay
    ? [
        { label: 'Check-in', value: longDate(document.check_in) },
        { label: 'Check-out', value: longDate(document.check_out) },
        { label: 'Duration', value: `${nights} night${nights !== 1 ? 's' : ''}` },
      ]
    : [
        { label: 'Service date', value: longDate(document.service_date) },
        ...(document.pickup_time ? [{ label: 'Pickup time', value: document.pickup_time }] : []),
        ...(document.pickup_location ? [{ label: 'From', value: document.pickup_location }] : []),
        ...(document.dropoff_location ? [{ label: 'To', value: document.dropoff_location }] : []),
        ...(document.vehicle_type ? [{ label: 'Vehicle', value: VOUCHER_VEHICLE_TYPES[document.vehicle_type] || document.vehicle_type }] : []),
        ...(document.driver_name ? [{ label: 'Driver', value: document.driver_name }] : []),
      ]
  const paymentTerms = document.payment_terms
    ? (PAYMENT_TERMS[document.payment_terms] || document.payment_terms.replace(/_/g, ' '))
    : 'As agreed'

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <DocumentLetterhead
        company={company}
        title={DOCUMENT_TITLES[document.document_type] || 'Service Document'}
        number={document.document_number}
        date={new Date(document.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
        status={document.status}
      />

      <div className="px-8 pb-8 space-y-6">
        {/* Supplier and guest */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-lg border border-gray-200 p-4">
            <p className={LABEL} style={{ color: accent }}>Supplier</p>
            <p className="text-base font-semibold text-gray-900 mt-1">{document.supplier_name}</p>
            {document.supplier_contact_name && <p className="text-sm text-gray-600">Attn: {document.supplier_contact_name}</p>}
            {document.supplier_address && <p className="text-sm text-gray-600">{document.supplier_address}</p>}
            {(document.supplier_contact_phone || document.supplier_contact_email) && (
              <div className="mt-2 space-y-0.5 text-xs text-gray-500">
                {document.supplier_contact_phone && <p>Tel: {document.supplier_contact_phone}</p>}
                {document.supplier_contact_email && <p>Email: {document.supplier_contact_email}</p>}
              </div>
            )}
          </div>
          <div className="rounded-lg p-4 flex justify-between gap-4" style={{ backgroundColor: `${accent}10`, border: `1px solid ${accent}40` }}>
            <div className="min-w-0">
              <p className={LABEL} style={{ color: accent }}>Guest</p>
              <p className="text-base font-semibold text-gray-900 mt-1">{document.client_name}</p>
              {document.client_nationality && <p className="text-sm text-gray-600">Nationality: {document.client_nationality}</p>}
              {document.city && <p className="text-sm text-gray-600">{document.city}</p>}
            </div>
            <div className="text-right flex-shrink-0">
              <p className="text-3xl font-bold leading-none" style={{ color: accent }}>{totalPax}</p>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mt-1">Pax</p>
              <p className="text-xs text-gray-600 mt-1">
                {document.num_adults} adult{document.num_adults !== 1 ? 's' : ''}
                {document.num_children > 0 && `, ${document.num_children} child${document.num_children !== 1 ? 'ren' : ''}`}
              </p>
            </div>
          </div>
        </div>

        {/* When (and where, for transport) */}
        <div className={`grid gap-4 ${dateCells.length >= 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'}`}>
          {dateCells.map(cell => (
            <div key={cell.label} className="rounded-lg border border-gray-200 px-4 py-3">
              <p className={LABEL} style={{ color: accent }}>{cell.label}</p>
              <p className="text-sm font-semibold text-gray-900 mt-1">{cell.value}</p>
            </div>
          ))}
        </div>

        {/* Services */}
        {document.services && document.services.length > 0 && (
          <div>
            <p className={`${LABEL} mb-2`} style={{ color: accent }}>Services included</p>
            <div className="rounded-lg border border-gray-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-gray-500" style={{ backgroundColor: `${accent}10` }}>
                    <th className="px-4 py-2 font-semibold w-24">Date</th>
                    <th className="px-4 py-2 font-semibold">Service</th>
                    <th className="px-4 py-2 font-semibold hidden sm:table-cell">City</th>
                    <th className="px-4 py-2 font-semibold text-right w-16">Qty</th>
                  </tr>
                </thead>
                <tbody>
                  {document.services.map((service, idx) => (
                    <tr key={idx} className="border-t border-gray-100">
                      <td className="px-4 py-2.5 text-gray-600 whitespace-nowrap">
                        {service.date ? formatDateOnly(service.date, 'en-US', { month: 'short', day: 'numeric' }) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-gray-900 font-medium">
                        {service.service_name || service.service_type || 'Service'}
                        {service.notes && <span className="block text-xs font-normal text-gray-500">{service.notes}</span>}
                      </td>
                      <td className="px-4 py-2.5 text-gray-600 hidden sm:table-cell">{service.city || '—'}</td>
                      <td className="px-4 py-2.5 text-gray-900 text-right">×{service.quantity || 1}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Special requests */}
        {document.special_requests && (
          <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3">
            <p className={`${LABEL} text-amber-700`}>Special requests</p>
            <p className="text-sm text-gray-800 mt-1 whitespace-pre-line">{document.special_requests}</p>
          </div>
        )}

        {/* Payment and total */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-2">
          <div>
            <p className={LABEL} style={{ color: accent }}>Payment terms</p>
            <p className="text-sm font-medium text-gray-900 mt-1">{paymentTerms}</p>
          </div>
          <div className="sm:text-right rounded-lg px-5 py-3" style={{ backgroundColor: `${accent}10` }}>
            <p className={LABEL} style={{ color: accent }}>Total</p>
            <p className="text-2xl font-bold text-gray-900 mt-0.5">
              {document.currency} {Number(document.total_cost || 0).toFixed(2)}
            </p>
          </div>
        </div>

        {/* Signatures */}
        <div className="grid grid-cols-2 gap-10 pt-8">
          <div>
            <div className="border-t border-gray-300" />
            <p className="text-xs text-gray-500 mt-1.5">{company.name ? `Authorized by ${company.name}` : 'Authorized signature'}</p>
          </div>
          <div>
            <div className="border-t border-gray-300" />
            <p className="text-xs text-gray-500 mt-1.5">Supplier confirmation &amp; stamp</p>
          </div>
        </div>
      </div>

      {/* Footer: Settings → Organization */}
      <div className="border-t border-gray-100 bg-gray-50/60 px-8 py-4">
        <DocumentFooter company={company} />
      </div>
    </div>
  )
}
