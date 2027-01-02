'use client'
import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react'
import { useDismissOnOutside } from '@/lib/use-dismiss-on-outside'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  MessageSquare, Send, Phone, User, Clock, Paperclip,
  Calculator, RefreshCw, Plus, CheckCheck, Check,
  AlertCircle, X, Languages, ChevronDown, Loader2,
  Trash2, UserPlus, Users, History, ArrowRight,
  Settings, Filter, UserCheck, UserX, Ban, ArrowDown
} from 'lucide-react'
import UnknownPrices from '@/components/copilot/UnknownPrices'
import CopilotSuggestPanel from '@/components/CopilotSuggestPanel'
import { showToast } from '@/app/contexts/ToastContext'
import MessageMedia, { hasMedia } from '@/components/whatsapp/MessageMedia'
import { mediaLabel, previewIn } from '@/lib/whatsapp/last-message'
import { isPhotoMessage, photoLine, photoRead } from '@/lib/whatsapp/photo-text'
import VoiceRecorder from '@/components/whatsapp/VoiceRecorder'
import { SENDABLE_ACCEPT, checkSendable } from '@/lib/whatsapp/attachments'
import { messageWords } from '@/lib/whatsapp/transcript'
import { requestBadgeRefresh } from '@/lib/use-inbox-unread'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { stashConversation, toUrlBase64 } from '@/lib/grid-handoff'
import type { ParseMode } from '@/components/inbox/ParseChoice'
import NotOnTeamNotice from '@/components/inbox/NotOnTeamNotice'
import ChatMenu from '@/components/whatsapp/ChatMenu'
import { useRole } from '@/hooks/useRole'
import { useBlockedNumbers } from '@/components/whatsapp/useBlockedNumbers'
import { findBlocked } from '@/lib/whatsapp-blocked'
import MessageBox from '@/components/whatsapp/MessageBox'
import PolishBar from '@/components/whatsapp/PolishBar'
import ChatBookingBar from '@/components/booking/ChatBookingBar'
import { chatPhone, chatPhoneText } from '@/lib/whatsapp-phone'
import ChatRequestBar from '@/components/inbox/ChatRequestBar'
import FollowUpNotice from '@/components/whatsapp/FollowUpNotice'
import { useStickToBottom } from '@/components/whatsapp/useStickToBottom'
import { MESSAGE_PAGE, mayHaveOlder, mergeNewest, prependOlder } from '@/lib/whatsapp/message-pages'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { localSize } from '@/lib/i18n/size'

// Supported languages for translation
const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'it', name: 'Italian' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'ru', name: 'Russian' },
  { code: 'zh', name: 'Chinese' },
  { code: 'ja', name: 'Japanese' },
  { code: 'ar', name: 'Arabic' },
  { code: 'nl', name: 'Dutch' },
  { code: 'pl', name: 'Polish' },
  { code: 'tr', name: 'Turkish' },
  { code: 'hi', name: 'Hindi' },
  { code: 'th', name: 'Thai' },
  { code: 'ko', name: 'Korean' },
]

// Alias for backward compatibility
const QUICK_LANGUAGES = SUPPORTED_LANGUAGES

interface SalesAgent {
  id: string
  name: string
  email: string | null
  phone: string | null
  avatar_url: string | null
  is_active: boolean
  is_available: boolean
  current_conversations: number
  max_conversations: number
}

interface Conversation {
  id: string
  phone_number: string
  /** Shown when WhatsApp gave no number. */
  wa_username?: string | null
  client_id: string | null
  client_name: string | null
  last_message: string | null
  last_message_at: string | null
  unread_count: number
  status: string
  assigned_agent_id: string | null
  assigned_at: string | null
  assigned_agent?: SalesAgent | null
  last_agent?: SalesAgent | null
  clients?: {
    id: string
    full_name: string
    email: string
    client_code: string
  } | null
}

/** Their number, or their WhatsApp username when they did not share it. */
const addressText = (c: { phone_number: string; wa_username?: string | null }, t: (english: string) => string) =>
  chatPhone(c.phone_number) ?? (c.wa_username ? `@${c.wa_username} · ${chatPhoneText(c.phone_number, t)}` : chatPhoneText(c.phone_number, t))

interface Message {
  id: string
  conversation_id: string
  message_sid: string
  direction: 'inbound' | 'outbound'
  message_body: string
  media_url: string | null
  media_type?: string | null
  media_storage_path?: string | null
  media_filename?: string | null
  metadata?: unknown
  status: string
  sent_at: string
  /** Our own message: who sent it. */
  sent_by_name?: string | null
}

interface Activity {
  id: string
  conversation_id: string
  agent_id: string | null
  action_type: string
  action_details: any
  created_at: string
  agent?: SalesAgent | null
}

// ============================================
// AGENT AVATAR COMPONENT
// ============================================
function AgentAvatar({ agent, size = 'sm' }: { agent: SalesAgent | null; size?: 'sm' | 'md' | 'lg' }) {
  const sizeClasses = {
    sm: 'w-6 h-6 text-xs',
    md: 'w-8 h-8 text-sm',
    lg: 'w-10 h-10 text-base'
  }

  if (!agent) {
    return (
      <div className={`${sizeClasses[size]} bg-gray-200 rounded-full flex items-center justify-center`}>
        <User className="w-3 h-3 text-gray-400" />
      </div>
    )
  }

  if (agent.avatar_url) {
    return (
      <img 
        src={agent.avatar_url} 
        alt={agent.name}
        className={`${sizeClasses[size]} rounded-full object-cover`}
      />
    )
  }

  const initials = agent.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
  const colors = ['bg-primary-600', 'bg-blue-500', 'bg-amber-500', 'bg-green-600', 'bg-gray-500', 'bg-primary-400']
  const colorIndex = agent.name.charCodeAt(0) % colors.length

  return (
    <div className={`${sizeClasses[size]} ${colors[colorIndex]} rounded-full flex items-center justify-center text-white font-medium`}>
      {initials}
    </div>
  )
}

