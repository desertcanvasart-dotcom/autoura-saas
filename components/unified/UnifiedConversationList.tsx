'use client'

import { useState, useEffect, useCallback } from 'react'
import { RefreshCw, Loader2, Mail, Archive, User } from 'lucide-react'
import ChannelBadge from './ChannelBadge'
import { showToast } from '@/app/contexts/ToastContext'
import { syncSummary } from '@/lib/email/sync-summary'
import { useI18n } from '@/components/i18n/LanguageProvider'

interface Conversation {
  /** Set while a customer is waiting on us (migration 366). */
  awaiting_reply_since?: string | null
  id: string
  thread_id: string
  client_email: string
  client_name?: string
  subject: string
  last_message_snippet: string
  last_message_at: string
  unread_count: number
  status: string
  client?: { full_name?: string }
}

interface Props {
  onSelectConversation: (conv: Conversation) => void
  selectedConversationId?: string
  userId?: string
}

export default function UnifiedConversationList({ onSelectConversation, selectedConversationId, userId }: Props) {
  const { t, tn } = useI18n()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [filter, setFilter] = useState<'active' | 'archived'>('active')
  // "Waiting on us": a customer wrote and nobody has answered since.
  const [awaitingOnly, setAwaitingOnly] = useState(false)

  const fetchConversations = useCallback(async () => {
    try {
      const params = new URLSearchParams({ status: filter })
      if (search) params.set('search', search)
      if (awaitingOnly) params.set('awaiting', 'true')
      const res = await fetch(`/api/email/conversations?${params}`)
      const data = await res.json()
      if (data.success) setConversations(data.conversations || [])
    } catch {} finally { setLoading(false) }
  }, [filter, search, awaitingOnly])

  useEffect(() => {
    setLoading(true)
    const timer = setTimeout(fetchConversations, 300)
    return () => clearTimeout(timer)
  }, [fetchConversations])

  const handleSync = async () => {
    if (!userId) return
    setSyncing(true)
    try {
      const res = await fetch('/api/email/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, max_results: 50, days_back: 30 }),
      })
      // The answer was ignored, so a refused sync looked like "no new mail".
      const data = await res.json().catch(() => ({ success: false, error: `HTTP ${res.status}` }))
      const summary = syncSummary(res.ok, data, { t, tn })
      showToast(summary.kind, summary.text)
    } catch (err) {
      showToast('error', t('Sync failed: {reason}', { reason: err instanceof Error ? err.message : t('network error') }))
    } finally {
      await fetchConversations()
      setSyncing(false)
    }
  }

  const timeAgo = (date: string) => {
    if (!date) return ''
    const diff = Date.now() - new Date(date).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 60) return `${mins}m`
    const hours = Math.floor(mins / 60)
    if (hours < 24) return `${hours}h`
    return `${Math.floor(hours / 24)}d`
  }

  return (
    <div className="flex flex-col h-full bg-white border-r border-gray-200">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-semibold text-gray-800">{t('Email Conversations')}</h2>
          <button
            onClick={() => setAwaitingOnly(v => !v)}
            className={`text-xs px-2 py-1 rounded-lg font-medium mr-auto ml-2 ${
              awaitingOnly ? 'bg-amber-100 text-amber-800' : 'text-gray-500 hover:bg-gray-100'
            }`}
            title={t('Conversations a customer is waiting on')}
          >
            {t('Waiting on us')}
          </button>
          <button onClick={handleSync} disabled={syncing} className="p-1.5 text-gray-400 hover:text-primary-500 rounded-lg hover:bg-gray-100">
            {syncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          </button>
        </div>
        <div className="relative">
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t('Search...')} className="w-full pl-3 pr-3 py-1.5 text-sm bg-gray-100 border-none rounded-lg focus:bg-white focus:ring-1 focus:ring-primary-500 outline-none" />
        </div>
        <div className="flex gap-1 mt-2">
          <button onClick={() => setFilter('active')} className={`px-2.5 py-1 text-xs rounded-full ${filter === 'active' ? 'bg-primary-500 text-white' : 'text-gray-500 hover:bg-gray-100'}`}>{t('Active', undefined, 'conversations')}</button>
          <button onClick={() => setFilter('archived')} className={`px-2.5 py-1 text-xs rounded-full ${filter === 'archived' ? 'bg-primary-600 text-white' : 'text-gray-500 hover:bg-primary-700'}`}>
            <Archive className="w-3 h-3 inline mr-1" />{t('Archived', undefined, 'conversations')}
          </button>
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>
        ) : conversations.length === 0 ? (
          <div className="text-center py-12 text-gray-400 text-sm">
            <Mail className="w-8 h-8 mx-auto mb-2 opacity-40" />
            {t('No conversations found')}
          </div>
        ) : (
          conversations.map(conv => (
            <button
              key={conv.id}
              onClick={() => onSelectConversation(conv)}
              className={`w-full text-left px-4 py-3 border-b border-gray-100 hover:bg-gray-50 transition-colors ${
                selectedConversationId === conv.id ? 'bg-primary-500/5 border-l-2 border-l-primary-500' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <User className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                    <span className="text-sm font-medium text-gray-800 truncate">
                      {conv.client?.full_name || conv.client_name || conv.client_email || t('Unknown')}
                    </span>
                    {conv.unread_count > 0 && (
                      <span className="bg-primary-500 text-white text-xs w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0">{conv.unread_count}</span>
                    )}
                    {/* Waiting on us, and for how long — dated from the
                        customer's FIRST unanswered message. */}
                    {conv.awaiting_reply_since && (
                      <span className="bg-amber-100 text-amber-800 text-xs px-1.5 py-0.5 rounded-full flex-shrink-0 font-medium">
                        {t('Waiting {time}', { time: timeAgo(conv.awaiting_reply_since) })}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-medium text-gray-700 truncate">{conv.subject || t('(no subject)')}</p>
                  <p className="text-xs text-gray-400 truncate mt-0.5">{conv.last_message_snippet}</p>
                </div>
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <span className="text-xs text-gray-400">{timeAgo(conv.last_message_at)}</span>
                  <ChannelBadge channel="email" />
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  )
}
