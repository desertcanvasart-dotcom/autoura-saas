'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { 
  Bell, 
  Check, 
  CheckCheck, 
  Trash2, 
  ExternalLink,
  ArrowLeft,
  MessageSquare,
  Loader2,
  ClipboardList,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Smartphone,
  Wallet,
  PartyPopper,
  User,
  Mail
} from 'lucide-react'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { useBellWords } from '@/components/i18n/useBellWords'
import { msg } from '@/lib/i18n/core'

interface Notification {
  id: string
  team_member_id: string
  type: string
  title: string
  message: string
  link: string | null
  related_task_id: string | null
  is_read: boolean
  email_sent: boolean
  created_at: string
  team_member?: {
    id: string
    name: string
    email: string
  }
}

/** What each kind of alert is called. */
const TYPE_LABEL: Record<string, string> = {
  task_assigned: msg('Task Assigned'), task_due_soon: msg('Due Soon'), task_overdue: msg('Overdue'), task_completed: msg('Completed'),
  whatsapp_account: msg('WhatsApp account'), whatsapp_assigned: msg('Chat Assigned'), whatsapp_new_message: msg('New Message'), whatsapp_mention: msg('Mentioned'),
  whatsapp_failed: msg('Whatsapp Failed'), whatsapp_window: msg('Whatsapp Window'),
  invoice_paid: msg('Payment'), booking_confirmed: msg('Booking'), client_created: msg('New Client'),
  new_email: msg('New Email'), gmail_disconnected: msg('Gmail Disconnected'), concierge_lead: msg('Concierge Lead'), website_chat: msg('Website Chat'),
  publish_enquiry: msg('Publish Enquiry'), publish_sync: msg('Publish Sync'), publish_facts_changed: msg('Publish Facts Changed'),
  publish_narrative_stale: msg('Publish Narrative Stale'), publish_tour_incomplete: msg('Publish Tour Incomplete'),
  quote: msg('Quote'), trip_assigned: msg('Trip Assigned'), trip_check: msg('Trip Check'), trip_flight: msg('Trip Flight'), trip_plan_answer: msg('Trip Plan Answer'),
  traveller_report: msg('Traveller Report'), supplier: msg('Supplier'), supplier_payment: msg('Supplier Payment'), service_booking: msg('Service Booking'),
  rate_request_reply: msg('Rate Request Reply'), rate_request_no_reply: msg('Rate Request No Reply'), agent_handback: msg('Agent Handback'),
  webhook_disabled: msg('Webhook Disabled'), system: msg('System'),
}

