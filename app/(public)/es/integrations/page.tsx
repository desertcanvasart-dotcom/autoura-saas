import IntegrationsPage from '@/app/(public)/integrations/page'
import JsonLd from '@/components/seo/JsonLd'
import common from '@/lib/site/es/common.json'
import words from '@/lib/site/es/integrations.json'
import { breadcrumbs, buildPageMetadata } from '@/lib/seo/site'
import { SitePage } from '@/lib/site/words'

// This page in Spanish: the same page, handed its Spanish list.
const list = { ...common, ...words }

export const metadata = buildPageMetadata({
  title: 'Integraciones',
  description:
    'Autoura conecta WhatsApp y tu propio Gmail a una sola bandeja para turoperadores. La sincronización contable, LINE, WeChat, Stripe y el calendario están previstos.',
  path: '/integrations',
  language: 'es',
})

export default function SpanishIntegrationsPage() {
  return (
    <SitePage language="es" list={list} path="/integrations">
      <JsonLd data={breadcrumbs([{ name: 'Integraciones', path: '/es/integrations' }])} />
      <IntegrationsPage />
    </SitePage>
  )
}
