'use client'

import { usePaymentWords } from '@/app/payments/usePaymentWords'
import { loadDocumentLanguage } from '@/lib/customer-language/document-language'
import { createClient } from '@/app/supabase'
import { receiptNumberFor } from '@/lib/receipt-pdf-generator'
import { ownWords } from '@/lib/pdf/jspdf-font'
import { browserPdfFontFor } from '@/lib/pdf/jspdf-font-browser'
import { identityFromTenant, fetchLogoDataUrl } from '@/lib/company-identity'
import { DocumentLetterhead, DocumentFooter } from '@/components/documents/Letterhead'
import { useTenant } from '@/app/contexts/TenantContext'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { BackLink } from '@/components/nav/TripNav'
import { 
  Download, 
  Loader2, 
  Check, 
  MessageCircle,
  Calendar,
  CreditCard,
  User,
  FileText,
  Hash,
  Mail,
  Phone
} from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'

interface Payment {
  id: string
  itinerary_id: string | null
  itinerary_code: string
  client_name: string
  client_email?: string
  client_phone?: string
  payment_type: string
  amount: number
  currency: string
  payment_method: string
  payment_status: string
  transaction_reference: string
  payment_date: string
  notes: string
}

export default function ReceiptPage() {
  const { t, money, longDay, typeName, methodName, statusName } = usePaymentWords()
  const { tenant } = useTenant()
  const params = useParams()
  const [payment, setPayment] = useState<Payment | null>(null)
  const [loading, setLoading] = useState(true)
  const [downloading, setDownloading] = useState(false)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  useEffect(() => {
    if (params.id) {
      fetchPayment(params.id as string)
    }
  }, [params.id])

  const fetchPayment = async (id: string) => {
    try {
      const response = await fetch(`/api/payments/${id}`)
      const data = await response.json()
      
      if (data.success) {
        setPayment(data.data)
      }
    } catch (error) {
      console.error('Error fetching payment:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleDownloadPDF = async () => {
    if (!payment) return
    
    setDownloading(true)
    
    try {
      const { downloadReceiptPDF } = await import('@/lib/receipt-pdf-generator')
      const language = await loadDocumentLanguage(createClient(), tenant?.id, { itineraryId: payment.itinerary_id })
      downloadReceiptPDF({
        receiptNumber: receiptNumberFor(payment),
        invoiceNumber: payment.itinerary_code,
        referenceLabel: 'Itinerary',
        clientName: payment.client_name,
        clientEmail: payment.client_email || '',
        paymentDate: payment.payment_date || new Date().toISOString(),
        paymentMethod: payment.payment_method,
        amount: payment.amount,
        currency: payment.currency,
        transactionRef: payment.transaction_reference,
        notes: payment.notes
      }, {
        invoice_number: payment.itinerary_code,
        client_name: payment.client_name,
        total_amount: payment.amount,
        currency: payment.currency
      }, { ...identityFromTenant(tenant), logoDataUrl: await fetchLogoDataUrl(tenant?.logo_url) }, await browserPdfFontFor(payment, identityFromTenant(tenant), ownWords(language)), language)
    } catch (error) {
      console.error('Error downloading PDF:', error)
      showToast('error', t('Failed to download receipt'))
    } finally {
      setDownloading(false)
    }
  }

  const handleSendWhatsApp = async () => {
    if (!payment?.client_phone) {
      showToast('error', t('No phone number available for this client'))
      return
    }

    setSending(true)
    
    try {
      const response = await fetch('/api/whatsapp/send-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentId: payment.id })
      })

      const data = await response.json()

      if (data.success) {
        setSent(true)
        setTimeout(() => setSent(false), 3000)
      } else {
        showToast('error', t(data.error || 'Failed to send receipt'))
      }
    } catch (error) {
      console.error('Error sending receipt:', error)
      showToast('error', t('Failed to send receipt via WhatsApp'))
    } finally {
      setSending(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-gray-600">{t('Loading receipt...')}</p>
        </div>
      </div>
    )
  }

  if (!payment) {
    return (
      <div className="p-4 lg:p-6">
        <div className="max-w-3xl mx-auto text-center py-12">
          <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h1 className="text-2xl font-semibold text-gray-900 mb-3">{t('Payment Not Found')}</h1>
          <p className="text-sm text-gray-600 mb-4">{t("The receipt you're looking for doesn't exist.")}</p>
          <Link href="/payments?tab=receipts" className="text-sm text-primary-600 hover:text-primary-700">
            {t('← Back to Receipts')}
          </Link>
        </div>
      </div>
    )
  }

  const receiptNumber = receiptNumberFor(payment)
  // Every payment links here, pending, failed and refunded ones included. Only
  // a completed payment has been received; the rest get no receipt to send.
  const received = payment.payment_status === 'completed'

  return (
    <div className="p-4 lg:p-6 bg-gray-50 min-h-screen">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          {/* Browser-history "back" left the app from a shared link or a new tab:
              back goes to where it was opened from (?from=), else Receipts. */}
          <BackLink fallbackHref="/payments?tab=receipts" fallbackLabel={t('Receipts')} />
          
          <div className="flex items-center gap-2">
            {/* WhatsApp Button */}
            {received && payment.client_phone && (
              <button
                onClick={handleSendWhatsApp}
                disabled={sending}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  sent 
                    ? 'bg-primary-600 text-white' 
                    : 'bg-[#25D366] text-white hover:bg-[#20BD5A]'
                } disabled:opacity-50`}
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : sent ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <MessageCircle className="w-4 h-4" />
                )}
                {sending ? t('Sending...') : sent ? t('Sent!') : t('Send via WhatsApp')}
              </button>
            )}
            
            {/* Download Button */}
            {received && (
              <button
                onClick={handleDownloadPDF}
                disabled={downloading}
                className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors disabled:opacity-50"
              >
                {downloading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                {downloading ? t('Generating...') : t('Download PDF')}
              </button>
            )}
          </div>
        </div>

        {/* Receipt Card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          {/* Header: the agency's letterhead (Settings → Organization) */}
          <DocumentLetterhead company={identityFromTenant(tenant)} title={t('Payment Receipt')} number={receiptNumber} />

          {/* Status Badge */}
          {received ? (
            <div className="px-6 py-3 bg-green-50 border-b border-green-100 flex items-center justify-center gap-2">
              <Check className="w-4 h-4 text-green-600" />
              <span className="text-sm font-medium text-green-700">{t('Payment Completed Successfully')}</span>
            </div>
          ) : (
            <div className="px-6 py-3 bg-amber-50 border-b border-amber-100 text-center">
              <span className="text-sm font-medium text-amber-800">
                {payment.payment_status
                  ? t('Payment {status}', { status: statusName(payment.payment_status) })
                  : t('Payment not completed')}
              </span>
              <span className="text-sm text-amber-800">{' '}{t('— not received, so there is no receipt to issue.')}</span>
            </div>
          )}

          {/* Receipt Body */}
          <div className="p-6">
            {/* Client & Date Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">{t('Received From')}</p>
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
                    <User className="w-5 h-5 text-primary-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">{payment.client_name}</p>
                    {payment.client_email && (
                      <p className="text-sm text-gray-500 flex items-center gap-1 mt-0.5">
                        <Mail className="w-3 h-3" />
                        {payment.client_email}
                      </p>
                    )}
                    {payment.client_phone && (
                      <p className="text-sm text-gray-500 flex items-center gap-1 mt-0.5">
                        <Phone className="w-3 h-3" />
                        {payment.client_phone}
                      </p>
                    )}
                  </div>
                </div>
              </div>
              <div className="sm:text-right">
                <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">{t('Date & Reference')}</p>
                <p className="font-semibold text-gray-900">
                  {longDay(payment.payment_date || new Date().toISOString(), 'en-GB')}
                </p>
                {/* A payment need not have a trip: never link /itineraries/null. */}
                {payment.itinerary_id ? (
                  <Link
                    href={`/itineraries/${payment.itinerary_id}`}
                    className="text-sm text-primary-600 hover:text-primary-700 font-mono"
                  >
                    {payment.itinerary_code}
                  </Link>
                ) : payment.itinerary_code ? (
                  <p className="text-sm text-gray-600 font-mono">{payment.itinerary_code}</p>
                ) : null}
              </div>
            </div>

            {/* Payment Details */}
            <div className="bg-gray-50 rounded-lg p-4 mb-6">
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-3">{t('Payment Details')}</p>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-white border border-gray-200 flex items-center justify-center">
                    <CreditCard className="w-4 h-4 text-gray-500" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">{t('Payment Method')}</p>
                    <p className="text-sm font-medium text-gray-900">
                      {methodName(payment.payment_method)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-white border border-gray-200 flex items-center justify-center">
                    <FileText className="w-4 h-4 text-gray-500" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">{t('Payment Type')}</p>
                    <p className="text-sm font-medium text-gray-900">
                      {typeName(payment.payment_type)}
                    </p>
                  </div>
                </div>
                {payment.transaction_reference && (
                  <div className="flex items-center gap-3 col-span-2">
                    <div className="w-8 h-8 rounded-lg bg-white border border-gray-200 flex items-center justify-center">
                      <Hash className="w-4 h-4 text-gray-500" />
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">{t('Transaction Reference')}</p>
                      <p className="text-sm font-mono font-medium text-gray-900">
                        {payment.transaction_reference}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Amount */}
            <div className="bg-primary-600 text-white rounded-lg p-6 text-center mb-6">
              <p className="text-primary-200 text-xs uppercase tracking-wider mb-2">{received ? t('Amount Received') : t('Amount')}</p>
              <p className="text-4xl font-bold">
                {money(payment.amount, payment.currency)}
              </p>
            </div>

            {/* Notes */}
            {payment.notes && (
              <div className="mb-6">
                <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">{t('Notes')}</p>
                <p className="text-sm text-gray-700 bg-gray-50 rounded-lg p-3">{payment.notes}</p>
              </div>
            )}

            {/* Footer */}
            {received && (
              <div className="border-t border-gray-200 pt-6 text-center">
                <p className="text-lg font-semibold text-gray-900 mb-1">
                  {t('Thank you for your payment!')}
                </p>
                <p className="text-sm text-gray-600">
                  {t('This receipt confirms your payment has been received and processed.')}
                </p>
              </div>
            )}
          </div>

          {/* Footer: Settings → Organization */}
          <div className="border-t border-gray-100 bg-gray-50/60 px-6 py-4">
            <DocumentFooter company={identityFromTenant(tenant)} />
          </div>
        </div>
      </div>
    </div>
  )
}