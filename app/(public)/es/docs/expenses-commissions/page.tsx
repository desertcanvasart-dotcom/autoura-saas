// Spanish copy of app/(public)/docs/expenses-commissions/page.tsx. English as of: de8eed9796c2
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/expenses-commissions', 'es')

const CATEGORIES = [
  'Guía turístico', 'Conductor', 'Hotel/Alojamiento', 'Crucero por el Nilo', 'Transporte', 'Vuelos', 'Entradas', 'Comidas',
  'Actividades y excursiones', 'Personal de aeropuerto', 'Personal de hotel', 'Agente de asistencia', 'Propinas', 'Permisos', 'Peajes',
  'Aparcamiento', 'Combustible', 'Otro',
]

export default function ExpensesCommissionsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Gastos y comisiones</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Gastos y comisiones</h1>
      <p className="text-gray-600 mb-8">
        Lo que te cuesta un viaje, y las comisiones que ganas o debes por él. Autoura lleva solo el dinero de los viajes: los costes de oficina, como el alquiler, los sueldos o los programas, van en tu contabilidad. Los dos alimentan las{' '}
        <Link href={es('/docs/profit-loss')} className="text-primary-600 hover:underline">Pérdidas y ganancias</Link> de cada viaje.
      </p>

      {/* Adding an expense */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Añadir un gasto</h2>
        <p className="text-gray-600 mb-3">
          En <strong>Gastos</strong>, haz clic en <strong>Añadir gasto</strong>; o, en un viaje, en <strong>Añadir gasto</strong>,
          que lo vincula a ese viaje. Después:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Categoría</strong> &mdash; una de {CATEGORIES.length}: {CATEGORIES.join(', ')}.</li>
          <li><strong>Proveedor</strong> &mdash; en las categorías que se pagan a un proveedor, elige uno de tus proveedores que cumpla ese papel (tus restaurantes para una comida, tus hoteles para un hotel); si no, escribe un nombre. El tipo de proveedor se pone según la categoría.</li>
          <li><strong>Importe</strong> (mayor que 0) y <strong>moneda</strong> &mdash; todas las monedas admitidas, empezando por la de tu agencia.</li>
          <li><strong>Fecha del gasto</strong>, <strong>descripción</strong> y <strong>notas</strong>.</li>
          <li><strong>Viaje</strong> &mdash; opcional; vincúlalo para que el coste cuente en las pérdidas y ganancias de ese viaje.</li>
          <li><strong>Enlace al recibo</strong> &mdash; un enlace web (http o https) al recibo, por ejemplo en Google Drive. Este formulario admite un enlace, no un archivo. (Los recibos del <Link href={es('/docs/bookings')} className="text-primary-600 hover:underline">efectivo del viaje</Link> y los justificantes de los pagos a proveedores se suben a la aplicación.)</li>
          <li><strong>Estado</strong> &mdash; Pendiente, Aprobado, Pagado o Rechazado. Cuando está Aprobado o Pagado, aparecen la forma de pago (Efectivo, Transferencia bancaria, Tarjeta de crédito, PayPal, Tarjeta de empresa), la fecha y la referencia. Un gasto Pagado sin fecha de pago recibe la de hoy.</li>
        </ul>
        <p className="text-gray-600 mt-3">Haz clic en <strong>Añadir gasto</strong> (o en <strong>Guardar cambios</strong> cuando lo estás editando).</p>
        <DocScreenshot src="/docs/expenses-commissions/expenses-list.webp" alt="Página Gastos con los totales, la búsqueda y la lista de gastos con sus categorías, proveedores y estados" />
      </section>

      {/* Managing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Gestionar los gastos</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Filtros</strong> &mdash; búsqueda, estado, categoría, tipo de proveedor y un intervalo de fechas.</li>
          <li><strong>Vistas</strong> &mdash; una lista, una cuadrícula y un gráfico del gasto por categoría (por moneda).</li>
          <li><strong>Marcar como pagado</strong> &mdash; en un gasto aprobado de la lista. Uno pendiente se aprueba primero.</li>
          <li><strong>Exportar CSV</strong> &mdash; la lista tal como está filtrada, lista para Excel (incluido el texto en alfabetos no latinos).</li>
          <li><strong>La página del gasto</strong> &mdash; haz clic en un gasto para ver sus datos, su viaje y el enlace a su recibo; <strong>Editar</strong> abre el formulario.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Cuando un proveedor acepta un servicio en la pestaña <strong>Proveedores</strong> de una reserva, su gasto se añade solo, en la
          moneda en la que se paga a ese proveedor: la suya cuando su línea del itinerario se calculó en ella (EGP para un guía,
          USD para un crucero por el Nilo); si no, la del viaje. Mientras está Pendiente sigue el coste, la moneda
          y la fecha del proveedor; cuando está Aprobado, Pagado o Rechazado ya no se toca. <strong>Marcar como pagado</strong>, en la pestaña Por pagar de Facturas de proveedores, lo pone como Pagado,
          y <strong>Deshacer</strong>, allí mismo, lo devuelve a como estaba. Lo que un guía o un representante ha pagado con el <strong>efectivo del viaje</strong> se convierte en un gasto pagado del
          viaje cuando se acepta.
        </p>
      </section>

      {/* Roles */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quién puede hacer qué</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Los miembros</strong> añaden y editan gastos (en sus viajes o en la página Gastos).</li>
          <li><strong>Los responsables y los administradores</strong> los aprueban, los pagan, los rechazan y los eliminan, y tienen Comisiones.</li>
          <li><strong>Los usuarios de solo lectura</strong> no ven ni lo uno ni lo otro.</li>
        </ul>
        <Tip>
          Vincula cada coste de viaje a su viaje: un gasto sin viaje no cuenta en las pérdidas y ganancias de ningún viaje ni en ninguna de las cifras de Finanzas.
        </Tip>
      </section>

      {/* Commissions */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Comisiones</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Por cobrar</strong> &mdash; una comisión que te pagan a ti, por ejemplo un hotel o una tienda por los clientes que llevas.</li>
          <li><strong>Por pagar</strong> &mdash; una comisión que debes tú, por ejemplo a un agente o a un colaborador que vendió el viaje.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Generadas a partir de un viaje</h3>
        <p className="text-gray-600">
          En un itinerario, <strong>Generar comisiones</strong> las crea a partir de sus servicios y de los ajustes de comisión
          de sus proveedores: un proveedor que te paga a ti es una comisión por cobrar sobre lo que cuesta su servicio; un proveedor
          al que pagas tú es una comisión por pagar sobre tu beneficio en el servicio; y un servicio marcado como vendido por alguien paga a ese vendedor
          su porcentaje de tu beneficio. Un servicio se genera una sola vez: si lo vuelves a lanzar, no añade nada. Los servicios que
          no se pueden calcular (sin porcentaje, sin coste, sin beneficio) aparecen con el motivo.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Añadidas a mano</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>En <strong>Comisiones</strong>, haz clic en <strong>Añadir comisión</strong>.</li>
          <li>Elige <strong>Por cobrar</strong> o <strong>Por pagar</strong> y una categoría: Hotel, Compras, Restaurante, Transporte, Crucero, Lugar de interés, Excursión opcional, Actividad, Espectáculo o evento, Spa y bienestar, Recomendación de agente, Colaborador u Otro.</li>
          <li>Escribe el importe base y el porcentaje (el importe se calcula solo), o el importe directamente, y su moneda (al principio, la de tu agencia).</li>
          <li>Vincula un proveedor y un viaje si quieres; pon las fechas, el origen y el estado: Pendiente, Facturada, Recibida, Pagada, Cancelada o En disputa.</li>
        </ol>
        <p className="text-gray-600 mt-3">Todos los campos se pueden cambiar con <strong>Editar</strong>.</p>
        <DocScreenshot src="/docs/expenses-commissions/commissions-list.webp" alt="Página Comisiones con las tarjetas de resumen, los filtros y la lista de comisiones" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Seguirlas</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Tarjetas: <strong>Por cobrar</strong>, <strong>Por pagar</strong>, <strong>Pendiente de cobro</strong>, <strong>Pendiente de pago</strong>, <strong>Recibido</strong>, <strong>Pagado</strong> y <strong>Neto</strong>, por moneda. Las comisiones canceladas no se cuentan; todo lo que aún no se ha recibido o pagado está pendiente.</li>
          <li>Filtra por tipo, categoría o estado; busca por origen, descripción, proveedor o viaje.</li>
          <li>La marca de verificación liquida una comisión pendiente, facturada o en disputa: <strong>Marcar como recibida</strong> en una por cobrar, <strong>Marcar como pagado</strong> en una por pagar.</li>
        </ul>
      </section>

      {/* Pointer */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Por cobrar, Por pagar y facturas de proveedores</h2>
        <p className="text-gray-600">
          La antigüedad de lo que te deben los clientes (la pestaña Sin pagar de Facturas) y de lo que debes tú (la pestaña Gastos por pagar de Facturas de proveedores), y la conciliación de las facturas de proveedores con los gastos, están en{' '}
          <Link href={es('/docs/invoices-payments')} className="text-primary-600 underline hover:text-primary-700">Facturas y pagos</Link>.
        </p>
      </section>

      {/* Reports */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Informes</h2>
        <p className="text-gray-600 mb-3">
          La pestaña <strong>Finanzas</strong> de <strong>Informes</strong> (responsables y administradores) cuenta un gasto solo cuando pertenece a un viaje: una propina pagada ese día se suma a los costes de ese viaje, y un gasto creado a partir de la línea de un proveedor en una reserva sustituye al precio presupuestado de ese proveedor. Consulta <Link href={es('/docs/analytics-reports')} className="text-primary-600 hover:underline">Informes</Link>.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/expenses-commissions" language="es" />
    </div>
  )
}
