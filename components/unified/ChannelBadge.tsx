'use client'

import { Mail, MessageSquare } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'

export default function ChannelBadge({ channel }: { channel: 'email' | 'whatsapp' | string }) {
  const { t } = useI18n()
  if (channel === 'whatsapp') {
    return <span className="inline-flex items-center gap-1 text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full font-medium"><MessageSquare className="w-3 h-3" />{t('WA')}</span>
  }
  return <span className="inline-flex items-center gap-1 text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full font-medium"><Mail className="w-3 h-3" />{t('Email')}</span>
}
