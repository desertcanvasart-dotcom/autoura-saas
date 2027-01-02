// Spanish copy of app/(public)/docs/supplier-payments/page.tsx. English as of: 6aeff61ae85d
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/supplier-payments', 'es')

export default function SupplierPaymentsDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Pagos a proveedores</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Pagos a proveedores</h1>
      <p className="text-gray-600 mb-4">
        Los pagos a proveedores muestran lo que debes a cada proveedor por tus reservas, y hasta cuándo. Registras cada pago cuando lo haces, y Autoura te avisa antes de que un pago se retrase. Abre <strong>Facturas de proveedores</strong> en el menú lateral (Finanzas) y elige la pestaña <strong>Por pagar</strong>.
      </p>
      <p className="text-gray-600 mb-4">
        Autoura registra los pagos. No envía dinero.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qué hay en la lista</h2>
        <p className="text-gray-600 mb-3">
          Aparece cada línea de proveedor de una reserva: hoteles, cruceros por el Nilo, guías, transporte, restaurantes, actividades, entradas y vuelos. Ves una fila por proveedor, con el número de líneas, la próxima fecha de pago y lo que queda por pagar. Haz clic en un proveedor para ver sus líneas.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>El importe es el coste confirmado. Antes de eso, es el coste presupuestado, marcado como <em>estimado</em></li>
          <li>Los totales de arriba muestran lo que está <strong>Vencido</strong>, lo que vence en los <strong>Próximos 7 días</strong>, en los <strong>Próximos 30 días</strong> y <strong>Más adelante</strong></li>
          <li>Busca por proveedor, número de reserva o servicio. Los filtros muestran <strong>Todos</strong>, <strong>Vencido</strong>, <strong>Esta semana</strong> o <strong>Este mes</strong></li>
          <li>Una línea que aún no tiene proveedor elegido se agrupa por tipo, por ejemplo «Transporte: sin proveedor elegido»</li>
          <li>Una línea que aún no tiene precio muestra <strong>Aún sin precio</strong></li>
        </ul>
        <p className="text-gray-600 mb-3">Algunas líneas no aparecen:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>tus propios coches y tu propio personal;</li>
          <li>las líneas rechazadas o canceladas antes de que se pagara nada;</li>
          <li>lo que un guía o un representante paga con el <Link href={es('/docs/trip-cash')} className="text-primary-600 hover:underline">efectivo del viaje</Link>.</li>
        </ul>
        <p className="text-gray-600">
          La pestaña <strong>Proveedores</strong> de la reserva muestra lo mismo debajo de cada línea: cuánto hay que pagar y hasta cuándo («Pagar EGP 2.400 antes del 5 ene»), o <strong>Pagado</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Por pagar, Facturas y Gastos por pagar</h2>
        <p className="text-gray-600 mb-3">Facturas de proveedores tiene tres pestañas. Responden a preguntas distintas:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Por pagar</strong> &mdash; lo que debes por las líneas de proveedor de cada reserva, y el día en que vence cada pago. Aquí es donde registras lo que has pagado</li>
          <li><strong>Facturas</strong> &mdash; las facturas que te han enviado los proveedores, conciliadas con tus costes</li>
          <li><strong>Gastos por pagar</strong> &mdash; tus <Link href={es('/docs/expenses-commissions')} className="text-primary-600 hover:underline">gastos</Link> registrados que aún no están pagados, por proveedor y por antigüedad, haya llegado o no una factura</li>
        </ul>
        <p className="text-gray-600">
          Por pagar parte de la reserva, así que no necesitas una factura ni un gasto para ver lo que se debe. Más sobre Facturas y Gastos por pagar en <Link href={es('/docs/invoices-payments')} className="text-primary-600 hover:underline">Facturas y pagos</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Cuándo vence un pago</h2>
        <p className="text-gray-600 mb-3">
          La fecha de vencimiento sale de un plazo de pago. Autoura usa el plazo propio del proveedor, si lo tiene. Si no, usa el plazo de tu empresa para ese tipo de servicio.
        </p>
        <p className="text-gray-600 mb-3">Los plazos con los que empiezas:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Hoteles</strong> &mdash; 14 días antes del servicio</li>
          <li><strong>Cruceros por el Nilo</strong> &mdash; el 25 % al confirmar, el resto 30 días antes del servicio</li>
          <li><strong>Guías</strong> &mdash; antes del día 5 del mes siguiente</li>
          <li><strong>Transporte</strong> &mdash; 7 días después del servicio</li>
          <li><strong>Restaurantes, actividades y entradas</strong> &mdash; el mismo día</li>
          <li><strong>Vuelos</strong> &mdash; al confirmar</li>
        </ul>
        <p className="text-gray-600 mb-3">Hay tres formas de cambiar una fecha:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Los plazos de tu empresa</strong> &mdash; abre <strong>Plazos de pago por tipo de servicio</strong> al final de Por pagar. Un plazo puede ser unos días antes del servicio, el mismo día, unos días después, mensual en el día que elijas o al confirmar, con un porcentaje de depósito si quieres. Solo los administradores pueden cambiarlos</li>
          <li><strong>El plazo de un proveedor</strong> &mdash; abre el proveedor y haz clic en <strong>cambiar</strong> junto a su plazo. <strong>Usar el plazo de la empresa</strong> lo deja como estaba</li>
          <li><strong>Una línea</strong> &mdash; haz clic en el lápiz junto a la fecha de vencimiento de una línea y elige un día. <strong>Usar el plazo de pago</strong> la deja como estaba</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Registrar un pago</h2>
        <p className="text-gray-600 mb-3">
          Abre el proveedor, marca las líneas a las que corresponde el pago y haz clic en <strong>Marcar como pagado</strong>. Un pago va en una sola moneda, así que marca líneas de una misma moneda. El cuadro te pide:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>el importe y el día en que se pagó;</li>
          <li>cómo: transferencia bancaria, efectivo, tarjeta, InstaPay u otro;</li>
          <li>una referencia y una nota, si quieres;</li>
          <li>un justificante, si quieres: una foto o un PDF de la transferencia. Se guarda de forma privada.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          <strong>Pagos parciales.</strong> Puedes pagar menos de lo que se debe. El resto sigue pendiente. Un pago repartido entre varias líneas va primero a la línea que vence antes. En un crucero, paga primero el depósito. Si el proveedor te ha hecho un descuento, marca <strong>No queda nada más que pagar</strong> y la línea queda cerrada.
        </p>
        <p className="text-gray-600 mb-3">
          Cuando una línea está pagada del todo, su gasto pasa a pagado, por el importe que has pagado de verdad.
        </p>
        <p className="text-gray-600">
          <strong>¿Un error?</strong> Abre <strong>Pagos de los últimos 90 días</strong>, debajo de la lista, y haz clic en deshacer junto al pago. Sus líneas vuelven a estar pendientes. Cada pago de esa lista lleva también un enlace a su justificante.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Viajes antiguos que ya pagaste</h2>
        <p className="text-gray-600 mb-3">
          Los viajes anteriores a que llevaras los pagos en Autoura aparecen como vencidos. Para quitarlos, haz clic en <strong>Marcar como ya pagado</strong> debajo de la lista y elige un día (empieza en hace 60 días). Autoura te muestra cuántas líneas son y cuánto suman, y después quita de la lista todas las líneas aún pendientes de un servicio anterior a ese día.
        </p>
        <p className="text-gray-600">
          No se registra ningún pago y los costes de los viajes no cambian. Esas líneas también dejan de contar como deuda en Informes &rsaquo; Finanzas. Haz clic en <strong>Deshacer</strong> en el aviso que aparece después para recuperarlas.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Recordatorios</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Requiere atención</strong>, en el <Link href={es('/docs/dashboard')} className="text-primary-600 hover:underline">panel</Link>, muestra cada reserva con un pago a proveedor vencido o que vence en los próximos 3 días, por ejemplo «Demo Guide, EGP 2.400 desde el 5 dic». Las filas vencidas son urgentes. Una fila abre la pestaña Proveedores de la reserva</li>
          <li><strong>La campana</strong> suena por la mañana. Los lunes dice lo que vence esa semana y lo que está vencido, con 5 líneas como máximo. Los demás días solo suena cuando un pago venció el día anterior. En un día tranquilo no dice nada</li>
        </ul>
        <p className="text-gray-600">
          Los responsables y los administradores ven y reciben avisos de todas las reservas. El resto del personal ve las reservas que tiene asignadas.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La página del dinero por fecha de vencimiento</h2>
        <p className="text-gray-600">
          En <Link href={es('/docs/analytics-reports')} className="text-primary-600 hover:underline">Informes &rsaquo; Finanzas</Link>, <strong>Por pagar</strong> y <strong>Debes a proveedores</strong> siguen las mismas fechas de vencimiento, menos los pagos parciales: vencido, vence en los próximos 30 días, vence entre 31 y 90 días, y más adelante. Un pago parcial cuenta como dinero pagado en el mes en que lo pagaste.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">El extracto mensual de un proveedor</h2>
        <p className="text-gray-600 mb-3">
          Un extracto muestra todo lo que un guía, un conductor o cualquier proveedor ha hecho para ti en un mes. Haz clic en <strong>Extracto</strong> junto a la búsqueda y elige el proveedor, o haz clic en <strong>Extracto</strong> dentro de la fila de un proveedor. Los proveedores a los que ya has pagado todo también están en la lista.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>cada servicio, con su fecha, su reserva, su importe (los estimados van marcados), lo pagado y lo que queda;</li>
          <li>los totales de cada moneda;</li>
          <li>los pagos que le hiciste ese mes, con la forma de pago y la referencia.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Se abre en el mes pasado. Usa las flechas para pasar de un mes a otro.
        </p>
        <p className="text-gray-600">
          Para enviarlo, haz clic en <strong>Copiar para WhatsApp</strong> y pégalo en tu chat con el proveedor. Va firmado con el nombre de tu empresa. O haz clic en <strong>Imprimir</strong> para tener una página limpia.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Monedas</h2>
        <p className="text-gray-600">
          Cada línea se queda en su propia moneda, la moneda en la que se paga al proveedor. Los importes nunca se convierten. Los totales se muestran para cada moneda por separado, por ejemplo «EGP 12.000 + USD 300».
        </p>
        <Tip>
          Registra cada pago el día en que lo haces, con una foto de la transferencia. Así la lista, los recordatorios y el extracto del proveedor están siempre bien.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quién puede hacer qué</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Los responsables y los administradores ven Por pagar. Registran y deshacen pagos, cambian fechas de vencimiento, dan a un proveedor su propio plazo, marcan viajes antiguos como pagados y preparan extractos</li>
          <li>Solo los administradores cambian los plazos de pago de la empresa</li>
          <li>El resto del personal ve los recordatorios de las reservas que tiene asignadas, y lo que hay que pagar en la pestaña Proveedores de una reserva</li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/supplier-payments" language="es" />
    </div>
  )
}
