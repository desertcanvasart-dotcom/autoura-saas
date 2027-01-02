'use client'
import { loadDocumentLanguage } from '@/lib/customer-language/document-language'
import { createClient } from '@/app/supabase'
import { fetchItineraryClientTotal } from '@/lib/invoices/fetch-itinerary-client-total'

import { receiptNumberFor } from '@/lib/receipt-pdf-generator'
import { browserPdfFontFor } from '@/lib/pdf/jspdf-font-browser'
import { identityFromTenant, fetchLogoDataUrl } from '@/lib/company-identity'
import { todayLocal } from '@/lib/today'
import { useTenant } from '@/app/contexts/TenantContext'
import { useState, useEffect, use, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { 
  FileText, 
  Send, 
  Download, 
  Plus,
  X,
  Trash2,
  Building,
  Mail,
  Calendar,
  CreditCard,
  CheckCircle,
  Clock,
  AlertCircle,
  Bell,
  XCircle,
  Wallet,
  Receipt,
  ArrowRight,
  Link as LinkIcon,
  MessageCircle,
  Tag
} from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import { msg } from '@/lib/i18n/core'
import { useInvoiceWords } from '@/app/invoices/useInvoiceWords'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { getCurrencySymbol } from '@/lib/currency'
import { tripCostBreakdown } from '@/lib/invoices/trip-cost-breakdown'
import { BackLink, TripBreadcrumb } from '@/components/nav/TripNav'
import { useRole } from '@/hooks/useRole'
import { canDiscount, previewDiscount, type DiscountUnit } from '@/lib/invoices/discount'
import TripPriceNotice from '@/components/invoices/TripPriceNotice'

interface Invoice {
  id: string
  invoice_number: string
  invoice_type: 'standard' | 'deposit' | 'final'
  deposit_percent: number
  parent_invoice_id: string | null
  client_id: string
  itinerary_id: string | null
  client_name: string
  client_email: string
  line_items: LineItem[]
  subtotal: number
  tax_rate: number
  tax_amount: number
  discount_amount: number
  total_amount: number
  currency: string
  amount_paid: number
  balance_due: number
  status: string
  issue_date: string
  due_date: string
  notes: string | null
  payment_terms: string | null
  payment_instructions: string | null
  created_at: string
  sent_at: string | null
  paid_at: string | null
}

interface LineItem {
  description: string
  quantity: number
  unit_price: number
  amount: number
}

interface Payment {
  id: string
  invoice_id: string
  amount: number
  currency: string
  payment_method: string
  payment_date: string
  transaction_reference: string | null
  notes: string | null
  created_at: string
}

interface ReminderHistory {
  id: string
  invoice_id: string
  sent_at: string
  reminder_type: string
  recipient_email: string
  subject: string
  status: string
  error_message: string | null
}

interface PaymentFormData {
  amount: number
  currency: string
  payment_method: string
  payment_date: string
  transaction_reference: string
  notes: string
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  draft: { label: msg('Draft'), color: 'text-gray-600', bg: 'bg-gray-100', icon: FileText },
  sent: { label: msg('Sent'), color: 'text-blue-700', bg: 'bg-blue-100', icon: Send },
  viewed: { label: msg('Viewed'), color: 'text-primary-700', bg: 'bg-primary-100', icon: FileText },
  // The stored word; with no entry a part-paid invoice showed as Draft, and
  // a deposit linked to one crashed this page.
  partially_paid: { label: msg('Part paid'), color: 'text-amber-700', bg: 'bg-amber-100', icon: Clock },
  partial: { label: msg('Part paid'), color: 'text-amber-700', bg: 'bg-amber-100', icon: Clock },
  paid: { label: msg('Paid'), color: 'text-green-700', bg: 'bg-green-100', icon: CheckCircle },
  overdue: { label: msg('Overdue'), color: 'text-red-700', bg: 'bg-red-100', icon: AlertCircle },
  cancelled: { label: msg('Cancelled'), color: 'text-gray-500', bg: 'bg-gray-100', icon: X }
}

const TYPE_CONFIG: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  standard: { label: msg('Standard'), color: 'text-gray-600', bg: 'bg-gray-50', icon: FileText },
  deposit: { label: msg('Deposit'), color: 'text-amber-700', bg: 'bg-amber-50', icon: Wallet },
  final: { label: msg('Final'), color: 'text-primary-700', bg: 'bg-primary-50', icon: Receipt }
}

const PAYMENT_METHODS = [
  { value: 'bank_transfer', label: msg('Bank Transfer') },
  { value: 'credit_card', label: msg('Credit Card') },
  { value: 'cash', label: msg('Cash') },
  { value: 'paypal', label: 'PayPal' },
  { value: 'stripe', label: 'Stripe' },
  { value: 'tab', label: 'Tab' },
  { value: 'other', label: msg('Other') },
]

