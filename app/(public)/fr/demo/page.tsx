import DemoPage from '@/app/(public)/demo/page'
import JsonLd from '@/components/seo/JsonLd'
import common from '@/lib/site/fr/common.json'
import words from '@/lib/site/fr/demo.json'
import { breadcrumbs, buildPageMetadata } from '@/lib/seo/site'
import { SitePage } from '@/lib/site/words'

// This page in French: the same page, handed its French list.
const list = { ...common, ...words }

export const metadata = buildPageMetadata({
  title: 'Voir la démonstration',
  description:
    'Découvrez Autoura en action : comment un tour-opérateur mène la demande d’un client de WhatsApp à un itinéraire chiffré, un devis à son image, la réservation et la facture, au même endroit.',
  path: '/demo',
  language: 'fr',
})

export default function FrenchDemoPage() {
  return (
    <SitePage language="fr" list={list} path="/demo">
      <JsonLd data={breadcrumbs([{ name: 'Voir la démonstration', path: '/fr/demo' }])} />
      <DemoPage />
    </SitePage>
  )
}
