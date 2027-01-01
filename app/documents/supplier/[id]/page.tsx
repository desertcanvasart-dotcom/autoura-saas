'use client'

import { useDocumentWords } from '@/components/documents/useDocumentWords'
import { msg } from '@/lib/i18n/core'
import { browserPdfFontFor } from '@/lib/pdf/jspdf-font-browser'
import { previewBeforeSend } from '@/lib/email/show-preview'
import { identityFromTenant, fetchLogoDataUrl } from '@/lib/company-identity'
import { SupplierDocumentPreview, DOCUMENT_TITLES, type SupplierDocument } from '@/components/documents/SupplierDocumentPreview'
import { useTenant } from '@/app/contexts/TenantContext'
import { useVocabulary } from '@/components/vocabulary'
import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { Download, Send, Mail, MessageSquare, Printer, CheckCircle, Pencil, AlertTriangle } from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import { BackLink, TripBreadcrumb } from '@/components/nav/TripNav'
import { withReturnTo, safeReturnPath, FROM_PARAM } from '@/lib/nav/return-to'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { refreshDrafts, priceChangeFor, type PriceChange } from '@/lib/documents/refresh-drafts'

export default function SupplierDocumentViewPage() {
  const { t, language, date, sum } = useDocumentWords()
  const { tenant } = useTenant()
  // Guide lines store the language KEY (346); the PDF prints the agency's word.
  // Every array on the document (services, selected_guides, …) is walked.
  const { labelFor: guideLanguageLabel } = useVocabulary('guide_language')
  const withLanguageLabels = <T extends object>(doc: T): T => {
    const out: Record<string, unknown> = { ...(doc as Record<string, unknown>) }
    for (const [k, v] of Object.entries(out)) {
      if (!Array.isArray(v)) continue
      out[k] = v.map(item => (item && typeof item === 'object' && typeof (item as { guide_language?: unknown }).guide_language === 'string'
        ? { ...item, guide_language: guideLanguageLabel((item as { guide_language: string }).guide_language) }
        : item))
    }
    return out as T
  }
  const params = useParams()
  const router = useRouter()
  const [document, setDocument] = useState<SupplierDocument | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)
  // Edited or sent, and the booking has another price for it now.
  const [priceChange, setPriceChange] = useState<PriceChange | null>(null)
  const dialog = useConfirmDialog()
  // ?from= (the list or trip this was opened from), passed on to Edit.
  const [returnTo, setReturnTo] = useState<string | null>(null)
  useEffect(() => {
    setReturnTo(safeReturnPath(new URLSearchParams(window.location.search).get(FROM_PARAM)))
  }, [])

  useEffect(() => {
    if (params.id) {
      fetchDocument()
    }
  }, [params.id])

  const fetchDocument = async () => {
    try {
      const read = async () => (await fetch(`/api/supplier-documents/${params.id}`)).json()
      let result = await read()
      // A draft Generate made and nobody edited: brought in step with its
      // trip first (lib/documents/refresh-drafts), so it never shows old figures.
      const d = result?.data as { status?: string; sync_key?: string | null; itinerary_id?: string | null } | undefined
      if (result.success && d?.status === 'draft' && d.sync_key && d.itinerary_id) {
        const done = await refreshDrafts(d.itinerary_id)
        if (done.updated > 0) result = await read()
      }

      if (result.success) {
        setDocument(result.data)
        const now = result.data as { id: string; status?: string; sync_key?: string | null; itinerary_id?: string | null }
        // Not an untouched draft (those follow the trip): say if its price is old.
        if (now.sync_key && now.itinerary_id && now.status !== 'cancelled') {
          priceChangeFor(now.itinerary_id, now.id).then(setPriceChange)
        } else {
          setPriceChange(null)
        }
      } else {
        setError(msg('Document not found'))
      }
    } catch (err) {
      setError(msg('Error loading document'))
    } finally {
      setLoading(false)
    }
  }

  // The letterhead the PDF prints: Settings → Organization, logo included.
  const buildPdf = async (doc: SupplierDocument) => {
    const { generateSupplierDocumentPDF } = await import('@/lib/supplier-document-pdf')
    const company = { ...identityFromTenant(tenant), logoDataUrl: await fetchLogoDataUrl(tenant?.logo_url) }
    const labelled = { ...withLanguageLabels(doc), company }
    return generateSupplierDocumentPDF(labelled, await browserPdfFontFor(labelled))
  }

  const handleDownload = async () => {
    if (!document) return

    const pdf = await buildPdf(document)
    const filename = `${document.document_number}_${document.supplier_name.replace(/\s+/g, '_')}.pdf`
    pdf.save(filename)
  }

  const handlePrint = async () => {
    if (!document) return

    const pdf = await buildPdf(document)
    const pdfBlob = pdf.output('blob')
    const pdfUrl = URL.createObjectURL(pdfBlob)
    
    const printWindow = window.open(pdfUrl, '_blank')
    if (printWindow) {
      printWindow.onload = () => {
        printWindow.print()
      }
    }
  }

  // Marks the voucher sent (the route stamps sent_at). It used to send a
  // sent_via column the table does not have, so the update always failed and
  // nothing checked: no voucher ever reached "sent".
  const markSent = async (documentId: string): Promise<boolean> => {
    try {
      const res = await fetch(`/api/supplier-documents/${documentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'sent' })
      })
      if (!res.ok) showToast('error', t('Sent, but the voucher could not be marked as sent'))
      return res.ok
    } catch {
      showToast('error', t('Sent, but the voucher could not be marked as sent'))
      return false
    }
  }

  const handleSendEmail = async () => {
    if (!document || !document.supplier_contact_email) {
      showToast('error', t('Supplier email not available'))
      return
    }
    
    setActionLoading('email')
    try {
      const which = { documentId: document.id, documentType: DOCUMENT_TITLES[document.document_type] }
      if (!(await previewBeforeSend('/api/send-supplier-document', which))) return
      const pdf = await buildPdf(document)
      const pdfBase64 = pdf.output('datauristring').split(',')[1]
      
      const response = await fetch('/api/send-supplier-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // The route reads the recipient, number and names from the voucher,
        // and marks it sent once the email has gone.
        body: JSON.stringify({
          ...which,
          pdfBase64
        })
      })
      
      if (response.ok) {
        setActionSuccess(msg('Email sent successfully!'))
        fetchDocument()
        setTimeout(() => setActionSuccess(null), 5000)
      } else {
        // The route says why ("Gmail not connected…", no supplier email);
        // this replaced it with a bare "Failed to send email".
        const body = await response.json().catch(() => null)
        showToast('error', t(body?.error || 'Failed to send email'))
      }
    } catch (error) {
      console.error('Error sending email:', error)
      showToast('error', error instanceof Error ? t(error.message) : t('Failed to send email'))
    } finally {
      setActionLoading(null)
    }
  }

  // wa.me opens a chat with the text filled in; nothing is attached and this
  // page cannot see whether it was sent. It used to mark the voucher sent the
  // moment the chat opened. Now it asks.
  const handleSendWhatsApp = async () => {
    if (!document || !document.supplier_contact_phone) {
      showToast('error', t('Supplier phone not available'))
      return
    }
    
    const phone = document.supplier_contact_phone.replace(/\D/g, '')
    const message = encodeURIComponent(
      `Dear ${document.supplier_contact_name || document.supplier_name},\n\n` +
      `${DOCUMENT_TITLES[document.document_type]} #${document.document_number}\n\n` +
      `Guest: ${document.client_name}\n` +
      `Date: ${document.check_in || document.service_date || 'As specified'}\n\n` +
      `Please confirm receipt.\n\n` +
      `Best regards,\n${tenant?.company_name || ''}`
    )
    
    window.open(`https://wa.me/${phone}?text=${message}`, '_blank')

    const sent = await dialog.confirm({
      title: 'WhatsApp',
      message: t('Did you send the voucher on WhatsApp? It will be marked as sent.'),
      confirmText: t('Yes, mark sent'),
      cancelText: t('Not yet'),
    })
    if (sent && (await markSent(document.id))) fetchDocument()
  }

  const handleMarkConfirmed = async () => {
    if (!document) return
    
    setActionLoading('confirm')
    try {
      const res = await fetch(`/api/supplier-documents/${document.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'confirmed' })
      })
      if (!res.ok) {
        showToast('error', t('Failed to update status'))
        return
      }

      setActionSuccess(msg('Marked as confirmed!'))
      fetchDocument()
      setTimeout(() => setActionSuccess(null), 5000)
    } catch (error) {
      showToast('error', t('Failed to update status'))
    } finally {
      setActionLoading(null)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-3 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-gray-500">{t('Loading document...')}</p>
        </div>
      </div>
    )
  }

  if (error || !document) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
          <p className="text-sm text-red-600 mb-4">{error && t(error)}</p>
          <Link href="/documents/supplier" className="text-primary-600 hover:text-primary-700 text-sm font-medium">
            {t('← Back to Documents')}
          </Link>
        </div>
      </div>
    )
  }

  const shortDate = (value: string) => (language === 'en' ? new Date(value).toLocaleDateString() : date(value))

  const tripRef = document.itinerary
    ? { id: document.itinerary.id, code: document.itinerary.itinerary_code, name: document.itinerary.trip_name }
    : null

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="container mx-auto px-4 py-4">
          <TripBreadcrumb itineraryId={document.itinerary?.id} trip={tripRef} current={document.document_number} />
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <BackLink fallbackHref="/documents/supplier" fallbackLabel={t('Documents')} trip={tripRef} />
              <div>
                <h1 className="text-2xl font-semibold text-gray-900">{document.document_number}</h1>
                <p className="text-sm text-gray-500">{DOCUMENT_TITLES[document.document_type] && t(DOCUMENT_TITLES[document.document_type])} • {document.supplier_name}</p>
                {(document.sent_at || document.confirmed_at) && (
                  <p className="text-xs text-gray-500">
                    {document.sent_at && t('Sent {date}', { date: shortDate(document.sent_at) })}
                    {document.sent_at && document.confirmed_at && ' · '}
                    {document.confirmed_at && t('Confirmed {date}', { date: shortDate(document.confirmed_at) })}
                  </p>
                )}
              </div>
            </div>
            
            <div className="flex items-center gap-2 flex-wrap">
              {document.status !== 'cancelled' && (
                <Link
                  // Edit returns here, keeping where this page was opened from.
                  href={withReturnTo(`/documents/supplier/${document.id}/edit`, returnTo)}
                  className="px-3 py-1.5 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 text-sm font-medium flex items-center gap-1.5"
                >
                  <Pencil className="w-4 h-4" />
                  {t('Edit')}
                </Link>
              )}
              <button
                onClick={handleDownload}
                className="px-3 py-1.5 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm font-medium flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                {t('Download PDF')}
              </button>
              <button
                onClick={handlePrint}
                className="px-3 py-1.5 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 text-sm font-medium flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                {t('Print')}
              </button>
              {document.supplier_contact_email && (
                <button
                  onClick={handleSendEmail}
                  disabled={actionLoading === 'email'}
                  className="px-3 py-1.5 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm font-medium flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Mail className="w-4 h-4" />
                  {actionLoading === 'email' ? t('Sending...') : t('Email')}
                </button>
              )}
              {document.supplier_contact_phone && (
                <button
                  onClick={handleSendWhatsApp}
                  className="px-3 py-1.5 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm font-medium flex items-center gap-1.5"
                >
                  <MessageSquare className="w-4 h-4" />
                  WhatsApp
                </button>
              )}
              {document.status === 'sent' && (
                <button
                  onClick={handleMarkConfirmed}
                  disabled={actionLoading === 'confirm'}
                  className="px-3 py-1.5 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm font-medium flex items-center gap-1.5 disabled:opacity-50"
                >
                  <CheckCircle className="w-4 h-4" />
                  {t('Mark Confirmed')}
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Success Message */}
      {actionSuccess && (
        <div className="container mx-auto px-4 pt-4">
          <div className="bg-green-50 border border-green-200 p-3 rounded-md">
            <p className="text-sm text-green-700 font-medium">{t(actionSuccess)}</p>
          </div>
        </div>
      )}

      <div className="container mx-auto px-4 py-6">
        <div className="max-w-3xl mx-auto">
          {priceChange && (
            <div role="status" className="mb-4 bg-amber-50 border border-amber-200 rounded-lg p-3 flex gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-amber-900">
                {t('This document says {was}; the trip and its booking now say {now}.', { was: sum(priceChange.was), now: sum(priceChange.now) })}{' '}
                <span className="text-amber-800">{t('It was edited or sent, so it is not changed by itself: edit the amount, then send it again if the supplier already has it.')}</span>
              </p>
            </div>
          )}
          {/* What the supplier receives, in English like its PDF. */}
          <SupplierDocumentPreview document={document} tenant={tenant} />

          {/* Itinerary Link */}
          {document.itinerary && (
            <div className="mt-4 p-4 bg-white rounded-lg border border-gray-200">
              <p className="text-xs text-gray-500 mb-1">{t('LINKED ITINERARY')}</p>
              <Link
                href={`/itineraries/${document.itinerary.id}`}
                className="text-primary-600 hover:text-primary-700 font-medium"
              >
                {document.itinerary.itinerary_code} - {document.itinerary.trip_name}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}