const REMINDER_TYPE_LABELS: Record<string, string> = {
  before_due_7: msg('7 days before'),
  before_due_3: msg('3 days before'),
  on_due: msg('On due date'),
  overdue_7: msg('7 days overdue'),
  overdue_14: msg('14 days overdue'),
  overdue_30: msg('30+ days overdue'),
  manual: msg('Manual')
}
export default function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { t, money, day, plainDay, method, written, moment, language } = useInvoiceWords()
  const { tenant } = useTenant()
  const resolvedParams = use(params)
  const router = useRouter()
  const dialog = useConfirmDialog()
  // Deleting an invoice is for managers and admins (the API's 'manage' gate).
  const { isAdmin, isManager, isViewer } = useRole()
  const canDelete = isAdmin || isManager
  // A discount on the invoice as it stands (lib/invoices/discount): typed as
  // an amount or a percentage of the subtotal, saved as an amount.
  const [discountOpen, setDiscountOpen] = useState(false)
  const [discountValue, setDiscountValue] = useState('')
  const [discountUnit, setDiscountUnit] = useState<DiscountUnit>('amount')
  const [savingDiscount, setSavingDiscount] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const [linkedInvoice, setLinkedInvoice] = useState<Invoice | null>(null)
  const [childInvoice, setChildInvoice] = useState<Invoice | null>(null)
  const [payments, setPayments] = useState<Payment[]>([])
  const [reminders, setReminders] = useState<ReminderHistory[]>([])
  const [loading, setLoading] = useState(true)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [savingPayment, setSavingPayment] = useState(false)
  const [generatingPDF, setGeneratingPDF] = useState(false)
  const [creatingFinalInvoice, setCreatingFinalInvoice] = useState(false)
  const [sendingWhatsApp, setSendingWhatsApp] = useState(false)
  const [paymentForm, setPaymentForm] = useState<PaymentFormData>({
    amount: 0,
    currency: 'EUR',
    payment_method: 'bank_transfer',
    payment_date: todayLocal(),
    transaction_reference: '',
    notes: ''
  })

  useEffect(() => {
    fetchInvoice()
    fetchPayments()
    fetchReminders()
  }, [resolvedParams.id])

  const fetchInvoice = async () => {
    try {
      const response = await fetch(`/api/invoices/${resolvedParams.id}`)
      if (response.ok) {
        const data = await response.json()
        setInvoice(data)
        setPaymentForm(prev => ({
          ...prev,
          amount: Number(data.balance_due),
          currency: data.currency
        }))

        if (data.parent_invoice_id) {
          const parentResponse = await fetch(`/api/invoices/${data.parent_invoice_id}`)
          if (parentResponse.ok) {
            const parentData = await parentResponse.json()
            setLinkedInvoice(parentData)
          }
        }

        if (data.invoice_type === 'deposit') {
          // By the deposit itself: a deposit with no trip asked for
          // itineraryId=null, found no final, and offered to create another.
          const allInvoicesResponse = await fetch(`/api/invoices?parentInvoiceId=${data.id}`)
          if (allInvoicesResponse.ok) {
            const allInvoices = await allInvoicesResponse.json()
            const finalInvoice = allInvoices.find((inv: Invoice) => 
              inv.parent_invoice_id === data.id && inv.invoice_type === 'final'
            )
            if (finalInvoice) {
              setChildInvoice(finalInvoice)
            }
          }
        }
      }
    } catch (error) {
      console.error('Error fetching invoice:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchPayments = async () => {
    try {
      const response = await fetch(`/api/invoices/${resolvedParams.id}/payments`)
      if (response.ok) {
        const data = await response.json()
        setPayments(data)
      }
    } catch (error) {
      console.error('Error fetching payments:', error)
    }
  }

  const fetchReminders = async () => {
    try {
      const response = await fetch(`/api/invoices/${resolvedParams.id}/reminder`)
      if (response.ok) {
        const data = await response.json()
        setReminders(data.reminders || [])
      }
    } catch (error) {
      console.error('Error fetching reminders:', error)
    }
  }

  // One key per payment being entered: a retry or second click of the same
  // payment is recorded once (migration 429). A new key after each success.
  const paymentKeyRef = useRef<string>(crypto.randomUUID())

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingPayment(true)

    try {
      const response = await fetch(`/api/invoices/${resolvedParams.id}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': paymentKeyRef.current },
        body: JSON.stringify(paymentForm)
      })

      if (response.ok) {
        paymentKeyRef.current = crypto.randomUUID()
        setShowPaymentModal(false)
        fetchInvoice()
        fetchPayments()
        setPaymentForm({
          amount: 0,
          currency: invoice?.currency || 'EUR',
          payment_method: 'bank_transfer',
          payment_date: todayLocal(),
          transaction_reference: '',
          notes: ''
        })
      } else {
        const error = await response.json()
        showToast('error', t(error.error || 'Failed to record payment'))
      }
    } catch (error) {
      console.error('Error recording payment:', error)
      showToast('error', t('Failed to record payment'))
    } finally {
      setSavingPayment(false)
    }
  }

  // Deleting is for invoices made by mistake or for testing. One with money
  // recorded on it is refused (the API says so too): its payments go first.
  const handleDeleteInvoice = async () => {
    if (!invoice || deleting) return
    if (Number(invoice.amount_paid || 0) > 0 || payments.length > 0) {
      await dialog.alert(
        t('Delete the payments first'),
        t('Payments are recorded on {number}. Delete each one in Payment History (the bin icon), then delete the invoice.', { number: invoice.invoice_number }),
        'warning',
      )
      return
    }
    const linked = childInvoice
      ? ` ${t('Its final invoice {number} stays, no longer linked to it.', { number: childInvoice.invoice_number })}`
      : ''
    if (!(await dialog.confirm({
      title: t('Delete {name}?', { name: invoice.invoice_number }),
      message: `${t('This invoice will be removed for good. Any booking extras it billed can be billed again.')}${linked}`,
      variant: 'danger',
      confirmText: t('Delete invoice'),
      cancelText: t('Keep it'),
    }))) return

    setDeleting(true)
    try {
      const response = await fetch(`/api/invoices/${resolvedParams.id}`, { method: 'DELETE' })
      if (response.ok) {
        showToast('success', t('{number} deleted', { number: invoice.invoice_number }))
        router.push('/invoices')
        return
      }
      const err = await response.json().catch(() => ({}))
      showToast('error', t(err.error || 'Could not delete the invoice'))
    } catch (error) {
      console.error('Error deleting invoice:', error)
      showToast('error', t('Could not delete the invoice'))
    } finally {
      setDeleting(false)
    }
  }

  // A payment needs a sent invoice (the payments route refuses a draft).
  // On a draft, Record Payment offers to mark it sent first, instead of the
  // button being hidden and the refusal naming a step nobody could find.
  const openPayment = async () => {
    if (invoice?.status === 'draft') {
      const ok = await dialog.confirm({
        title: t('Mark it as sent first?'),
        message: t('{number} is still a draft. A payment can only be recorded on a sent invoice. Mark it as sent now and record the payment?', { number: invoice.invoice_number }),
        confirmText: t('Mark sent and continue'),
        cancelText: t('Cancel'),
      })
      if (!ok) return
      if (!(await handleMarkAsSent())) return
    }
    setShowPaymentModal(true)
  }

  const openDiscount = () => {
    setDiscountUnit('amount')
    setDiscountValue(invoice && Number(invoice.discount_amount) > 0 ? String(invoice.discount_amount) : '')
    setDiscountOpen(true)
  }

  const saveDiscount = async () => {
    if (!invoice) return
    const preview = previewDiscount(parseFloat(discountValue) || 0, discountUnit, invoice)
    if (preview.problem) {
      showToast('error', t(preview.problem))
      return
    }
    setSavingDiscount(true)
    try {
      const response = await fetch(`/api/invoices/${resolvedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ discount_amount: preview.discount }),
      })
      if (!response.ok) {
        const err = await response.json().catch(() => ({}))
        showToast('error', t(err.error || 'Could not save the discount'))
        return
      }
      await fetchInvoice()
      setDiscountOpen(false)
      showToast('success', preview.discount > 0
        ? t('Discount saved. New total {amount}', { amount: money(preview.total, invoice.currency) })
        : t('Discount removed'))
    } catch {
      showToast('error', t('Could not save the discount'))
    } finally {
      setSavingDiscount(false)
    }
  }

  const handleMarkAsSent = async (): Promise<boolean> => {
    try {
      const response = await fetch(`/api/invoices/${resolvedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'sent', sent_at: new Date().toISOString() })
      })
      if (response.ok) {
        await fetchInvoice()
        return true
      }
      const err = await response.json().catch(() => ({}))
      showToast('error', t(err.error || 'Could not mark the invoice sent'))
      return false
    } catch (error) {
      console.error('Error updating invoice:', error)
      showToast('error', t('Could not mark the invoice sent'))
      return false
    }
  }

  const handleDownloadPDF = async () => {
    if (!invoice) return
    
    setGeneratingPDF(true)
    try {
      const { downloadInvoicePDF } = await import('@/lib/invoice-pdf-generator')
      const language = await loadDocumentLanguage(createClient(), tenant?.id, { invoiceId: invoice.id })
      downloadInvoicePDF(invoice, { ...identityFromTenant(tenant), logoDataUrl: await fetchLogoDataUrl(tenant?.logo_url) }, await browserPdfFontFor(invoice, identityFromTenant(tenant)), language)
    } catch (error) {
      console.error('Error generating PDF:', error)
      showToast('error', t('Failed to generate PDF. Please try again.'))
    } finally {
      setGeneratingPDF(false)
    }
  }

  const handleSendWhatsApp = async () => {
    if (!invoice) return
    
    setSendingWhatsApp(true)
    try {
      const response = await fetch('/api/whatsapp/send-invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceId: invoice.id })
      })
      
      const data = await response.json()
      
      if (!response.ok || !data.success) {
        throw new Error(data.error || msg('Failed to send invoice'))
      }
      
      showToast('success', t('Invoice sent via WhatsApp!'))
      fetchInvoice()
    } catch (error: any) {
      console.error('Error sending WhatsApp:', error)
      showToast('error', t('Failed to send: {reason}', { reason: t(error.message) }))
    } finally {
      setSendingWhatsApp(false)
    }
  }

  const handleGenerateReceipt = async (payment: Payment) => {
    if (!invoice) return
    
    const receiptData = {
      receiptNumber: receiptNumberFor(payment),
      invoiceNumber: invoice.invoice_number,
      clientName: invoice.client_name,
      clientEmail: invoice.client_email,
      paymentDate: payment.payment_date,
      paymentMethod: payment.payment_method,
      amount: payment.amount,
      currency: payment.currency,
      transactionRef: payment.transaction_reference,
      notes: payment.notes
    }
    
    const { downloadReceiptPDF } = await import('@/lib/receipt-pdf-generator')
    const language = await loadDocumentLanguage(createClient(), tenant?.id, { invoiceId: invoice.id })
    downloadReceiptPDF(receiptData, invoice, { ...identityFromTenant(tenant), logoDataUrl: await fetchLogoDataUrl(tenant?.logo_url) }, await browserPdfFontFor(receiptData, identityFromTenant(tenant)), language)
  }

  const handleDeletePayment = async (paymentId: string) => {
    if (!(await dialog.confirm({ message: t('Are you sure you want to delete this payment?'), variant: 'danger', confirmText: t('Delete') }))) return

    try {
      const response = await fetch(`/api/invoices/${resolvedParams.id}/payments/${paymentId}`, {
        method: 'DELETE'
      })
      if (response.ok) {
        fetchInvoice()
        fetchPayments()
      } else {
        const err = await response.json().catch(() => ({}))
        showToast('error', t(err.error || 'Could not delete the payment'))
      }
    } catch (error) {
      console.error('Error deleting payment:', error)
      showToast('error', t('Could not delete the payment'))
    }
  }

  const handleCreateFinalInvoice = async () => {
    if (!invoice) return
    
    if (!(await dialog.confirm({ message: t('Create a Final Invoice for the remaining balance?') }))) return

    setCreatingFinalInvoice(true)
    try {
      // From the trip's real total when there is a trip: worked back from the
      // deposit (deposit ÷ %), a deposit edited after it was raised turned a
      // 1,000 trip into 1,333.33 and over-billed the balance.
      const tripTotal = invoice.itinerary_id
        ? await fetchItineraryClientTotal({ id: invoice.itinerary_id })
        : 0
      // In the currency's own units: ¥33,333.33 is not an amount of yen.
      const { fullTripCost, balanceAmount } = tripCostBreakdown({
        invoiceType: 'deposit',
        totalAmount: invoice.total_amount,
        depositPercent: invoice.deposit_percent,
        currency: invoice.currency,
        tripTotal: tripTotal > 0 ? tripTotal : undefined,
      })

      const response = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoice_type: 'final',
          deposit_percent: invoice.deposit_percent,
          parent_invoice_id: invoice.id,
          client_id: invoice.client_id,
          itinerary_id: invoice.itinerary_id,
          client_name: invoice.client_name,
          client_email: invoice.client_email,
          full_trip_cost: fullTripCost,
          line_items: [{
            description: `Final Balance - ${invoice.line_items[0]?.description.replace(/^Booking Deposit \(\d+%\) - /, '')}`,
            quantity: 1,
            unit_price: balanceAmount,
            amount: balanceAmount
          }],
          subtotal: balanceAmount,
          total_amount: balanceAmount,
          currency: invoice.currency,
          issue_date: todayLocal(),
          due_date: null,
          payment_terms: 'Balance payable before the first day of service.',
          notes: `Related Deposit Invoice: ${invoice.invoice_number}`
        })
      })

      if (response.ok) {
        const newInvoice = await response.json()
        router.push(`/invoices/${newInvoice.id}`)
      } else {
        const error = await response.json()
        showToast('error', t(error.error || 'Failed to create final invoice'))
      }
    } catch (error) {
      console.error('Error creating final invoice:', error)
      showToast('error', t('Failed to create final invoice'))
    } finally {
      setCreatingFinalInvoice(false)
    }
  }


  const formatReminderDate = (dateString: string) => {
    return moment(dateString)
  }

  const getDisplayStatus = () => {
    if (!invoice) return 'draft'
    if (invoice.status !== 'paid' && invoice.status !== 'cancelled' && invoice.due_date) {
      const dueDate = new Date(invoice.due_date)
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      if (dueDate < today && Number(invoice.balance_due) > 0) {
        return 'overdue'
      }
    }
    return invoice.status
  }

  const canCreateFinalInvoice = () => {
    if (!invoice) return false
    return (
      invoice.invoice_type === 'deposit' &&
      invoice.status === 'paid' &&
      !childInvoice
    )
  }
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
      </div>
    )
  }

  if (!invoice) {
    return (
      <div className="p-6 text-center">
        <p className="text-gray-500">{t('Invoice not found')}</p>
        <Link href="/invoices" className="text-primary-500 hover:underline mt-2 inline-block">
          {t('Back to Invoices')}
        </Link>
      </div>
    )
  }

  const displayStatus = getDisplayStatus()
  const statusConfig = STATUS_CONFIG[displayStatus] || STATUS_CONFIG.draft
  const StatusIcon = statusConfig.icon
  const typeConfig = TYPE_CONFIG[invoice.invoice_type] || TYPE_CONFIG.standard
  const TypeIcon = typeConfig.icon

  // The same figures as the PDF (lib/invoices/trip-cost-breakdown), in the
  // currency's own decimals.
  const trip = tripCostBreakdown({
    invoiceType: invoice.invoice_type,
    totalAmount: invoice.total_amount,
    depositPercent: invoice.deposit_percent,
    currency: invoice.currency,
    lineItems: invoice.line_items,
  })

  return (
    <div className="p-6">
      <TripBreadcrumb itineraryId={invoice.itinerary_id} current={invoice.invoice_number} />
      {/* The trip was re-priced after this invoice was raised. */}
      {invoice.itinerary_id && invoice.status !== 'cancelled' && (
        <div className="mb-4">
          <TripPriceNotice itineraryId={invoice.itinerary_id} onlyInvoiceId={invoice.id} readOnly={isViewer}
            refreshKey={`${invoice.total_amount}|${invoice.amount_paid}`} onUpdated={fetchInvoice} />
        </div>
      )}
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <BackLink fallbackHref="/invoices" fallbackLabel={t('Invoices')} />
          <div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-2xl font-semibold text-gray-900 whitespace-nowrap">{invoice.invoice_number}</h1>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${typeConfig.bg} ${typeConfig.color}`}>
                <TypeIcon className="h-3.5 w-3.5" />
                {t(typeConfig.label)}
                {invoice.invoice_type !== 'standard' && ` (${t('{percent}%', { percent: invoice.deposit_percent })})`}
              </span>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${statusConfig.bg} ${statusConfig.color}`}>
                <StatusIcon className="h-3.5 w-3.5" />
                {t(statusConfig.label, undefined, 'invoice')}
              </span>
            </div>
            <p className="text-sm text-gray-500 mt-0.5">{invoice.client_name}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Send via WhatsApp Button */}
          <button
            onClick={handleSendWhatsApp}
            disabled={sendingWhatsApp}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50"
          >
            {sendingWhatsApp ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                {t('Sending...')}
              </>
            ) : (
              <>
                <MessageCircle className="h-4 w-4" />
                {t('Send via WhatsApp')}
              </>
            )}
          </button>

          <button
            onClick={handleDownloadPDF}
            disabled={generatingPDF}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            {generatingPDF ? (
              <>
                <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
                {t('Generating...')}
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                {t('Download PDF')}
              </>
            )}
          </button>
          
          {invoice.status === 'draft' && (
            <button
              onClick={() => { void handleMarkAsSent() }}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Send className="h-4 w-4" />
              {t('Mark as Sent')}
            </button>
          )}

          {canCreateFinalInvoice() && (
            <button
              onClick={handleCreateFinalInvoice}
              disabled={creatingFinalInvoice}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50"
            >
              {creatingFinalInvoice ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  {t('Creating...')}
                </>
              ) : (
                <>
                  <Receipt className="h-4 w-4" />
                  {t('Create Final Invoice')}
                </>
              )}
            </button>
          )}

          {Number(invoice.balance_due) > 0 && invoice.status !== 'cancelled' && (
            <button
              onClick={openPayment}
              className="flex items-center gap-2 px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors"
            >
              <Plus className="h-4 w-4" />
              {t('Record Payment')}
            </button>
          )}

          {canDelete && (
            <button
              onClick={handleDeleteInvoice}
              disabled={deleting}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium border border-red-200 text-red-600 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50"
              title={t('Delete this invoice')}
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? t('Deleting…') : t('Delete')}
            </button>
          )}
        </div>
      </div>

      {/* Linked Invoice Banner */}
      {(linkedInvoice || childInvoice) && (
        <div className={`mb-6 p-4 rounded-lg border ${
          invoice.invoice_type === 'final' 
            ? 'bg-amber-50 border-amber-200' 
            : 'bg-primary-50 border-primary-200'
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <LinkIcon className={`h-5 w-5 ${invoice.invoice_type === 'final' ? 'text-amber-600' : 'text-primary-600'}`} />
              <div>
                <p className={`text-sm font-medium ${invoice.invoice_type === 'final' ? 'text-amber-800' : 'text-primary-800'}`}>
                  {invoice.invoice_type === 'final' ? t('Deposit Invoice') : t('Final Invoice')}
                </p>
                <p className={`text-xs ${invoice.invoice_type === 'final' ? 'text-amber-600' : 'text-primary-600'}`}>
                  {linkedInvoice?.invoice_number || childInvoice?.invoice_number} • 
                  {' '}{money(linkedInvoice?.total_amount || childInvoice?.total_amount, linkedInvoice?.currency || childInvoice?.currency || 'EUR')} • 
                  {' '}{t((STATUS_CONFIG[linkedInvoice?.status || childInvoice?.status || 'draft'] ?? STATUS_CONFIG.draft).label, undefined, 'invoice')}
                </p>
              </div>
            </div>
            <Link
              href={`/invoices/${linkedInvoice?.id || childInvoice?.id}`}
              className={`flex items-center gap-1 text-sm font-medium ${
                invoice.invoice_type === 'final' 
                  ? 'text-amber-700 hover:text-amber-800' 
                  : 'text-primary-700 hover:text-primary-800'
              }`}
            >
              {t('View')}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}

      {/* Trip Cost Summary */}
      {invoice.invoice_type !== 'standard' && (
        <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">{t('Trip Cost Breakdown')}</h3>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-gray-500">{t('Full Trip Cost')}</p>
              <p className="text-sm sm:text-lg font-bold text-gray-900">
                {money(trip.fullTripCost, invoice.currency)}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500">{t('Deposit ({percent}%)', { percent: invoice.deposit_percent })}</p>
              <p className="text-sm sm:text-lg font-bold text-amber-600">
                {money(trip.depositAmount, invoice.currency)}
                {invoice.invoice_type === 'deposit' && linkedInvoice === null && childInvoice === null && invoice.status === 'paid' && (
                  <span className="ml-2 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">{t('Paid', undefined, 'invoice')}</span>
                )}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500">{t('Balance Due on Arrival')}</p>
              <p className="text-sm sm:text-lg font-bold text-primary-600">
                {money(trip.balanceAmount, invoice.currency)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Invoice Details - Left Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Client & Dates Card */}
          <div className="bg-white rounded-lg border border-gray-200 p-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">{t('Bill To')}</h3>
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-gray-100 rounded-lg">
                    <Building className="h-4 w-4 text-gray-500" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{invoice.client_name}</p>
                    {invoice.client_email && (
                      <p className="text-sm text-gray-500 mt-0.5">{invoice.client_email}</p>
                    )}
                  </div>
                </div>
              </div>
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gray-100 rounded-lg">
                    <Calendar className="h-4 w-4 text-gray-500" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">{t('Issue Date')}</p>
                    <p className="text-sm font-medium text-gray-900">{invoice.issue_date ? plainDay(invoice.issue_date) : '-'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gray-100 rounded-lg">
                    <Clock className="h-4 w-4 text-gray-500" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">{t('Due Date')}</p>
                    <p className={`text-sm font-medium ${displayStatus === 'overdue' ? 'text-red-600' : 'text-gray-900'}`}>
                      {invoice.due_date ? day(invoice.due_date, { day: 'numeric', month: 'long', year: 'numeric' }) : t('See payment terms')}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wide px-5 py-3">{t('Description')}</th>
                    <th className="text-center text-xs font-semibold text-gray-600 uppercase tracking-wide px-5 py-3 w-24">{t('Qty')}</th>
                    <th className="text-right text-xs font-semibold text-gray-600 uppercase tracking-wide px-5 py-3 w-32">{t('Unit Price')}</th>
                    <th className="text-right text-xs font-semibold text-gray-600 uppercase tracking-wide px-5 py-3 w-32">{t('Amount')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(invoice.line_items || []).map((item, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="px-5 py-4 text-sm text-gray-900">{written(item.description)}</td>
                      <td className="px-5 py-4 text-sm text-gray-600 text-center">{item.quantity}</td>
                      <td className="px-5 py-4 text-sm text-gray-600 text-right">
                        {money(item.unit_price, invoice.currency)}
                      </td>
                      <td className="px-5 py-4 text-sm font-medium text-gray-900 text-right">
                        {money(item.amount, invoice.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-gray-50">
                  <tr className="border-t border-gray-200">
                    <td colSpan={3} className="px-5 py-3 text-sm text-gray-500 text-right">{t('Subtotal')}</td>
                    <td className="px-5 py-3 text-sm font-medium text-gray-900 text-right">
                      {money(invoice.subtotal, invoice.currency)}
                    </td>
                  </tr>
                  {Number(invoice.tax_amount) > 0 && (
                    <tr>
                      <td colSpan={3} className="px-5 py-3 text-sm text-gray-500 text-right">
                        {t('Tax ({percent}%)', { percent: invoice.tax_rate })}
                      </td>
                      <td className="px-5 py-3 text-sm text-gray-900 text-right">
                        {money(invoice.tax_amount, invoice.currency)}
                      </td>
                    </tr>
                  )}
                  {Number(invoice.discount_amount) > 0 && !discountOpen && (
                    <tr>
                      <td colSpan={3} className="px-5 py-3 text-sm text-gray-500 text-right">
                        {t('Discount')}
                        {!isViewer && canDiscount(invoice) && (
                          <button type="button" onClick={openDiscount} className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-primary-700 bg-white border border-primary-300 rounded-md hover:bg-primary-50">{t('Change')}</button>
                        )}
                      </td>
                      <td className="px-5 py-3 text-sm text-green-600 text-right">
                        -{money(invoice.discount_amount, invoice.currency)}
                      </td>
                    </tr>
                  )}
                  {Number(invoice.discount_amount) <= 0 && !discountOpen && !isViewer && canDiscount(invoice) && (
                    <tr>
                      <td colSpan={4} className="px-5 py-2 text-right">
                        <button
                          type="button"
                          onClick={openDiscount}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-primary-700 bg-white border border-primary-300 rounded-lg shadow-sm hover:bg-primary-50 focus:outline-none focus:ring-2 focus:ring-primary-500"
                        >
                          <Tag className="w-4 h-4" />
                          {t('Add discount')}
                        </button>
                      </td>
                    </tr>
                  )}
                  {discountOpen && (() => {
                    const preview = previewDiscount(parseFloat(discountValue) || 0, discountUnit, invoice)
                    return (
                      <tr>
                        <td colSpan={4} className="px-5 py-3">
                          <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
                            <label htmlFor="invoice-discount" className="text-gray-600">{t('Discount')}</label>
                            <input
                              id="invoice-discount"
                              type="number"
                              min="0"
                              step="0.01"
                              autoFocus
                              value={discountValue}
                              onChange={e => setDiscountValue(e.target.value)}
                              onKeyDown={e => { if (e.key === 'Enter') void saveDiscount(); if (e.key === 'Escape') setDiscountOpen(false) }}
                              className="w-28 px-3 py-1.5 text-right border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                            />
                            <select
                              aria-label={t('Discount as')}
                              value={discountUnit}
                              onChange={e => setDiscountUnit(e.target.value as DiscountUnit)}
                              className="px-2 py-1.5 border border-gray-300 rounded-lg bg-white"
                            >
                              <option value="amount">{getCurrencySymbol(invoice.currency) || invoice.currency}</option>
                              <option value="percent">{t('% of subtotal')}</option>
                            </select>
                            <span className="text-gray-500">
                              = −{money(preview.discount, invoice.currency)} · {t('new total')} <strong className="text-gray-900">{money(preview.total, invoice.currency)}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => void saveDiscount()}
                              disabled={savingDiscount || !!preview.problem}
                              className="px-3 py-1.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
                            >
                              {savingDiscount ? t('Saving…') : t('Save')}
                            </button>
                            <button type="button" onClick={() => setDiscountOpen(false)} className="px-3 py-1.5 text-gray-600 hover:text-gray-900">{t('Cancel')}</button>
                          </div>
                          {preview.problem && <p className="mt-1 text-right text-xs text-red-600">{t(preview.problem)}</p>}
                        </td>
                      </tr>
                    )
                  })()}
                  <tr className="border-t-2 border-gray-200">
                    <td colSpan={3} className="px-5 py-4 text-sm font-semibold text-gray-900 text-right">
                      {invoice.invoice_type === 'deposit' ? t('Deposit Amount') : 
                       invoice.invoice_type === 'final' ? t('Balance Due') : t('Total')}
                    </td>
                    <td className="px-5 py-4 text-lg font-bold text-gray-900 text-right">
                      {money(invoice.total_amount, invoice.currency)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Notes & Payment Terms */}
          {(invoice.notes || invoice.payment_terms) && (
            <div className="bg-white rounded-lg border border-gray-200 p-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {invoice.payment_terms && (
                  <div>
                    <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{t('Payment Terms')}</h3>
                    <p className="text-sm text-gray-700">{written(invoice.payment_terms)}</p>
                  </div>
                )}
                {invoice.notes && (
                  <div>
                    <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{t('Notes')}</h3>
                    <p className="text-sm text-gray-700">{written(invoice.notes)}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Column - Payment Summary & History */}
        <div className="space-y-6">
          {/* Payment Summary */}
          <div className="bg-white rounded-lg border border-gray-200 p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">{t('Payment Summary')}</h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-500">
                  {invoice.invoice_type === 'deposit' ? t('Deposit Amount') : 
                   invoice.invoice_type === 'final' ? t('Balance Amount') : t('Total Amount')}
                </span>
                <span className="text-sm font-medium text-gray-900">
                  {money(invoice.total_amount, invoice.currency)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-500">{t('Amount Paid')}</span>
                <span className="text-sm font-medium text-green-600">
                  {money(invoice.amount_paid, invoice.currency)}
                </span>
              </div>
              <div className="pt-3 border-t border-gray-200">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-semibold text-gray-900">{t('Balance Due')}</span>
                  <span className={`text-xl font-bold ${Number(invoice.balance_due) > 0 ? 'text-red-600' : 'text-green-600'}`}>
                    {money(invoice.balance_due, invoice.currency)}
                  </span>
                </div>
              </div>
            </div>

            {Number(invoice.balance_due) > 0 && invoice.status !== 'cancelled' && (
              <button
                onClick={openPayment}
                className="w-full mt-5 flex items-center justify-center gap-2 px-4 py-2.5 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors"
              >
                <Plus className="h-4 w-4" />
                {t('Record Payment')}
              </button>
            )}

            {canCreateFinalInvoice() && (
              <button
                onClick={handleCreateFinalInvoice}
                disabled={creatingFinalInvoice}
                className="w-full mt-3 flex items-center justify-center gap-2 px-4 py-2.5 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50"
              >
                {creatingFinalInvoice ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    {t('Creating...')}
                  </>
                ) : (
                  <>
                    <Receipt className="h-4 w-4" />
                    {t('Create Final Invoice')}
                  </>
                )}
              </button>
            )}
            
            <button
              onClick={handleDownloadPDF}
              disabled={generatingPDF}
              className="w-full mt-3 flex items-center justify-center gap-2 px-4 py-2.5 border border-gray-200 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              {generatingPDF ? (
                <>
                  <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
                  {t('Generating...')}
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  {t('Download PDF')}
                </>
              )}
            </button>
          </div>

          {/* Payment History */}
          <div className="bg-white rounded-lg border border-gray-200 p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">{t('Payment History')}</h3>
            {payments.length === 0 ? (
              <div className="text-center py-6">
                <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-2">
                  <CreditCard className="h-5 w-5 text-gray-400" />
                </div>
                <p className="text-sm text-gray-500">{t('No payments recorded')}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {payments.map((payment) => (
                  <div key={payment.id} className="flex items-start justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                    <div className="flex items-start gap-3">
                      <div className="p-1.5 bg-green-100 rounded-lg">
                        <CreditCard className="h-4 w-4 text-green-600" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-gray-900">
                          {money(payment.amount, payment.currency)}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {plainDay(payment.payment_date)} • {method(payment.payment_method)}
                        </p>
                        {payment.transaction_reference && (
                          <p className="text-xs text-gray-400 font-mono mt-0.5">{payment.transaction_reference}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleGenerateReceipt(payment)}
                        className="p-1.5 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-colors"
                        title={t('Download Receipt')}
                      >
                        <Receipt className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDeletePayment(payment.id)}
                        className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        title={t('Delete Payment')}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Reminder History */}
          <div className="bg-white rounded-lg border border-gray-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-gray-900">{t('Reminder History')}</h3>
              <Link 
                href="/reminders" 
                className="text-xs text-primary-500 hover:underline"
              >
                {t('View All')}
              </Link>
            </div>
            {reminders.length === 0 ? (
              <div className="text-center py-6">
                <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-2">
                  <Bell className="h-5 w-5 text-gray-400" />
                </div>
                <p className="text-sm text-gray-500">{t('No reminders sent')}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {reminders.map((reminder) => (
                  <div key={reminder.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                    <div className={`p-1.5 rounded-lg ${reminder.status === 'sent' ? 'bg-green-100' : 'bg-red-100'}`}>
                      {reminder.status === 'sent' ? (
                        <CheckCircle className="h-4 w-4 text-green-600" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-600" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-gray-900">
                          {t(REMINDER_TYPE_LABELS[reminder.reminder_type] || reminder.reminder_type)}
                        </p>
                        <span className={`inline-flex px-1.5 py-0.5 rounded text-xs font-medium ${
                          reminder.status === 'sent' 
                            ? 'bg-green-100 text-green-700' 
                            : 'bg-red-100 text-red-700'
                        }`}>
                          {language === 'en' ? reminder.status : t(reminder.status === 'sent' ? 'Sent' : 'Failed', undefined, 'reminder')}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {formatReminderDate(reminder.sent_at)}
                      </p>
                      <p className="text-xs text-gray-400 truncate mt-0.5">
                        {t('To: {address}', { address: reminder.recipient_email })}
                      </p>
                      {reminder.error_message && (
                        <p className="text-xs text-red-500 mt-1">{t(reminder.error_message)}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Record Payment Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
              <h2 className="text-base font-semibold text-gray-900">{t('Record Payment')}</h2>
              <button
                onClick={() => setShowPaymentModal(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="p-5 space-y-4">
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-800">
                  {t('Balance Due:')} <span className="font-bold">{money(invoice.balance_due, invoice.currency)}</span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1.5">
                    {t('Amount')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm(prev => ({ ...prev, amount: parseFloat(e.target.value) || 0 }))}
                    step="0.01"
                    min="0"
                    max={Number(invoice.balance_due)}
                    required
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Currency')}</label>
                  {/* The invoice's own currency: its balance is in it (lib/payment-currency). */}
                  <div className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-gray-50 text-gray-700">
                    {paymentForm.currency} ({getCurrencySymbol(paymentForm.currency)})
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Payment Method')}</label>
                  <select
                    value={paymentForm.payment_method}
                    onChange={(e) => setPaymentForm(prev => ({ ...prev, payment_method: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 bg-white"
                  >
                    {PAYMENT_METHODS.map(m => (
                      <option key={m.value} value={m.value}>{t(m.label)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Payment Date')}</label>
                  <input
                    type="date"
                    value={paymentForm.payment_date}
                    onChange={(e) => setPaymentForm(prev => ({ ...prev, payment_date: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Transaction Reference')}</label>
                <input
                  type="text"
                  value={paymentForm.transaction_reference}
                  onChange={(e) => setPaymentForm(prev => ({ ...prev, transaction_reference: e.target.value }))}
                  placeholder={t('e.g., TXN-12345')}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Notes')}</label>
                <textarea
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm(prev => ({ ...prev, notes: e.target.value }))}
                  rows={2}
                  placeholder={t('Optional notes...')}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  {t('Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={savingPayment}
                  className="px-4 py-2 text-sm font-medium bg-primary-500 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors"
                >
                  {savingPayment ? t('Recording...') : t('Record Payment')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}