import ContactPage from '@/app/(public)/contact/page'
import JsonLd from '@/components/seo/JsonLd'
import common from '@/lib/site/fr/common.json'
import words from '@/lib/site/fr/contact.json'
import { breadcrumbs, buildPageMetadata } from '@/lib/seo/site'
import { SitePage } from '@/lib/site/words'

// This page in French: the same page, handed its French list.
const list = { ...common, ...words }

export const metadata = buildPageMetadata({
  title: 'Contact et demande de pilote',
  description:
    'Demandez le pilote accompagné d’Autoura, ou posez vos questions sur les abonnements, la mise en route et vos grilles de tarifs. Nous répondons généralement sous 24 heures.',
  path: '/contact',
  language: 'fr',
})

export default function FrenchContactPage() {
  return (
    <SitePage language="fr" list={list} path="/contact">
      <JsonLd data={breadcrumbs([{ name: 'Contact et demande de pilote', path: '/fr/contact' }])} />
      <ContactPage />
    </SitePage>
  )
}
