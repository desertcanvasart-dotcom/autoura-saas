// Spanish copy of app/(public)/docs/dashboard/page.tsx. English as of: a7b6f2d656b8
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/dashboard', 'es')

export default function DashboardPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Panel</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-6">Panel</h1>
      <p className="text-gray-600 mb-8">
        El panel es tu punto de partida: qué sale pronto, qué deben los clientes, qué espera respuesta y qué hay que
        arreglar antes de que un grupo viaje. Las fechas se cuentan en la zona horaria de tu empresa (Ajustes &rsaquo; Empresa y marca &rsaquo; Empresa).
      </p>

      <DocScreenshot src="/docs/dashboard/full-dashboard.webp" alt="Panel con el saludo, cuatro tarjetas de acción, Requiere atención y los contratos de proveedores a punto de caducar" />

      {/* Action Cards */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Tarjetas de acción</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Salidas en 14 días</strong> &mdash; reservas en marcha (ni completadas ni canceladas) que salen hoy o en los próximos 14 días, con la fecha más próxima. Abre <strong>Reservas</strong>.</li>
          <li><strong>Pendiente de cobro</strong> &mdash; lo que los clientes aún deben de las facturas enviadas, vistas, pagadas en parte y vencidas, sumado <em>por moneda</em> (una factura en EGP y otra en USD aparecen como dos importes, nunca sumados), con cuántas están vencidas. Abre <strong>Facturas</strong>.</li>
          <li><strong>Esperan respuesta</strong> &mdash; mensajes nuevos sin responder en la Bandeja de entrada, de correo y de WhatsApp.</li>
          <li><strong>Presupuestos sin respuesta del cliente</strong> &mdash; presupuestos B2C enviados o vistos y aún sin responder, con cuántos llevan 5 días o más sin respuesta o han caducado.</li>
        </ul>
        <Tip>
          Una cifra que no se ha podido cargar muestra una raya (&mdash;), nunca un cero, y un aviso dice cuál es.
        </Tip>
      </section>

      {/* Needs attention */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Requiere atención</h2>
        <p className="text-gray-600 mb-3">
          Lo que hay que arreglar en tus próximos viajes, agrupado por viaje, cada cosa con un enlace a la pantalla donde se arregla. Son las mismas comprobaciones que la <strong>Revisión del viaje</strong> de la reserva (consulta <Link href={es('/docs/bookings')} className="text-primary-600 hover:underline">Reservas</Link>):
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>un saldo sin pagar cuya fecha límite ha llegado o está a 14 días o menos;</li>
          <li>viajeros a los que les faltan los datos del pasaporte o la fecha de nacimiento;</li>
          <li>un vuelo de llegada o de salida que falta o está incompleto;</li>
          <li>hoteles, cruceros, guías y coches sin pedir o sin confirmar, o un proveedor que ha dicho que no;</li>
          <li>un pasaporte que caduca demasiado pronto, o un guía o un coche en dos viajes el mismo día;</li>
          <li>una petición de cambio o un extra del portal del viajero que sigue pendiente;</li>
          <li>una conversación en la que el cliente lleva más de 24 horas esperando respuesta (urgente a partir de 48).</li>
        </ul>
        <p className="text-gray-600 mt-3">A su lado están las filas de dinero: un <strong>pago a proveedor</strong> vencido o que vence en 3 días o menos (consulta <Link href={es('/docs/invoices-payments')} className="text-primary-600 hover:underline">Por pagar</Link>); <strong>efectivo del viaje</strong> sin liquidar después del viaje, o gastado por encima de lo entregado; y pagos que un guía o un representante ha enviado desde su enlace y que <strong>esperan a que los aceptes</strong> (consulta <Link href={es('/docs/bookings')} className="text-primary-600 hover:underline">Reservas</Link>).</p>
        <p className="text-gray-600 mt-3">
          <strong>Descartar</strong> oculta un elemento para todo el equipo hasta que algo cambie en él; <strong>Deshacer</strong> lo recupera.
        </p>
      </section>

      {/* Other panels */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Bloques</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Contratos por caducar</strong> (responsables y administradores) &mdash; contratos de proveedores que caducan en los próximos 60 días o que han caducado en los últimos 30.</li>
          <li><strong>Viajes de hoy</strong> &mdash; todos los viajes que están en marcha hoy, con el último aviso del personal que va en cada uno; <strong>ver operaciones</strong> abre la vista completa. Consulta <Link href={es('/docs/on-the-ground')} className="text-primary-600 hover:underline">Sobre el terreno</Link>.</li>
          <li><strong>Próximas salidas</strong> &mdash; las cinco salidas siguientes, con el saldo pendiente si lo hay.</li>
          <li><strong>Clientes que leen su propuesta</strong> &mdash; los cinco itinerarios abiertos más recientemente desde un enlace compartido, con cuántas veces y cuándo. Se dejan fuera los viajes ya confirmados, completados o cancelados. Un buen momento para llamar.</li>
          <li><strong>Mayores saldos pendientes</strong> &mdash; los cinco mayores saldos de facturas abiertas, cada uno en su moneda, en rojo si están vencidos.</li>
          <li><strong>Esperan tu respuesta</strong> &mdash; los tres mensajes sin responder más recientes; haz clic para abrir la Bandeja de entrada.</li>
        </ul>
      </section>

      {/* Quick Actions */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Acciones rápidas</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Nuevo presupuesto</strong> &mdash; empieza un itinerario nuevo.</li>
          <li><strong>Tarifas</strong> (abre el resumen de Tarifas) y <strong>Paquetes B2B</strong> &mdash; responsables y administradores.</li>
          <li><strong>Clientes</strong> &mdash; tu lista de clientes, con el total.</li>
        </ul>
      </section>

      {/* Roles */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qué ve cada rol</h2>
        <p className="text-gray-600">
          Los miembros lo ven todo menos Contratos por caducar. Los usuarios de solo lectura ven los recuentos de salidas, respuestas y presupuestos y los bloques
          sin dinero &mdash; ni Pendiente de cobro, ni saldos, ni Requiere atención &mdash; y nada enlaza a páginas que no pueden abrir.
        </p>
      </section>

      {/* Analytics */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Informes</h2>
        <p className="text-gray-600">
          El panel se centra a propósito en lo que requiere acción <em>hoy</em>. Para las tendencias y los totales &mdash; ingresos, reservas y resultados a lo largo del tiempo &mdash; abre <strong>Informes</strong> en el menú lateral (justo debajo de Panel); se abre en la pestaña <strong>Analítica</strong>. Consulta <Link href={es('/docs/analytics-reports')} className="text-primary-600 hover:underline">Informes</Link>.
        </p>
        <DocScreenshot src="/docs/analytics-reports/analytics-overview.webp" alt="Informes, pestaña Analítica, con las cifras clave, la lista Requiere atención y el camino de la solicitud a la reserva" />
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/dashboard" language="es" />
    </div>
  )
}
