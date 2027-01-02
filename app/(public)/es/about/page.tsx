import AboutPage from '@/app/(public)/about/page'
import JsonLd from '@/components/seo/JsonLd'
import common from '@/lib/site/es/common.json'
import words from '@/lib/site/es/about.json'
import { breadcrumbs, buildPageMetadata } from '@/lib/seo/site'
import { SitePage } from '@/lib/site/words'

// This page in Spanish: the same page, handed its Spanish list.
const list = { ...common, ...words }

export const metadata = buildPageMetadata({
  title: 'Quiénes somos',
  description:
    'Autoura está hecho por turoperadores, para turoperadores y DMC: un solo sistema que lleva una consulta desde WhatsApp hasta el itinerario, el presupuesto, la reserva y la factura.',
  path: '/about',
  language: 'es',
})

export default function SpanishAboutPage() {
  return (
    <SitePage language="es" list={list} path="/about">
      <JsonLd data={breadcrumbs([{ name: 'Quiénes somos', path: '/es/about' }])} />
      <AboutPage />
    </SitePage>
  )
}
