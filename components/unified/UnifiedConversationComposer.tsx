'use client'

import { swapSignatureBlock } from '@/lib/email/signature'
import { useEffect, useState } from 'react'
import {
  Sparkles, Loader2, RefreshCw, X, Check, Send, Paperclip, PenLine, MessageSquare, Mail, Reply, ChevronDown, Luggage, Globe,
} from 'lucide-react'
import MessageBox from '@/components/whatsapp/MessageBox'
import FollowUpNotice from '@/components/whatsapp/FollowUpNotice'
import PolishBar from '@/components/whatsapp/PolishBar'
import dynamic from 'next/dynamic'
import RichReplyEditor, { plainTextToHtml, htmlToPlainText } from './RichReplyEditor'
import UnknownPrices from '@/components/copilot/UnknownPrices'
import PricesUsed, { ratesOf } from '@/components/copilot/PricesUsed'
import WebsiteCompose, { type WebsiteChat } from './WebsiteCompose'
import EmailPolishBar from '@/components/inbox/EmailPolishBar'
import { msg } from '@/lib/i18n/core'
import { CONFIDENCE } from '@/lib/copilot-words'
import { localSize } from '@/lib/i18n/size'
import { useI18n } from '@/components/i18n/LanguageProvider'

// Loaded when it is opened: one copy for every screen, outside the pages' own code.
const EmailPreview = dynamic(() => import('@/components/inbox/EmailPreview'), { ssr: false })

type Channel = 'whatsapp' | 'email' | 'trip' | 'website'

interface UnifiedConversation {
  id: string
  contact_name?: string | null
  contact_email?: string | null
  contact_phone?: string | null
  whatsapp_conversation_id?: string | null
}

interface Draft {
  id: string
  draft_body: string
  ai_confidence?: 'high' | 'medium' | 'low' | null
  ai_flags?: { subject?: string | null; rationale?: string | null; pregenerated?: boolean; unknown_prices?: string[] } | null
  /** lib/copilot-suggest: `rates` is the RATES block the model was given (company prompt only). */
  context_used?: { rates?: string | null } | null
}


interface Signature {
  id: string
  name: string
  content: string
  is_default: boolean
}

interface Attachment {
  filename: string
  mimeType: string
  size: number
  data: string
}

interface Props {
  conversation: UnifiedConversation
  userId: string
  /** The client wrote on their trip page: reply there (trip chat), not by email. */
  trip?: { itineraryId: string; lastWasTrip: boolean } | null
  /** Their chat on the company's website, and whether they last wrote there. */
  website?: { chat: WebsiteChat; last: boolean } | null
  /** Read WhatsApp's rules for the chat again when this changes: they may have written. */
  messageCount?: number
  onSent?: () => void
}

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024
const MAX_TOTAL_BYTES = 24 * 1024 * 1024

