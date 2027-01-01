'use client'

import { Suspense } from 'react'
import UrlTabs, { type UrlTab } from '@/components/nav/UrlTabs'
import AllChannelsView from './_views/AllChannelsView'
import EmailView from './_views/EmailView'
import WhatsAppView from './_views/WhatsAppView'
import { msg } from '@/lib/i18n/core'

// One Inbox, a tab per channel (?channel=). "All" is the cross-channel view
// (unified conversations: WhatsApp, email, trip messages and the website chat,
// which is answered there); Email is the person's own Gmail; WhatsApp is the
// team's shared WhatsApp inbox. The concierge's finished briefs are in Leads.
const STAFF = ['admin', 'manager', 'member'] as const
const TABS: UrlTab[] = [
  { key: 'all', label: msg('All'), roles: [...STAFF], render: () => <AllChannelsView /> },
  { key: 'email', label: msg('Email'), roles: [...STAFF], render: () => <EmailView /> },
  { key: 'whatsapp', label: 'WhatsApp', roles: [...STAFF], render: () => <WhatsAppView /> },
]

export default function InboxPage() {
  return (
    <Suspense fallback={null}>
      <UrlTabs tabs={TABS} param="channel" label={msg('Inbox channels')} />
    </Suspense>
  )
}
