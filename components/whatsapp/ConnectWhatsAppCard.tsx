'use client'
// Settings › WhatsApp: the company connects its own WhatsApp number through
// Meta's window (docs/plans/CONNECT-WHATSAPP.md, stage B). Owners and admins,
// in a company the Autoura team switched on; hidden for everybody else.
//
// Meta's script is loaded here and nowhere else, and only when the button can
// be used. It must be ready BEFORE the click: a browser blocks a window that
// opens later than the click that asked for it.
import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, ExternalLink, Loader2, MessageCircle } from 'lucide-react'
import { useRole } from '@/hooks/useRole'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { showToast } from '@/app/contexts/ToastContext'
import {
  BUSINESS_APP_MESSAGE, readWindowMessage, signupOptions, stoppedMessage, type WindowMessage,
} from '@/lib/whatsapp-signup-window'

interface Connection {
  state: 'pending' | 'active' | 'needs_attention'
  number: string | null
  name: string | null
  nameStatus: string | null
  quality: string | null
  limited: 'LIMITED' | 'BLOCKED' | null
  problem: string | null
}
interface Data {
  allowed: boolean
  signup: { appId: string; configId: string; graphVersion: string } | null
  connection: Connection | null
  paymentUrl: string
}
interface FacebookSdk {
  init(options: Record<string, unknown>): void
  login(callback: (response: { authResponse?: { code?: string } | null }) => void, options: Record<string, unknown>): void
}
declare global {
  interface Window { FB?: FacebookSdk }
}

const API = '/api/settings/whatsapp-connection'
const SDK = 'https://connect.facebook.net/en_US/sdk.js'

const NAME_STATUS: Record<string, string> = {
  APPROVED: 'approved by Meta',
  AVAILABLE_WITHOUT_REVIEW: 'approved by Meta',
  PENDING_REVIEW: 'waiting for Meta’s approval',
  DECLINED: 'refused by Meta: change it in WhatsApp Manager',
  EXPIRED: 'expired: change it in WhatsApp Manager',
}

function loadSdk(): Promise<FacebookSdk> {
  if (window.FB) return Promise.resolve(window.FB)
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SDK
    script.async = true
    script.crossOrigin = 'anonymous'
    script.onload = () => (window.FB ? resolve(window.FB) : reject(new Error('no SDK')))
    script.onerror = () => { script.remove(); reject(new Error('blocked')) }
    document.body.appendChild(script)
  })
}

const post = async (body: Record<string, unknown>) => {
  const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  return (await r.json().catch(() => null)) as { success?: boolean; error?: string; data?: { number: string } } | null
}

