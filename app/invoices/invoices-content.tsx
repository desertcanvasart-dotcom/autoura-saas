'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { shiftDateISO, todayLocal } from '@/lib/today'
import { useTenant } from '@/app/contexts/TenantContext'
import { resolveDepositRule } from '@/lib/bookings/deposit-rule'
import { fetchItineraryClientTotal } from '@/lib/invoices/fetch-itinerary-client-total'
import { sumByCurrency, currencySymbol } from '@/lib/currency-totals'
import { SUPPORTED_CURRENCIES } from '@/lib/currency'
import { invoiceMoney } from '@/lib/invoices/invoice-money'
import { discountAmount } from '@/lib/invoices/discount'
import { 
  Plus, 
  Eye,
  Trash2, 
  X,
  FileText,
  ChevronDown,
  Send,
  Download,
  AlertCircle,
  Receipt,
  Wallet
} from 'lucide-react'
import Link from 'next/link'
import { showToast } from '@/app/contexts/ToastContext'
import { msg } from '@/lib/i18n/core'
import { useInvoiceWords } from '@/app/invoices/useInvoiceWords'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { TRIP_PICKER_URL } from '@/lib/itineraries/picker'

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
  updated_at: string
  sent_at: string | null
  paid_at: string | null
}

interface LineItem {
  description: string
  quantity: number
  unit_price: number
  amount: number
}

interface Client {
  id: string
  name: string
  email: string
}

interface Itinerary {
  id: string
  itinerary_code: string
  client_name: string
  client_email: string
  total_cost: number
  /** The itinerary's own currency — select('*') has always returned it. */
  currency?: string
}

interface FormData {
  client_id: string
  itinerary_id: string
  client_name: string
  client_email: string
  invoice_type: 'standard' | 'deposit' | 'final'
  deposit_percent: number
  full_trip_cost: number
  line_items: LineItem[]
  subtotal: number
  tax_rate: number
  tax_amount: number
  discount_amount: number
  total_amount: number
  currency: string
  issue_date: string
  due_date: string
  notes: string
  payment_terms: string
  payment_instructions: string
}

const initialFormData: FormData = {
  client_id: '',
  itinerary_id: '',
  client_name: '',
  client_email: '',
  invoice_type: 'standard',
  deposit_percent: 10,
  full_trip_cost: 0,
  line_items: [{ description: '', quantity: 1, unit_price: 0, amount: 0 }],
  subtotal: 0,
  tax_rate: 0,
  tax_amount: 0,
  discount_amount: 0,
  total_amount: 0,
  currency: 'EUR',
  issue_date: todayLocal(),
  due_date: shiftDateISO(todayLocal(), 14),
  notes: '',
  payment_terms: 'Payment due within 14 days',
  payment_instructions: ''
}

/**
 * Subtotal, tax and total for a one-line amount, as the server will store
 * them (lib/invoices/invoice-money). Picking a trip, switching the type or
 * changing the deposit percentage reset the line but kept the old tax.
 */
function amountsFor(prev: FormData, invoiceType: string, amount: number, discountPercent: number | null = null) {
  const discount = percentDiscount(amount, discountPercent, prev.currency) ?? prev.discount_amount
  const m = invoiceMoney({
    invoiceType,
    total: amount,
    lineItems: [{ amount }],
    taxRate: prev.tax_rate,
    discountAmount: discount,
    currency: prev.currency,
  })
  return { subtotal: m.subtotal, tax_amount: m.tax_amount, discount_amount: discount, total_amount: m.total_amount }
}

/** A discount typed as a percentage, as the amount it is of this subtotal (before tax); null when it was typed as an amount. */
function percentDiscount(subtotal: number, discountPercent: number | null, currency: string): number | null {
  return discountPercent === null ? null : discountAmount(discountPercent, 'percent', { subtotal, currency })
}

/**
 * The form's figures after a line, tax rate or discount edit — the same rule
 * again, so a deposit or final invoice shows no tax or discount (the server
 * drops them: it showed "Total 342" for a 300 deposit).
 */