export default function UnifiedConversationComposer({ conversation, userId, trip, website, messageCount, onSent }: Props) {
  const { t } = useI18n()
  const hasWhatsApp = !!conversation.whatsapp_conversation_id
  const hasEmail = !!conversation.contact_email
  const hasTrip = !!trip?.itineraryId
  const hasWebsite = !!website
  // A reply goes back where the client last wrote: their trip page when that
  // was trip chat — the reply box offered only email, so a trip-chat answer
  // left as an email (2026-12-06).
  const firstChannel = (): Channel => (website?.last ? 'website' : trip?.lastWasTrip ? 'trip' : hasWhatsApp ? 'whatsapp' : hasEmail ? 'email' : hasTrip ? 'trip' : 'website')

  // ---------- Channel selection ----------
  const [channel, setChannel] = useState<Channel>(firstChannel)
  // The email composer (copilot, To, Subject, a tall editor) was always open
  // and took most of the panel, leaving the mail itself a strip to scroll
  // through. It opens on "Reply" now; closing it keeps what was typed.
  const [emailOpen, setEmailOpen] = useState(false)

  // Re-pick channel when conversation changes. Not when a website visitor
  // writes while somebody is typing an email.
  useEffect(() => {
    setChannel(firstChannel())
    setEmailOpen(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation.id, trip?.itineraryId, trip?.lastWasTrip])

  if (!hasWhatsApp && !hasEmail && !hasTrip && !hasWebsite) {
    return (
      <div className="border-t border-gray-200 p-4 text-center text-sm text-gray-400">
        {t('This customer has no reachable channel — add an email or phone number to start messaging.')}
      </div>
    )
  }

  return (
    <div className="border-t border-gray-200 bg-white">
      {/* Channel switcher (only when there is more than one way to reply) */}
      {[hasWhatsApp, hasEmail, hasTrip, hasWebsite].filter(Boolean).length > 1 && (
        <div className="flex items-center gap-2 px-4 py-2 bg-gray-50 border-b border-gray-200">
          <span className="text-xs text-gray-500">{t('Reply via:')}</span>
          {hasWebsite && (
            <button
              onClick={() => setChannel('website')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${
                channel === 'website' ? 'bg-primary-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              <Globe className="w-3 h-3" />
              {t('Website chat')}
            </button>
          )}
          {hasTrip && (
            <button
              onClick={() => setChannel('trip')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${
                channel === 'trip' ? 'bg-amber-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              <Luggage className="w-3 h-3" />
              {t('Trip chat')}
            </button>
          )}
          {hasWhatsApp && <button
            onClick={() => setChannel('whatsapp')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${
              channel === 'whatsapp' ? 'bg-[#25D366] text-white' : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
            }`}
          >
            <MessageSquare className="w-3 h-3" />
            WhatsApp
          </button>}
          {hasEmail && <button
            onClick={() => setChannel('email')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${
              channel === 'email' ? 'bg-primary-500 text-white' : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
            }`}
          >
            <Mail className="w-3 h-3" />
            {t('Email')}
          </button>}
        </div>
      )}

      {channel === 'website' && website ? (
        <WebsiteCompose key={website.chat.id} chat={website.chat} onSent={onSent} />
      ) : channel === 'trip' && trip ? (
        <TripCompose itineraryId={trip.itineraryId} onSent={onSent} />
      ) : channel === 'whatsapp' && hasWhatsApp ? (
        <WhatsAppCompose conversation={conversation} messageCount={messageCount} onSent={onSent} />
      ) : (
        <>
          {!emailOpen && (
            <div className="flex items-center gap-3 px-4 py-3">
              <button
                onClick={() => setEmailOpen(true)}
                className="flex-1 flex items-center gap-2 px-4 py-2.5 text-sm text-left text-gray-500 border border-gray-200 rounded-lg hover:border-primary-500 hover:text-gray-700 transition-colors"
              >
                <Reply className="w-4 h-4 text-primary-500" />
                {t('Reply to {name}…', { name: conversation.contact_email ?? '' })}
              </button>
            </div>
          )}
          {/* Kept mounted while closed, so a draft and copilot suggestions
              survive closing; capped in height so the mail stays readable. */}
          <div className={emailOpen ? 'max-h-[60vh] overflow-y-auto' : 'hidden'}>
            <div className="flex justify-end px-4 pt-2">
              <button
                onClick={() => setEmailOpen(false)}
                className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 px-2 py-1 rounded hover:bg-gray-100"
                title={t('Close the reply box (your draft is kept)')}
              >
                <ChevronDown className="w-3.5 h-3.5" /> {t('Hide reply')}
              </button>
            </div>
            <EmailCompose
              conversation={conversation}
              userId={userId}
              onSent={() => { setEmailOpen(false); onSent?.() }}
            />
          </div>
        </>
      )}
    </div>
  )
}

// ============================================
// WhatsApp branch (plain text + copilot)
// ============================================
function WhatsAppCompose({
  conversation, messageCount, onSent,
}: { conversation: UnifiedConversation; messageCount?: number; onSent?: () => void }) {
  const { t } = useI18n()
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  // Why WhatsApp would refuse a typed message now (FollowUpNotice).
  const [refusal, setRefusal] = useState<string | null>(null)
  const [sent, setSent] = useState(0)

  const [drafts, setDrafts] = useState<Draft[]>([])
  const [generating, setGenerating] = useState(false)
  const [tone, setTone] = useState<string | null>(null)
  const [retrievedCount, setRetrievedCount] = useState(0)
  const [fromPregenerate, setFromPregenerate] = useState(false)
  const [lastParentId, setLastParentId] = useState<string | null>(null)
  const [acceptedDraftId, setAcceptedDraftId] = useState<string | null>(null)
  const [unknownPrices, setUnknownPrices] = useState<string[]>([])
  const [panelError, setPanelError] = useState<string | null>(null)

  useEffect(() => {
    setText(''); setErr(null); setRefusal(null); setDrafts([]); setPanelError(null)
    setAcceptedDraftId(null); setUnknownPrices([]); setFromPregenerate(false); setRetrievedCount(0); setLastParentId(null)
    const wa = conversation.whatsapp_conversation_id
    if (!wa) return
    fetch(`/api/ai/suggest-reply?whatsapp_conversation_id=${wa}`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.success && data.drafts?.length > 0) {
          setDrafts(data.drafts)
          setLastParentId(data.drafts[0]?.id || null)
          setFromPregenerate(data.drafts.some((d: any) => d.ai_flags?.pregenerated))
        }
      })
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation.id])

  const generate = async (regenerate = false) => {
    if (!conversation.whatsapp_conversation_id || generating) return
    setGenerating(true); setPanelError(null)
    try {
      const res = await fetch('/api/ai/suggest-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          whatsapp_conversation_id: conversation.whatsapp_conversation_id,
          count: 2,
          parent_draft_id: regenerate ? lastParentId : null,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        setPanelError(t(data.error || 'Failed to generate drafts'))
        setDrafts([])
      } else {
        setDrafts(data.drafts || [])
        setTone(data.tone || null)
        setRetrievedCount(data.retrieved_count || 0)
        setLastParentId(data.drafts?.[0]?.id || null)
        setFromPregenerate(false)
      }
    } catch (e: any) {
      setPanelError(e?.message || t('Network error'))
    } finally {
      setGenerating(false)
    }
  }

  const accept = (d: Draft) => {
    setText(d.draft_body)
    setAcceptedDraftId(d.id)
    setUnknownPrices(d.ai_flags?.unknown_prices ?? [])
    setDrafts([])
    fetch(`/api/ai/suggest-reply/${d.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'accept' }),
    }).catch(() => {})
  }

  const dismiss = (id: string) => {
    setDrafts((prev) => prev.filter((x) => x.id !== id))
    fetch(`/api/ai/suggest-reply/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'dismiss' }),
    }).catch(() => {})
  }

  const dismissAll = () => {
    const ids = drafts.map((d) => d.id)
    setDrafts([])
    setPanelError(null)
    Promise.all(
      ids.map((id) =>
        fetch(`/api/ai/suggest-reply/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'dismiss' }),
        })
      )
    ).catch(() => {})
  }

  const send = async () => {
    const msg = text.trim()
    if (!conversation.whatsapp_conversation_id || !msg || sending) return
    if (refusal) { setErr(refusal); return }
    setSending(true); setErr(null)
    try {
      const res = await fetch('/api/whatsapp/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversation_id: conversation.whatsapp_conversation_id,
          message: msg,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setErr(t(data.error || 'Send failed'))
        return
      }
      if (acceptedDraftId && data?.twilio_sid) {
        fetch(`/api/ai/suggest-reply/${acceptedDraftId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'mark_sent',
            send_message_id: data.twilio_sid,
            edited_body: msg,
          }),
        }).catch(() => {})
      }
      setText('')
      setAcceptedDraftId(null)
      onSent?.()
    } catch (e: any) {
      setErr(e?.message || t('Network error'))
    } finally {
      setSending(false)
    }
  }

  const confidenceColor = (c?: string | null) =>
    c === 'high' ? 'bg-green-100 text-green-700'
      : c === 'low' ? 'bg-amber-100 text-amber-700'
      : 'bg-gray-100 text-gray-600'

  return (
    <>
      <CopilotHeader
        tone={tone}
        retrievedCount={retrievedCount}
        fromPregenerate={fromPregenerate && drafts.length > 0}
        hasDrafts={drafts.length > 0}
        generating={generating}
        onGenerate={() => generate(false)}
        onRegenerate={() => generate(true)}
        onDismissAll={dismissAll}
        panelError={panelError}
      />

      {drafts.length > 0 && (
        <div className="px-4 pb-3 space-y-2 bg-gradient-to-b from-primary-50/40 to-white">
          {drafts.map((d, idx) => (
            <div key={d.id} className="rounded-lg border border-primary-100 bg-white p-3">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">{t('Option {number}', { number: idx + 1 })}</span>
                  {d.ai_confidence && (
                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${confidenceColor(d.ai_confidence)}`}>{t(CONFIDENCE[d.ai_confidence] ?? d.ai_confidence)}</span>
                  )}
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button onClick={() => accept(d)} className="flex items-center gap-1 text-xs bg-[#25D366] text-white px-2.5 py-1 rounded-full hover:bg-[#20bd5a]">
                    <Check className="w-3 h-3" /> {t('Use')}
                  </button>
                  <button onClick={() => dismiss(d.id)} className="p-1 text-gray-400 hover:text-red-500 rounded">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <UnknownPrices prices={d.ai_flags?.unknown_prices} text={d.draft_body} />
              <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">{d.draft_body}</p>
              {d.ai_flags?.rationale && <p className="mt-1.5 text-xs text-gray-400 italic">{d.ai_flags.rationale}</p>}
            </div>
          ))}
        </div>
      )}

      {conversation.whatsapp_conversation_id && (
        <FollowUpNotice
          key={conversation.whatsapp_conversation_id}
          conversationId={conversation.whatsapp_conversation_id}
          refreshKey={(messageCount ?? 0) + sent}
          onBlocked={setRefusal}
          onSent={() => { setSent(n => n + 1); onSent?.() }}
        />
      )}

      <div className="p-4">
        <UnknownPrices prices={unknownPrices} text={text} />
        <PolishBar conversationId={conversation.whatsapp_conversation_id} text={text} setText={setText} disabled={sending} />
        <div className="flex items-end gap-2">
          <MessageBox
            value={text}
            onChange={setText}
            onSend={send}
            placeholder={t('Type a message… (Shift+Enter for a new line)')}
            className="flex-1 px-4 py-2 text-sm border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#25D366]"
          />
          <button
            onClick={send}
            disabled={sending || !text.trim()}
            className="p-2.5 bg-[#25D366] text-white rounded-full hover:bg-[#20bd5a] disabled:opacity-50"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
        {err && <div className="text-xs text-red-600 mt-2">{err}</div>}
      </div>
    </>
  )
}

// ============================================
// Email branch (rich HTML + signatures + attachments + copilot)
// ============================================
function EmailCompose({
  conversation, userId, onSent,
}: { conversation: UnifiedConversation; userId: string; onSent?: () => void }) {
  const { t, language, locale } = useI18n()
  const [subject, setSubject] = useState('')
  const [bodyHtml, setBodyHtml] = useState('')
  const [showPreview, setShowPreview] = useState(false)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)

  const [drafts, setDrafts] = useState<Draft[]>([])
  const [generating, setGenerating] = useState(false)
  const [retrievedCount, setRetrievedCount] = useState(0)
  const [tone, setTone] = useState<string | null>(null)
  const [panelError, setPanelError] = useState<string | null>(null)
  const [lastParentId, setLastParentId] = useState<string | null>(null)
  const [acceptedDraftId, setAcceptedDraftId] = useState<string | null>(null)
  const [unknownPrices, setUnknownPrices] = useState<string[]>([])
  const [fromPregenerate, setFromPregenerate] = useState(false)
  // The accepted draft's RATES block, shown above the body; why the copilot wrote none.
  const [pricesUsed, setPricesUsed] = useState<string | null>(null)
  const [skipReason, setSkipReason] = useState<string | null>(null)
  // Skipped by automatic pre-writing (shown on open) vs. after a click.
  const [skipWasAuto, setSkipWasAuto] = useState(false)

  const [signatures, setSignatures] = useState<Signature[]>([])
  const [signatureId, setSignatureId] = useState<string | null>(null)

  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [attachErr, setAttachErr] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/email/signatures')
      .then((r) => r.json())
      .then((data) => {
        if (!data?.success) return
        const sigs: Signature[] = data.signatures || []
        setSignatures(sigs)
        const def = sigs.find((s) => s.is_default) || sigs[0] || null
        setSignatureId(def?.id || null)
      })
      .catch(() => {})
  }, [userId])

  useEffect(() => {
    setSubject('')
    setSendError(null); setPanelError(null); setAttachErr(null)
    setAttachments([]); setDrafts([]); setAcceptedDraftId(null); setUnknownPrices([])
    setFromPregenerate(false); setRetrievedCount(0); setLastParentId(null)
    setPricesUsed(null); setSkipReason(null)

    const sig = signatures.find((s) => s.id === signatureId)
    setBodyHtml(sig ? `<p><br/></p>${sigToHtml(sig)}` : '')

    // Fetch any pre-generated drafts for this conversation
    fetch(`/api/ai/suggest-email-reply?unified_conversation_id=${conversation.id}`)
      .then((r) => r.json())
      .then((data) => {
        // Approved in Copilot: the reply opens with it, ready to check and
        // send; sending marks the draft sent (draft_id).
        if (data?.success && data.approved?.body) {
          const draftHtml = plainTextToHtml(data.approved.body)
          setBodyHtml(sig ? `${draftHtml}${sigToHtml(sig)}` : draftHtml)
          if (data.approved.subject) setSubject(data.approved.subject)
          setAcceptedDraftId(data.approved.id)
          setUnknownPrices(data.approved.unknown_prices ?? [])
          setPricesUsed(typeof data.approved.rates === 'string' ? data.approved.rates : null)
          return
        }
        if (data?.success && data.skipped) { setSkipReason(data.skip_reason || msg('not a travel enquiry')); setSkipWasAuto(true) }
        if (data?.success && data.drafts?.length > 0) {
          setDrafts(data.drafts)
          setLastParentId(data.drafts[0]?.id || null)
          setFromPregenerate(data.drafts.some((d: any) => d.ai_flags?.pregenerated))
        }
      })
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation.id, signatures.length])

  useEffect(() => {
    const sig = signatures.find((s) => s.id === signatureId)
    if (!sig) return
    const stripped = htmlToPlainText(bodyHtml).trim()
    if (!stripped) setBodyHtml(`<p><br/></p>${sigToHtml(sig)}`)
    else if (/<div data-signature="true"/.test(bodyHtml)) {
      setBodyHtml(swapSignatureBlock(bodyHtml, sigToHtml(sig)))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signatureId])

  const generate = async (regenerate = false) => {
    if (generating) return
    setGenerating(true); setPanelError(null)
    try {
      const res = await fetch('/api/ai/suggest-email-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          unified_conversation_id: conversation.id,
          count: 2,
          parent_draft_id: regenerate ? lastParentId : null,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        setPanelError(t(data.error || 'Failed to generate drafts'))
        setDrafts([])
      } else {
        setDrafts(data.drafts || [])
        setTone(data.tone || null)
        setRetrievedCount(data.retrieved_count || 0)
        setLastParentId(data.drafts?.[0]?.id || null)
        setFromPregenerate(false)
        setSkipReason(data.skipped ? (data.skip_reason || msg('not a travel enquiry')) : null)
        setSkipWasAuto(false)
      }
    } catch (e: any) {
      setPanelError(e?.message || t('Network error'))
    } finally {
      setGenerating(false)
    }
  }

  const accept = (draft: Draft) => {
    const draftHtml = plainTextToHtml(draft.draft_body)
    const sig = signatures.find((s) => s.id === signatureId)
    const combined = sig ? `${draftHtml}${sigToHtml(sig)}` : draftHtml
    setBodyHtml(combined)
    if (draft.ai_flags?.subject) setSubject(draft.ai_flags.subject)
    setAcceptedDraftId(draft.id)
    setUnknownPrices(draft.ai_flags?.unknown_prices ?? [])
    setPricesUsed(ratesOf(draft))
    setDrafts([])
    fetch(`/api/ai/suggest-reply/${draft.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'accept' }),
    }).catch(() => {})
  }

  const dismiss = (draftId: string) => {
    setDrafts((prev) => prev.filter((d) => d.id !== draftId))
    fetch(`/api/ai/suggest-reply/${draftId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'dismiss' }),
    }).catch(() => {})
  }

  const dismissAll = () => {
    const ids = drafts.map((d) => d.id)
    setDrafts([])
    setPanelError(null)
    Promise.all(
      ids.map((id) =>
        fetch(`/api/ai/suggest-reply/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'dismiss' }),
        })
      )
    ).catch(() => {})
  }

  const pickFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setAttachErr(null)
    const next: Attachment[] = [...attachments]
    for (const file of Array.from(files)) {
      if (file.size > MAX_ATTACHMENT_BYTES) { setAttachErr(t('"{name}" exceeds 10MB', { name: file.name })); continue }
      const projected = next.reduce((s, a) => s + a.size, 0) + file.size
      if (projected > MAX_TOTAL_BYTES) { setAttachErr(`Total attachments would exceed 24MB`); break }
      const data = await fileToBase64(file)
      next.push({ filename: file.name, mimeType: file.type || 'application/octet-stream', size: file.size, data })
    }
    setAttachments(next)
  }

  const removeAttachment = (idx: number) =>
    setAttachments((prev) => prev.filter((_, i) => i !== idx))

  const send = async () => {
    const to = conversation.contact_email
    const plain = htmlToPlainText(bodyHtml).trim()
    if (!to || !plain || !subject.trim() || sending) return
    setSending(true); setSendError(null)
    try {
      const res = await fetch('/api/gmail/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          to,
          subject,
          body: bodyHtml,
          body_text: plain,
          conversation_id: conversation.id,
          draft_id: acceptedDraftId,
          attachments: attachments.length ? attachments : undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        setSendError(t(data.error || 'Send failed'))
        return
      }
      setBodyHtml('')
      setAttachments([])
      setAcceptedDraftId(null)
      onSent?.()
    } catch (e: any) {
      setSendError(e?.message || t('Network error'))
    } finally {
      setSending(false)
    }
  }

  const confidenceColor = (c?: string | null) =>
    c === 'high' ? 'bg-green-100 text-green-700'
      : c === 'low' ? 'bg-amber-100 text-amber-700'
      : 'bg-gray-100 text-gray-600'

  const totalAttachBytes = attachments.reduce((s, a) => s + a.size, 0)
  const canSend = !sending && htmlToPlainText(bodyHtml).trim().length > 0 && subject.trim().length > 0

  return (
    <>
      <CopilotHeader
        tone={tone}
        retrievedCount={retrievedCount}
        fromPregenerate={fromPregenerate && drafts.length > 0}
        hasDrafts={drafts.length > 0}
        generating={generating}
        onGenerate={() => generate(false)}
        onRegenerate={() => generate(true)}
        onDismissAll={dismissAll}
        panelError={panelError}
      />

      {drafts.length > 0 && (
        <div className="px-4 pb-3 space-y-2 bg-gradient-to-b from-primary-50/40 to-white">
          {drafts.map((d, idx) => (
            <div key={d.id} className="rounded-lg border border-primary-100 bg-white p-3">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">{t('Option {number}', { number: idx + 1 })}</span>
                  {d.ai_confidence && (
                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${confidenceColor(d.ai_confidence)}`}>{t(CONFIDENCE[d.ai_confidence] ?? d.ai_confidence)}</span>
                  )}
                  {d.ai_flags?.subject && <span className="text-xs text-gray-500 truncate">{d.ai_flags.subject}</span>}
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button onClick={() => accept(d)} className="flex items-center gap-1 text-xs bg-primary-500 text-white px-2.5 py-1 rounded-full hover:bg-[#566b3c]">
                    <Check className="w-3 h-3" /> {t('Use')}
                  </button>
                  <button onClick={() => dismiss(d.id)} className="p-1 text-gray-400 hover:text-red-500 rounded">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {ratesOf(d) !== null && <PricesUsed rates={ratesOf(d)!} />}
              <UnknownPrices prices={d.ai_flags?.unknown_prices} text={d.draft_body} />
              <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">{d.draft_body}</p>
              {d.ai_flags?.rationale && <p className="mt-1.5 text-xs text-gray-400 italic">{d.ai_flags.rationale}</p>}
            </div>
          ))}
        </div>
      )}

      <div className="p-4 space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500 w-14">{t('To')}</span>
          <input value={conversation.contact_email || ''} readOnly className="flex-1 text-sm px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-700" />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500 w-14">{t('Subject')}</span>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} className="flex-1 text-sm px-3 py-1.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/40" />
        </div>

        {skipReason && !skipWasAuto && drafts.length === 0 && (
          <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1">{t('Copilot did not draft: {reason}', { reason: t(skipReason) })}</div>
        )}
        <UnknownPrices prices={unknownPrices} text={bodyHtml} className="" />
        {pricesUsed !== null && <PricesUsed rates={pricesUsed} />}
        <EmailPolishBar html={bodyHtml} setHtml={setBodyHtml} conversationId={conversation.id} subject={subject} disabled={sending} />
        <RichReplyEditor html={bodyHtml} onChange={setBodyHtml} placeholder={t('Write your email…')} minHeight={180} />

        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {attachments.map((a, idx) => (
              <span key={idx} className="inline-flex items-center gap-1 text-xs bg-gray-100 border border-gray-200 rounded-full pl-2.5 pr-1 py-0.5">
                <Paperclip className="w-3 h-3 text-gray-500" />
                <span className="truncate max-w-[160px]">{a.filename}</span>
                <span className="text-gray-400">{localSize(formatBytes(a.size), language, locale)}</span>
                <button onClick={() => removeAttachment(idx)} className="p-0.5 text-gray-400 hover:text-red-500 rounded-full">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            <span className="text-xs text-gray-400 self-center">{t('{size} total', { size: localSize(formatBytes(totalAttachBytes), language, locale) })}</span>
          </div>
        )}

        {attachErr && <div className="text-xs text-amber-600">{attachErr}</div>}
        {sendError && <div className="text-xs text-red-600">{sendError}</div>}

        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 cursor-pointer px-2 py-1 rounded hover:bg-gray-50">
              <Paperclip className="w-3.5 h-3.5" />
              <span>{t('Attach')}</span>
              <input type="file" multiple className="hidden" onChange={(e) => { pickFiles(e.target.files); e.target.value = '' }} />
            </label>
            {signatures.length > 0 && (
              <div className="flex items-center gap-1 text-xs text-gray-500 px-2 py-1">
                <PenLine className="w-3.5 h-3.5" />
                <select value={signatureId || ''} onChange={(e) => setSignatureId(e.target.value || null)} className="bg-transparent text-xs focus:outline-none">
                  <option value="">{t('No signature')}</option>
                  {signatures.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}{s.is_default ? t(' (default)') : ''}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPreview(true)}
            disabled={!canSend}
            className="text-sm px-3 py-1.5 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            title={t('See the email as it will arrive, before sending')}
          >
            {t('Preview')}
          </button>
          <button
            onClick={send}
            disabled={!canSend}
            className="flex items-center gap-1.5 bg-primary-500 text-white text-sm px-4 py-1.5 rounded-lg hover:bg-[#566b3c] disabled:opacity-50"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {sending ? t('Sending…') : t('Send reply')}
          </button>
          </div>
          {showPreview && (
            <EmailPreview
              to={conversation.contact_email || ''}
              subject={subject}
              html={bodyHtml}
              attachments={attachments}
              onBack={() => setShowPreview(false)}
              onSend={() => { setShowPreview(false); void send() }}
            />
          )}
        </div>
      </div>
    </>
  )
}

// ============================================
// Shared copilot header
// ============================================
function CopilotHeader({
  tone, retrievedCount, fromPregenerate, hasDrafts, generating, onGenerate, onRegenerate, onDismissAll, panelError,
}: {
  tone: string | null
  retrievedCount: number
  fromPregenerate: boolean
  hasDrafts: boolean
  generating: boolean
  onGenerate: () => void
  onRegenerate: () => void
  onDismissAll: () => void
  panelError: string | null
}) {
  const { t, tn } = useI18n()
  return (
    <div className="bg-gradient-to-b from-primary-50/40 to-white">
      <div className="px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs">
          <Sparkles className="w-3.5 h-3.5 text-primary-600" />
          <span className="font-medium text-gray-700">{t('AI Copilot')}</span>
          {tone && <span className="text-gray-400">· {t(tone)}</span>}
          {retrievedCount > 0 && (
            <span className="text-primary-600 bg-primary-50 border border-primary-100 rounded-full px-1.5 py-0.5 text-xs">
              {tn(retrievedCount, { one: '{count} memory match', other: '{count} memory matches' })}
            </span>
          )}
          {fromPregenerate && (
            <span className="text-green-700 bg-green-50 border border-green-100 rounded-full px-1.5 py-0.5 text-xs">{t('ready')}</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {hasDrafts && (
            <button onClick={onRegenerate} disabled={generating} className="flex items-center gap-1 text-xs text-gray-500 hover:text-primary-600 px-2 py-1 rounded disabled:opacity-50">
              <RefreshCw className={`w-3 h-3 ${generating ? 'animate-spin' : ''}`} /> {t('Regenerate')}
            </button>
          )}
          {!hasDrafts && (
            <button onClick={onGenerate} disabled={generating} className="flex items-center gap-1.5 text-xs bg-primary-600 text-white px-3 py-1.5 rounded-full hover:bg-primary-700 disabled:opacity-50">
              {generating ? (<><Loader2 className="w-3 h-3 animate-spin" />{t('Thinking…')}</>) : (<><Sparkles className="w-3 h-3" />{t('Suggest Reply')}</>)}
            </button>
          )}
          {hasDrafts && (
            <button onClick={onDismissAll} className="p-1 text-gray-400 hover:text-gray-600 rounded">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
      {panelError && <div className="px-4 pb-2 text-xs text-red-600">{panelError}</div>}
    </div>
  )
}

// ============================================
// Helpers
// ============================================
function sigToHtml(sig: Signature): string {
  const content = sig.content.trim()
  const isHtml = /<[a-z][\s\S]*>/i.test(content)
  const body = isHtml
    ? content
    : content.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => `<div>${escapeHtml(l)}</div>`).join('')
  return `<div data-signature="true" style="margin-top:16px;color:#6b7280;font-size:13px;">--<br/>${body}</div>`
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      resolve(result.includes(',') ? result.split(',')[1] : result)
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

// ============================================
// Trip chat — the reply shows on the client's trip page
// ============================================
function TripCompose({ itineraryId, onSent }: { itineraryId: string; onSent?: () => void }) {
  const { t } = useI18n()
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const send = async () => {
    const message = text.trim()
    if (!message || sending) return
    setSending(true); setError(null)
    try {
      const res = await fetch(`/api/itineraries/${itineraryId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) { setError(t(json.error || 'The reply could not be sent.')); return }
      setText('')
      onSent?.()
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="px-4 py-3">
      <p className="mb-2 text-xs text-gray-500">{t('The client sees this on their trip page, in the Messages box.')}</p>
      <div className="flex items-end gap-2">
        <textarea
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void send() } }}
          rows={3}
          maxLength={2000}
          placeholder={t('Reply on the trip page…')}
          className="flex-1 resize-y rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={() => void send()}
          disabled={sending || !text.trim()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {t('Send')}
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  )
}
