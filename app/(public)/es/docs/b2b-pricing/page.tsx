// Spanish copy of app/(public)/docs/b2b-pricing/page.tsx. English as of: 924a7119d6c8
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/b2b-pricing', 'es')

export default function B2BPricingPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Precios B2B</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Precios B2B</h1>
      <p className="text-gray-600 mb-8">
        La calculadora B2B pone precio a un programa de tour para tus colaboradores a partir de tus tarifas actuales: el coste de cada servicio, tu recargo y una hoja de tarifas para grupos de 1 a 10, con o sin jefe de grupo.
      </p>

      {/* Access */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Abrir la calculadora</h2>
        <p className="text-gray-600 mb-3">
          La calculadora no tiene entrada propia en el menú lateral. Ábrela desde:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Productos &rarr; Tours</strong> (el Gestor de tours) &mdash; el icono de la calculadora (<em>Calcular precio</em>) de cualquier variante</li>
          <li><strong>Crear presupuesto</strong> &mdash; después de guardar en B2B, se abre con el programa nuevo (consulta <Link href={es('/docs/b2b-import')} className="text-primary-600 hover:underline">Convertir itinerarios a B2B</Link>)</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Siempre pone precio a una variante de un programa de tour, en la categoría de esa variante. Es para responsables y administradores; los demás ven <em>«Acceso denegado»</em>.
        </p>
        <ScreenshotPlaceholder caption="The calculator's inputs and the View Saved Quotes link" />
      </section>

      {/* Inputs */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Los datos de entrada</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Número de pasajeros</strong> &mdash; De 1 a 50</li>
          <li><strong>Jefe de grupo</strong> &mdash; <strong>+0 (sin)</strong> o <strong>+1 (con)</strong>; los costes del jefe de grupo se reparten entre los viajeros que pagan</li>
          <li><strong>Guía</strong> &mdash; <strong>Por ciudad</strong> (un guía en los días de visitas) o <strong>Acompañante +1</strong> (un guía viaja durante todo el viaje: una tarifa cada día, una cama cada noche a la tarifa de guía del alojamiento, comidas en grupos pequeños; el vehículo se elige solo para los viajeros); el <strong>Idioma del guía</strong> (un idioma sin tarifa aparece marcado como <em>sin tarifa</em>); y el <strong>nivel</strong>, uno de tus propios niveles de guía; el primero es el predeterminado</li>
          <li><strong>Fecha del viaje</strong> &mdash; Elige las tarifas con fechas de hoteles y cruceros, y tu suplemento de temporada (se añade al recargo y a cada fila de la hoja de tarifas)</li>
          <li><strong>Tipo de pasaporte</strong> &mdash; <strong>Pasaporte europeo</strong> o <strong>Pasaporte no europeo</strong>, para las tarifas de hoteles y de cruceros por el Nilo</li>
          <li><strong>Recargo (%)</strong> &mdash; se añade sobre el coste. Empieza en tu propio recargo (Ajustes &rarr; Precios por defecto), o en el 25 % si no has fijado ninguno. <strong>Por tipo</strong> da a los hoteles, los coches, los guías, etc. un recargo propio. Al elegir un colaborador con un margen acordado, se usa ese margen para todo</li>
          <li><strong>Extras</strong> &mdash; Marca los extras de tu <Link href={es('/docs/extras')} className="text-primary-600 hover:underline">lista de extras</Link> que quieras incluir</li>
        </ul>
      </section>

      {/* Results */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Calcular un precio</h2>
        <p className="text-gray-600 mb-3">Haz clic en <strong>Calcular precio</strong>:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Resumen</strong> &mdash; <strong>Coste total</strong>, <strong>Recargo</strong>, <strong>Precio de venta</strong> y <strong>Por persona</strong>, con las etiquetas de temporada y de jefe de grupo</li>
          <li><strong>Suplemento individual</strong> &mdash; El extra por persona por una habitación individual, cuando el programa lo tiene</li>
          <li><strong>Opciones de este programa</strong> &mdash; Los servicios opcionales del programa (definidos en el Gestor de tours); marca los que compra el colaborador y el precio se actualiza</li>
          <li><strong>Comprueba esto</strong> &mdash; Notas que conviene mirar y que no impiden calcular el precio, como un crucero cuyos días de salida no coinciden con la fecha</li>
        </ul>
        <ScreenshotPlaceholder caption="Price summary cards, the single supplement and the cost breakdown by day" />
      </section>

      {/* Breakdown */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">El desglose de costes</h2>
        <p className="text-gray-600">
          Cada servicio, agrupado por <strong>Día</strong> (y <strong>Todo el viaje</strong>), con su Origen, Modo, Cant., Unidad y Total. Los extras y las opciones aparecen marcados como <strong>Extra</strong> u <strong>Opción</strong>. Al pie se muestran el Subtotal, el coste del jefe de grupo, el Recargo y el Total.
        </p>
      </section>

      {/* Incomplete */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Precio incompleto</h2>
        <p className="text-gray-600 mb-3">
          La calculadora nunca se inventa un precio. Un servicio sin tarifa aparece en su día en rojo, marcado como <strong>sin tarifa</strong>, a 0, y un aviso los enumera: <em>«&#9888; Precio incompleto: N elemento(s) sin tarifa &hellip; Añade las tarifas que faltan antes de enviar este tarifario a un colaborador.»</em>
        </p>
      </section>

      {/* Rate sheet */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La hoja de tarifas</h2>
        <p className="text-gray-600 mb-3">
          <strong>Crear tarifario (1-10 pax)</strong> pone precio al mismo programa para cada tamaño de grupo de 1 a 10: Pax, Coste, Recargo, Venta y Por persona (marcado con <strong>(+1)</strong> cuando hay jefe de grupo). <strong>Exportar CSV</strong> la descarga. Cuando guardas el presupuesto, esta hoja pasa a ser la tabla de precios del colaborador.
        </p>
        <ScreenshotPlaceholder caption="Rate sheet for 1-10 pax with the Export CSV button" />
      </section>

      {/* How */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Cómo crece el precio con el grupo</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Los costes por persona</strong> (hoteles, entradas, comidas) se multiplican por los viajeros</li>
          <li><strong>Los costes de grupo</strong> (el guía) se reparten entre ellos</li>
          <li><strong>El transporte</strong> va subiendo por tus tamaños de vehículo a medida que crece el grupo: por defecto turismo, monovolumen, furgoneta, minibús y autobús, o tus propios tamaños de Tu vocabulario</li>
          <li><strong>Las actividades</strong> con tramos por tamaño de grupo (Ajustes &rsaquo; Tarifas &rsaquo; Guías y servicios &rsaquo; Actividades) usan el tramo que corresponde al grupo</li>
          <li>Los costes de <strong>un jefe de grupo</strong> se reparten entre los viajeros que pagan</li>
        </ul>
      </section>

      {/* Save */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Guardar el presupuesto</h2>
        <p className="text-gray-600">
          <strong>Guardar como presupuesto</strong> lo guarda como borrador de presupuesto B2B para un colaborador, válido durante 30 días; consulta <Link href={es('/docs/b2b-quotes')} className="text-primary-600 hover:underline">Presupuestos B2B</Link>. <strong>Ver guardados</strong> los muestra en una lista.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/b2b-pricing" language="es" />
    </div>
  )
}