function totalsOf(f: FormData, discountPercent: number | null = null) {
  const linesSum = f.line_items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
  // A percentage follows the lines: the amount is worked out again on every edit.
  const discount = percentDiscount(linesSum, discountPercent, f.currency) ?? f.discount_amount
  const m = invoiceMoney({
    invoiceType: f.invoice_type,
    total: linesSum,
    lineItems: f.line_items,
    taxRate: f.tax_rate,
    discountAmount: discount,
    currency: f.currency,
  })
  return { ...f, discount_amount: discount, subtotal: m.subtotal, tax_amount: m.tax_amount, total_amount: m.total_amount }
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  draft: { label: msg('Draft'), color: 'text-gray-600', bg: 'bg-gray-100' },
  sent: { label: msg('Sent'), color: 'text-blue-700', bg: 'bg-blue-100' },
  viewed: { label: msg('Viewed'), color: 'text-primary-700', bg: 'bg-primary-100' },
  // The stored word is partially_paid (lib/invoices/invoice-balance); with no
  // entry, a part-paid invoice showed as Draft.
  partially_paid: { label: msg('Part paid'), color: 'text-amber-700', bg: 'bg-amber-100' },
  partial: { label: msg('Part paid'), color: 'text-amber-700', bg: 'bg-amber-100' },
  paid: { label: msg('Paid'), color: 'text-green-700', bg: 'bg-green-100' },
  overdue: { label: msg('Overdue'), color: 'text-red-700', bg: 'bg-red-100' },
  cancelled: { label: msg('Cancelled'), color: 'text-gray-500', bg: 'bg-gray-100' }
}

const TYPE_CONFIG: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  standard: { label: msg('Standard'), color: 'text-gray-600', bg: 'bg-gray-50', icon: FileText },
  deposit: { label: msg('Deposit'), color: 'text-amber-700', bg: 'bg-amber-50', icon: Wallet },
  final: { label: msg('Final'), color: 'text-primary-700', bg: 'bg-primary-50', icon: Receipt }
}

/** Saved on the invoice when a client has no name, so it stays in English there. */
const UNKNOWN_CLIENT = msg('Unknown Client')

const CREATE_LABEL = {
  standard: msg('Create Standard Invoice'),
  deposit: msg('Create Deposit Invoice'),
  final: msg('Create Final Invoice'),
}

