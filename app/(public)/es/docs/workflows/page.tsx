// Spanish copy of app/(public)/docs/workflows/page.tsx. English as of: 226373985245
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/workflows', 'es')

export default function WorkflowsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Flujos de trabajo y consejos</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-6">Flujos de trabajo y consejos</h1>

      {/* WhatsApp to Booking */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">De la consulta por WhatsApp a la reserva confirmada</h2>
        <p className="text-gray-600 mb-4">
          El flujo completo, de principio a fin, para atender la consulta de un cliente nuevo:
        </p>
        <ol className="list-decimal list-inside space-y-3 text-gray-700">
          <li><strong>Recibir la consulta</strong> &mdash; El cliente escribe por WhatsApp. La conversación aparece en la pestaña <strong>WhatsApp</strong> de la Bandeja de entrada.</li>
          <li><strong>Presupuestar</strong> &mdash; Abre la conversación y haz clic en <strong>Preparar presupuesto</strong>: se abre <strong>Crear presupuesto</strong> con los datos del viaje que has confirmado. Si el cliente ha escrito él mismo los días, elige <strong>Poner precio a partir de este chat</strong> en el menú <strong>&#8942;</strong>: lee los días del chat y pone precio a cada uno con tus tarifas. Para acordar los días antes de dar ningún precio, elige ahí <strong>Primero el plan</strong> y envía un <Link href={es('/docs/itinerary-creation')} className="text-primary-600 hover:underline">plan de viaje</Link>.</li>
          <li><strong>Revisar y ajustar</strong> &mdash; Comprueba en la tabla los días, los servicios, los hoteles y el margen.</li>
          <li><strong>Guardar</strong> &mdash; <strong>Guardar como itinerario</strong> crea el itinerario y su presupuesto B2C; para un colaborador, <strong>Guardar como presupuesto B2B</strong>.</li>
          <li><strong>Enviar al cliente</strong> &mdash; Envía el presupuesto por WhatsApp o por correo, como página web, como PDF o de las dos formas. En la página, el cliente puede aceptar, hacer una pregunta o rechazar.</li>
          <li><strong>El cliente acepta</strong> &mdash; Al aceptar en la página del presupuesto, este queda como <strong>Aceptado</strong>, tu equipo recibe el aviso y la reserva se crea sola. Si algo lo impide, como un día completo o un servicio sin precio, el aviso dice por qué y haces tú la reserva. Cuando el cliente dice que sí en el chat, haz clic en <strong>Dijo que sí</strong> encima de los mensajes. También puedes poner el estado del itinerario en <strong>Confirmado</strong>, o abrir el presupuesto en <strong>Presupuestos</strong> (la pestaña Presupuestos B2C, o Presupuestos B2B para colaboradores), poner su estado en <strong>Aceptado</strong> y hacer clic en <strong>Convertir en reserva</strong>. Cada presupuesto se convierte una sola vez.</li>
          <li><strong>Confirmar con los proveedores</strong> &mdash; En la reserva, sigue el estado de confirmación de cada proveedor.</li>
          <li><strong>Facturar y cobrar</strong> &mdash; Crea la factura, envíala y registra los pagos a medida que llegan.</li>
          <li><strong>Terminar el viaje</strong> &mdash; Después del viaje, marca la reserva como completada; los responsables y los administradores revisan sus pérdidas y ganancias.</li>
        </ol>
      </section>

      {/* Quote pipeline */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Trabajar los presupuestos abiertos</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Ve a <strong>Presupuestos</strong> (sección Ventas), pestaña <strong>Presupuestos B2C</strong>, para ver todos los presupuestos y su estado</li>
          <li>Insiste con los que el cliente no ha respondido &mdash; la tarjeta <strong>Presupuestos sin respuesta del cliente</strong> del panel te lleva a la misma lista</li>
          <li>Cuando un cliente dice que sí en un chat, haz clic en <strong>Dijo que sí</strong> encima de los mensajes, o abre el presupuesto, ponlo en <strong>Aceptado</strong> y haz clic en <strong>Convertir en reserva</strong></li>
        </ol>
        <Tip>
          Confirmar un itinerario también crea su reserva. Usa una forma o la otra para un viaje, no las dos.
        </Tip>
      </section>

      {/* Follow up on opened proposals */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Hacer seguimiento cuando un cliente lee su propuesta</h2>
        <p className="text-gray-600 mb-3">
          Cuando compartes el enlace de un itinerario, Autoura registra cuándo lo abre el cliente. El bloque <strong>Clientes que leen su propuesta</strong> del panel muestra quién la ha estado mirando: el momento perfecto para hacer seguimiento.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Mira el bloque <strong>Clientes que leen su propuesta</strong> en el panel</li>
          <li>Si un cliente ha abierto la propuesta hace poco, escríbele o llámale mientras tiene el viaje fresco en la cabeza</li>
          <li>Anota el contacto en la ficha del cliente</li>
        </ol>
      </section>

      {/* Concierge Leads */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Clasificar las solicitudes del conserje</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Ve a <strong>Solicitudes</strong> (sección Comunicación) para ver a todas las personas que han preguntado, incluidos los resúmenes del Conserje de IA</li>
          <li>Abre un resumen para revisar el viaje que piden</li>
          <li>Haz seguimiento por WhatsApp o por correo &mdash; cada resumen ya tiene su cliente en <strong>Clientes</strong>, creado cuando llegó</li>
        </ol>
        <p className="text-gray-600 mt-3">
          Para ver todas las solicitudes y quién sigue esperando respuesta, usa el <Link href={es('/docs/sales-board')} className="text-primary-600 hover:underline">Embudo de ventas</Link>.
        </p>
      </section>

      {/* Copilot replies */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Responder más rápido con Copilot</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Abre <strong>Copilot</strong> en el menú lateral (Comunicación) para ver las respuestas que la IA ha redactado para los mensajes que llegan</li>
          <li>Revisa cada borrador, edítalo si hace falta y envíalo &mdash; nada se envía sin tu aprobación, salvo que un administrador haya activado la respuesta automática a las solicitudes de visitas de un día en grupo</li>
          <li>En la Bandeja de entrada, las sugerencias de Copilot aparecen también justo encima del cuadro de mensaje, para WhatsApp y para el correo</li>
          <li>Mejora los próximos borradores añadiendo datos a <strong>Conocimientos de Copilot</strong> (Ajustes &rsaquo; IA y contenidos, administradores y responsables); los administradores afinan los <strong>Ajustes de Copilot</strong></li>
        </ol>
      </section>

      {/* Quick Quote */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Presupuesto rápido (menos de 5 minutos)</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>En el Panel, haz clic en <strong>Nuevo presupuesto</strong> &mdash; se abre un formulario sencillo de itinerario nuevo</li>
          <li>Escribe el cliente, las fechas y el número de viajeros, y crea el itinerario</li>
          <li>Abre <strong>&#8943;</strong> &rarr; <strong>Editar itinerario</strong> para añadir días y servicios, y después <strong>Poner precio</strong> para ponerles precio con tus tarifas</li>
          <li>Abre <strong>Documentos</strong> &rarr; <strong>PDF del itinerario</strong> para descargarlo, o <strong>Enviar</strong> &rarr; <strong>Enviar presupuesto</strong> para enviárselo al cliente</li>
        </ol>
        <Tip>
          <strong>Nuevo presupuesto</strong> en el Panel abre el formulario de itinerario nuevo. La mayoría de los presupuestos empiezan en <strong>Crear presupuesto</strong> (sección Ventas): abre ahí un chat de WhatsApp o un correo y pone precio a cada día con tus tarifas, o elige <strong>Primero el plan</strong> para acordar los días con el cliente antes de poner precio.
        </Tip>
      </section>

      {/* Recording Expense */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Registrar un gasto de un viaje</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Abre el itinerario</li>
          <li>Abre <strong>&#8943;</strong> &rarr; <strong>Añadir gasto</strong></li>
          <li>Indica la categoría, el importe y el proveedor</li>
          <li>El gasto aparece automáticamente en las pérdidas y ganancias del itinerario</li>
        </ol>
      </section>

      {/* Payment Reminder */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Reclamar pagos</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Ve a <strong>Por cobrar</strong> (sección Finanzas; responsables y administradores), que es la pestaña <strong>Sin pagar</strong> de Facturas, para ver todo lo que los clientes aún deben</li>
          <li>Haz clic en la acción de correo <strong>Enviar recordatorio</strong> de una partida vencida &mdash; abre un correo de recordatorio en tu propio programa de correo, para que lo envíes tú</li>
          <li>La aplicación también envía recordatorios por correo ella sola, cada semana desde una semana antes del vencimiento: abre la factura y haz clic en <strong>Ver todos</strong> en su <strong>Historial de recordatorios</strong> para ir a la página Recordatorios de pago</li>
        </ol>
        <p className="text-gray-600 mt-3">
          La propia página de detalle de la factura te ofrece <strong>Enviar por WhatsApp</strong>, <strong>Descargar PDF</strong>, <strong>Marcar como enviada</strong> y <strong>Registrar pago</strong>.
        </p>
      </section>

      {/* B2B */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Trabajar con colaboradores B2B</h2>
        <p className="text-gray-600 mb-3">
          Vender a turoperadores y agencias:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Colaboradores</strong> &mdash; en <strong>Contactos &rarr; Colaboradores</strong>: el contacto, la moneda y el margen por defecto de cada colaborador. Consulta <Link href={es('/docs/partners')} className="text-primary-600 hover:underline">Colaboradores</Link>.</li>
          <li><strong>Calculadora B2B</strong> &mdash; una hoja de tarifas para un programa de tour, con el margen del colaborador. Consulta <Link href={es('/docs/b2b-pricing')} className="text-primary-600 hover:underline">Precios B2B</Link>.</li>
          <li><strong>Presupuestos B2B</strong> (una pestaña de Presupuestos) &mdash; presupuestos para colaboradores hechos en Crear presupuesto en modo B2B, con sus PDF. Consulta <Link href={es('/docs/b2b-quotes')} className="text-primary-600 hover:underline">Presupuestos B2B</Link>.</li>
        </ul>
      </section>

      {/* Tasks */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Gestionar las tareas</h2>
        <p className="text-gray-600 mb-3">
          Abre <strong>Tareas</strong> (sección Operaciones). Los responsables y los administradores ven todas las tareas; los miembros ven las que tienen asignadas y las que no están asignadas a nadie. Los seguimientos de clientes están en la pestaña <strong>Seguimientos</strong> de la página. Cambia entre tres vistas con los iconos de la parte superior de la pestaña Tareas:
        </p>
        <ul className="list-disc list-inside space-y-1 text-gray-700 mb-4">
          <li><strong>Vista de tablero</strong> &mdash; columnas Por hacer, En curso y Hecho; mueve una tarjeta con sus botones <strong>Empezar</strong> y <strong>Completar</strong></li>
          <li><strong>Vista de tabla</strong> &mdash; Lista en forma de hoja de cálculo, que se puede ordenar</li>
          <li><strong>Vista de lista</strong> &mdash; Lista sencilla con filtros</li>
        </ul>
        <DocScreenshot src="/docs/tasks-departures/tasks.webp" alt="Página Tareas, pestaña Tareas: las columnas Por hacer, En curso y Hecho" />
      </section>

      {/* Tips */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Consejos y atajos</h2>
        <ul className="space-y-3">
          <li className="flex items-start gap-3 text-gray-700">
            <span className="mt-1.5 w-1.5 h-1.5 bg-primary-500 rounded-full flex-shrink-0" />
            <span><strong>Las tarjetas de estado filtran</strong> &mdash; En las páginas de lista, como Facturas y Reservas, haz clic en una tarjeta de estado de la parte superior para filtrar</span>
          </li>
          <li className="flex items-start gap-3 text-gray-700">
            <span className="mt-1.5 w-1.5 h-1.5 bg-primary-500 rounded-full flex-shrink-0" />
            <span><strong>El precio automático ahorra tiempo</strong> &mdash; Mantén tus tarifas al día y pon precio en Crear presupuesto (o con <strong>Poner precio</strong> desde un itinerario): cada día se calcula con ellas</span>
          </li>
          <li className="flex items-start gap-3 text-gray-700">
            <span className="mt-1.5 w-1.5 h-1.5 bg-primary-500 rounded-full flex-shrink-0" />
            <span><strong>Vincúlalo todo</strong> &mdash; Vincula los gastos a los itinerarios, las tareas a los clientes y las comisiones a los servicios para tener la imagen completa</span>
          </li>
          <li className="flex items-start gap-3 text-gray-700">
            <span className="mt-1.5 w-1.5 h-1.5 bg-primary-500 rounded-full flex-shrink-0" />
            <span><strong>WhatsApp va en los dos sentidos</strong> &mdash; Los clientes pueden responder a tus mensajes de WhatsApp y esas respuestas aparecen en tu Bandeja de entrada</span>
          </li>
          <li className="flex items-start gap-3 text-gray-700">
            <span className="mt-1.5 w-1.5 h-1.5 bg-primary-500 rounded-full flex-shrink-0" />
            <span><strong>Buscar</strong> &mdash; Las páginas de lista tienen una barra de búsqueda que mira en varios campos, y <strong>&#8984;K</strong> (Ctrl&nbsp;K) desde cualquier sitio te lleva a cualquier página, hoja de tarifas, ajuste o cliente por su nombre</span>
          </li>
          <li className="flex items-start gap-3 text-gray-700">
            <span className="mt-1.5 w-1.5 h-1.5 bg-primary-500 rounded-full flex-shrink-0" />
            <span><strong>Despliega los días para ver el detalle</strong> &mdash; En las páginas de itinerario, haz clic en un día para desplegarlo y ver todos sus servicios</span>
          </li>
          <li className="flex items-start gap-3 text-gray-700">
            <span className="mt-1.5 w-1.5 h-1.5 bg-primary-500 rounded-full flex-shrink-0" />
            <span><strong>Comprueba los conflictos</strong> &mdash; Al asignar guías o vehículos, el sistema te avisa si coinciden con otro servicio</span>
          </li>
        </ul>
      </section>

      {/* Need Help */}
      <section className="mb-10 bg-gray-50 rounded-xl p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-3">¿Necesitas ayuda?</h2>
        <p className="text-gray-600 mb-3">
          Si te encuentras con algún problema o tienes preguntas:
        </p>
        <ul className="list-disc list-inside space-y-1 text-gray-700">
          <li>Escribe al equipo de Autoura desde el <strong>chat de ayuda</strong> flotante que hay en todas las páginas &mdash; recibirás un aviso por correo cuando respondan</li>
          <li>Consulta esta ayuda para ver las instrucciones paso a paso</li>
          <li>El sistema muestra mensajes de error claros cuando algo falla</li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/workflows" language="es" />
    </div>
  )
}
