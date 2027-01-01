'use client'

import { useEffect, useState } from 'react'
import { Globe } from 'lucide-react'
import { useAuth } from '@/app/contexts/AuthContext'
import { showToast } from '@/app/contexts/ToastContext'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { RELEASED_LANGUAGES, UI_LANGUAGES, isUiLanguage, type UiLanguage } from '@/lib/i18n/core'

const PREVIEW = 'autoura.language.preview'

/**
 * The person's own language, on Profile: the released languages. One still
 * being built is also offered to platform staff, to anyone who has already
 * chosen it, and on a browser that opened /settings/profile?languages=preview.
 */
export default function LanguageSetting() {
  const { user, isSuperAdmin } = useAuth()
  const { language, t, setLanguage } = useI18n()
  const [preview, setPreview] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    try {
      if (new URLSearchParams(window.location.search).get('languages') === 'preview') localStorage.setItem(PREVIEW, '1')
      setPreview(localStorage.getItem(PREVIEW) === '1')
    } catch { /* storage blocked */ }
  }, [])

  const chosen: unknown = user?.user_metadata?.ui_language
  const all = isSuperAdmin || preview
  const offered = (Object.keys(UI_LANGUAGES) as UiLanguage[]).filter(code => all || RELEASED_LANGUAGES.includes(code) || code === chosen)
  if (offered.length < 2) return null

  const choose = async (next: UiLanguage) => {
    setSaving(true)
    try {
      await setLanguage(next)
    } catch {
      showToast('error', t('The language could not be saved. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
      <label htmlFor="ui-language" className="flex items-center gap-1.5 text-sm font-semibold text-gray-800">
        <Globe className="w-4 h-4 text-primary-600" aria-hidden />
        {t('Language')}
      </label>
      <p className="text-xs text-gray-500 mt-1">
        {t('The language of your own screens. It does not change what your clients receive.')}
      </p>
      <select
        id="ui-language"
        value={isUiLanguage(chosen) ? chosen : language}
        disabled={saving}
        onChange={e => void choose(e.target.value as UiLanguage)}
        className="mt-3 w-full max-w-xs px-3 py-2 text-sm border border-gray-200 rounded-md bg-white"
      >
        {offered.map(code => (
          <option key={code} value={code}>{UI_LANGUAGES[code].name}</option>
        ))}
      </select>
    </div>
  )
}