export default function InvoicesContent() {
  const { t, money, sum, plainDay, totals, language } = useInvoiceWords()
  const dialog = useConfirmDialog()
  const { tenant } = useTenant()
  // The agency's deposit rule (Settings → Payment terms), not a fixed 10%.
  const tenantDepositPercent = resolveDepositRule({ tenant }).depositPercent
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [itineraries, setItineraries] = useState<Itinerary[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [formData, setFormData] = useState<FormData>(initialFormData)
  // The discount as typed: an amount (null) or a percentage of the subtotal.
  // Only the amount is sent; the percentage keeps it in step with the lines.
  const [discountPercent, setDiscountPercent] = useState<number | null>(null)
  const discountPercentRef = useRef<number | null>(null)
  const setPercent = (p: number | null) => {
    discountPercentRef.current = p
    setDiscountPercent(p)
  }
  const [saving, setSaving] = useState(false)

  // The words arrive after the first load starts; a ref says an error in the
  // language of the moment without loading the list again.
  const tRef = useRef(t)
  useEffect(() => { tRef.current = t }, [t])

  const fetchInvoices = useCallback(async () => {
    try {
      const params = new URLSearchParams()
      // Overdue is worked out here from the due date, never stored, so it is
      // not sent (the filter found nothing).
      if (statusFilter && statusFilter !== 'overdue') params.append('status', statusFilter)
      if (typeFilter) params.append('type', typeFilter)

      // Every invoice, 1000 at a time (the route's cap): the cards were
      // worked out from the first 1000.
      const all: Invoice[] = []
      for (let offset = 0; ; offset += 1000) {
        params.set('offset', String(offset))
        const response = await fetch(`/api/invoices?${params}`)
        if (!response.ok) {
          const err = await response.json().catch(() => ({}))
          showToast('error', tRef.current(err.error || msg('Could not load invoices')))
          break
        }
        const page = await response.json()
        all.push(...page)
        if (page.length < 1000) break
      }
      setInvoices(all)
    } catch (error) {
      console.error('Error fetching invoices:', error)
    } finally {
      setLoading(false)
    }
  }, [statusFilter, typeFilter])

  const fetchClients = async () => {
    try {
      const response = await fetch('/api/clients')
      if (response.ok) {
        const data = await response.json()
        
        let clientsData: any[] = []
        if (data.success && Array.isArray(data.data)) {
          clientsData = data.data
        } else if (Array.isArray(data)) {
          clientsData = data
        } else if (data.clients && Array.isArray(data.clients)) {
          clientsData = data.clients
        }
        
        const mappedClients = clientsData
          .map((c: any) => {
            const clientName = c.name 
              || `${c.first_name || ''} ${c.last_name || ''}`.trim() 
              || c.full_name 
              || UNKNOWN_CLIENT
            
            return {
              id: c.id,
              name: clientName,
              email: c.email || ''
            }
          })
          .filter((c: Client) => c.id && c.name)
        
        setClients(mappedClients)
      } else {
        console.error('Failed to fetch clients:', response.status)
        setClients([])
      }
    } catch (error) {
      console.error('Error fetching clients:', error)
      setClients([])
    }
  }

  const fetchItineraries = async () => {
    try {
      const response = await fetch(TRIP_PICKER_URL)
      if (response.ok) {
        const data = await response.json()
        const itinerariesData = data.success ? data.data : (Array.isArray(data) ? data : [])
        setItineraries(itinerariesData || [])
      }
    } catch (error) {
      console.error('Error fetching itineraries:', error)
      setItineraries([])
    }
  }

  useEffect(() => {
    fetchInvoices()
    fetchClients()
    fetchItineraries()
  }, [fetchInvoices])

  const handleClientChange = (clientId: string) => {
    const client = clients.find(c => c.id === clientId)
    setFormData(prev => ({
      ...prev,
      client_id: clientId,
      client_name: client?.name || '',
      client_email: client?.email || ''
    }))
  }

  const handleItineraryChange = async (itineraryId: string) => {
    const itinerary = itineraries.find(i => i.id === itineraryId)
    if (itinerary) {
      const matchingClient = clients.find(c => 
        c.name === itinerary.client_name || 
        c.email === itinerary.client_email
      )
      
      // The trip's client total from its services (lib/itinerary-client-total)
      // — itineraries.total_cost is a cache that can be 0 or stale.
      const fullCost = await fetchItineraryClientTotal(itinerary)
      const invoiceType = formData.invoice_type
      const depositPercent = formData.deposit_percent

      let calculatedAmount = fullCost
      let lineItemDescription = `Tour Package - ${itinerary.itinerary_code}`

      if (invoiceType === 'deposit') {
        calculatedAmount = (fullCost * depositPercent) / 100
        lineItemDescription = `Booking Deposit (${depositPercent}%) - ${itinerary.itinerary_code}`
      } else if (invoiceType === 'final') {
        const depositAmount = (fullCost * depositPercent) / 100
        calculatedAmount = fullCost - depositAmount
        lineItemDescription = `Final Balance - ${itinerary.itinerary_code}`
      }
      
      setFormData(prev => ({
        ...prev,
        itinerary_id: itineraryId,
        client_id: matchingClient?.id || prev.client_id,
        client_name: itinerary.client_name || prev.client_name,
        client_email: itinerary.client_email || prev.client_email,
        // The trip's own currency — the form stayed on EUR for a JPY trip.
        currency: itinerary.currency || prev.currency,
        full_trip_cost: fullCost,
        line_items: [{
          description: lineItemDescription,
          quantity: 1,
          unit_price: calculatedAmount,
          amount: calculatedAmount
        }],
        ...amountsFor({ ...prev, currency: itinerary.currency || prev.currency }, invoiceType, calculatedAmount, discountPercentRef.current),
      }))
    } else {
      setFormData(prev => ({
        ...prev,
        itinerary_id: '',
        full_trip_cost: 0
      }))
    }
  }

  const handleInvoiceTypeChange = (type: 'standard' | 'deposit' | 'final') => {
    const fullCost = formData.full_trip_cost
    const depositPercent = formData.deposit_percent
    
    let calculatedAmount = fullCost
    let paymentTerms = 'Payment due within 14 days'
    let lineItemDescription = formData.line_items[0]?.description || 'Tour Package'
    
    // Extract base description (remove any prefix)
    const baseDesc = lineItemDescription
      .replace(/^Booking Deposit \(\d+%\) - /, '')
      .replace(/^Final Balance - /, '')
      .replace(/^Tour Package - /, '')
    
    if (type === 'deposit') {
      calculatedAmount = (fullCost * depositPercent) / 100
      paymentTerms = 'Deposit required to confirm booking. Non-refundable once services are confirmed.'
      lineItemDescription = `Booking Deposit (${depositPercent}%) - ${baseDesc}`
    } else if (type === 'final') {
      const depositAmount = (fullCost * depositPercent) / 100
      calculatedAmount = fullCost - depositAmount
      paymentTerms = 'Balance payable before the first day of service.'
      lineItemDescription = `Final Balance - ${baseDesc}`
    } else {
      lineItemDescription = `Tour Package - ${baseDesc}`
    }

    setFormData(prev => ({
      ...prev,
      invoice_type: type,
      payment_terms: paymentTerms,
      line_items: [{
        description: lineItemDescription,
        quantity: 1,
        unit_price: calculatedAmount,
        amount: calculatedAmount
      }],
      ...amountsFor(prev, type, calculatedAmount, discountPercentRef.current),
    }))
  }

  const handleDepositPercentChange = (percent: number) => {
    const fullCost = formData.full_trip_cost
    const invoiceType = formData.invoice_type
    
    let calculatedAmount = fullCost
    let lineItemDescription = formData.line_items[0]?.description || 'Tour Package'
    
    const baseDesc = lineItemDescription
      .replace(/^Booking Deposit \(\d+%\) - /, '')
      .replace(/^Final Balance - /, '')
      .replace(/^Tour Package - /, '')

    if (invoiceType === 'deposit') {
      calculatedAmount = (fullCost * percent) / 100
      lineItemDescription = `Booking Deposit (${percent}%) - ${baseDesc}`
    } else if (invoiceType === 'final') {
      const depositAmount = (fullCost * percent) / 100
      calculatedAmount = fullCost - depositAmount
      lineItemDescription = `Final Balance - ${baseDesc}`
    }

    setFormData(prev => ({
      ...prev,
      deposit_percent: percent,
      line_items: [{
        description: lineItemDescription,
        quantity: 1,
        unit_price: calculatedAmount,
        amount: calculatedAmount
      }],
      ...amountsFor(prev, invoiceType, calculatedAmount, discountPercentRef.current),
    }))
  }

  const updateLineItem = (index: number, field: keyof LineItem, value: string | number) => {
    setFormData(prev => {
      const newItems = [...prev.line_items]
      newItems[index] = { ...newItems[index], [field]: value }
      
      if (field === 'quantity' || field === 'unit_price') {
        newItems[index].amount = newItems[index].quantity * newItems[index].unit_price
      }
      
      return totalsOf({ ...prev, line_items: newItems }, discountPercentRef.current)
    })
  }

  const addLineItem = () => {
    setFormData(prev => ({
      ...prev,
      line_items: [...prev.line_items, { description: '', quantity: 1, unit_price: 0, amount: 0 }]
    }))
  }

  const removeLineItem = (index: number) => {
    if (formData.line_items.length <= 1) return
    setFormData(prev => {
      const newItems = prev.line_items.filter((_, i) => i !== index)
      return totalsOf({ ...prev, line_items: newItems }, discountPercentRef.current)
    })
  }

  const updateTaxRate = (rate: number) => {
    setFormData(prev => totalsOf({ ...prev, tax_rate: rate }, discountPercentRef.current))
  }

  const updateDiscount = (value: number) => {
    const v = Number.isFinite(value) ? Math.max(0, value) : 0
    if (discountPercentRef.current !== null) {
      setPercent(v)
      setFormData(prev => totalsOf(prev, v))
    } else {
      setFormData(prev => totalsOf({ ...prev, discount_amount: v }))
    }
  }

  const switchDiscountUnit = (unit: 'amount' | 'percent') => {
    // A switch starts the box again: 10 as an amount is not 10%.
    setPercent(unit === 'percent' ? 0 : null)
    setFormData(prev => totalsOf({ ...prev, discount_amount: 0 }, unit === 'percent' ? 0 : null))
  }

  const openAddModal = () => {
    // The agency's currency to start with (it was EUR for every agency).
    setFormData({ ...initialFormData, deposit_percent: tenantDepositPercent, currency: tenant?.default_currency || 'EUR' })
    setPercent(null)
    setIsModalOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    // A deposit or final invoice is a share of the trip's full cost, which the
    // server works it out from — without a trip it saved 10% of the typed line.
    if (formData.invoice_type !== 'standard' && !(formData.full_trip_cost > 0)) {
      showToast('error', t('Pick the trip for a deposit or final invoice'))
      return
    }
    setSaving(true)

    try {
      const response = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })

      if (response.ok) {
        setIsModalOpen(false)
        fetchInvoices()
      } else {
        const error = await response.json()
        showToast('error', t(error.error || 'Failed to create invoice'))
      }
    } catch (error) {
      console.error('Error creating invoice:', error)
      showToast('error', t('Failed to create invoice'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!(await dialog.confirm({ message: t('Are you sure you want to delete this invoice?'), variant: 'danger', confirmText: t('Delete') }))) return

    try {
      const response = await fetch(`/api/invoices/${id}`, { method: 'DELETE' })
      if (response.ok) {
        fetchInvoices()
      } else {
        // Say why (e.g. payments recorded on it), not just that it failed.
        const err = await response.json().catch(() => ({}))
        showToast('error', t(err.error || 'Failed to delete invoice'))
      }
    } catch (error) {
      console.error('Error deleting invoice:', error)
      showToast('error', t('Failed to delete invoice'))
    }
  }

  const handleSendInvoice = async (id: string) => {
    try {
      const response = await fetch(`/api/invoices/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'sent', sent_at: new Date().toISOString() })
      })
      if (response.ok) {
        fetchInvoices()
      } else {
        const err = await response.json().catch(() => ({}))
        showToast('error', t(err.error || 'Could not mark the invoice sent'))
      }
    } catch (error) {
      console.error('Error updating invoice:', error)
      showToast('error', t('Could not mark the invoice sent'))
    }
  }

  // Check for overdue invoices
  const processedInvoices = invoices.map(inv => {
    // A draft has not been sent, so it cannot be overdue.
    if (inv.status !== 'paid' && inv.status !== 'cancelled' && inv.status !== 'draft' && inv.due_date) {
      if (inv.due_date.slice(0, 10) < todayLocal() && inv.balance_due > 0) {
        return { ...inv, status: 'overdue' }
      }
    }
    return inv
  })

  const filteredInvoices = processedInvoices.filter(invoice => {
    if (statusFilter === 'overdue' && invoice.status !== 'overdue') return false
    const matchesSearch = 
      invoice.invoice_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.client_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.client_email?.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesSearch
  })

  // Stats
  const totalInvoices = invoices.length
  // Per currency, never summed across them: a $10,000 and a €5,000 invoice do
  // not make €15,000 of revenue (see lib/currency-totals.ts).
  // Billed and outstanding are what was sent: drafts are not billed yet,
  // and a cancelled invoice is owed by no one.
  const billable = invoices.filter(inv => inv.status !== 'draft' && inv.status !== 'cancelled')
  const totalRevenue = sumByCurrency(billable, inv => inv.total_amount, inv => inv.currency)
  const totalPaid = sumByCurrency(invoices, inv => inv.amount_paid, inv => inv.currency)
  const totalOutstanding = sumByCurrency(billable, inv => inv.balance_due, inv => inv.currency)
  const overdueAmount = sumByCurrency(
    processedInvoices.filter(inv => inv.status === 'overdue'),
    inv => inv.balance_due, inv => inv.currency)
  const depositCount = invoices.filter(inv => inv.invoice_type === 'deposit').length
  const finalCount = invoices.filter(inv => inv.invoice_type === 'final').length

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-50 rounded-lg">
            <FileText className="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">{t('Invoices')}</h1>
            <p className="text-sm text-gray-500">{t('Manage client invoices and payments')}</p>
          </div>
        </div>
        <button
          onClick={openAddModal}
          className="flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors shadow-sm"
        >
          <Plus className="h-4 w-4" />
          {t('New Invoice')}
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 2xl:grid-cols-7 gap-4">
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4 hover:shadow-md transition-shadow">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-blue-500"></div>
            <span className="text-xs text-gray-500 font-medium">{t('Total')}</span>
          </div>
          <p className="text-2xl font-bold text-gray-900 mt-2">{totalInvoices}</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4 hover:shadow-md transition-shadow">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-amber-500"></div>
            <span className="text-xs text-gray-500 font-medium">{t('Deposits')}</span>
          </div>
          <p className="text-2xl font-bold text-amber-600 mt-2">{depositCount}</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4 hover:shadow-md transition-shadow">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-primary-500"></div>
            <span className="text-xs text-gray-500 font-medium">{t('Finals')}</span>
          </div>
          <p className="text-2xl font-bold text-primary-600 mt-2">{finalCount}</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4 hover:shadow-md transition-shadow">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-primary-500"></div>
            <span className="text-xs text-gray-500 font-medium">{t('Billed')}</span>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-gray-900 mt-2">{totals(totalRevenue)}</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4 hover:shadow-md transition-shadow">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500"></div>
            <span className="text-xs text-gray-500 font-medium">{t('Paid', undefined, 'client')}</span>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-green-600 mt-2">{totals(totalPaid)}</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4 hover:shadow-md transition-shadow">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-amber-500"></div>
            <span className="text-xs text-gray-500 font-medium">{t('Outstanding')}</span>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-amber-600 mt-2">{totals(totalOutstanding)}</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4 hover:shadow-md transition-shadow">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-red-500"></div>
            <span className="text-xs text-gray-500 font-medium">{t('Overdue', undefined, 'amount')}</span>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-red-600 mt-2">{totals(overdueAmount)}</p>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-wrap items-center gap-4 bg-white rounded-lg border border-gray-200 shadow-sm p-4">
        <div className="relative flex-1 min-w-[12rem] max-w-sm">
          <input
            type="text"
            placeholder={t('Search invoices...')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-4 pr-4 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
          />
        </div>

        <div className="relative">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="appearance-none pl-4 pr-10 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 bg-white shadow-sm cursor-pointer"
          >
            <option value="">{t('All Types')}</option>
            <option value="standard">{t('Standard')}</option>
            <option value="deposit">{t('Deposit')}</option>
            <option value="final">{t('Final')}</option>
          </select>
          <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
        </div>

        <div className="relative">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="appearance-none pl-4 pr-10 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 bg-white shadow-sm cursor-pointer"
          >
            <option value="">{t('All Status')}</option>
            <option value="draft">{t('Draft')}</option>
            <option value="sent">{t('Sent', undefined, 'invoice')}</option>
            <option value="partially_paid">{t('Part paid')}</option>
            <option value="paid">{t('Paid', undefined, 'invoice')}</option>
            <option value="overdue">{t('Overdue')}</option>
            <option value="cancelled">{t('Cancelled', undefined, 'invoice')}</option>
          </select>
          <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-4 py-2">{t('Invoice #')}</th>
                <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-4 py-2">{t('Type')}</th>
                <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-4 py-2">{t('Client')}</th>
                <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-4 py-2">{t('Issue Date')}</th>
                <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-4 py-2">{t('Due Date')}</th>
                <th className="text-right text-xs font-medium text-gray-500 uppercase tracking-wider px-4 py-2">{t('Total')}</th>
                <th className="text-right text-xs font-medium text-gray-500 uppercase tracking-wider px-4 py-2">{t('Balance')}</th>
                <th className="text-center text-xs font-medium text-gray-500 uppercase tracking-wider px-4 py-2">{t('Status')}</th>
                <th className="text-right text-xs font-medium text-gray-500 uppercase tracking-wider px-4 py-2">{t('Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-sm text-gray-500">
                    {t('No invoices found')}
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((invoice) => {
                  const statusConfig = STATUS_CONFIG[invoice.status] || STATUS_CONFIG.draft
                  const typeConfig = TYPE_CONFIG[invoice.invoice_type] || TYPE_CONFIG.standard
                  const TypeIcon = typeConfig.icon
                  return (
                    <tr key={invoice.id} className="hover:bg-gray-50">
                      <td className="px-4 py-2">
                        <span className="text-sm font-mono font-medium text-blue-600">{invoice.invoice_number}</span>
                      </td>
                      <td className="px-4 py-2">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium whitespace-nowrap ${typeConfig.bg} ${typeConfig.color}`}>
                          <TypeIcon className="h-3 w-3" />
                          {t(typeConfig.label)}
                          {invoice.invoice_type !== 'standard' && (
                            <span className="text-xs opacity-75">({t('{percent}%', { percent: invoice.deposit_percent })})</span>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-2">
                        <div>
                          <p className="text-sm font-medium text-gray-900">{invoice.client_name}</p>
                          <p className="text-xs text-gray-500">{invoice.client_email}</p>
                        </div>
                      </td>
                      <td className="px-4 py-2">
                        <span className="text-sm text-gray-600">
                          {invoice.issue_date ? plainDay(invoice.issue_date) : '-'}
                        </span>
                      </td>
                      <td className="px-4 py-2">
                        <span className={`text-sm ${invoice.status === 'overdue' ? 'text-red-600 font-medium' : 'text-gray-600'}`}>
                          {invoice.due_date ? plainDay(invoice.due_date) : '-'}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right">
                        <span className="text-sm font-medium text-gray-900">
                          {sum(Number(invoice.total_amount), invoice.currency || 'EUR')}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right">
                        <span className={`text-sm font-medium ${Number(invoice.balance_due) > 0 ? 'text-amber-600' : 'text-gray-400'}`}>
                          {sum(Number(invoice.balance_due), invoice.currency || 'EUR')}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${statusConfig.bg} ${statusConfig.color}`}>
                          {t(statusConfig.label, undefined, 'invoice')}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/invoices/${invoice.id}`}
                            className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                            title={t('View')}
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          {invoice.status === 'draft' && (
                            <button
                              onClick={() => handleSendInvoice(invoice.id)}
                              className="p-1 text-gray-400 hover:text-green-600 transition-colors"
                              title={t('Mark as Sent')}
                            >
                              <Send className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete(invoice.id)}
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
        </div>
      </div>

      {/* Add Invoice Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gray-50 rounded-t-xl">
              <h2 className="text-lg font-semibold text-gray-900">{t('New Invoice')}</h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {/* Invoice Type Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">{t('Invoice Type')}</label>
                <div className="grid grid-cols-3 gap-3">
                  {(['standard', 'deposit', 'final'] as const).map((type) => {
                    const config = TYPE_CONFIG[type]
                    const Icon = config.icon
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => handleInvoiceTypeChange(type)}
                        className={`p-4 rounded-lg border-2 transition-all ${
                          formData.invoice_type === type
                            ? 'border-primary-500 bg-primary-500/5'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <Icon className={`h-5 w-5 mx-auto mb-2 ${formData.invoice_type === type ? 'text-primary-500' : 'text-gray-400'}`} />
                        <p className={`text-sm font-medium ${formData.invoice_type === type ? 'text-primary-500' : 'text-gray-600'}`}>
                          {t(config.label)}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          {type === 'standard' && t('Full amount')}
                          {type === 'deposit' && t('Booking deposit')}
                          {type === 'final' && t('Remaining balance')}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Deposit Percentage (only for deposit/final) */}
              {formData.invoice_type !== 'standard' && (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-amber-800">{t('Deposit Percentage')}</p>
                      <p className="text-xs text-amber-600 mt-0.5">
                        {formData.invoice_type === 'deposit' 
                          ? t('Client pays this percentage to confirm booking')
                          : t('Final invoice will be total minus this deposit')
                        }
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={formData.deposit_percent}
                        onChange={(e) => { const n = parseInt(e.target.value); if (n >= 1 && n <= 100) handleDepositPercentChange(n) }}
                        min="1"
                        max="100"
                        className="w-20 px-3 py-2 text-sm text-center border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
                      />
                      <span className="text-sm font-medium text-amber-800">%</span>
                    </div>
                  </div>
                  {formData.full_trip_cost > 0 && (
                    <div className="mt-3 pt-3 border-t border-amber-200 grid grid-cols-3 gap-4 text-sm">
                      <div>
                        <p className="text-amber-600">{t('Full Trip Cost')}</p>
                        <p className="font-semibold text-amber-800">{money(formData.full_trip_cost, formData.currency)}</p>
                      </div>
                      <div>
                        <p className="text-amber-600">{t('Deposit ({percent}%)', { percent: formData.deposit_percent })}</p>
                        <p className="font-semibold text-amber-800">{money(((formData.full_trip_cost * formData.deposit_percent) / 100), formData.currency)}</p>
                      </div>
                      <div>
                        <p className="text-amber-600">{t('Balance')}</p>
                        <p className="font-semibold text-amber-800">{money((formData.full_trip_cost - (formData.full_trip_cost * formData.deposit_percent) / 100), formData.currency)}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Client & Itinerary Selection */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {t('Client')} <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.client_id}
                    onChange={(e) => handleClientChange(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 shadow-sm bg-white"
                  >
                    <option value="">{t('Select Client')}</option>
                    {clients.map(client => (
                      <option key={client.id} value={client.id}>
                        {client.name === UNKNOWN_CLIENT ? t(UNKNOWN_CLIENT) : client.name} {client.email ? `(${client.email})` : ''}
                      </option>
                    ))}
                  </select>
                  {clients.length === 0 && (
                    <p className="mt-1 text-xs text-amber-600">{t('No clients found. Add clients first.')}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {t('Link to Itinerary')} {formData.invoice_type !== 'standard' && <span className="text-amber-600">{t('(Recommended)')}</span>}
                  </label>
                  <select
                    value={formData.itinerary_id}
                    onChange={(e) => handleItineraryChange(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 shadow-sm bg-white"
                  >
                    <option value="">{t('No Itinerary')}</option>
                    {itineraries.map(it => (
                      <option key={it.id} value={it.id}>
                        {it.itinerary_code} - {it.client_name} ({language === 'en' ? `${currencySymbol(it.currency || 'EUR')}${it.total_cost}` : money(it.total_cost, it.currency || 'EUR')})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('Currency')}</label>
                  <select
                    value={formData.currency}
                    onChange={(e) => setFormData(prev => ({ ...prev, currency: e.target.value }))}
                    className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 shadow-sm bg-white"
                  >
                    {/* Every supported currency: a JPY trip's invoice showed EUR here. */}
                    {SUPPORTED_CURRENCIES.map(c => <option key={c} value={c}>{c} ({currencySymbol(c)})</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('Issue Date')}</label>
                  <input
                    type="date"
                    value={formData.issue_date}
                    onChange={(e) => setFormData(prev => ({ ...prev, issue_date: e.target.value }))}
                    className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('Due Date')}</label>
                  <input
                    type="date"
                    value={formData.due_date}
                    onChange={(e) => setFormData(prev => ({ ...prev, due_date: e.target.value }))}
                    className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                  />
                </div>
              </div>

              {/* Line Items */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-700">{t('Line Items')}</label>
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="text-sm text-primary-500 hover:text-primary-700 font-medium flex items-center gap-1"
                  >
                    <Plus className="h-4 w-4" />
                    {t('Add Item')}
                  </button>
                </div>
                
                <div className="border border-gray-300 rounded-lg overflow-hidden shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="text-left text-xs font-semibold text-gray-600 px-4 py-3">{t('Description')}</th>
                          <th className="text-center text-xs font-semibold text-gray-600 px-4 py-3 w-20">{t('Qty')}</th>
                          <th className="text-right text-xs font-semibold text-gray-600 px-4 py-3 w-32">{t('Unit Price')}</th>
                          <th className="text-right text-xs font-semibold text-gray-600 px-4 py-3 w-28">{t('Amount')}</th>
                          <th className="w-12"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {formData.line_items.map((item, index) => (
                          <tr key={index} className="bg-white">
                            <td className="px-4 py-3">
                              <input
                                type="text"
                                value={item.description}
                                onChange={(e) => updateLineItem(index, 'description', e.target.value)}
                                placeholder={t('Item description')}
                                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                              />
                            </td>
                            <td className="px-4 py-3">
                              <input
                                type="number"
                                value={item.quantity}
                                onChange={(e) => updateLineItem(index, 'quantity', parseInt(e.target.value) || 1)}
                                // A deposit/final line is the server's share of the trip; an edit here was not saved.
                                readOnly={formData.invoice_type !== 'standard'}
                                min="1"
                                className="w-full px-3 py-2 text-sm text-center border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                              />
                            </td>
                            <td className="px-4 py-3">
                              <input
                                type="number"
                                value={item.unit_price}
                                onChange={(e) => updateLineItem(index, 'unit_price', parseFloat(e.target.value) || 0)}
                                readOnly={formData.invoice_type !== 'standard'}
                                step="0.01"
                                min="0"
                                className="w-full px-3 py-2 text-sm text-right border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                              />
                            </td>
                            <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                              {money(item.amount, formData.currency)}
                            </td>
                            <td className="px-3 py-3">
                              {formData.line_items.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeLineItem(index)}
                                  className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Totals */}
              <div className="flex justify-end">
                <div className="w-72 bg-gray-50 rounded-lg p-4 space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">{t('Subtotal')}</span>
                    <span className="font-medium text-gray-900">{money(formData.subtotal, formData.currency)}</span>
                  </div>
                  {/* A deposit or final invoice is a share of the trip with no tax or discount of its own (lib/invoices/invoice-money). */}
                  {formData.invoice_type === 'standard' && (<>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">{t('Tax Rate (%)')}</span>
                    <input
                      type="number"
                      value={formData.tax_rate}
                      onChange={(e) => updateTaxRate(parseFloat(e.target.value) || 0)}
                      step="0.1"
                      min="0"
                      className="w-24 px-3 py-2 text-sm text-right border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 shadow-sm"
                    />
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">{t('Tax Amount')}</span>
                    <span className="text-gray-900">{money(formData.tax_amount, formData.currency)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="text-gray-600">{t('Discount')}</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        aria-label={t('Discount')}
                        value={discountPercent ?? formData.discount_amount}
                        onChange={(e) => updateDiscount(parseFloat(e.target.value) || 0)}
                        step={discountPercent !== null ? '0.1' : '0.01'}
                        min="0"
                        max={discountPercent !== null ? 100 : undefined}
                        className="w-20 px-2 py-2 text-sm text-right border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 shadow-sm"
                      />
                      <select
                        aria-label={t('Discount as')}
                        value={discountPercent !== null ? 'percent' : 'amount'}
                        onChange={(e) => switchDiscountUnit(e.target.value as 'amount' | 'percent')}
                        className="px-1 py-2 text-sm border border-gray-300 rounded-lg bg-white"
                      >
                        <option value="amount">{currencySymbol(formData.currency) || formData.currency}</option>
                        <option value="percent">%</option>
                      </select>
                    </div>
                  </div>
                  {discountPercent !== null && formData.discount_amount > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">{t('Discount amount')}</span>
                      <span className="text-green-600">−{money(formData.discount_amount, formData.currency)}</span>
                    </div>
                  )}
                  </>)}
                  <div className="flex justify-between pt-3 border-t border-gray-200">
                    <span className="font-semibold text-gray-900">{t('Total')}</span>
                    <span className="font-bold text-xl text-gray-900">{money(formData.total_amount, formData.currency)}</span>
                  </div>
                </div>
              </div>

              {/* Notes & Terms */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('Payment Terms')}</label>
                  <input
                    type="text"
                    value={formData.payment_terms}
                    onChange={(e) => setFormData(prev => ({ ...prev, payment_terms: e.target.value }))}
                    className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('Notes')}</label>
                  <input
                    type="text"
                    value={formData.notes}
                    onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                    placeholder={t('Additional notes...')}
                    className="w-full px-4 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors shadow-sm"
                >
                  {t('Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 text-sm font-medium bg-primary-500 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50 shadow-sm"
                >
                  {saving ? t('Creating...') : t(CREATE_LABEL[formData.invoice_type])}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}