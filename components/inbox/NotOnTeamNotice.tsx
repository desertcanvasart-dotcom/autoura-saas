'use client'

// ============================================
// "Chats you answer are not becoming yours"
// ============================================
// Shown when the signed-in login is nobody on the team list, so answering a
// chat assigns it to nobody (lib/team/login-link). Whoever runs the team puts
// it right here; anyone else is told whom to ask.

import { useEffect, useState } from 'react'
import { UserX } from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import { useI18n } from '@/components/i18n/LanguageProvider'

interface Me { person: { id: string } | null; canLink: boolean; people: Array<{ id: string; name: string }> }
const NEW = 'new'

export default function NotOnTeamNotice({ onLinked }: { onLinked: () => void }) {
  const { t } = useI18n()
  const [me, setMe] = useState<Me | null>(null)
  const [who, setWho] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let live = true
    fetch('/api/team-members/me').then(r => (r.ok ? r.json() : null)).then(b => { if (live && b?.success) setMe(b.data) }).catch(() => {})
    return () => { live = false }
  }, [])

  if (!me || me.person) return null
  const link = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/team-members/me', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ member: who === NEW ? null : who }),
      })
      const body = await res.json().catch(() => ({}))
      if (!body.success) throw new Error(t(body.error || 'Could not link your login'))
      showToast('success', t('You are {name}. Chats you answer now become yours.', { name: body.data.person.name }))
      setMe(null)
      onLinked()
    } catch (e) {
      showToast('error', e instanceof Error ? t(e.message) : t('Could not link your login'))
    } finally { setSaving(false) }
  }

  return (
    <div role="status" className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <p className="flex items-start gap-2">
        <UserX className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>
          <strong className="font-semibold">{t('Chats you answer are not becoming yours.')}</strong>{' '}
          {me.canLink ? t('Your login is not linked to anyone on the team. Who are you?') : t('Your login is not linked to anyone on the team. Ask an owner or admin to put the email you sign in with on your record in the Staff Directory.')}
        </span>
      </p>
      {me.canLink && (
        <div className="mt-2 flex gap-2">
          <select aria-label={t('Who you are on the team')} value={who} onChange={e => setWho(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-amber-300 bg-white px-2 py-1.5 text-sm text-gray-900">
            <option value="">{t('Choose…')}</option>
            {me.people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            <option value={NEW}>{t('I am not on the list: add me')}</option>
          </select>
          <button type="button" onClick={link} disabled={!who || saving} className="rounded-lg bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50">{saving ? t('Saving…') : t('This is me')}</button>
        </div>
      )}
    </div>
  )
}
