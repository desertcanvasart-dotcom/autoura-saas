import IntegrationsPage from '@/app/(public)/integrations/page'
import JsonLd from '@/components/seo/JsonLd'
import common from '@/lib/site/fr/common.json'
import words from '@/lib/site/fr/integrations.json'
import { breadcrumbs, buildPageMetadata } from '@/lib/seo/site'
import { SitePage } from '@/lib/site/words'

// This page in French: the same page, handed its French list.
const list = { ...common, ...words }

export const metadata = buildPageMetadata({
  title: 'Intégrations',
  description:
    'Autoura réunit WhatsApp et votre propre Gmail dans une seule boîte de réception pour tour-opérateurs. Comptabilité, LINE, WeChat, Stripe et calendrier sont prévus.',
  path: '/integrations',
  language: 'fr',
})

export default function FrenchIntegrationsPage() {
  return (
    <SitePage language="fr" list={list} path="/integrations">
      <JsonLd data={breadcrumbs([{ name: 'Intégrations', path: '/fr/integrations' }])} />
      <IntegrationsPage />
    </SitePage>
  )
}