export default function ConnectWhatsAppCard({ onConnected }: { onConnected?: () => void }) {
  const { isAdmin } = useRole()
  const dialog = useConfirmDialog()
  const [data, setData] = useState<Data | null>(null)
  const [sdk, setSdk] = useState<'loading' | 'ready' | 'blocked'>('loading')
  const [busy, setBusy] = useState<'window' | 'saving' | 'leaving' | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const fromWindow = useRef<WindowMessage | null>(null)

  const load = useCallback(async () => {
    const j = await fetch(API).then(r => r.json()).catch(() => null)
    if (j?.success) setData(j.data)
    else setNotice(j?.error || 'Could not check your WhatsApp connection. Please reload the page.')
  }, [])
  useEffect(() => { if (isAdmin) load() }, [isAdmin, load])

  const signup = data?.signup ?? null
  // The script's settings, not the object: a reload of the card must not start Meta's script again.
  const appId = signup?.appId
  const version = signup?.graphVersion
  useEffect(() => {
    if (!appId) return
    let gone = false
    loadSdk()
      .then(FB => { FB.init({ appId, version, xfbml: false, autoLogAppEvents: false }); if (!gone) setSdk('ready') })
      .catch(() => { if (!gone) setSdk('blocked') })
    return () => { gone = true }
  }, [appId, version])

  useEffect(() => {
    const listen = (event: MessageEvent) => {
      const message = readWindowMessage(event.origin, event.data)
      if (message) fromWindow.current = message
    }
    window.addEventListener('message', listen)
    return () => window.removeEventListener('message', listen)
  }, [])

  const save = async (body: Record<string, unknown>) => {
    setBusy('saving')
    setNotice(null)
    const j = await post(body).catch(() => null)
    setBusy(null)
    if (j?.success) {
      showToast('success', `WhatsApp connected: ${j.data?.number}`)
      await load()
      onConnected?.()
      return
    }
    // The card then shows an unfinished connection, with the same reason.
    await load()
    setNotice(j?.error || 'Autoura did not answer. Please reload the page to see where it stopped.')
  }

  const afterWindow = async (code: string | undefined) => {
    // The code and the window's own message arrive in either order.
    for (let i = 0; code && !fromWindow.current && i < 20; i++) await new Promise(r => setTimeout(r, 100))
    const message = fromWindow.current
    if (message?.outcome === 'business_app') { setBusy(null); setNotice(BUSINESS_APP_MESSAGE); return }
    if (code) {
      await save({ action: 'connect', code, phoneNumberId: message?.outcome === 'finish' ? message.phoneNumberId : null })
      return
    }
    setBusy(null)
    setNotice(stoppedMessage(message))
    post({
      action: 'report', outcome: message?.outcome ?? 'closed',
      ...(message?.outcome === 'cancel' && { step: message.step }),
      ...(message?.outcome === 'error' && { errorCode: message.errorCode, sessionId: message.sessionId }),
    }).catch(() => {})
  }

  const connect = () => {
    if (!signup || !window.FB) return
    fromWindow.current = null
    setNotice(null)
    setBusy('window')
    // Not an async function: Meta's script refuses one.
    window.FB.login(response => { void afterWindow(response.authResponse?.code) }, signupOptions(signup.configId))
  }

  const disconnect = async (number: string) => {
    const sure = await dialog.confirm({
      title: `Disconnect ${number}?`,
      message: 'Your company will no longer send or receive WhatsApp messages in Autoura, and customers who write to this number will not reach you here. Your chats are kept. The number stays yours at Meta, and you can connect it again later.',
      confirmText: 'Disconnect', cancelText: 'Keep it', variant: 'warning',
    })
    if (!sure) return
    setBusy('leaving')
    setNotice(null)
    const j = await post({ action: 'disconnect', number }).catch(() => null)
    setBusy(null)
    if (j?.success) showToast('success', `WhatsApp disconnected: ${number}`)
    await load()
    if (!j?.success) setNotice(j?.error || 'Autoura did not answer. Please reload the page to see if your number is still connected.')
    onConnected?.()
  }

  if (!isAdmin || !data || (!data.allowed && !data.connection)) return null
  const connection = data.connection
  const active = connection?.state === 'active'
  const broken = connection?.state === 'needs_attention'
  const pending = connection?.state === 'pending'

  const connectButton = (label: string, main = true) => (
    <button
      type="button" onClick={connect} disabled={!signup || sdk !== 'ready' || busy !== null}
      className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg disabled:opacity-50 disabled:cursor-not-allowed ${
        main ? 'text-white bg-primary-600 hover:bg-primary-700' : 'text-gray-700 border border-gray-200 hover:bg-gray-50'}`}
    >
      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageCircle className="w-4 h-4" />}
      {busy === 'window' ? 'Finish in Meta’s window…' : busy === 'saving' ? 'Connecting… up to a minute' : label}
    </button>
  )

  return (
    <section aria-labelledby="connect-whatsapp" className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
      <div className="flex items-center gap-2 mb-2">
        <MessageCircle className="w-4 h-4 text-gray-500" />
        <h2 id="connect-whatsapp" className="text-sm font-semibold text-gray-900">Your own WhatsApp number</h2>
        {active && (
          <span className="ml-auto whitespace-nowrap inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-green-50 text-green-700">
            <CheckCircle2 className="w-3.5 h-3.5" /> Connected
          </span>
        )}
        {(broken || pending) && (
          <span className="ml-auto whitespace-nowrap text-xs font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">{broken ? 'Not working' : 'Not finished'}</span>
        )}
      </div>

      {!connection && (
        <>
          <p className="text-xs text-gray-600 mb-3">
            Connect a number of your own, so clients write to your company and hear back from it. Meta’s window opens and takes
            about ten minutes. Autoura never sees your Facebook password.
          </p>
          <p className="text-xs font-medium text-gray-700 mb-1">Have these ready:</p>
          <ul className="text-xs text-gray-600 list-disc list-inside space-y-0.5 mb-4">
            <li>A Facebook login</li>
            <li>Your company’s legal name and website</li>
            <li>A phone number that is not on WhatsApp now, and can receive a code by SMS or call</li>
            <li>A payment card: you pay Meta directly for the messages it charges for</li>
          </ul>
        </>
      )}

      {connection && (
        <dl className="text-sm mb-3 space-y-1">
          {connection.number && <div className="flex gap-2"><dt className="w-20 text-gray-500">Number</dt><dd className="text-gray-900">{connection.number}</dd></div>}
          {connection.name && (
            <div className="flex gap-2">
              <dt className="w-20 text-gray-500">Name</dt>
              <dd className="text-gray-900">{connection.name}{connection.nameStatus && NAME_STATUS[connection.nameStatus] && <span className="text-gray-500"> ({NAME_STATUS[connection.nameStatus]})</span>}</dd>
            </div>
          )}
          {connection.quality === 'RED' && <div className="flex gap-2"><dt className="w-20 text-gray-500">Quality</dt><dd className="text-red-700">Low: too many people blocked or reported your messages</dd></div>}
        </dl>
      )}

      {active && connection.limited && (
        <div role="status" className="flex items-start gap-2 p-3 mb-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
          <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
          <p>
            <strong>{connection.limited === 'BLOCKED' ? 'Meta is stopping your messages now.' : 'Meta limits some of your messages now.'}</strong>{' '}
            Open WhatsApp Manager below to see why. A missing payment card is a common reason.
          </p>
        </div>
      )}

      {(notice || (!active && connection)) && (
        <div role="status" className="flex items-start gap-2 p-3 mb-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
          <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
          <p>{notice || connection?.problem || 'The last steps did not finish. Press Try again.'}</p>
        </div>
      )}

      {active && (
        <p className="text-xs text-gray-600">
          <strong>Add a payment card on Meta’s site, if you have not yet.</strong> Without one, Meta does not deliver follow-ups or other templates.{' '}
          <a href={data.paymentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary-700 hover:underline">
            Open WhatsApp Manager <ExternalLink className="w-3 h-3" />
          </a>
        </p>
      )}

      {!active && (
        <div className="flex flex-wrap items-center gap-2">
          {pending && (
            <button
              type="button" onClick={() => save({ action: 'retry' })} disabled={busy !== null || !signup}
              className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
            >
              Try again
            </button>
          )}
          {pending ? connectButton('Start over', false) : connectButton(broken ? 'Reconnect' : 'Connect WhatsApp')}
        </div>
      )}
      {connection?.number && !pending && (
        <button
          type="button" onClick={() => disconnect(connection.number!)} disabled={busy !== null}
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:underline disabled:opacity-50"
        >
          {busy === 'leaving' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {busy === 'leaving' ? 'Disconnecting…' : 'Disconnect this number'}
        </button>
      )}
      {!active && data.allowed && !signup && <p className="mt-2 text-xs text-gray-500">This is not set up on Autoura’s side yet. Please contact Autoura support.</p>}
      {!active && signup && sdk === 'blocked' && (
        <p className="mt-2 text-xs text-red-700">Meta’s window could not load. Turn off your ad blocker or tracking protection for this page, then reload.</p>
      )}
    </section>
  )
}
