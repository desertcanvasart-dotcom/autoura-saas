'use client'

import { useRouter } from 'next/navigation'
import { useI18n } from '@/components/i18n/LanguageProvider'

export default function SignOutButton() {
  const { t } = useI18n()
  const router = useRouter()
  return (
    <button
      onClick={async () => { await fetch('/api/supplier-auth/sign-out', { method: 'POST' }); router.push('/supplier-login') }}
      className="text-sm text-gray-300 hover:text-white underline"
    >
      {t('Sign out')}
    </button>
  )
}