// ============================================
// AGENT SELECTOR DROPDOWN
// ============================================
function AgentSelector({ 
  agents, 
  selectedAgent, 
  onSelect, 
  onClaim,
  isLoading 
}: { 
  agents: SalesAgent[]
  selectedAgent: SalesAgent | null
  onSelect: (agentId: string | null) => void
  onClaim: () => void
  isLoading: boolean
}) {
  const { t } = useI18n()
  const [isOpen, setIsOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  // No backdrop: the old fixed-inset-0 layer swallowed the press that closed
  // it — see lib/use-dismiss-on-outside.ts (ported, AUT-W02).
  useDismissOnOutside(isOpen, rootRef, () => setIsOpen(false))

  return (
    <div className="relative" ref={rootRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={isLoading}
        className="flex items-center gap-2 px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50"
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : selectedAgent ? (
          <>
            <AgentAvatar agent={selectedAgent} size="sm" />
            <span className="font-medium truncate max-w-[100px]">{selectedAgent.name}</span>
          </>
        ) : (
          <>
            <UserX className="w-4 h-4 text-gray-400" />
            <span className="text-gray-600">{t('Nobody yet', undefined, 'conversations')}</span>
          </>
        )}
        <ChevronDown className="w-4 h-4 text-gray-400" />
      </button>

      {isOpen && (
        <>
          <div className="absolute right-0 mt-1 w-64 bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-80 overflow-y-auto">
            {/* Claim Button */}
            <button
              onClick={() => { onClaim(); setIsOpen(false) }}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-green-50 text-green-700 border-b border-gray-100"
            >
              <UserPlus className="w-4 h-4" />
              <span className="font-medium">{t('Claim for myself')}</span>
            </button>

            {/* Unassign Option */}
            <button
              onClick={() => { onSelect(null); setIsOpen(false) }}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50 border-b border-gray-100"
            >
              <UserX className="w-4 h-4 text-gray-400" />
              <span>{t('Nobody (unassign)')}</span>
            </button>

            {/* Agent List */}
            <div className="py-1">
              <p className="px-3 py-1 text-xs font-medium text-gray-400 uppercase">{t('Assign to')}</p>
              {agents.filter(a => a.is_active).map(agent => (
                <button
                  key={agent.id}
                  onClick={() => { onSelect(agent.id); setIsOpen(false) }}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50 ${
                    selectedAgent?.id === agent.id ? 'bg-blue-50' : ''
                  }`}
                >
                  <AgentAvatar agent={agent} size="sm" />
                  <div className="flex-1 text-left">
                    <p className="font-medium">{agent.name}</p>
                    <p className="text-xs text-gray-500">
                      {[t('{count}/{max} chats', { count: agent.current_conversations, max: agent.max_conversations }), !agent.is_available && t('Away')].filter(Boolean).join(' • ')}
                    </p>
                  </div>
                  {selectedAgent?.id === agent.id && (
                    <Check className="w-4 h-4 text-blue-500" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

// ============================================
// ACTIVITY PANEL
// ============================================
function ActivityPanel({ 
  activities, 
  isLoading 
}: { 
  activities: Activity[]
  isLoading: boolean 
}) {
  const { t, locale } = useI18n()
  const getActionIcon = (type: string) => {
    switch (type) {
      case 'claimed': return <UserPlus className="w-3.5 h-3.5 text-green-500" />
      case 'assigned': return <UserCheck className="w-3.5 h-3.5 text-blue-500" />
      case 'auto_assigned': return <Users className="w-3.5 h-3.5 text-primary-500" />
      case 'transferred': return <ArrowRight className="w-3.5 h-3.5 text-amber-500" />
      case 'unassigned': return <UserX className="w-3.5 h-3.5 text-gray-400" />
      case 'replied': return <MessageSquare className="w-3.5 h-3.5 text-green-500" />
      case 'status_changed': return <Settings className="w-3.5 h-3.5 text-gray-500" />
      default: return <History className="w-3.5 h-3.5 text-gray-400" />
    }
  }

  const getActionText = (activity: Activity) => {
    const name = activity.agent?.name || t('Unknown')
    switch (activity.action_type) {
      case 'claimed': return t('{name} claimed this conversation', { name })
      case 'assigned': return t('Assigned to {name}', { name })
      case 'auto_assigned': return t('Auto-assigned to {name}', { name })
      case 'transferred': return t('Transferred to {name}', { name })
      case 'unassigned': return t('Conversation unassigned')
      case 'replied': return t('{name} replied', { name })
      case 'status_changed': return t('Status changed by {name}', { name })
      default: return activity.action_type
    }
  }

  const formatTime = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffMins = Math.floor((now.getTime() - date.getTime()) / (1000 * 60))
    
    if (diffMins < 1) return t('Just now')
    if (diffMins < 60) return t('{count}m ago', { count: diffMins })
    if (diffMins < 1440) return t('{count}h ago', { count: Math.floor(diffMins / 60) })
    return date.toLocaleDateString(locale, { day: 'numeric', month: 'short' })
  }

  if (isLoading) {
    return (
      <div className="p-4 flex items-center justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
      </div>
    )
  }

  if (activities.length === 0) {
    return (
      <div className="p-4 text-center text-gray-500 text-sm">
        {t('No activity yet')}
      </div>
    )
  }

  return (
    <div className="p-3 space-y-2 max-h-60 overflow-y-auto">
      {activities.map(activity => (
        <div key={activity.id} className="flex items-start gap-2 text-xs">
          <div className="mt-0.5">{getActionIcon(activity.action_type)}</div>
          <div className="flex-1">
            <p className="text-gray-700">{getActionText(activity)}</p>
            <p className="text-gray-400">{formatTime(activity.created_at)}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

// ============================================
// DELETE CONFIRMATION MODAL
// ============================================
function DeleteConfirmationModal({
  conversation,
  onConfirm,
  onCancel,
  isDeleting
}: {
  conversation: Conversation
  onConfirm: () => void
  onCancel: () => void
  isDeleting: boolean
}) {
  const { t } = useI18n()
  const displayName = conversation.client_name || conversation.clients?.full_name || addressText(conversation, t)

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 bg-red-50 border-b border-red-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
              <Trash2 className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900">{t('Delete Conversation')}</h3>
              <p className="text-sm text-gray-600">{t('This action will hide the conversation')}</p>
            </div>
          </div>
        </div>
        <div className="p-6">
          <p className="text-sm text-gray-700 mb-4">{t('Are you sure you want to delete the conversation with:')}</p>
          <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">
                <User className="w-5 h-5 text-gray-500" />
              </div>
              <div>
                <p className="font-medium text-gray-900">{displayName}</p>
                <p className="text-sm text-gray-500">{addressText(conversation, t)}</p>
              </div>
            </div>
          </div>
          <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
            <p className="text-xs text-amber-800">
              <strong>{t('Note:')}</strong> {t('The conversation will be hidden from your inbox. Messages are not permanently deleted - they will reappear if the customer sends a new message.')}
            </p>
          </div>
        </div>
        <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex gap-3">
          <button onClick={onCancel} disabled={isDeleting} className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-100 disabled:opacity-50">
            {t('Cancel')}
          </button>
          <button onClick={onConfirm} disabled={isDeleting} className="flex-1 px-4 py-2.5 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 disabled:bg-red-300 flex items-center justify-center gap-2">
            {isDeleting ? <><Loader2 className="w-4 h-4 animate-spin" />{t('Deleting...')}</> : <><Trash2 className="w-4 h-4" />{t('Delete')}</>}
          </button>
        </div>
      </div>
    </div>
  )
}

// ============================================
// AGENTS MANAGEMENT MODAL
// ============================================
function AgentsManagementModal({
  agents,
  onClose,
  onRefresh
}: {
  agents: SalesAgent[]
  onClose: () => void
  onRefresh: () => void
}) {
  const { t, tn } = useI18n()
  const dialog = useConfirmDialog()
  const [newAgentName, setNewAgentName] = useState('')
  const [newAgentEmail, setNewAgentEmail] = useState('')
  const [isAdding, setIsAdding] = useState(false)

  const addAgent = async () => {
    if (!newAgentName.trim()) return
    setIsAdding(true)
    try {
      const res = await fetch('/api/whatsapp/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newAgentName.trim(), email: newAgentEmail.trim() || null })
      })
      if (res.ok) {
        setNewAgentName('')
        setNewAgentEmail('')
        onRefresh()
      }
    } catch (error) {
      console.error('Error adding agent:', error)
    } finally {
      setIsAdding(false)
    }
  }

  const toggleAgentAvailability = async (agent: SalesAgent) => {
    try {
      await fetch('/api/whatsapp/agents', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: agent.id, is_available: !agent.is_available })
      })
      onRefresh()
    } catch (error) {
      console.error('Error updating agent:', error)
    }
  }

  const deleteAgent = async (agentId: string) => {
    if (!(await dialog.confirm({ message: t('Are you sure you want to deactivate this agent?'), variant: 'danger', confirmText: t('Deactivate') }))) return
    try {
      await fetch(`/api/whatsapp/agents?id=${agentId}`, { method: 'DELETE' })
      onRefresh()
    } catch (error) {
      console.error('Error deleting agent:', error)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary-600" />
            <h3 className="text-lg font-bold text-gray-900">{t('Sales Agents')}</h3>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded"><X className="w-5 h-5 text-gray-500" /></button>
        </div>

        <div className="p-6">
          {/* Add New Agent */}
          <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
            <h4 className="text-sm font-medium text-gray-700 mb-3">{t('Add New Agent')}</h4>
            <div className="flex gap-2">
              <input
                type="text"
                value={newAgentName}
                onChange={(e) => setNewAgentName(e.target.value)}
                placeholder={t('Agent name')}
                className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500"
              />
              <input
                type="email"
                value={newAgentEmail}
                onChange={(e) => setNewAgentEmail(e.target.value)}
                placeholder={t('Email (optional)')}
                className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500"
              />
              <button
                onClick={addAgent}
                disabled={!newAgentName.trim() || isAdding}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 disabled:opacity-50"
              >
                {isAdding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Agent List */}
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {agents.length === 0 ? (
              <p className="text-center text-gray-500 py-4">{t('No agents yet. Add one above.')}</p>
            ) : (
              agents.map(agent => (
                <div key={agent.id} className={`flex items-center gap-3 p-3 rounded-lg border ${agent.is_active ? 'border-gray-200' : 'border-red-200 bg-red-50'}`}>
                  <AgentAvatar agent={agent} size="md" />
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{agent.name}</p>
                    <p className="text-xs text-gray-500">
                      {agent.email || t('No email')} • {tn(agent.current_conversations, { one: '{count} active chat', other: '{count} active chats' })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleAgentAvailability(agent)}
                      className={`px-2 py-1 text-xs rounded-full ${
                        agent.is_available 
                          ? 'bg-green-100 text-green-700' 
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {agent.is_available ? t('Available') : t('Away')}
                    </button>
                    <button
                      onClick={() => deleteAgent(agent.id)}
                      className="p-1 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================
// MAIN COMPONENT
// ============================================
export default function WhatsAppInboxPage() {
  const { t, language, locale } = useI18n()
  const router = useRouter()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null)
  // Blocked numbers (migration 465): managers block a sender from the header.
  const { canAccess, isViewer } = useRole()
  const canBlock = canAccess(['admin', 'manager'])
  const blockedNumbers = useBlockedNumbers()
  const blockDialog = useConfirmDialog()
  const [blockBusy, setBlockBusy] = useState(false)
  const [acceptedDraftId, setAcceptedDraftId] = useState<string | null>(null)
  const [unknownPrices, setUnknownPrices] = useState<string[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState('')
  // The customer's trips ahead (ChatBookingBar), and the message being added as an extra.
  const [tripCount, setTripCount] = useState(0)
  const [extraFrom, setExtraFrom] = useState<string | null>(null)
  const endExtra = useCallback(() => setExtraFrom(null), [])
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [messagesLoading, setMessagesLoading] = useState(false)
  // Stick to the newest message only while the reader is at the bottom (or sent it):
  // the 15-second refetch must not drag someone reading older messages back down.
  const chatScroll = useStickToBottom({
    conversationId: selectedConversation?.id,
    lastMessageId: messages.length ? messages[messages.length - 1].id : null,
    loading: messagesLoading,
  })
  // Older messages, a page at a time (lib/whatsapp/message-pages.ts).
  const [hasOlder, setHasOlder] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const openConversationRef = useRef<string | null>(null)
  // Where the reader was before older messages went in above, to keep them there.
  const keepPlaceRef = useRef<{ height: number; top: number } | null>(null)
  const [sending, setSending] = useState(false)
  // Why a typed message would be refused (components/whatsapp/FollowUpNotice): 24 hours over, or they said stop.
  const [refusal, setRefusal] = useState<string | null>(null)
  // A voice note being recorded or reviewed takes the send box's place.
  const [voiceActive, setVoiceActive] = useState(false)
  // A file chosen with the attach button; the typed text goes with it as the caption.
  const [attachedFile, setAttachedFile] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const composerFormRef = useRef<HTMLFormElement>(null)
  const [showNewChat, setShowNewChat] = useState(false)
  const [newPhoneNumber, setNewPhoneNumber] = useState('')

  // Agents state
  const [agents, setAgents] = useState<SalesAgent[]>([])
  const [currentAgentId, setCurrentAgentId] = useState<string | null>(null) // The logged-in agent
  const [agentsRead, setAgentsRead] = useState(false)
  // Not on the team list: answering a chat cannot make it theirs.
  const nobodyOnTeam = agentsRead && !currentAgentId && !isViewer
  // Whether chats fill a request card here (ChatRequestBar says). Where they do
  // not, "Quote this chat" stays in sight.
  const [readsRequests, setReadsRequests] = useState(true)
  const [showAgentsModal, setShowAgentsModal] = useState(false)
  const [assigningConversation, setAssigningConversation] = useState(false)

  // Activity state
  const [activities, setActivities] = useState<Activity[]>([])
  const [activitiesLoading, setActivitiesLoading] = useState(false)
  const [showActivity, setShowActivity] = useState(false)

  // Filter state
  const [filterMode, setFilterMode] = useState<'all' | 'mine' | 'unassigned'>('all')

  // Delete state
  const [conversationToDelete, setConversationToDelete] = useState<Conversation | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Translation state
  const [translationEnabled, setTranslationEnabled] = useState(false)
  const [translatedMessage, setTranslatedMessage] = useState('')
  const [isTranslating, setIsTranslating] = useState(false)
  const [customerLanguage, setCustomerLanguage] = useState('es') // Target language for outgoing messages
  // The language incoming messages are read in: the one they use the app in, until they pick another.
  const [readIn, setAgentLanguage] = useState<string | null>(null)
  const agentLanguage = readIn ?? language
  const [showLanguageSelector, setShowLanguageSelector] = useState(false)
  const [showAgentLanguageSelector, setShowAgentLanguageSelector] = useState(false)
  const [incomingTranslations, setIncomingTranslations] = useState<Record<string, string>>({})
  const [translatingMessageIds, setTranslatingMessageIds] = useState<Set<string>>(new Set())
  const [showOriginalMap, setShowOriginalMap] = useState<Record<string, boolean>>({})

  const languageName = (code: string) => t(QUICK_LANGUAGES.find(l => l.code === code)?.name ?? code, undefined, 'language')
  // Inside a sentence: not capitalised outside English.
  const inSentence = (code: string) => language === 'en' ? languageName(code) : languageName(code).toLocaleLowerCase(locale)

  // Fetch agents
  const fetchAgents = useCallback(async () => {
    try {
      const res = await fetch('/api/whatsapp/agents')
      if (res.ok) {
        const data = await res.json()
        setAgents(data.agents || [])
        // Who "Mine" and "Claim for myself" mean (the route works it out).
        setCurrentAgentId(data.current_agent_id ?? null)
        setAgentsRead(true)
      }
    } catch (error) {
      console.error('Error fetching agents:', error)
    }
  }, [])

  // Fetch conversations
  const fetchConversations = useCallback(async (showLoader = true) => {
    // "Mine" with no agent of your own is nobody's conversations — not, as it
    // was, everyone's.
    if (filterMode === 'mine' && !currentAgentId) {
      setConversations([])
      if (showLoader) setLoading(false)
      return
    }
    if (showLoader) setLoading(true)
    try {
      let url = `/api/whatsapp/conversations?search=${searchQuery}`
      if (filterMode === 'mine' && currentAgentId) {
        url += `&agent_id=${currentAgentId}`
      } else if (filterMode === 'unassigned') {
        url += '&unassigned_only=true'
      }
      const res = await fetch(url)
      if (res.ok) {
        const data = await res.json()
        setConversations(data.conversations || [])
      }
    } catch (error) {
      console.error('Error fetching conversations:', error)
    } finally {
      if (showLoader) setLoading(false)
    }
  }, [searchQuery, filterMode, currentAgentId])

  // Fetch messages
  // showLoader = opening the chat: its newest page. Without it (the 15-second
  // refetch), the newest page is merged in and older pages already loaded stay.
  const fetchMessages = useCallback(async (conversationId: string, showLoader = true) => {
    if (showLoader) {
      setMessagesLoading(true)
      openConversationRef.current = conversationId
    }
    try {
      const res = await fetch(`/api/whatsapp/messages?conversation_id=${conversationId}&limit=${MESSAGE_PAGE}`)
      if (res.ok) {
        const data = await res.json()
        const page: Message[] = data.messages || []
        if (openConversationRef.current !== conversationId) return
        if (showLoader) {
          setMessages(page)
          setHasOlder(mayHaveOlder(page.length))
        } else {
          setMessages(prev => mergeNewest(prev, page, conversationId))
        }
      }
    } catch (error) {
      console.error('Error fetching messages:', error)
    } finally {
      // A chat opened since then keeps its own spinner.
      if (showLoader && openConversationRef.current === conversationId) setMessagesLoading(false)
    }
  }, [])

  // "Show older messages": the page before the oldest one shown.
  const loadOlder = async () => {
    const conversationId = openConversationRef.current
    const oldest = messages[0]
    if (!conversationId || !oldest || loadingOlder) return
    setLoadingOlder(true)
    try {
      const res = await fetch(`/api/whatsapp/messages?conversation_id=${conversationId}&limit=${MESSAGE_PAGE}&before=${encodeURIComponent(oldest.sent_at)}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const page: Message[] = (await res.json()).messages || []
      if (openConversationRef.current !== conversationId) return
      const known = new Set(messages.map(m => m.id))
      const added = page.filter(m => !known.has(m.id)).length
      const el = chatScroll.containerRef.current
      if (el && added > 0) keepPlaceRef.current = { height: el.scrollHeight, top: el.scrollTop }
      setMessages(prev => prependOlder(prev, page))
      setHasOlder(mayHaveOlder(page.length, added))
    } catch (error) {
      console.error('Error fetching older messages:', error)
      showToast('error', t('Could not load older messages'))
    } finally {
      setLoadingOlder(false)
    }
  }

  // Older messages went in above: keep the reader on what they were reading.
  useLayoutEffect(() => {
    const keep = keepPlaceRef.current
    const el = chatScroll.containerRef.current
    if (!keep || !el) return
    keepPlaceRef.current = null
    el.scrollTop = keep.top + (el.scrollHeight - keep.height)
  }, [messages, chatScroll.containerRef])

  // Fetch activity
  const fetchActivity = useCallback(async (conversationId: string) => {
    setActivitiesLoading(true)
    try {
      const res = await fetch(`/api/whatsapp/activity?conversation_id=${conversationId}&limit=20`)
      if (res.ok) {
        const data = await res.json()
        setActivities(data.activities || [])
      }
    } catch (error) {
      console.error('Error fetching activity:', error)
    } finally {
      setActivitiesLoading(false)
    }
  }, [])

  // Answering a chat nobody holds makes it yours (lib/inbox/who-replied): show
  // it on the chat and in the list without waiting for a reload.
  const showNewOwner = (conversationId: string, owner: { id: string } | null | undefined) => {
    if (!owner) {
      if (nobodyOnTeam && !selectedConversation?.assigned_agent) showToast('warning', t('Sent, but this chat still has no owner: your login is not linked to anyone on the team.'))
      return
    }
    const agent = agents.find(a => a.id === owner.id)
    if (!agent) return
    const give = (c: Conversation) => (c.id === conversationId ? { ...c, assigned_agent: agent } : c)
    setConversations(prev => prev.map(give))
    setSelectedConversation(prev => (prev ? give(prev) : prev))
    fetchActivity(conversationId)
  }

  // The list is read again after a voice note or a follow-up: the open chat's
  // owner follows it.
  useEffect(() => {
    setSelectedConversation(prev => {
      const listed = prev && !prev.assigned_agent ? conversations.find(c => c.id === prev.id) : null
      return prev && listed?.assigned_agent ? { ...prev, assigned_agent: listed.assigned_agent } : prev
    })
  }, [conversations])

  // Assign conversation
  const assignConversation = async (agentId: string | null, action: string = 'assign') => {
    if (!selectedConversation) return
    setAssigningConversation(true)
    try {
      const res = await fetch('/api/whatsapp/conversations/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversation_id: selectedConversation.id,
          agent_id: agentId,
          action
        })
      })
      if (res.ok) {
        const data = await res.json()
        setSelectedConversation(data.conversation)
        setConversations(prev => prev.map(c => c.id === data.conversation.id ? { ...c, ...data.conversation } : c))
        fetchActivity(selectedConversation.id)
      }
    } catch (error) {
      console.error('Error assigning conversation:', error)
    } finally {
      setAssigningConversation(false)
    }
  }

  // Claim conversation
  const claimConversation = () => {
    if (currentAgentId) {
      assignConversation(currentAgentId, 'claim')
    } else {
      showToast('warning', t('Your login is not linked to anyone on the team yet. See the note above the chats.'))
    }
  }

  // Mark as read
  const markAsRead = async (conversationId: string) => {
    try {
      await fetch('/api/whatsapp/conversations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversation_id: conversationId, action: 'mark_read' })
      })
      setConversations(prev => prev.map(c => c.id === conversationId ? { ...c, unread_count: 0 } : c))
      requestBadgeRefresh() // the sidebar's WhatsApp count drops now, not in a minute
    } catch (error) {
      console.error('Error marking as read:', error)
    }
  }

  // A message that lands in the conversation you have open is read — you are
  // looking at it (the list refreshes every 15s). Otherwise the sidebar would
  // count it as unread until you clicked away and back.
  const selectedBlock = selectedConversation ? findBlocked(blockedNumbers.blocked, selectedConversation.phone_number) : null

  const chatName = selectedConversation ? selectedConversation.client_name || selectedConversation.clients?.full_name || addressText(selectedConversation, t) : ''

  const toggleBlock = async () => {
    if (!selectedConversation || blockBusy) return
    const phone = selectedConversation.phone_number
    const who = chatPhone(phone) ?? (selectedConversation.client_name || t('This person'))
    if (!selectedBlock) {
      const ok = await blockDialog.confirm({
        title: chatPhone(phone) ? t('Block this number?') : t('Block this person?'),
        message: t('New WhatsApp messages from {who} will be ignored: not shown in the inbox, no notification, no lead, no AI reply. They can still send to your number — this blocks inside Autoura only. You can unblock it any time.', { who }),
        variant: 'danger',
        confirmText: t('Block'),
      })
      if (!ok) return
    }
    setBlockBusy(true)
    const r = selectedBlock ? await blockedNumbers.unblock(phone) : await blockedNumbers.block(phone)
    setBlockBusy(false)
    if (r.ok) showToast('success', selectedBlock ? t('{who} unblocked', { who }) : t('{who} blocked', { who }))
    else showToast('error', t(r.error))
  }

  const openUnread = conversations.find(c => c.id === selectedConversation?.id)?.unread_count ?? 0
  useEffect(() => {
    if (selectedConversation && openUnread > 0 && document.visibilityState === 'visible') {
      markAsRead(selectedConversation.id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedConversation?.id, openUnread])

  // Delete conversation
  const handleDeleteConversation = async () => {
    if (!conversationToDelete) return
    setIsDeleting(true)
    try {
      const res = await fetch(`/api/whatsapp/conversations?id=${conversationToDelete.id}`, { method: 'DELETE' })
      if (res.ok) {
        setConversations(prev => prev.filter(c => c.id !== conversationToDelete.id))
        requestBadgeRefresh()
        if (selectedConversation?.id === conversationToDelete.id) {
          setSelectedConversation(null)
          setMessages([])
        }
        setConversationToDelete(null)
      }
    } catch (error) {
      console.error('Error deleting conversation:', error)
    } finally {
      setIsDeleting(false)
    }
  }

  // Translation functions - support any language to any language
  const translateOutgoing = async (text: string, targetLang: string): Promise<string | null> => {
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Use default action for auto-detect source language -> target language
        body: JSON.stringify({ text, targetLanguage: targetLang })
      })
      const data = await res.json()
      return data.success && data.data?.translatedText ? data.data.translatedText : null
    } catch { return null }
  }

  const translateIncoming = async (text: string, targetLang: string = 'en'): Promise<string | null> => {
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Translate to agent's preferred language (default: English)
        body: JSON.stringify({ text, targetLanguage: targetLang })
      })
      const data = await res.json()
      return data.success && data.data?.translatedText ? data.data.translatedText : null
    } catch { return null }
  }

  const handleTranslateMessage = async (messageId: string, messageBody: string) => {
    if (incomingTranslations[messageId] || translatingMessageIds.has(messageId)) return
    setTranslatingMessageIds(prev => new Set(prev).add(messageId))
    // Translate to agent's preferred language
    const translation = await translateIncoming(messageBody, agentLanguage)
    if (translation) setIncomingTranslations(prev => ({ ...prev, [messageId]: translation }))
    setTranslatingMessageIds(prev => { const s = new Set(prev); s.delete(messageId); return s })
  }

  // Send message
  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if ((!newMessage.trim() && !attachedFile) || !selectedConversation || sending) return
    setSending(true)
    try {
      let messageToSend = newMessage.trim()
      if (translationEnabled && translatedMessage) messageToSend = translatedMessage
      // A file: sent with the typed text as its caption (/api/whatsapp/attachment).
      if (attachedFile) {
        const form = new FormData()
        form.append('conversation_id', selectedConversation.id)
        form.append('file', attachedFile)
        if (messageToSend) form.append('caption', messageToSend)
        const res = await fetch('/api/whatsapp/attachment', { method: 'POST', body: form })
        const data = await res.json().catch(() => ({}))
        if (!res.ok || !data.success) {
          showToast('error', t(data.error || 'The file could not be sent.'))
          return
        }
        chatScroll.followNext()
        setMessages(prev => [...prev, data.message])
        showNewOwner(selectedConversation.id, data.assigned_to)
        setAttachedFile(null)
        setNewMessage('')
        setTranslatedMessage('')
        setConversations(prev => prev.map(c =>
          c.id === selectedConversation.id ? { ...c, last_message: messageToSend || `📎 ${attachedFile.name}`, last_message_at: new Date().toISOString() } : c
        ))
        return
      }
      const res = await fetch('/api/whatsapp/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversation_id: selectedConversation.id, message: messageToSend })
      })
      if (res.ok) {
        const data = await res.json()
        chatScroll.followNext()
        setMessages(prev => [...prev, data.message])
        showNewOwner(selectedConversation.id, data.assigned_to)
        setNewMessage('')
        setTranslatedMessage('')
        setConversations(prev => prev.map(c =>
          c.id === selectedConversation.id ? { ...c, last_message: messageToSend, last_message_at: new Date().toISOString() } : c
        ))
        // Mark the copilot draft as sent (if one was used)
        if (acceptedDraftId) {
          fetch(`/api/ai/suggest-reply/${acceptedDraftId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'mark_sent',
              send_message_id: data.twilio_sid,
              edited_body: messageToSend,
            }),
          }).catch(() => {})
          setAcceptedDraftId(null)
          setUnknownPrices([])
        }
        // Log reply activity
        if (currentAgentId) {
          fetch('/api/whatsapp/activity', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              conversation_id: selectedConversation.id,
              agent_id: currentAgentId,
              action_type: 'replied'
            })
          })
        }
      }
    } catch (error) {
      console.error('Error sending message:', error)
    } finally {
      setSending(false)
    }
  }

  // Start new conversation
  const startNewConversation = async () => {
    if (!newPhoneNumber.trim()) return
    try {
      const res = await fetch('/api/whatsapp/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone_number: newPhoneNumber.trim() })
      })
      if (res.ok) {
        const data = await res.json()
        setShowNewChat(false)
        setNewPhoneNumber('')
        fetchConversations(false)
        setSelectedConversation(data.conversation)
        fetchMessages(data.conversation.id, true)
      }
    } catch (error) {
      console.error('Error starting conversation:', error)
    }
  }

  // Read the whole chat into the Quote Builder, or into a trip plan
  const [readingPhotos, setReadingPhotos] = useState(false)
  const parseConversation = async (mode: ParseMode = 'price') => {
    if (!selectedConversation || messages.length === 0 || readingPhotos) return
    // The customer's photos are read first (lib/whatsapp/read-photo.ts): a
    // plan sent as screenshots used to reach the parse as "[Photo]".
    let read: Record<string, string> = {}
    if (messages.some(m => m.direction === 'inbound' && isPhotoMessage(m) && !photoRead(m.metadata))) {
      setReadingPhotos(true)
      try {
        const res = await fetch(`/api/whatsapp/conversations/${selectedConversation.id}/read-photos`, { method: 'POST' })
        const json = await res.json().catch(() => null)
        if (json?.success) read = json.read ?? {}
      } catch (err) {
        console.error('Reading the photos failed:', err)
      } finally {
        setReadingPhotos(false)
      }
    }
    const said = (m: Message) => {
      const words = messageWords(m)
      if (words) return words
      if (!hasMedia(m)) return ''
      if (m.id in read) return read[m.id] ? `[${mediaLabel(m.media_type)}: ${read[m.id].replace(/\s+/g, ' ').trim()}]` : `[${mediaLabel(m.media_type)}]`
      return isPhotoMessage(m) ? photoLine(m.metadata, mediaLabel(m.media_type)) : `[${mediaLabel(m.media_type)}]`
    }
    const conversationText = messages.map(m => `${m.direction === 'inbound' ? 'Client' : 'Agent'}: ${said(m)}`).join('\n')
    // The pricing grid is the pricing engine: it parses the conversation into
    // days, prices them, and saves onto the CRM client. The text goes by
    // sessionStorage, not the URL (lib/grid-handoff.ts).
    const handoff = stashConversation(conversationText)
    const known = chatPhone(selectedConversation.phone_number)
    const phone: { phone?: string } = known ? { phone: known } : {}
    const params = new URLSearchParams(handoff
      ? { handoff, source: 'whatsapp', ...phone }
      : { conversation: toUrlBase64(conversationText), encoded: 'base64', source: 'whatsapp', ...phone })
    if (selectedConversation.client_id) params.set('clientId', selectedConversation.client_id)
    const clientName = selectedConversation.clients?.full_name || selectedConversation.client_name
    if (clientName) params.set('clientName', clientName)
    if (selectedConversation.clients?.email) params.set('email', selectedConversation.clients.email)
    // Plan first: the days without a price (docs/plans/TRIP-PLAN-FIRST.md).
    router.push(`${mode === 'plan' ? '/trip-plans/new' : '/pricing-grid'}?${params.toString()}`)
  }

  // Select conversation
  const selectConversation = (conv: Conversation) => {
    setSelectedConversation(conv)
    setRefusal(null) // until FollowUpNotice has read this conversation's rules
    fetchMessages(conv.id, true)
    fetchActivity(conv.id)
    if (conv.unread_count > 0) markAsRead(conv.id)
    setAttachedFile(null)
    setNewMessage('')
    setTripCount(0)
    setExtraFrom(null)
    setTranslatedMessage('')
    setAcceptedDraftId(null)
    setUnknownPrices([])
    setIncomingTranslations({})
    setShowOriginalMap({})
  }

  // Effects
  useEffect(() => { fetchConversations(true); fetchAgents() }, [])
  useEffect(() => { const t = setTimeout(() => fetchConversations(false), 300); return () => clearTimeout(t) }, [searchQuery, filterMode])
  useEffect(() => {
    if (!translationEnabled || !newMessage.trim()) { setTranslatedMessage(''); setIsTranslating(false); return }
    setIsTranslating(true)
    const t = setTimeout(async () => {
      const result = await translateOutgoing(newMessage.trim(), customerLanguage)
      setTranslatedMessage(result || '')
      setIsTranslating(false)
    }, 500)
    return () => clearTimeout(t)
  }, [newMessage, customerLanguage, translationEnabled])
  useEffect(() => {
    if (translationEnabled && messages.length > 0) {
      messages.forEach(msg => { const words = messageWords(msg); if (msg.direction === 'inbound' && words && !incomingTranslations[msg.id]) handleTranslateMessage(msg.id, words) })
    }
  }, [translationEnabled, messages, agentLanguage])
  useEffect(() => {
    const interval = setInterval(() => {
      fetchConversations(false)
      if (selectedConversation) fetchMessages(selectedConversation.id, false)
    }, 15000)
    return () => clearInterval(interval)
  }, [selectedConversation?.id])

  const formatTime = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))
    if (diffDays === 0) return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
    if (diffDays === 1) return t('Yesterday')
    if (diffDays < 7) return date.toLocaleDateString(locale, { weekday: 'short' })
    return date.toLocaleDateString(locale, { day: 'numeric', month: 'short' })
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'read': return <CheckCheck className="w-3.5 h-3.5 text-blue-500" />
      case 'delivered': return <CheckCheck className="w-3.5 h-3.5 text-gray-400" />
      case 'sent': return <Check className="w-3.5 h-3.5 text-gray-400" />
      case 'failed': return <AlertCircle className="w-3.5 h-3.5 text-red-500" />
      default: return <Clock className="w-3.5 h-3.5 text-gray-300" />
    }
  }

  return (
    <div className="flex h-[calc(100vh_-_64px_-_var(--app-chrome))] bg-gray-100">
      {/* Modals */}
      {conversationToDelete && <DeleteConfirmationModal conversation={conversationToDelete} onConfirm={handleDeleteConversation} onCancel={() => setConversationToDelete(null)} isDeleting={isDeleting} />}
      {showAgentsModal && <AgentsManagementModal agents={agents} onClose={() => setShowAgentsModal(false)} onRefresh={fetchAgents} />}

      {/* Conversations List */}
      <div className="w-96 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-2xl font-semibold text-gray-900">{t('WhatsApp Inbox')}</h1>
            <div className="flex items-center gap-2">
              <button onClick={() => setShowAgentsModal(true)} className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg" title={t('Manage Agents')}>
                <Users className="w-4 h-4" />
              </button>
              <button onClick={() => fetchConversations(false)} className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg">
                <RefreshCw className="w-4 h-4" />
              </button>
              <button onClick={() => setShowNewChat(true)} className="p-2 text-white bg-[#25D366] hover:bg-[#20bd5a] rounded-lg">
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
          
          {/* Filter Tabs */}
          <div className="flex gap-1 mb-3 p-1 bg-gray-100 rounded-lg">
            {[
              { key: 'all', label: t('All', undefined, 'conversations') },
              { key: 'mine', label: t('Mine') },
              { key: 'unassigned', label: t('Nobody yet', undefined, 'conversations') }
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => setFilterMode(tab.key as any)}
                className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  filterMode === tab.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('Search conversations...')}
              className="w-full pl-3 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#25D366]"
            />
          </div>
        </div>

        {nobodyOnTeam && <NotOnTeamNotice onLinked={fetchAgents} />}

        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center h-32"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#25D366]"></div></div>
          ) : conversations.length === 0 ? (
            <div className="p-6 text-center text-gray-500"><MessageSquare className="w-10 h-10 mx-auto mb-2 text-gray-300" /><p className="text-sm">{filterMode === 'mine' && !currentAgentId ? t('Your login is not linked to anyone on the team yet, so no chat can be yours. See the note above.') : t('No conversations')}</p></div>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => selectConversation(conv)}
                className={`group p-3 border-b border-gray-100 cursor-pointer hover:bg-gray-50 transition-colors ${selectedConversation?.id === conv.id ? 'bg-[#25D366]/10' : ''}`}
              >
                <div className="flex items-start gap-3">
                  <div className="relative">
                    <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center flex-shrink-0">
                      <User className="w-5 h-5 text-gray-500" />
                    </div>
                    {/* Agent badge */}
                    {conv.assigned_agent && (
                      <div className="absolute -bottom-1 -right-1">
                        <AgentAvatar agent={conv.assigned_agent} size="sm" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-gray-900 truncate">{conv.client_name || conv.clients?.full_name || addressText(conv, t)}</p>
                      <div className="flex items-center gap-1">
                        {conv.last_message_at && <span className="text-xs text-gray-500">{formatTime(conv.last_message_at)}</span>}
                        <button onClick={(e) => { e.stopPropagation(); setConversationToDelete(conv) }} className="p-1 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded opacity-0 group-hover:opacity-100 transition-opacity ml-1" title={t('Delete')}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between mt-0.5">
                      <p className="text-xs text-gray-500 truncate pr-2">{conv.last_message ? previewIn(conv.last_message, t) : t('No messages yet')}</p>
                      {conv.unread_count > 0 && <span className="px-1.5 py-0.5 text-xs font-medium bg-[#25D366] text-white rounded-full">{conv.unread_count}</span>}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      {(conv.client_name || conv.clients?.full_name) && <p className="text-xs text-gray-500 truncate">{addressText(conv, t)}</p>}
                      {!conv.assigned_agent && <span className="text-xs text-gray-600 whitespace-nowrap">{t('Nobody yet', undefined, 'conversations')}</span>}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col">
        {selectedConversation ? (
          <>
            {/* Chat Header */}
            <div className="px-4 py-3 bg-white border-b border-gray-200">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm">
                    {selectedConversation.client_id ? (
                      <Link href={`/clients/${selectedConversation.client_id}`} className="font-medium text-gray-900 hover:underline" title={t('Open the client')}>{chatName}</Link>
                    ) : (
                      <>
                        <span className="font-medium text-gray-900">{chatName}</span>
                        <Link href={`/clients/new?phone=${chatPhone(selectedConversation.phone_number) ?? ''}`} className="ml-2 text-primary-700 hover:underline">{t('Add as client')}</Link>
                      </>
                    )}
                  </p>
                  {(chatName !== addressText(selectedConversation, t) || selectedBlock) && (
                    <p className="truncate text-xs text-gray-500">
                      {chatName !== addressText(selectedConversation, t) && addressText(selectedConversation, t)}
                      {selectedBlock && <span className="ml-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-50 text-red-700 text-xs font-medium"><Ban className="w-3 h-3" aria-hidden />{t('Blocked: new messages are ignored')}</span>}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {readingPhotos ? (
                    <span role="status" className="flex items-center gap-2 text-sm text-gray-600"><Loader2 className="w-4 h-4 animate-spin" aria-hidden />{t('Reading photos…')}</span>
                  ) : !readsRequests && !isViewer && (
                    <button type="button" onClick={() => { void parseConversation('price') }} disabled={messages.length === 0} title={t('Reads the days and photos into the Quote Builder')}
                      className="flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                      <Calculator className="w-4 h-4" aria-hidden />{t('Quote this chat')}
                    </button>
                  )}
                  <AgentSelector
                    agents={agents}
                    selectedAgent={selectedConversation.assigned_agent || null}
                    onSelect={(agentId) => assignConversation(agentId, agentId ? 'assign' : 'unassign')}
                    onClaim={claimConversation}
                    isLoading={assigningConversation}
                  />
                  <ChatMenu
                    key={selectedConversation.id}
                    onQuote={mode => { void parseConversation(mode) }}
                    noQuote={messages.length === 0 || readingPhotos}
                    historyOpen={showActivity}
                    onHistory={() => setShowActivity(!showActivity)}
                    block={canBlock ? { on: Boolean(selectedBlock), busy: blockBusy, toggle: () => { void toggleBlock() } } : undefined}
                    onDelete={() => setConversationToDelete(selectedConversation)}
                  />
                </div>
              </div>
              {/* Activity Panel (collapsible) */}
              {showActivity && (
                <div className="mt-3 border-t border-gray-100 pt-3">
                  <div className="flex items-center gap-2 mb-2">
                    <History className="w-4 h-4 text-gray-400" />
                    <span className="text-xs font-medium text-gray-500 uppercase">{t('Activity History')}</span>
                  </div>
                  <ActivityPanel activities={activities} isLoading={activitiesLoading} />
                </div>
              )}
            </div>

            {/* The trip request this chat is about. */}
            <ChatRequestBar
              key={`request-${selectedConversation.id}`}
              lookup={{ whatsapp: selectedConversation.id }}
              refreshKey={`${selectedConversation.client_id ?? ''}-${messages[messages.length - 1]?.id ?? ''}`}
              oneLine
              chatOwner={selectedConversation.assigned_agent?.name}
              onReadsRequests={setReadsRequests}
            />
            {/* The customer's trip, to add an extra they agreed to here. */}
            <ChatBookingBar
              key={`trip-${selectedConversation.id}`}
              lookup={{ whatsapp: selectedConversation.id }}
              chat={{ channel: 'whatsapp', conversation_id: selectedConversation.id }}
              refreshKey={messages[messages.length - 1]?.id ?? ''}
              ask={extraFrom}
              onAskDone={endExtra}
              onBookings={setTripCount}
              onOffer={text => setNewMessage(prev => (prev.trim() ? `${prev.trimEnd()}\n\n${text}` : text))}
            />

            {/* Messages */}
            <div className="relative flex-1 min-h-0 flex flex-col">
            <div ref={chatScroll.containerRef} className="flex-1 overflow-y-auto p-4 bg-[#e5ddd5]" style={{ backgroundImage: 'url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADIAAAAyCAYAAAAeP4ixAAAACXBIWXMAAAsTAAALEwEAmpwYAAABKUlEQVR4nO2YQQ6CMBBF/924cKNXcOFGt3oKvYgLXegFPIArY7yJC1mY6E4MxKhgS0vRQL9k0oQ0M/nJn06BKIqiKIqiqH/BAIANAD+ICsADwArACYAJgH0AVwBaECUAngG4A7AEcATgGIBd+N4WwCWASwBXAB4h2gPwAMAnhN0BuAFwBeAGwCWEXQC4AXAB4QjAJYArAE8QzgGcQzgDcALh8gfuIdwDOIFwdgT3Ee4hHB3BHYRtCPsj2IawPYKvIdz8wE2E6yO4DWHV/0J9hJsjuIqwagT3EJaNYNUIHiPsNII7CMtEcP0/uQ9hZwRXIywTwXWEZSK4irD0H7mOsNQfuYGw1B+5hbDEH7mNsMgfuYuw8B+5j7DAH3mAsNMfuYuwwB95hLCg79EH3ANr+B8AAAAASUVORK5CYII=")' }}>
              {messagesLoading ? (
                <div className="flex items-center justify-center h-full"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#25D366]"></div></div>
              ) : messages.length === 0 ? (
                <div className="flex items-center justify-center h-full"><p className="text-gray-500 bg-white/80 px-4 py-2 rounded-lg">{t('No messages yet')}</p></div>
              ) : (
                <div ref={chatScroll.contentRef} className="space-y-2">
                  {hasOlder ? (
                    <div className="flex justify-center pb-1">
                      <button
                        type="button"
                        onClick={loadOlder}
                        disabled={loadingOlder}
                        className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-gray-700 bg-white/90 rounded-full shadow-sm hover:bg-white disabled:opacity-60"
                      >
                        {loadingOlder && <span className="inline-block h-3 w-3 animate-spin rounded-full border-b-2 border-[#25D366]" />}
                        {loadingOlder ? t('Loading…') : t('Show older messages')}
                      </button>
                    </div>
                  ) : messages.length >= MESSAGE_PAGE ? (
                    <p className="text-center text-xs text-gray-600 pb-1"><span className="bg-white/80 px-2 py-0.5 rounded-full">{t('Start of the conversation')}</span></p>
                  ) : null}
                  {messages.map((msg) => {
                    const isInbound = msg.direction === 'inbound'
                    const hasTranslation = isInbound && incomingTranslations[msg.id]
                    const isTranslatingThis = translatingMessageIds.has(msg.id)
                    const showOriginal = showOriginalMap[msg.id]
                    return (
                      <div key={msg.id} className={`flex ${msg.direction === 'outbound' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[70%] rounded-lg px-3 py-2 shadow-sm ${msg.direction === 'outbound' ? 'bg-[#dcf8c6] rounded-tr-none' : 'bg-white rounded-tl-none'}`}>
                          <MessageMedia message={msg} />
                          {isInbound && translationEnabled && messageWords(msg) && (
                            <div className="flex items-center gap-2 mb-1 pb-1 border-b border-gray-200">
                              {isTranslatingThis ? <span className="flex items-center gap-1 text-xs text-blue-500"><Loader2 className="w-3 h-3 animate-spin" />{t('Translating...')}</span>
                                : hasTranslation ? <button type="button" onClick={() => setShowOriginalMap(p => ({ ...p, [msg.id]: !p[msg.id] }))} className="text-xs text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"><Languages className="w-3 h-3" />{showOriginal ? t('Show {language}', { language: inSentence(agentLanguage) }) : t('Show Original')}</button>
                                : <button onClick={() => handleTranslateMessage(msg.id, messageWords(msg))} className="text-xs text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"><Languages className="w-3 h-3" />{t('Translate')}</button>}
                            </div>
                          )}
                          {(msg.message_body?.trim() || !hasMedia(msg)) && <p className="text-sm text-gray-900 whitespace-pre-wrap">{isInbound && hasTranslation && !showOriginal ? incomingTranslations[msg.id] : msg.message_body}</p>}
                          {isInbound && hasTranslation && !showOriginal && (msg.message_body?.trim()
                            ? <p className="text-xs text-gray-400 mt-1 italic">{t('Original:')} {msg.message_body}</p>
                            // A voice note: its transcript shows above; this is the translation of it.
                            : <p className="text-sm text-gray-900 mt-1 whitespace-pre-wrap"><span className="text-xs text-gray-400">{t('Translation:')} </span>{incomingTranslations[msg.id]}</p>)}
                          <div className="flex items-center justify-end gap-1 mt-1">
                            {isInbound && tripCount > 0 && !isViewer && messageWords(msg) && (
                              <button type="button" onClick={() => setExtraFrom(messageWords(msg))} title={t("Add this to the customer's booking")}
                                className="mr-auto pr-3 inline-flex items-center gap-1 text-xs text-primary-600 hover:underline">
                                <Plus className="w-3 h-3" />{t('Add as extra')}
                              </button>
                            )}
                            {!isInbound && msg.sent_by_name && <span className="text-xs text-gray-600 truncate max-w-[12rem]">{msg.sent_by_name} ·</span>}
                            <span className="text-xs text-gray-500">{new Date(msg.sent_at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</span>
                            {msg.direction === 'outbound' && getStatusIcon(msg.status)}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
            {chatScroll.hasNewBelow && (
              <button
                type="button"
                onClick={chatScroll.scrollToBottom}
                className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-gray-800 shadow-md ring-1 ring-gray-200 hover:bg-gray-50"
              >
                {t('New messages')} <ArrowDown className="w-3.5 h-3.5" aria-hidden />
              </button>
            )}
            </div>

            {/* Message Input */}
            <FollowUpNotice
              key={selectedConversation.id}
              conversationId={selectedConversation.id}
              refreshKey={messages.length}
              onBlocked={setRefusal}
              onSent={saved => {
                chatScroll.followNext()
                setMessages(prev => [...prev, saved as Message])
                if (!selectedConversation.assigned_agent) { fetchConversations(false); if (nobodyOnTeam) showNewOwner(selectedConversation.id, null) }
                setConversations(prev => prev.map(c =>
                  c.id === selectedConversation.id ? { ...c, last_message: (saved as Message).message_body, last_message_at: new Date().toISOString() } : c
                ))
              }}
            />
            <form
              ref={composerFormRef}
              onSubmit={e => {
                // Said now, instead of after a refused send.
                if (refusal) {
                  e.preventDefault()
                  showToast('error', refusal)
                  return
                }
                sendMessage(e)
              }}
              className="px-4 py-3 bg-white border-t border-gray-200"
            >
              {/* One box: the text, its tools under it, and what they answer above it. */}
              <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-gray-300 p-2 focus-within:border-[#25D366] focus-within:ring-1 focus-within:ring-[#25D366]">
              {attachedFile && (
                <div className="order-1 basis-full flex items-center gap-2 rounded-lg bg-gray-50 px-3 py-2 text-sm">
                  <Paperclip className="w-4 h-4 shrink-0 text-gray-500" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-gray-800">{attachedFile.name}</span>
                  <span className="shrink-0 text-xs text-gray-500">{localSize(attachedFile.size < 1024 * 1024 ? `${Math.max(1, Math.round(attachedFile.size / 1024))} KB` : `${(attachedFile.size / (1024 * 1024)).toFixed(1)} MB`, language, locale)}</span>
                  <button type="button" onClick={() => setAttachedFile(null)} className="shrink-0 rounded p-0.5 text-gray-400 hover:text-gray-700" aria-label={t('Remove the file')}><X className="w-4 h-4" /></button>
                </div>
              )}
              {!voiceActive && unknownPrices.length > 0 && <div className="order-1 basis-full empty:hidden"><UnknownPrices prices={unknownPrices} text={newMessage} /></div>}
                {!voiceActive && <MessageBox value={newMessage} onChange={setNewMessage} onSend={() => composerFormRef.current?.requestSubmit()} placeholder={attachedFile ? t('Add a caption (optional)…') : translationEnabled ? t('Type any language → sends in {language}', { language: inSentence(customerLanguage) }) : t('Type a message…')} className="order-2 basis-full bg-transparent !border-0 !shadow-none !ring-0 px-2 py-1.5 text-sm !outline-none" />}
                {!voiceActive && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept={SENDABLE_ACCEPT}
                      className="hidden"
                      onChange={e => {
                        const f = e.target.files?.[0]
                        e.target.value = ''
                        if (!f) return
                        const check = checkSendable({ name: f.name, type: f.type, size: f.size }, t)
                        if (!check.ok) { showToast('error', check.error); return }
                        setAttachedFile(f)
                      }}
                    />
                    <button type="button" onClick={() => fileInputRef.current?.click()} disabled={sending} className="order-3 p-1.5 text-gray-600 hover:text-gray-900 rounded-full hover:bg-gray-100 disabled:opacity-50" title={t('Attach a photo, video or document')} aria-label={t('Attach a file')}>
                      <Paperclip className="w-5 h-5" />
                    </button>
                  </>
                )}
                {/* Kept while a voice note is recorded, so its drafts are still there after. */}
                <div className={voiceActive ? 'hidden' : 'contents'}>
                  <CopilotSuggestPanel
                    key={selectedConversation.id}
                    whatsappConversationId={selectedConversation.id}
                    disabled={sending}
                    onAccept={(text, draftId, prices) => {
                      setNewMessage(text)
                      setAcceptedDraftId(draftId)
                      setUnknownPrices(prices)
                    }}
                  />
                </div>
                {!voiceActive && <PolishBar inBox conversationId={selectedConversation.id} text={newMessage} setText={setNewMessage} disabled={sending} />}
                {!voiceActive && (
                  <button type="button" aria-pressed={translationEnabled} onClick={() => { setTranslationEnabled(!translationEnabled); setTranslatedMessage('') }}
                    className={`order-3 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${translationEnabled ? 'bg-blue-100 text-blue-800' : 'text-gray-700 hover:bg-gray-100'}`}>
                    <Languages className="h-3.5 w-3.5" aria-hidden />{translationEnabled ? t('Translation on') : t('Translate')}
                  </button>
                )}
                {!voiceActive && translationEnabled && (
                  <div className="order-1 flex basis-full flex-wrap items-center gap-3 px-2">
                      {/* Outgoing: Send to customer in this language */}
                      <div className="relative flex items-center gap-1.5">
                        <div className="text-xs text-gray-600">{t('Send in:')}</div>
                        <button type="button" onClick={() => { setShowLanguageSelector(!showLanguageSelector); setShowAgentLanguageSelector(false) }} className="flex items-center gap-2 px-2 py-1 bg-white border border-gray-300 rounded-lg text-xs hover:bg-gray-50">
                          <span>{languageName(customerLanguage)}</span><ChevronDown className="w-4 h-4 text-gray-400" />
                        </button>
                        {showLanguageSelector && (
                          <div className="absolute bottom-full left-0 mb-1 w-48 bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-60 overflow-y-auto">
                            {SUPPORTED_LANGUAGES.map(lang => (
                              <button type="button" key={lang.code} onClick={() => { setCustomerLanguage(lang.code); setShowLanguageSelector(false); setTranslatedMessage('') }} className={`w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50 ${customerLanguage === lang.code ? 'bg-blue-50 text-blue-700' : ''}`}>
                                <span>{languageName(lang.code)}</span>{customerLanguage === lang.code && <Check className="w-4 h-4 ml-auto" />}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      {/* Incoming: Read messages in this language */}
                      <div className="relative flex items-center gap-1.5">
                        <div className="text-xs text-gray-600">{t('Read in:')}</div>
                        <button type="button" onClick={() => { setShowAgentLanguageSelector(!showAgentLanguageSelector); setShowLanguageSelector(false) }} className="flex items-center gap-2 px-2 py-1 bg-white border border-gray-300 rounded-lg text-xs hover:bg-gray-50">
                          <span>{languageName(agentLanguage)}</span><ChevronDown className="w-4 h-4 text-gray-400" />
                        </button>
                        {showAgentLanguageSelector && (
                          <div className="absolute bottom-full left-0 mb-1 w-48 bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-60 overflow-y-auto">
                            {SUPPORTED_LANGUAGES.map(lang => (
                              <button type="button" key={lang.code} onClick={() => { setAgentLanguage(lang.code); setShowAgentLanguageSelector(false); setIncomingTranslations({}) }} className={`w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50 ${agentLanguage === lang.code ? 'bg-green-50 text-green-700' : ''}`}>
                                <span>{languageName(lang.code)}</span>{agentLanguage === lang.code && <Check className="w-4 h-4 ml-auto" />}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      {newMessage && (
                        <span className="text-xs">
                          {isTranslating ? <span className="flex items-center gap-1 text-blue-700"><Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden />{t('Translating…')}</span>
                            : translatedMessage ? null
                            : <span className="text-gray-600">{t('Not translated yet')}</span>}
                        </span>
                      )}
                      {translatedMessage && !isTranslating && (
                        <div className="basis-full rounded-lg bg-blue-50 px-3 py-2">
                          <p className="mb-1 text-xs font-medium text-blue-700">{t('Will send:')}</p>
                          <p className="max-h-32 overflow-y-auto whitespace-pre-wrap text-sm text-gray-800">{translatedMessage}</p>
                        </div>
                      )}
                  </div>
                )}
                {/* Text typed → Send; empty → the microphone (as in WhatsApp). */}
                {!voiceActive && (newMessage.trim() || attachedFile) && <button type="submit" disabled={sending || (translationEnabled && isTranslating)} aria-label={t('Send')} className="order-3 ml-auto p-2 bg-[#25D366] text-white rounded-full hover:bg-[#20bd5a] disabled:opacity-50">
                  {sending ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <Send className="w-5 h-5" />}
                </button>}
                <div className={`order-3 ml-auto flex empty:hidden ${voiceActive ? 'basis-full' : ''}`}>
                <VoiceRecorder
                  conversationId={selectedConversation.id}
                  showIdleButton={!newMessage.trim() && !attachedFile}
                  onActiveChange={setVoiceActive}
                  onError={msg => showToast('error', msg)}
                  onSent={saved => {
                    chatScroll.followNext()
                setMessages(prev => [...prev, saved as Message])
                if (!selectedConversation.assigned_agent) { fetchConversations(false); if (nobodyOnTeam) showNewOwner(selectedConversation.id, null) }
                    setConversations(prev => prev.map(c =>
                      c.id === selectedConversation.id ? { ...c, last_message: `🎤 ${mediaLabel('audio/ogg')}`, last_message_at: new Date().toISOString() } : c
                    ))
                  }}
                />
                </div>
              </div>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center bg-gray-50">
            <div className="text-center">
              <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-4"><MessageSquare className="w-8 h-8 text-gray-400" /></div>
              <h2 className="text-lg font-medium text-gray-900 mb-1">{t('WhatsApp Business')}</h2>
              <p className="text-sm text-gray-500">{t('Select a conversation to start messaging')}</p>
              <div className="mt-4 flex items-center justify-center gap-2 text-xs text-gray-400"><Users className="w-4 h-4" /><span>{t('{count} on the team', { count: agents.length })}</span></div>
            </div>
          </div>
        )}
      </div>

      {/* New Chat Modal */}
      {showNewChat && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-gray-900">{t('New Conversation')}</h2>
              <button onClick={() => setShowNewChat(false)} className="p-1 hover:bg-gray-100 rounded"><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('Phone Number')}</label>
              <div className="flex items-center gap-2">
                <Phone className="w-5 h-5 text-gray-400" />
                <input type="tel" value={newPhoneNumber} onChange={(e) => setNewPhoneNumber(e.target.value)} placeholder="+1234567890" className="flex-1 px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#25D366]" />
              </div>
              <p className="text-xs text-gray-500 mt-1">{t('Include the country code (e.g. +44, +1, +20)')}</p>
            </div>
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowNewChat(false)} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">{t('Cancel')}</button>
              <button onClick={startNewConversation} disabled={!newPhoneNumber.trim()} className="px-4 py-2 text-sm bg-[#25D366] text-white rounded-lg hover:bg-[#20bd5a] disabled:opacity-50">{t('Start Chat')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}