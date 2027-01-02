import Home from '@/app/page'
import common from '@/lib/site/es/common.json'
import words from '@/lib/site/es/home.json'
import { buildPageMetadata } from '@/lib/seo/site'
import { SitePage } from '@/lib/site/words'

// The home page in Spanish: the same page, handed its Spanish list.
const list = { ...common, ...words }

export const metadata = {
  ...buildPageMetadata({
    title: 'Lleva toda tu agencia de viajes desde un solo lugar',
    description:
      'Autoura es software para agencias de viajes, turoperadores y DMC: un solo lugar para responder consultas, presupuestar con tus propias tarifas, ganar reservas y llevar los viajes.',
    path: '/',
    language: 'es',
  }),
  // The whole title: the home page is the product, not a page of it.
  title: { absolute: 'Autoura — Lleva toda tu agencia de viajes desde un solo lugar' },
}

export default function SpanishHome() {
  return (
    <SitePage language="es" list={list} path="/">
      <Home />
    </SitePage>
  )
}
