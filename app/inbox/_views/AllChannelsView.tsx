'use client'

import ChatBookingBar from '@/components/booking/ChatBookingBar'
import { chatPhone, chatPhoneText } from '@/lib/whatsapp-phone'
import ChatRequestBar from '@/components/inbox/ChatRequestBar'
import { useEffect, useState, useRef, useCallback } from 'react'
import { useAuth } from '@/app/contexts/AuthContext'
import UnifiedConversationComposer from '@/components/unified/UnifiedConversationComposer'
import type { WebsiteChat } from '@/components/unified/WebsiteCompose'
import LinkedText from '@/components/inbox/LinkedText'
import { renderEmailHtml } from '@/lib/email/render-body'
import EmailAttachments from '@/components/unified/EmailAttachments'
import { emailHtmlToText } from '@/lib/email/polish-email'
import TranslatableEmail from '@/components/inbox/TranslatableEmail'
import { showToast } from '@/app/contexts/ToastContext'
import { conversationTitle } from '@/lib/email/contact-name'
import { syncSummary } from '@/lib/email/sync-summary'
import { Smartphone, Mail, Luggage, MessageCircle, Star, Globe } from 'lucide-react'
import { msg as mark } from '@/lib/i18n/core'
import { useI18n, type I18n } from '@/components/i18n/LanguageProvider'

interface Message {
  id: string
  channel: 'whatsapp' | 'email' | 'trip' | 'website'
  content: string
  subject?: string
  /** Emails: both forms, as received (either can be missing). */
  body_text?: string | null
  body_html?: string | null
  direction: 'inbound' | 'outbound'
  message_at: string
  status?: string
  is_read?: boolean
  media_url?: string
  /** Set when the file lives in OUR private bucket — read it through the
   *  signed-URL route, never as a direct link. */
  media_storage_path?: string
  media_type?: string
  attachments?: any[]
  /** Trip chat messages: the trip they belong to (a reply goes back there). */
  itinerary_id?: string | null
  /** Website chat: who wrote it, and how the team's answer reached them. */
  author?: 'visitor' | 'ai' | 'team'
  sender_name?: string | null
  delivered_at?: string | null
  away_at?: string | null
  away_channel?: 'email' | 'whatsapp' | 'none' | null
  away_error?: string | null
}

interface Conversation {
  id: string
  contact_name: string
  contact_email: string | null
  contact_phone: string | null
  whatsapp_conversation_id: string | null
  last_message_at: string | null
  last_message_preview: string | null
  last_message_channel: string | null
  unread_messages: number
  total_messages: number
  is_starred: boolean
  status: string
  client?: {
    id: string
    full_name: string
    email: string
    phone: string
    nationality?: string
  }
  assigned_to?: {
    id: string
    name: string
    email: string
  }
  messages?: Message[]
  website_chat?: WebsiteChat | null
}

/** A message's channel, as its bubble says it. */
const CHANNEL: Record<string, string> = { email: mark('email'), trip: mark('trip') }

/** Said by the team: the dark bubble. */
const ours = (m: Message) => m.direction === 'outbound' && m.author !== 'ai'

/** How an answer in the website chat reached the visitor. */
function reached(m: Message, t: I18n['t']): string {
  if (m.away_channel === 'email') return t('Sent by email')
  if (m.away_channel === 'whatsapp') return t('Sent by WhatsApp')
  if (m.delivered_at) return t('Shown in the chat')
  if (m.away_channel === 'none') return `${t('Waits in the chat.')} ${m.away_error ? t(m.away_error) : ''}`.trim()
  return t('On its way')
}

/**
 * The trip of the conversation's latest trip-chat message, and whether the
 * conversation's latest message of all came through trip chat — a reply then
 * goes back to the trip page, not out as an email.
 */
function latestTrip(messages: Message[] | undefined): { itineraryId: string; lastWasTrip: boolean } | null {
  const sorted = [...(messages ?? [])].sort((a, b) => a.message_at.localeCompare(b.message_at))
  const trip = [...sorted].reverse().find(m => m.channel === 'trip' && m.itinerary_id)
  if (!trip?.itinerary_id) return null
  return { itineraryId: trip.itinerary_id, lastWasTrip: sorted[sorted.length - 1]?.channel === 'trip' }
}

