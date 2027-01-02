// Spanish copy of app/(public)/docs/itineraries/page.tsx. English as of: 8c62da245e47
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/itineraries', 'es')

export default function ItinerariesPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Itinerarios</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Itinerarios</h1>
      <p className="text-gray-600 mb-8">
        Un itinerario es un viaje: sus días, sus servicios y su precio, y todo lo que viene después: enviarlo, reservarlo, facturarlo y llevarlo a cabo. La mayoría empieza en <Link href={es('/docs/itinerary-creation')} className="text-primary-600 hover:underline">Crear presupuesto</Link>.
      </p>

      {/* List */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La lista de itinerarios</h2>
        <p className="text-gray-600 mb-3">
          Ve a <strong>Itinerarios</strong> (sección Ventas, responsables y administradores):
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Tarjetas de estado</strong> &mdash; Total, Borrador, Enviado, Confirmado, Finalizado y Cancelado; haz clic en una para filtrar</li>
          <li><strong>N necesitan atención</strong> &mdash; Muestra solo los viajes que tienen algo pendiente</li>
          <li><strong>Buscar</strong> por nombre del cliente, nombre del viaje o código</li>
          <li>Cada fila tiene un <strong>menú de estado</strong> y Ver, Editar y Eliminar. Al poner un viaje en <strong>Confirmado</strong> se crea su reserva. Un viaje con reservas, facturas, pagos, comisiones o costes no se puede eliminar. Tampoco uno cuyo presupuesto sigue activo (enviado, visto o aceptado): si ese presupuesto estaba mal, ponlo en <strong>Caducado</strong> o <strong>Rechazado</strong> en Presupuestos, y entonces el viaje se puede eliminar con él. Su enlace para el cliente deja de funcionar.</li>
        </ul>
        <DocScreenshot src="/docs/itineraries/itinerary-list.webp" alt="Lista de itinerarios con las tarjetas de estado, la búsqueda y las filas de itinerarios" />
      </section>

      {/* Create */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Crear un itinerario a mano</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Haz clic en <strong>Nuevo itinerario</strong></li>
          <li>Escribe el <strong>Nombre del viaje</strong>, el <strong>Nombre del cliente</strong> y la <strong>Fecha de inicio</strong> y la <strong>Fecha de fin</strong> (el número de días se calcula solo)</li>
          <li>Añade el <strong>Correo electrónico</strong> y el <strong>Teléfono</strong>; hacen falta más adelante para enviar el presupuesto</li>
          <li>Indica el <strong>Número de adultos</strong> y los <strong>Niños</strong>, la <strong>Moneda</strong> (EUR, USD o GBP) y las notas que quieras</li>
          <li>Haz clic en <strong>Crear itinerario</strong> y después añade los días en el editor</li>
        </ol>
        <DocScreenshot src="/docs/itineraries/new-itinerary.webp" alt="Formulario de nuevo itinerario con los campos de cliente, viaje, fechas, viajeros y moneda" />
      </section>

      {/* Edit */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Editar un itinerario</h2>
        <p className="text-gray-600 mb-3">
          Abre el editor desde el menú <strong>&#8943;</strong> del itinerario &rarr; <strong>Editar itinerario</strong>, o con el lápiz de la lista.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Días</strong> &mdash; Cada uno tiene un título; haz clic en <strong>Editar</strong> en un día para cambiar su ciudad, su descripción y dónde se pasa la noche (<strong>Noche en</strong>, o <strong>Sin noche</strong>). Una noche con hotel reservado toma la ciudad del hotel.</li>
          <li><strong>Reordenar</strong> &mdash; Arrastra la tarjeta de un día por su asa; las fechas siguen el orden nuevo cuando guardas</li>
          <li><strong>Añadir otro día</strong> y <strong>Quitar este día</strong></li>
          <li><strong>Servicios y precios</strong> &mdash; <strong>Añadir servicio</strong> en un día: Transporte, Guía, Entrada, Comida, Alojamiento, Actividad, Propinas, Suministros o Cargo por servicio, con su proveedor, cantidad y tarifa</li>
          <li><strong>Poner precio</strong> &mdash; Guarda y abre el viaje en Crear presupuesto, que pone precio a cada servicio a partir de tus tarifas</li>
          <li><strong>Guardar cambios</strong></li>
        </ul>
        <p className="text-gray-600 mt-3">
          Los datos del cliente, las fechas, los viajeros y la moneda se cambian en Crear presupuesto.
        </p>
        <ScreenshotPlaceholder caption="The itinerary editor with its day cards and the Price in Grid button" />
      </section>

      {/* Detail */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La página del itinerario</h2>
        <p className="text-gray-600 mb-3">
          Arriba, la <strong>etapa</strong> del viaje: Presupuestado, Confirmado, Reservado, Facturado, Pagado, Realizado, Cerrado; y una lista de lo que necesita atención. Al lado:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Cliente</strong> &mdash; Con Correo, WhatsApp y Mensajes</li>
          <li><strong>Precio</strong> &mdash; El total, los días y los viajeros, lo pagado y lo pendiente, los costes registrados y el beneficio hasta ahora</li>
          <li><strong>Asignado a</strong> y las <strong>Tareas</strong> del viaje</li>
        </ul>
        <p className="text-gray-600 mt-3 mb-3">Cuatro pestañas; se abre la que corresponde al punto en que está el viaje:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Itinerario</strong> &mdash; Los días y sus servicios (<strong>Abrir todos</strong> / <strong>Cerrar todos</strong>), con el total y la noche de cada día. Los costes siguen tus tarifas automáticamente; con <strong>pasar a manual</strong> puedes hacer clic en un coste para cambiarlo.</li>
          <li><strong>Operaciones</strong> &mdash; Quién cubre cada día, la asignación de recursos y la cronología del viaje</li>
          <li><strong>Finanzas</strong> &mdash; Facturas y pagos, gastos extra, comisiones y pérdidas y ganancias</li>
          <li><strong>Mensajes</strong> &mdash; Mensajes de WhatsApp al cliente, datos de la recogida y chat con el viajero</li>
        </ul>
        <ScreenshotPlaceholder caption="An itinerary page: the stage strip, the Client and Price panels, and the four tabs" />
      </section>

      {/* Actions */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qué puedes hacer</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Menú</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Qué contiene</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium">Enviar</td>
                <td className="px-4 py-2.5"><strong>Enviar presupuesto</strong> por WhatsApp o por correo (hace falta el teléfono o el correo del cliente; un borrador pasa a Enviado), y <strong>Crear enlace para compartir</strong>, <strong>Copiar enlace para compartir</strong> o <strong>Retirar enlace</strong></td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium">Documentos</td>
                <td className="px-4 py-2.5"><strong>PDF del itinerario</strong> (una vista previa para descargar, imprimir o enviar por correo; se abre en <strong>Solo el total</strong>, con <strong>Detallado</strong> para el desglose del precio. Al enviar por correo un viaje que tiene presupuesto para el cliente se envía el correo del presupuesto con su botón <strong>Ver el presupuesto</strong>), <strong>Contrato</strong> y <strong>Crear factura</strong>; después, la propia factura</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium">Documentos para proveedores</td>
                <td className="px-4 py-2.5">Bonos de hotel, de transporte y de crucero, asignaciones de guía y órdenes de servicio, agrupados por proveedor</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium">&#8943;</td>
                <td className="px-4 py-2.5">Editar itinerario, Añadir gasto, Generar tareas, Generar comisiones, Duplicar, Cancelar viaje / Reabrir viaje. Cancelar viaje también salda las facturas abiertas del viaje (<Link href={es('/docs/invoices-payments')} className="text-primary-600 hover:underline">cómo</Link>).</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">Botón principal</td>
                <td className="px-4 py-2.5">El paso siguiente según la etapa del viaje: Enviar presupuesto, Convertir en reserva, Crear factura, Registrar pago, Asignar recursos, Cerrar viaje&hellip;</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Share */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Compartir con el cliente</h2>
        <p className="text-gray-600 mb-3">
          Cuando el viaje tiene un presupuesto para el cliente, el enlace para compartir abre la página de ese presupuesto, donde el cliente puede aceptarlo: consulta <Link href={es('/docs/quote-trip-page')} className="text-primary-600 hover:underline">Página de presupuesto y de viaje</Link>. Si no, abre una página para el cliente, con tu marca, que muestra el viaje día a día y el total para los viajeros; nunca tus costes. Siempre muestra la última versión. Un viaje sin precio total no se puede compartir. Si algunos servicios no tienen precio, la aplicación te dice cuáles son y te pregunta antes de compartir.
        </p>
        <p className="text-gray-600 mb-3">
          La página del cliente también tiene novedades en directo durante el viaje, los contactos de su guía y de su conductor, un chat del viaje e <strong>Informar de un problema</strong>. Cuando la abre, el Panel lo muestra en <strong>Clientes que leen su propuesta</strong>.
        </p>
        <ScreenshotPlaceholder caption="The client's shared itinerary page with your branding and the trip day by day" />
      </section>

      {/* Resources */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Asignar recursos</h2>
        <p className="text-gray-600">
          En la pestaña <strong>Operaciones</strong>, asigna guías (con sus idiomas), conductores, vehículos, hoteles, restaurantes, cruceros por el Nilo y personal de aeropuerto y de hotel. La tabla de cobertura muestra qué días necesitan todavía a alguien. Si un guía o un vehículo también está confirmado en otro viaje a la misma hora, un aviso de conflicto te dice en cuál. Las horas y los lugares de recogida se envían desde la pestaña <strong>Mensajes</strong> (<strong>Datos de la recogida</strong>).
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/itineraries" language="es" />
    </div>
  )
}
