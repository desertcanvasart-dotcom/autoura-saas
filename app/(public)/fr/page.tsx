import Home from '@/app/page'
import common from '@/lib/site/fr/common.json'
import words from '@/lib/site/fr/home.json'
import { buildPageMetadata } from '@/lib/seo/site'
import { SitePage } from '@/lib/site/words'

// The home page in French: the same page, handed its French list.
const list = { ...common, ...words }

export const metadata = {
  ...buildPageMetadata({
    title: 'Gérez toute votre agence de voyages depuis un seul endroit',
    description:
      'Autoura est un logiciel pour agences de voyages, tour-opérateurs et DMC : un seul endroit pour répondre aux demandes, chiffrer avec vos propres tarifs, gagner des réservations et gérer les voyages.',
    path: '/',
    language: 'fr',
  }),
  // The whole title: the home page is the product, not a page of it.
  title: { absolute: 'Autoura — Gérez toute votre agence de voyages depuis un seul endroit' },
}

export default function FrenchHome() {
  return (
    <SitePage language="fr" list={list} path="/">
      <Home />
    </SitePage>
  )
}
