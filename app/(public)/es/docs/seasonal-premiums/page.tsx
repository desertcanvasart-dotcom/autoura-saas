// Spanish copy of app/(public)/docs/seasonal-premiums/page.tsx. English as of: 6a06eb8551cb
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/seasonal-premiums', 'es')

export default function SeasonalPremiumsPage() {
  return (
    <div>
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Suplementos de temporada</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Suplementos de temporada</h1>
      <p className="text-gray-600 mb-8">
        Algunas fechas se agotan: Navidad, Año Nuevo, Semana Santa, una fiesta local. Un suplemento de temporada es el extra que
        decides cobrar por viajar en esas fechas, sin tocar ni una sola tarifa de proveedor.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Un suplemento sobre el precio de venta</h2>
        <p className="text-gray-600 mb-3">
          El suplemento es un porcentaje de <strong>todo el precio de venta, después de tu margen</strong>; nunca
          toca los costes. Es distinto de un periodo de tarifas de un hotel o de un crucero, que es lo que te cobra el proveedor en una
          fecha y ya está en su tarifa. Un periodo de tarifas es el contrato del proveedor; un suplemento es una decisión tuya que se suma encima.
        </p>
        <p className="text-gray-600">
          Se aplica allí donde se calcula un precio: en la <Link href={es('/docs/b2b-pricing')} className="text-primary-600 hover:underline">calculadora B2B</Link>
          {' '}y en cada presupuesto B2C, ya sea guardado desde Crear presupuesto, creado a partir de un itinerario o editado. El presupuesto lo muestra en
          una línea propia, con el nombre de la temporada y el porcentaje, y el precio de venta lo incluye. Tu margen se indica
          sin él. Al editar, se vuelve a calcular según la fecha de inicio del viaje; el PDF del cliente muestra el total.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Crear una temporada</h2>
        <p className="text-gray-600 mb-3">
          Abre <strong>Ajustes &rsaquo; Precios y proveedores &rsaquo; Suplementos de temporada</strong> (el <strong>calendario de demanda</strong>; administradores y responsables):
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Añade una <strong>temporada</strong> &mdash; un nombre (p. ej., «Año Nuevo») y un suplemento entre el 0 y el 200 %.</li>
          <li>Ponle uno o varios <strong>periodos con fechas</strong>: Desde, Hasta y una etiqueta opcional (p. ej., «Año Nuevo 2026/27»). Las fechas llevan el año, así que añade el periodo del año siguiente cuando lo sepas.</li>
          <li><strong>Editar</strong> cambia el suplemento o el nombre; los periodos y las temporadas se pueden quitar.</li>
        </ol>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">A qué viajes se aplica</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>La fecha de salida</strong> decide. Un viaje que sale antes de un periodo y entra en él es una salida normal.</li>
          <li><strong>Periodos que se solapan</strong> &mdash; gana el suplemento más alto; nunca se suman.</li>
          <li>La fecha en la que haces el presupuesto no importa: un viaje de Navidad presupuestado en julio lleva igualmente el suplemento de diciembre.</li>
          <li><strong>Tu sitio web</strong> &mdash; un sitio que lee tu fuente de datos de Publicar recibe el mismo calendario (<code>/api/publish/feed/v1/seasons</code>, con un <code>?date=</code> opcional). Así puede mostrar el precio de temporada alta de una salida, que es el precio por persona &times; (1 + suplemento), con la misma regla de que gana el suplemento más alto. Las temporadas desactivadas o al 0 % no se incluyen. Publicar &rsaquo; Insertar muestra una llamada de ejemplo.</li>
        </ul>
        <Tip>
          Ten una «Temporada alta de invierno» amplia con un suplemento pequeño y un periodo corto de «Año Nuevo» con uno más alto: las salidas
          del periodo de Año Nuevo llevan el suplemento más alto, y el resto del invierno, el más bajo.
        </Tip>
      </section>

      <DocPager href="/docs/seasonal-premiums" language="es" />
    </div>
  )
}
