// Spanish copy of app/(public)/docs/b2b-import/page.tsx. English as of: 324465d393af
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/b2b-import', 'es')

export default function B2BImportPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Convertir itinerarios a B2B</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Convertir itinerarios a B2B</h1>
      <p className="text-gray-600 mb-8">
        Cualquier viaje que montes en <strong>Crear presupuesto</strong> (la cuadrícula de precios), incluido uno que empezó como itinerario B2C, puede convertirse en una oferta B2B para tus colaboradores: un presupuesto B2B con un precio para cada tamaño de grupo, y una plantilla de tour a la que puedes volver a poner precio en la calculadora B2B. No hay una importación aparte: ocurre cuando guardas la cuadrícula en modo B2B.
      </p>

      {/* Flow */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Desde Crear presupuesto</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Abre <strong>Crear presupuesto</strong> (sección Ventas), o <strong>Nuevo presupuesto</strong> en la pestaña Presupuestos B2B de Presupuestos, que lo abre en modo B2B</li>
          <li>En el grupo <strong>Precios</strong> de la cabecera, cambia <strong>B2C</strong> por <strong>B2B</strong>. El recargo se restablece al 10 %. Si quieres, usa <strong>Elige un colaborador&hellip;</strong>; el presupuesto usa entonces el margen habitual del colaborador.</li>
          <li>Monta el viaje, o carga un itinerario que ya existe</li>
          <li>Haz clic en <strong>Guardar como presupuesto B2B</strong> (<strong>Actualizar presupuesto B2B</strong> cuando el itinerario ya se ha guardado)</li>
        </ol>
        <ScreenshotPlaceholder caption="Quote Builder in B2B mode with a partner selected, the Margin figure, and the Save as B2B Quote button" />
      </section>

      {/* What happens */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qué ocurre al guardar</h2>
        <ol className="list-decimal list-inside space-y-3 text-gray-700">
          <li>
            <strong>Guarda el itinerario</strong> y pone precio a cada línea con tus tarifas tal como están hoy.
          </li>
          <li>
            <strong>Crea el presupuesto B2B</strong> o, cuando el viaje ya tiene uno en Borrador o Enviado, lo recalcula (el historial del presupuesto conserva la versión anterior). Las líneas a las que la cuadrícula puso precio conservan su coste; cualquier línea sin coste se busca en tus tarifas. La lista de precios del colaborador cubre 2, 4, 6, 8, 10, 12, 15, 20, 25 y 30 viajeros, más el tamaño de grupo del propio viaje, cada uno con precio según tus tarifas y el margen del presupuesto. La temporada se fija a partir de la fecha de inicio: de diciembre a abril, alta; julio y agosto, punta; el resto, baja.
          </li>
          <li>
            <strong>Crea una plantilla de tour y una variante</strong> (una vez por viaje; al guardar de nuevo se actualiza la misma plantilla) en la categoría del viaje, en <strong>Productos &rarr; Tours</strong> (el Gestor de tours): la estructura de días, es decir, las ciudades, las comidas (desayuno incluido; almuerzo y cena según los servicios de comida), los días de crucero y el hotel o el crucero de cada noche. Los hoteles concretos y los precios no se copian.
          </li>
          <li>
            <strong>Abre la calculadora B2B</strong> en la variante y en este presupuesto (su botón dice <strong>Actualizar presupuesto</strong>, y guardar allí recalcula el mismo presupuesto), un segundo después, con el mensaje <em>«Guardado como &hellip; + presupuesto B2B &hellip;. Abriendo la calculadora B2B&hellip;»</em>. Consulta <Link href={es('/docs/b2b-pricing')} className="text-primary-600 hover:underline">Precios B2B</Link>.
          </li>
        </ol>
        <ScreenshotPlaceholder caption="The save message: Saved as … + B2B Quote … — Redirecting to B2B Calculator, with the View B2B Quote link" />
      </section>

      {/* Failures */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Cuando se queda a medias</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Una línea no tiene tarifa</strong> &mdash; El itinerario se guarda, pero no se crea ningún presupuesto: <em>«&hellip; no se ha creado el presupuesto B2B: Precio incompleto: N elemento(s) sin tarifa»</em>, con la lista de líneas. Añade las tarifas que faltan y guarda otra vez.</li>
          <li><strong>No se ha podido crear la plantilla</strong> &mdash; El itinerario y el presupuesto se guardan; el mensaje termina con <em>«(creación de la plantilla: &hellip;)»</em> y no se abre la calculadora.</li>
        </ul>
      </section>

      {/* From B2C */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Convertir un itinerario que ya existe</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>En el editor del itinerario, haz clic en <strong>Poner precio</strong>. El itinerario se guarda y se abre en Crear presupuesto.</li>
          <li>Cambia a <strong>B2B</strong>, elige un colaborador si quieres y haz clic en <strong>Actualizar presupuesto B2B</strong></li>
        </ol>
        <p className="text-gray-600 mt-3">El itinerario en sí se actualiza; su presupuesto B2C se queda como estaba.</p>
        <ScreenshotPlaceholder caption="Itinerary editor showing the Price in Grid button" />
      </section>

      {/* Where */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Dónde encontrarlo</h2>
        <p className="text-gray-600">
          El presupuesto está en la pestaña <strong>Presupuestos B2B</strong> de <strong>Ventas &rarr; Presupuestos</strong>, con los presupuestos guardados desde la calculadora; la plantilla está en <strong>Productos &rarr; Tours</strong> (el Gestor de tours). Los dos, y la calculadora B2B, son para responsables y administradores.
        </p>
        <Tip>
          Un viaje tiene un presupuesto B2B y una plantilla: al guardar de nuevo se actualizan mientras el presupuesto es un Borrador. Si ya estaba Enviado, antes se te pregunta: cambiarlo, o crear un presupuesto nuevo y dejar el del colaborador como está. Un viaje reservado nunca se sobrescribe. Cuando está Aceptado, Rechazado o Caducado, el siguiente guardado crea un presupuesto nuevo.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/b2b-import" language="es" />
    </div>
  )
}
