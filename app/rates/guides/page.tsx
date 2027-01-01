'use client'

import { Suspense } from 'react'
import GuideRatesContent from './guide-rates-content'
import { useI18n } from '@/components/i18n/LanguageProvider'

export default function GuideRatesPage() {
  const { t } = useI18n()
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-gray-600">{t('Loading guide rates...')}</p>
        </div>
      </div>
    }>
      <GuideRatesContent />
    </Suspense>
  )
}