export default function ConversationsPage() {
  const { t, tn, language, locale } = useI18n()
  const place = language === 'en' ? undefined : locale
  const { user } = useAuth()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)

  // Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('active')
  const [channelFilter, setChannelFilter] = useState('all')

  const messagesEndRef = useRef<HTMLDivElement>(null)
  /** The conversation on screen: an answer for another one comes too late. */
  const openId = useRef<string | null>(null)

  // Fetch conversations
  const fetchConversations = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        status: statusFilter,
        ...(searchTerm && { search: searchTerm }),
        ...(channelFilter !== 'all' && { channel: channelFilter })
      })

      const res = await fetch(`/api/conversations?${params}`)
      const data = await res.json()

      if (data.success) {
        setConversations(data.data || [])
      } else {
        setError(data.error)
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [statusFilter, searchTerm, channelFilter])

  // Fetch single conversation with messages
  const fetchConversation = async (id: string, quiet = false) => {
    if (!quiet) { openId.current = id; setLoadingMessages(true) }
    try {
      const res = await fetch(`/api/conversations/${id}?include_messages=true`)
      const data = await res.json()

      if (data.success && openId.current === id) {
        setSelectedConversation(data.data)

        // Mark as read
        if (data.data.unread_messages > 0) {
          await fetch(`/api/conversations/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'mark_read' })
          })
          // Update local state
          setConversations(prev =>
            prev.map(c => c.id === id ? { ...c, unread_messages: 0 } : c)
          )
        }
      }
    } catch (err: any) {
      console.error('Error fetching conversation:', err)
    } finally {
      if (!quiet) setLoadingMessages(false)
    }
  }

  // Toggle star
  const toggleStar = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    const conv = conversations.find(c => c.id === id)
    if (!conv) return

    await fetch(`/api/conversations/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: conv.is_starred ? 'unstar' : 'star' })
    })

    setConversations(prev =>
      prev.map(c => c.id === id ? { ...c, is_starred: !c.is_starred } : c)
    )
  }

  // Initial fetch
  useEffect(() => {
    fetchConversations()
  }, [fetchConversations])

  // Opened from a link (Copilot's "Open conversation"): /conversations?id=…
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('id')
    if (id) fetchConversation(id)
  }, [])

  // A visitor in the website chat waits for the answer: look again every few
  // seconds while their conversation is open.
  const liveChat = selectedConversation?.website_chat ? selectedConversation.id : null
  useEffect(() => {
    if (!liveChat) return
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void fetchConversation(liveChat, true) }, 8_000)
    return () => clearInterval(timer)
  }, [liveChat])

  // Scroll to bottom when there is something new
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [selectedConversation?.id, selectedConversation?.messages?.at(-1)?.id])

  // Format time
  const formatTime = (dateStr: string | null) => {
    if (!dateStr) return ''
    const date = new Date(dateStr)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))

    if (days === 0) {
      return date.toLocaleTimeString(place, { hour: '2-digit', minute: '2-digit' })
    } else if (days === 1) {
      return t('Yesterday')
    } else if (days < 7) {
      return date.toLocaleDateString(place, { weekday: 'short' })
    } else {
      return date.toLocaleDateString(place, { month: 'short', day: 'numeric' })
    }
  }

  // Get channel icon
  const getChannelIcon = (channel: string | null) => {
    switch (channel) {
      case 'whatsapp': return <Smartphone className="w-3.5 h-3.5" />
      case 'email': return <Mail className="w-3.5 h-3.5" />
      case 'website': return <Globe className="w-3.5 h-3.5" />
      case 'trip': return <Luggage className="w-3.5 h-3.5" />
      default: return <MessageCircle className="w-3.5 h-3.5" />
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">{t('Loading conversations...')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">{t('Conversations')}</h1>
            <p className="text-sm text-gray-500 mt-1">
              {t('WhatsApp, email, trip chat and website chat in one place')}
            </p>
          </div>
          <button
            onClick={async () => {
              if (!user?.id || syncing) return
              setSyncing(true)
              try {
                const res = await fetch('/api/email/sync', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ user_id: user.id, max_results: 50, days_back: 30 })
                })
                const data = await res.json().catch(() => ({ success: false, error: `HTTP ${res.status}` }))
                const summary = syncSummary(res.ok, data, { t, tn })
                showToast(summary.kind, summary.text)
              } catch (err: any) {
                showToast('error', t('Sync failed: {reason}', { reason: t(err?.message || 'network error') }))
              } finally {
                // The list is reloaded whatever happened: the scheduled sync
                // may have stored mail since the page opened.
                await fetchConversations()
                setSyncing(false)
              }
            }}
            disabled={syncing}
            className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-60"
          >
            {syncing ? t('Syncing…') : t('Sync Emails')}
          </button>
        </div>
      </div>

      <div className="flex h-[calc(100vh_-_120px_-_var(--app-chrome))] overflow-hidden">
        {/* Left Panel - Conversation List */}
        <div className="w-96 min-h-0 bg-white border-r border-gray-200 flex flex-col">
          {/* Search & Filters */}
          <div className="p-4 border-b border-gray-200 space-y-3">
            <input
              type="text"
              placeholder={t('Search conversations...')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
            <div className="flex gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs"
              >
                <option value="active">{t('Active', undefined, 'conversations')}</option>
                <option value="archived">{t('Archived', undefined, 'conversations')}</option>
                <option value="all">{t('All', undefined, 'conversations')}</option>
              </select>
              <select
                value={channelFilter}
                onChange={(e) => setChannelFilter(e.target.value)}
                className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs"
              >
                <option value="all">{t('All Channels')}</option>
                <option value="whatsapp">{t('WhatsApp Only')}</option>
                <option value="email">{t('Email Only')}</option>
                <option value="trip">{t('Trip Chat Only')}</option>
                <option value="website">{t('Website Chat Only')}</option>
              </select>
            </div>
          </div>

          {/* Conversation List */}
          <div className="flex-1 overflow-y-auto">
            {conversations.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                <MessageCircle className="w-10 h-10 mx-auto text-gray-300" />
                <p className="mt-2 font-medium">{t('No conversations')}</p>
                <p className="text-sm">{t('Conversations will appear here when customers message you')}</p>
              </div>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv.id}
                  onClick={() => fetchConversation(conv.id)}
                  className={`p-4 border-b border-gray-100 cursor-pointer hover:bg-gray-50 transition-colors ${
                    selectedConversation?.id === conv.id ? 'bg-primary-50 border-l-4 border-l-primary-500' : ''
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      {/* Avatar */}
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center text-white font-semibold text-lg flex-shrink-0">
                        {conversationTitle(conv).charAt(0).toUpperCase() || '?'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className={`font-semibold truncate ${conv.unread_messages > 0 ? 'text-gray-900' : 'text-gray-700'}`}>
                            {conversationTitle(conv)}
                          </h3>
                          {conv.unread_messages > 0 && (
                            <span className="px-2 py-0.5 bg-primary-500 text-white text-xs font-bold rounded-full">
                              {conv.unread_messages}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-sm text-gray-500 mt-0.5">
                          <span>{getChannelIcon(conv.last_message_channel)}</span>
                          <span className="truncate">
                            {conv.last_message_preview || t('No messages yet')}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-xs text-gray-400">
                          {conv.contact_phone && (
                            <span className="inline-flex items-center gap-1"><Smartphone className="w-3 h-3" /> {chatPhone(conv.contact_phone)?.slice(-4) ?? t('No number')}</span>
                          )}
                          {conv.contact_email && (
                            <span className="inline-flex items-center gap-1 min-w-0"><Mail className="w-3 h-3 shrink-0" /> <span className="truncate">{conv.contact_email}</span></span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 ml-2">
                      <span className="text-xs text-gray-400">
                        {formatTime(conv.last_message_at)}
                      </span>
                      <button
                        onClick={(e) => toggleStar(conv.id, e)}
                        className="text-lg hover:scale-110 transition-transform"
                      >
                        <Star className={`w-5 h-5 ${conv.is_starred ? 'fill-amber-400 text-amber-400' : 'text-gray-400'}`} />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Panel - Conversation Detail */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-gray-100">
          {selectedConversation ? (
            <>
              {/* Conversation Header */}
              <div className="bg-white border-b border-gray-200 px-6 py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center text-white font-semibold text-xl">
                      {conversationTitle(selectedConversation).charAt(0).toUpperCase() || '?'}
                    </div>
                    <div>
                      <h2 className="text-lg font-semibold text-gray-900">
                        {conversationTitle(selectedConversation)}
                      </h2>
                      <div className="flex items-center gap-3 text-sm text-gray-500">
                        {selectedConversation.contact_phone && (
                          <span className="inline-flex items-center gap-1"><Smartphone className="w-4 h-4" /> {chatPhoneText(selectedConversation.contact_phone, t)}</span>
                        )}
                        {selectedConversation.contact_email && (
                          <span className="inline-flex items-center gap-1"><Mail className="w-4 h-4" /> {selectedConversation.contact_email}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedConversation.client && (
                      <a
                        href={`/clients/${selectedConversation.client.id}`}
                        className="px-3 py-1.5 bg-gray-100 text-gray-700 text-sm rounded-lg hover:bg-gray-200 transition-colors"
                      >
                        {t('View Client')}
                      </a>
                    )}
                    <button
                      onClick={() => toggleStar(selectedConversation.id, { stopPropagation: () => {} } as React.MouseEvent)}
                      className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      <Star className={`w-5 h-5 ${selectedConversation.is_starred ? 'fill-amber-400 text-amber-400' : 'text-gray-400'}`} />
                    </button>
                  </div>
                </div>
              </div>

              <ChatRequestBar
                key={`request-${selectedConversation.id}`}
                lookup={{ conversation: selectedConversation.id }}
                refreshKey={`${selectedConversation.client?.id ?? ''}-${selectedConversation.messages?.length ?? 0}`}
              />
              <ChatBookingBar
                key={selectedConversation.id}
                lookup={selectedConversation.client
                  ? { client: selectedConversation.client.id }
                  : { phone: chatPhone(selectedConversation.contact_phone), email: selectedConversation.contact_email }}
                chat={{ channel: selectedConversation.whatsapp_conversation_id ? 'whatsapp' : 'email', conversation_id: selectedConversation.id }}
                refreshKey={selectedConversation.messages?.length ?? 0}
              />

              {/* Messages */}
              <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
                {loadingMessages ? (
                  <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
                    <p className="mt-2 text-sm text-gray-500">{t('Loading messages...')}</p>
                  </div>
                ) : selectedConversation.messages?.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <MessageCircle className="w-10 h-10 mx-auto text-gray-300" />
                    <p className="mt-2">{t('No messages yet')}</p>
                    <p className="text-sm">{t('Start the conversation below')}</p>
                  </div>
                ) : (
                  <>
                    {selectedConversation.messages?.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex ${msg.direction === 'outbound' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`${msg.channel === 'email' ? 'max-w-[85%]' : 'max-w-[70%]'} rounded-2xl px-4 py-3 ${
                            msg.author === 'ai' ? 'bg-primary-50 text-gray-800 rounded-br-md' // the website's AI, not us
                              : ours(msg)
                              ? 'bg-primary-500 text-white rounded-br-md'
                              : 'bg-white text-gray-900 rounded-bl-md shadow-sm'
                          }`}
                        >
                          {/* Channel indicator */}
                          <div className={`flex items-center gap-1 text-xs mb-1 ${
                            ours(msg) ? 'text-primary-200' : 'text-gray-400'
                          }`}>
                            <span>{getChannelIcon(msg.channel)}</span>
                            <span className={language === 'en' ? 'capitalize' : 'inline-block first-letter:uppercase'}>{msg.channel === 'website' ? [t('Website chat'), msg.author === 'ai' ? t('AI') : msg.sender_name].filter(Boolean).join(' · ') : msg.channel === 'whatsapp' ? 'WhatsApp' : t(CHANNEL[msg.channel] ?? msg.channel)}</span>
                            {msg.subject && (
                              <span className="ml-1">· {msg.subject}</span>
                            )}
                          </div>

                          {/* Message content */}
                          {msg.channel === 'email' && msg.direction === 'inbound' ? (
                            // An email the customer sent: readable in the reader's language.
                            !msg.body_text && msg.body_html ? (
                              // Sent as HTML only: `content` is just Gmail's short preview.
                              <TranslatableEmail text={emailHtmlToText(msg.body_html)}>
                                <div className="email-body-content overflow-x-auto" dangerouslySetInnerHTML={{ __html: renderEmailHtml(msg.body_html) }} />
                              </TranslatableEmail>
                            ) : (
                              <TranslatableEmail text={msg.content || ''}>
                                <p className="whitespace-pre-wrap break-words"><LinkedText text={msg.content} /></p>
                              </TranslatableEmail>
                            )
                          ) : msg.channel === 'email' ? (
                            <p className="whitespace-pre-wrap break-words"><LinkedText text={msg.content} /></p>
                          ) : (
                            <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                          )}

                          {/* An email's files: open or download (they were not shown here). */}
                          {msg.channel === 'email' && (
                            <EmailAttachments messageId={msg.id} attachments={msg.attachments} />
                          )}

                          {/* Media attachment */}
                          {/* Media we stored ourselves lives in a PRIVATE
                              bucket and is reached through the route that
                              re-checks permission and signs a short-lived URL.
                              media_url is a link someone else hosts (Twilio's
                              inbound media, an outbound PDF) — still direct. */}
                          {(msg.media_storage_path || msg.media_url) && (
                            <a
                              href={msg.media_storage_path ? `/api/whatsapp/media/${msg.id}` : msg.media_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`block mt-2 text-sm underline ${
                                ours(msg) ? 'text-primary-200' : 'text-primary-500'
                              }`}
                            >
                              {t('View attachment ({type})', { type: msg.media_type || t('file') })}
                            </a>
                          )}

                          {/* Timestamp */}
                          <div className={`text-xs mt-1 ${
                            ours(msg) ? 'text-primary-200' : 'text-gray-400'
                          }`}>
                            {new Date(msg.message_at).toLocaleString(place, {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                            {msg.author === 'team' && <span className="ml-2">{reached(msg, t)}</span>}
                            {msg.direction === 'outbound' && msg.status && (
                              <span className="ml-2">
                                {msg.status === 'read' ? '✓✓' : msg.status === 'delivered' ? '✓✓' : '✓'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                    <div ref={messagesEndRef} />
                  </>
                )}
              </div>

              {/* Channel-aware composer: rich email + copilot, or WhatsApp + copilot */}
              {user?.id && (
                <UnifiedConversationComposer
                  conversation={{
                    id: selectedConversation.id,
                    contact_name: selectedConversation.contact_name,
                    contact_email: selectedConversation.contact_email,
                    contact_phone: selectedConversation.contact_phone,
                    whatsapp_conversation_id: selectedConversation.whatsapp_conversation_id,
                  }}
                  userId={user.id}
                  trip={latestTrip(selectedConversation.messages)}
                  website={selectedConversation.website_chat ? { chat: selectedConversation.website_chat, last: selectedConversation.messages?.at(-1)?.channel === 'website' } : null}
                  messageCount={selectedConversation.messages?.length}
                  onSent={() => {
                    fetchConversation(selectedConversation.id, !!selectedConversation.website_chat)
                    fetchConversations()
                  }}
                />
              )}
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-gray-500">
              <div className="text-center">
                <MessageCircle className="w-14 h-14 mx-auto text-gray-300" />
                <p className="mt-4 text-xl font-medium">{t('Select a conversation')}</p>
                <p className="text-sm mt-1">{t('Choose a conversation from the list to view messages')}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
