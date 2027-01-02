'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { Bell, Check, X, ExternalLink, Loader2, Trash2, Mail, ConciergeBell, ClipboardList, AlarmClock, AlertTriangle, CheckCircle2, MessageCircle, Smartphone, AtSign, Wallet, PartyPopper } from 'lucide-react'
import { NOTIFICATIONS_REFRESH_EVENT } from '@/lib/use-inbox-unread'
import PushToggle from '@/components/PushToggle'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { useBellWords } from '@/components/i18n/useBellWords'

interface Notification {
  id: string
  team_member_id: string
  type: string
  title: string
  message: string
  link: string | null
  is_read: boolean
  created_at: string
}

/** Background asks closer together than this are dropped. */
const BACKGROUND_GAP_MS = 5000

export default function NotificationBell() {
  const { t } = useI18n()
  const say = useBellWords()
  const [isOpen, setIsOpen] = useState(false)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  // Fetch notifications. Background asks (the timer, the sidebar's signal)
  // wait while one is already under way or one finished a moment ago:
  // on every page load the mount fetch, the sidebar's signal and the first
  // timer overlapped, and the bell asked two or three times in three seconds
  // (measured on the live site, 2026-12-30). Opening the panel always asks.
  const inFlight = useRef(false)
  const lastFetchedAt = useRef(0)
  const trailing = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fetchNotifications = async (force = false) => {
    const wait = lastFetchedAt.current + BACKGROUND_GAP_MS - Date.now()
    if (!force && (inFlight.current || wait > 0)) {
      // Not dropped, only held: the sidebar's signal means new notifications
      // may just have been filed, so one ask follows when the gap is over.
      if (!trailing.current) {
        trailing.current = setTimeout(() => { trailing.current = null; fetchNotifications() }, Math.max(wait, 1000))
      }
      return
    }
    if (inFlight.current) return
    inFlight.current = true
    setLoading(true)
    try {
      const response = await fetch('/api/notifications?limit=10&unreadOnly=false')
      if (response.ok) {
        const data = await response.json()
        if (data.success) {
          const list: Notification[] = data.data || []
          setNotifications(list)
          // The server's count covers every unread notification, not only
          // the ten listed here (the badge stopped at 10).
          setUnreadCount(typeof data.unreadCount === 'number' ? data.unreadCount : list.filter(n => !n.is_read).length)
        }
      }
    } catch (error) {
      console.error('Error fetching notifications:', error)
    } finally {
      lastFetchedAt.current = Date.now()
      inFlight.current = false
      setLoading(false)
    }
  }

  // Fetch on mount and when opened
  useEffect(() => {
    fetchNotifications()

    // Poll every 30 seconds for new notifications, and straight after the
    // sidebar's Gmail check (which is what files new-email notifications).
    // A hidden tab does not ask; it catches up when it is shown again.
    const background = () => { if (document.visibilityState === 'visible') fetchNotifications() }
    const interval = setInterval(background, 30000)
    window.addEventListener(NOTIFICATIONS_REFRESH_EVENT, background)
    document.addEventListener('visibilitychange', background)
    return () => {
      clearInterval(interval)
      if (trailing.current) clearTimeout(trailing.current)
      window.removeEventListener(NOTIFICATIONS_REFRESH_EVENT, background)
      document.removeEventListener('visibilitychange', background)
    }
    // Reads only refs and state setters, so the first render's copy is fine.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (isOpen) {
      fetchNotifications(true)
    }
    // Reads only refs and state setters, so the first render's copy is fine.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current && 
        !dropdownRef.current.contains(event.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Mark notification as read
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
        setUnreadCount(prev => Math.max(0, prev - 1))
      }
    } catch (error) {
      console.error('Error marking notification as read:', error)
    }
  }

  // Mark all as read
  const markAllAsRead = async () => {
    try {
      const response = await fetch('/api/notifications/mark-all-read', {
        method: 'PUT'
      })

      if (response.ok) {
        setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
        setUnreadCount(0)
      }
    } catch (error) {
      console.error('Error marking all as read:', error)
    }
  }

  // Delete single notification
  const deleteNotification = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation() // Prevent triggering other click handlers
    
    try {
      const response = await fetch(`/api/notifications/${id}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        const deletedNotification = notifications.find(n => n.id === id)
        setNotifications(prev => prev.filter(n => n.id !== id))
        // Update unread count if the deleted notification was unread
        if (deletedNotification && !deletedNotification.is_read) {
          setUnreadCount(prev => Math.max(0, prev - 1))
        }
      }
    } catch (error) {
      console.error('Error deleting notification:', error)
    }
  }

  // Clear all notifications
  const clearAllNotifications = async () => {
    if (notifications.length === 0) return
    
    try {
      // One request clears every notification of yours, not only the ones
      // loaded here. The list empties only when the server says it worked,
      // so a failure leaves what is still there on screen.
      const response = await fetch('/api/notifications/clear-all', { method: 'DELETE' })
      if (!response.ok) {
        console.error('Error clearing all notifications:', response.status)
        return
      }
      setNotifications([])
      setUnreadCount(0)
    } catch (error) {
      console.error('Error clearing all notifications:', error)
    }
  }

  // Format relative time
  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffMins < 1) return t('Just now')
    if (diffMins < 60) return t('{count}m', { count: diffMins })
    if (diffHours < 24) return t('{count}h', { count: diffHours })
    if (diffDays === 1) return t('Yesterday')
    return t('{count}d', { count: diffDays })
  }

  // Get icon based on notification type
  const getIcon = (type: string) => {
    switch (type) {
      case 'new_email': return <Mail className="w-5 h-5 text-primary-600" />
      case 'concierge_lead': return <ConciergeBell className="w-5 h-5 text-primary-600" />
      case 'task_assigned': return <ClipboardList className="w-5 h-5 text-primary-600" />
      case 'task_due_soon': return <AlarmClock className="w-5 h-5 text-amber-600" />
      case 'task_overdue': return <AlertTriangle className="w-5 h-5 text-red-600" />
      case 'task_completed': return <CheckCircle2 className="w-5 h-5 text-green-600" />
      case 'whatsapp_account': return <AlertTriangle className="w-5 h-5 text-amber-600" />
      case 'whatsapp_assigned': return <MessageCircle className="w-5 h-5 text-primary-600" />
      case 'whatsapp_new_message': return <Smartphone className="w-5 h-5 text-primary-600" />
      case 'whatsapp_mention': return <AtSign className="w-5 h-5 text-primary-600" />
      case 'invoice_paid': return <Wallet className="w-5 h-5 text-green-600" />
      case 'booking_confirmed': return <PartyPopper className="w-5 h-5 text-green-600" />
      default: return <Bell className="w-5 h-5 text-primary-600" />
    }
  }

  return (
    <div className="relative">
      {/* Bell Button */}
      <button
        ref={buttonRef}
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
        title={t('Notifications')}
      >
        <Bell className="w-5 h-5 text-gray-500" />
        
        {/* Unread Badge */}
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown: the bell sits at the right of the top bar, so the panel
          opens leftwards from the bell's right edge (it used to open
          rightwards, from when the bell lived in the sidebar, and ran off
          the screen). On a phone it spans the screen under the top bar. */}
      {isOpen && (
        <div
          ref={dropdownRef}
          className="fixed inset-x-2 top-14 sm:absolute sm:inset-x-auto sm:top-full sm:right-0 mt-2 sm:w-96 bg-white rounded-xl shadow-xl border border-gray-200 z-[100] overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-gray-50">
            <h3 className="font-semibold text-gray-900 text-sm">{t('Notifications')}</h3>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={markAllAsRead}
                  className="text-xs text-primary-600 hover:text-primary-700 font-medium"
                >
                  {t('Mark all read')}
                </button>
              )}
              {notifications.length > 0 && (
                <>
                  <span className="text-gray-300">•</span>
                  <button
                    onClick={clearAllNotifications}
                    className="text-xs text-red-500 hover:text-red-600 font-medium"
                  >
                    {t('Clear all', undefined, 'alerts')}
                  </button>
                </>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="p-1 hover:bg-gray-200 rounded transition-colors ml-1"
              >
                <X className="w-4 h-4 text-gray-400" />
              </button>
            </div>
          </div>

          {/* Notification List */}
          <div className="max-h-80 overflow-y-auto">
            {loading && notifications.length === 0 ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 text-gray-400 animate-spin" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-8 text-center">
                <Bell className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                <p className="text-sm text-gray-500">{t('No notifications yet')}</p>
              </div>
            ) : (
              notifications.map(notification => (
                <div
                  key={notification.id}
                  className={`group px-4 py-3 border-b border-gray-50 hover:bg-gray-50 transition-colors relative ${
                    !notification.is_read ? 'bg-primary-50/50' : ''
                  }`}
                >
                  {/* Delete button - appears on hover */}
                  <button
                    onClick={(e) => deleteNotification(notification.id, e)}
                    className="absolute top-2 right-2 p-1 rounded hover:bg-red-100 opacity-0 group-hover:opacity-100 transition-opacity"
                    title={t('Delete notification')}
                  >
                    <X className="w-3.5 h-3.5 text-gray-400 hover:text-red-500" />
                  </button>

                  <div className="flex items-start gap-3 pr-6">
                    {/* Icon */}
                    <span className="text-lg flex-shrink-0 mt-0.5">
                      {getIcon(notification.type)}
                    </span>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm ${!notification.is_read ? 'font-medium text-gray-900' : 'text-gray-700'}`}>
                        {say.title(notification.title)}
                      </p>
                      {notification.message && (
                        <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">
                          {say.message(notification.message, notification.type)}
                        </p>
                      )}
                      
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-xs text-gray-400">
                          {formatTime(notification.created_at)}
                        </span>
                        
                        {notification.link && (
                          <Link
                            href={notification.link}
                            onClick={() => {
                              if (!notification.is_read) markAsRead(notification.id)
                              setIsOpen(false)
                            }}
                            className="text-xs text-primary-600 hover:text-primary-700 font-medium flex items-center gap-0.5"
                          >
                            {t('View')} <ExternalLink className="w-2.5 h-2.5" />
                          </Link>
                        )}
                        
                        {!notification.is_read && (
                          <button
                            onClick={() => markAsRead(notification.id)}
                            className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-0.5"
                          >
                            <Check className="w-2.5 h-2.5" /> {t('Read', undefined, 'alert')}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Unread Dot */}
                    {!notification.is_read && (
                      <div className="w-2 h-2 bg-primary-500 rounded-full flex-shrink-0 mt-1.5" />
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2 border-t border-gray-100 bg-gray-50 space-y-1.5">
            {/* Alerts on this phone/computer, even with Autoura closed. */}
            <div className="pt-1">
              <PushToggle variant="light" />
            </div>
            <Link
              href="/notifications"
              onClick={() => setIsOpen(false)}
              className="block text-center text-xs text-primary-600 hover:text-primary-700 font-medium py-1"
            >
              {t('View all notifications')}
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}