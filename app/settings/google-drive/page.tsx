'use client'

// ============================================
// Settings → Google Drive
// ============================================
// One Google Drive per company, for the Quote Builder's cost sheets
// (docs/plans/GOOGLE-DRIVE.md; migration 531).

import { Suspense, useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { SettingsCard, SettingsRow } from '@/components/settings/SettingsUI'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'

interface State { connected: boolean; needsReconnect: boolean; canManage: boolean; email: string | null }

const PROBLEMS: Record<string, string> = {
  access_denied: msg('Google Drive was not connected, because the permission was not given.'),
  missing_scopes: msg('Google Drive was not connected. On Google’s page, keep the Google Drive box ticked, then continue.'),
  session_mismatch: msg('Finish connecting in the same browser and login you started with, then try again.'),
  company_changed: msg('You switched company while connecting. Open the right company and connect again.'),
  not_admin: msg('Only admins can connect Google Drive.'),
  encryption_not_configured: msg('Google Drive was not connected: this server cannot store the connection safely yet (its encryption key is not set). Nothing was saved. Please contact support.'),
}

function GoogleDriveSettings() {
  const { t } = useI18n()
  const params = useSearchParams()
  const dialog = useConfirmDialog()
  const [state, setState] = useState<State | null>(null)
  const [busy, setBusy] = useState(false)
  const errorCode = params?.get('error')
  const [error, setError] = useState<string | null>(errorCode ? PROBLEMS[errorCode] ?? msg('Google Drive was not connected. Please try again.') : null)

  const load = useCallback(async () => {
    const json = await fetch('/api/google-drive', { cache: 'no-store' }).then(r => r.json()).catch(() => null)
    if (json?.success) setState(json.data)
    else setError(json?.error || msg('Could not check the Google Drive connection.'))
  }, [])
  useEffect(() => { void load() }, [load])

  const connect = async () => {
    setBusy(true); setError(null)
    const json = await fetch('/api/google-drive', { method: 'POST' }).then(r => r.json()).catch(() => null)
    if (json?.success) { window.location.href = json.data.authUrl; return }
    setError(t(json?.error || 'Could not start the connection.'))
    setBusy(false)
  }

  const disconnect = async () => {
    const yes = await dialog.confirm({
      title: t('Disconnect Google Drive?'),
      message: t('Sheets already saved stay in your Drive. New ones cannot be saved until you connect again.'),
      confirmText: t('Disconnect'),
    })
    if (!yes) return
    setBusy(true); setError(null)
    const json = await fetch('/api/google-drive', { method: 'DELETE' }).then(r => r.json()).catch(() => null)
    if (!json?.success) setError(t(json?.error || 'Could not disconnect Google Drive.'))
    await load()
    setBusy(false)
  }

  const primary = 'inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-700 text-white text-sm font-medium hover:bg-primary-800 disabled:opacity-50'

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl space-y-4">
      {error && (
        <p role="alert" className="flex items-start gap-2 text-sm text-red-700"><AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />{t(error)}</p>
      )}
      {!state && !error && <Loader2 className="w-5 h-5 animate-spin text-gray-400" />}
      {state && (
        <SettingsCard>
          <SettingsRow
            label={t('Company Google Drive')}
            description={t('Autoura can only see the files it makes there, not the rest of the Drive.')}
          >
            {state.connected ? (
              <div className="space-y-3">
                {state.needsReconnect ? (
                  <p className="flex items-start gap-2 text-sm text-amber-700"><AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />{t('Google no longer accepts the connection to {email}. Connect it again.', { email: state.email ?? '' })}</p>
                ) : (
                  <p className="flex items-start gap-2 text-sm text-gray-900"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-green-600" />{t('Connected to {email}', { email: state.email ?? '' })}</p>
                )}
                <div className="flex flex-wrap gap-2">
                  {state.needsReconnect && <button type="button" onClick={connect} disabled={busy} className={primary}>{t('Connect again')}</button>}
                  <button type="button" onClick={disconnect} disabled={busy} className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">{t('Disconnect')}</button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={connect} disabled={busy || !state.canManage} className={primary}>
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}{t('Connect Google Drive')}
              </button>
            )}
          </SettingsRow>
          <SettingsRow label={t('What is saved')} description={t('From the Quote Builder, with Save to Google Drive.')}>
            <p className="text-sm text-gray-700">{t('Each trip gets its own folder, under the year it starts. Every save adds a new dated Google Sheet and never replaces an older one.')}</p>
            <p className="mt-2 text-sm text-gray-700">{t('The sheets show your net costs and profit, so share the folder only with people who may see them.')}</p>
          </SettingsRow>
        </SettingsCard>
      )}
    </div>
  )
}

export default function GoogleDriveSettingsPage() {
  return <Suspense fallback={null}><GoogleDriveSettings /></Suspense>
}