export default function NotificationsPage() {
  const { t, tn, date: writtenDate, language } = useI18n()
  const say = useBellWords()
  const dialog = useConfirmDialog()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [typeFilter, setTypeFilter] = useState<string>('')
  const [searchTerm, setSearchTerm] = useState('')

  const fetchNotifications = async () => {
    try {
      const params = new URLSearchParams()
      params.append('limit', '100')
      if (filter === 'unread') params.append('unreadOnly', 'true')

      const response = await fetch(`/api/notifications?${params}`)
      if (response.ok) {
        const data = await response.json()
        if (data.success) {
          setNotifications(data.data || [])
        }
      }
    } catch (error) {
      console.error('Error fetching notifications:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchNotifications()
  }, [filter])

  const markAsRead = async (id: string) => {
    try {
      const response = await fetch(`/api/notifications/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_read: true })
      })

      if (response.ok) {
        setNotifications(prev => 
          prev.map(n => n.id === id ? { ...n, is_read: true } : n)
        )
      }
    } catch (error) {
      console.error('Error marking notification as read:', error)
    }
  }

  const markAllAsRead = async () => {
    try {
      const response = await fetch('/api/notifications/mark-all-read', {
        method: 'PUT'
      })

      if (response.ok) {
        setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
      }
    } catch (error) {
      console.error('Error marking all as read:', error)
    }
  }

  const deleteNotification = async (id: string) => {
    if (!(await dialog.confirm({ message: t('Delete this notification?'), variant: 'danger', confirmText: t('Delete') }))) return

    try {
      const response = await fetch(`/api/notifications/${id}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        setNotifications(prev => prev.filter(n => n.id !== id))
      }
    } catch (error) {
      console.error('Error deleting notification:', error)
    }
  }

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'task_assigned': return <ClipboardList className="w-5 h-5 text-primary-600" />
      case 'task_due_soon': return <Clock className="w-5 h-5 text-amber-600" />
      case 'task_overdue': return <AlertTriangle className="w-5 h-5 text-red-600" />
      case 'task_completed': return <CheckCircle2 className="w-5 h-5 text-green-600" />
      case 'whatsapp_account': return <MessageSquare className="w-5 h-5 text-amber-600" />
      case 'whatsapp_assigned': return <MessageSquare className="w-5 h-5 text-primary-600" />
      case 'whatsapp_new_message': return <Smartphone className="w-5 h-5 text-primary-600" />
      case 'whatsapp_mention': return <Bell className="w-5 h-5 text-primary-600" />
      case 'invoice_paid': return <Wallet className="w-5 h-5 text-green-600" />
      case 'booking_confirmed': return <PartyPopper className="w-5 h-5 text-green-600" />
      case 'client_created': return <User className="w-5 h-5 text-primary-600" />
      default: return <Bell className="w-5 h-5 text-primary-600" />
    }
  }

  const getNotificationColor = (type: string) => {
    switch (type) {
      case 'task_assigned': return 'bg-primary-500/10 border-l-primary-500'
      case 'task_due_soon': return 'bg-amber-50 border-l-amber-500'
      case 'task_overdue': return 'bg-red-50 border-l-red-500'
      case 'task_completed': return 'bg-green-50 border-l-green-500'
      case 'whatsapp_account': return 'bg-amber-50 border-l-amber-500'
      case 'whatsapp_assigned': return 'bg-primary-50 border-l-[#25D366]'
      case 'whatsapp_new_message': return 'bg-primary-50 border-l-[#25D366]'
      case 'whatsapp_mention': return 'bg-primary-50 border-l-[#25D366]'
      case 'invoice_paid': return 'bg-blue-50 border-l-blue-500'
      case 'booking_confirmed': return 'bg-primary-50 border-l-primary-500'
      case 'client_created': return 'bg-primary-50 border-l-primary-500'
      default: return 'bg-gray-50 border-l-gray-400'
    }
  }

  const getTypeLabel = (type: string) => {
    const label = TYPE_LABEL[type]
    if (label) return t(label, undefined, 'alert')
    return type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffMins < 1) return t('Just now')
    if (diffMins < 60) return t('{count}m ago', { count: diffMins })
    if (diffHours < 24) return t('{count}h ago', { count: diffHours })
    if (diffDays === 1) return t('Yesterday')
    if (diffDays < 7) return tn(diffDays, { one: '{count} day ago', other: '{count} days ago' })
    if (language !== 'en') return writtenDate(dateStr)
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  }

  // Filter notifications
  const filteredNotifications = notifications.filter(n => {
    if (typeFilter && n.type !== typeFilter) return false
    if (searchTerm && !say.title(n.title).toLowerCase().includes(searchTerm.toLowerCase()) && 
        !say.message(n.message, n.type).toLowerCase().includes(searchTerm.toLowerCase())) return false
    return true
  })

  const unreadCount = notifications.filter(n => !n.is_read).length
  const types = [...new Set(notifications.map(n => n.type))]

  // Group counts
  const whatsappCount = notifications.filter(n => n.type.startsWith('whatsapp_') && !n.is_read).length
  const taskCount = notifications.filter(n => n.type.startsWith('task_') && !n.is_read).length

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 text-primary-500 animate-spin" />
      </div>
    )
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link 
            href="/tasks"
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
            <Bell className="h-5 w-5 text-gray-600" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">{t('Notifications')}</h1>
            <p className="text-sm text-gray-500">
              {unreadCount > 0 ? tn(unreadCount, { one: '{count} unread', other: '{count} unread' }) : t('All caught up!')}
            </p>
          </div>
        </div>

        {unreadCount > 0 && (
          <button
            onClick={markAllAsRead}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-primary-500 border border-primary-500 rounded-lg hover:bg-primary-500/10 transition-colors"
          >
            <CheckCheck className="h-4 w-4" />
            {t('Mark All Read')}
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <input
            type="text"
            placeholder={t('Search notifications...')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-4 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div className="flex gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as 'all' | 'unread')}
            className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
          >
            <option value="all">{t('All', undefined, 'alerts')}</option>
            <option value="unread">{t('Unread Only')}</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
          >
            <option value="">{t('All Types')}</option>
            <optgroup label="WhatsApp">
              <option value="whatsapp_assigned">{getTypeLabel('whatsapp_assigned')}</option>
              <option value="whatsapp_new_message">{getTypeLabel('whatsapp_new_message')}</option>
            </optgroup>
            <optgroup label={t('Tasks')}>
              <option value="task_assigned">{getTypeLabel('task_assigned')}</option>
              <option value="task_due_soon">{getTypeLabel('task_due_soon')}</option>
              <option value="task_overdue">{getTypeLabel('task_overdue')}</option>
              <option value="task_completed">{getTypeLabel('task_completed')}</option>
            </optgroup>
            {types.filter(kind => !kind.startsWith('whatsapp_') && !kind.startsWith('task_')).map(type => (
              <option key={type} value={type}>{getTypeLabel(type)}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-gray-200 rounded-lg p-3">
          <p className="text-xs text-gray-500">{t('Total')}</p>
          <p className="text-xl font-semibold text-gray-900">{notifications.length}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-3">
          <p className="text-xs text-gray-500">{t('Unread')}</p>
          <p className="text-xl font-semibold text-primary-500">{unreadCount}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-3">
          <div className="flex items-center gap-1">
            <MessageSquare className="h-3 w-3 text-[#25D366]" />
            <p className="text-xs text-gray-500">WhatsApp</p>
          </div>
          <p className="text-xl font-semibold text-[#25D366]">{whatsappCount}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-3">
          <p className="text-xs text-gray-500">{t('Tasks')}</p>
          <p className="text-xl font-semibold text-gray-900">{taskCount}</p>
        </div>
      </div>

      {/* Notification List */}
      <div className="space-y-2">
        {filteredNotifications.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-lg p-8 text-center">
            <Bell className="h-12 w-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">{t('No notifications found')}</p>
            {(searchTerm || typeFilter) && (
              <button 
                onClick={() => { setSearchTerm(''); setTypeFilter(''); }}
                className="mt-2 text-sm text-primary-500 hover:underline"
              >
                {t('Clear filters')}
              </button>
            )}
          </div>
        ) : (
          filteredNotifications.map(notification => (
            <div
              key={notification.id}
              className={`border-l-4 rounded-lg p-4 transition-all ${
                getNotificationColor(notification.type)
              } ${!notification.is_read ? 'shadow-sm bg-opacity-100' : 'opacity-70'}`}
            >
              <div className="flex items-start gap-4">
                {/* Icon */}
                <span className="flex-shrink-0 mt-0.5">
                  {getNotificationIcon(notification.type)}
                </span>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className={`text-sm ${!notification.is_read ? 'font-semibold text-gray-900' : 'font-medium text-gray-700'}`}>
                        {say.title(notification.title)}
                      </p>
                      <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded mt-1 ${
                        notification.type.startsWith('whatsapp_') 
                          ? 'bg-[#25D366]/20 text-[#128C7E]' 
                          : 'bg-white/80 text-gray-600'
                      }`}>
                        {getTypeLabel(notification.type)}
                      </span>
                    </div>
                    
                    <span className="text-xs text-gray-400 whitespace-nowrap">
                      {formatDate(notification.created_at)}
                    </span>
                  </div>

                  <p className="text-sm text-gray-600 mt-2 whitespace-pre-line">
                    {say.message(notification.message, notification.type)}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 mt-3">
                    {notification.link && (
                      <Link
                        href={notification.link}
                        onClick={() => !notification.is_read && markAsRead(notification.id)}
                        className={`flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white rounded-lg transition-colors ${
                          notification.type.startsWith('whatsapp_')
                            ? 'bg-[#25D366] hover:bg-[#128C7E]'
                            : 'bg-primary-500 hover:bg-primary-700'
                        }`}
                      >
                        {notification.type.startsWith('whatsapp_') ? t('Open Chat') : t('View')} 
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    )}

                    {!notification.is_read && (
                      <button
                        onClick={() => markAsRead(notification.id)}
                        className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                      >
                        <Check className="h-3 w-3" />
                        {t('Mark Read')}
                      </button>
                    )}

                    <button
                      onClick={() => deleteNotification(notification.id)}
                      className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="h-3 w-3" />
                      {t('Delete')}
                    </button>

                    {notification.email_sent && (
                      <span className="text-xs text-gray-400 inline-flex items-center gap-1">
                        <Mail className="w-3 h-3" />{t('Email sent')}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Load more hint */}
      {filteredNotifications.length >= 100 && (
        <div className="text-center py-4">
          <p className="text-sm text-gray-500">{t('Showing latest 100 notifications')}</p>
        </div>
      )}
    </div>
  )
}