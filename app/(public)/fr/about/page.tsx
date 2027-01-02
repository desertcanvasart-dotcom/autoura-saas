import AboutPage from '@/app/(public)/about/page'
import JsonLd from '@/components/seo/JsonLd'
import common from '@/lib/site/fr/common.json'
import words from '@/lib/site/fr/about.json'
import { breadcrumbs, buildPageMetadata } from '@/lib/seo/site'
import { SitePage } from '@/lib/site/words'

// This page in French: the same page, handed its French list.
const list = { ...common, ...words }

export const metadata = buildPageMetadata({
  title: 'À propos',
  description:
    'Autoura est conçu par des tour-opérateurs, pour les tour-opérateurs et les DMC : un seul système qui mène une demande de WhatsApp à l’itinéraire, au devis, à la réservation et à la facture.',
  path: '/about',
  language: 'fr',
})

export default function FrenchAboutPage() {
  return (
    <SitePage language="fr" list={list} path="/about">
      <JsonLd data={breadcrumbs([{ name: 'À propos', path: '/fr/about' }])} />
      <AboutPage />
    </SitePage>
  )
}
