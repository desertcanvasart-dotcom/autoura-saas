import DemoPage from '@/app/(public)/demo/page'
import JsonLd from '@/components/seo/JsonLd'
import common from '@/lib/site/es/common.json'
import words from '@/lib/site/es/demo.json'
import { breadcrumbs, buildPageMetadata } from '@/lib/seo/site'
import { SitePage } from '@/lib/site/words'

// This page in Spanish: the same page, handed its Spanish list.
const list = { ...common, ...words }

export const metadata = buildPageMetadata({
  title: 'Ver la demostración',
  description:
    'Mira Autoura en acción: cómo un turoperador lleva la consulta de un cliente desde WhatsApp hasta un itinerario con precio, un presupuesto con su imagen, la reserva y la factura, en un solo lugar.',
  path: '/demo',
  language: 'es',
})

export default function SpanishDemoPage() {
  return (
    <SitePage language="es" list={list} path="/demo">
      <JsonLd data={breadcrumbs([{ name: 'Ver la demostración', path: '/es/demo' }])} />
      <DemoPage />
    </SitePage>
  )
}
