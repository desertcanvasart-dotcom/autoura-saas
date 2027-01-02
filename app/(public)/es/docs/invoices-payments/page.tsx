// Spanish copy of app/(public)/docs/invoices-payments/page.tsx. English as of: e23c5ea9e559
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/invoices-payments', 'es')

const ACTIONS: Array<[string, string]> = [
  ['Enviar por WhatsApp', 'Envía la factura al cliente por WhatsApp. Un borrador pasa a Enviada.'],
  ['Descargar PDF', 'La factura en PDF, con tu imagen.'],
  ['Marcar como enviada', 'Un borrador pasa a Enviada (una factura con pagos conserva el estado que le dan los pagos).'],
  ['Registrar pago', 'Dinero recibido por la factura. No se ofrece en un borrador ni en una factura anulada.'],
  ['Crear factura final', 'En una factura de depósito que está pagada, y solo una vez: la factura final por el resto.'],
]

export default function InvoicesPaymentsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Facturas y pagos</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Facturas y pagos</h1>
      <p className="text-gray-600 mb-8">
        El dinero que entra &mdash; facturas, pagos, recibos, lo que deben los clientes &mdash; y el dinero que sale hacia los proveedores:
        sus facturas y lo que les debes. Todo está en la sección <strong>Finanzas</strong> del menú lateral. Los miembros
        ven Facturas, Pagos y Recibos, y pueden crear y enviar facturas y registrar pagos; los enlaces Por cobrar,
        Facturas de proveedores y Por pagar, y eliminar cualquier cosa, son para los responsables y los administradores. Los usuarios de solo lectura no ven nada de esto.
      </p>

      {/* Where things are */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Dónde está cada cosa</h2>
        <p className="text-gray-600 mb-3">
          Tres páginas con sus pestañas. Cada pestaña tiene además su propio enlace en la sección Finanzas, y su propia dirección,
          así que un favorito abre la correcta; los enlaces antiguos a Cobros pendientes, Recibos, Facturas de proveedores y Cuentas
          por pagar abren la pestaña correspondiente.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Página</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Pestañas (enlace del menú lateral)</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Facturas</td>
                <td className="px-4 py-2.5"><strong>Todas</strong> (Facturas) &middot; <strong>Sin pagar</strong> (Por cobrar &mdash; responsables y administradores)</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Pagos</td>
                <td className="px-4 py-2.5"><strong>Pagos</strong> (Pagos) &middot; <strong>Recibos</strong> (Recibos)</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Facturas de proveedores</td>
                <td className="px-4 py-2.5"><strong>Por pagar</strong> (Facturas de proveedores se abre aquí) &middot; <strong>Facturas</strong> &middot; <strong>Gastos por pagar</strong> (Por pagar) &mdash; responsables y administradores</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Invoices */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La lista de facturas</h2>
        <p className="text-gray-600 mb-3">
          La pestaña <strong>Todas</strong> de Facturas. Siete tarjetas arriba: <strong>Total</strong> de facturas, <strong>De depósito</strong>, <strong>Finales</strong>,{' '}
          <strong>Facturado</strong>, <strong>Pagado</strong>, <strong>Pendiente</strong> y <strong>Vencido</strong>. El dinero se
          muestra por moneda, nunca se suman monedas distintas. Facturado y Pendiente cuentan lo que se envió: los borradores y
          las facturas anuladas quedan fuera.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Columnas: número de factura, tipo, cliente, fecha de emisión, fecha de vencimiento, total, saldo y estado.</li>
          <li>Filtra por <strong>tipo</strong> (Estándar, Depósito, Final) y por <strong>estado</strong>: Borrador, Enviada, Pagada en parte, Pagada, Vencida, Anulada.</li>
          <li><strong>Vencida</strong> se calcula a partir de la fecha de vencimiento: una factura enviada con saldo después de su fecha de vencimiento. Un borrador nunca está vencido.</li>
          <li>Busca por número de factura, nombre del cliente o correo.</li>
        </ul>
        <DocScreenshot src="/docs/invoices-payments/invoices-list.webp" alt="Facturas, pestaña Todas, con las tarjetas de resumen, los filtros de tipo y de estado y la tabla de facturas" />
      </section>

      {/* Creating */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Crear una factura</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>
            <strong>Desde un viaje</strong> &mdash; en el itinerario, <strong>Documentos &rarr; Crear factura</strong>. Crea una sola
            línea por el total del viaje, en la moneda del viaje. Se usa el cliente del viaje, que se busca por correo o
            por nombre &mdash; y se añade como cliente si no existe. Cuando la factura ya existe, el mismo menú la abre.
          </li>
          <li>
            <strong>En la página Facturas</strong> (pestaña Todas) &mdash; <strong>Nueva factura</strong>: elige el cliente, vincula un viaje si quieres,
            añade las líneas, los impuestos y el descuento (un importe, o un porcentaje del subtotal que sigue a las líneas mientras las editas). La moneda es al principio la de tu agencia. Un total de 0 o menos se rechaza.
          </li>
        </ul>
        <p className="text-gray-600 mt-3">Una factura nueva es un <strong>Borrador</strong> hasta que se envía.</p>
      </section>

      {/* Types */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Estándar, de depósito y final</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Estándar</strong> &mdash; el importe completo.</li>
          <li><strong>Depósito</strong> &mdash; una parte del viaje. El porcentaje parte de tu regla de depósito en <strong>Ajustes &rsaquo; Empresa y marca &rsaquo; Empresa</strong> (% de depósito), y se puede cambiar en la factura.</li>
          <li><strong>Final</strong> &mdash; el resto, creada a partir de la factura de depósito cuando el depósito está pagado.</li>
        </ul>
        <p className="mt-3 text-gray-600">Una factura de depósito y su factura final muestran un aviso que enlaza cada una con la otra.</p>
      </section>

      {/* Statuses */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Estados</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Borrador</strong>, <strong>Enviada</strong> y <strong>Anulada</strong> los pones tú.</li>
          <li><strong>Pagada en parte</strong> y <strong>Pagada</strong> siguen a los pagos: registra uno y el estado cambia; elimina uno y vuelve atrás.</li>
          <li>Una factura con pagos no se puede anular &mdash; elimina antes los pagos.</li>
        </ul>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Cuando se cancela un viaje</h3>
        <p className="text-gray-600 mb-3">
          <strong>Cancelar viaje</strong> en un itinerario enumera las facturas abiertas del viaje y las resuelve con él, para que un
          viaje cancelado deje de mostrar dinero pendiente:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Las facturas <strong>sin pagar</strong> se anulan (Anulada).</li>
          <li>En cada factura <strong>pagada en parte</strong> eliges: <strong>quedarte con lo pagado y dar por perdido el resto</strong>, o <strong>dejarla abierta</strong> &mdash; por ejemplo, para gestionar tú una devolución.</li>
          <li>Las facturas pagadas y las ya anuladas se dejan como están. No se registra ninguna devolución por ti.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Dar por perdido un saldo (responsables y administradores) baja la factura hasta lo que se pagó, así que aparece como <strong>Pagada</strong>,
          y añade una nota que dice cuánto se dio por perdido y por qué. En un viaje que ya estaba cancelado, la
          pestaña Finanzas ofrece <strong>Anular factura</strong> y <strong>Dar por perdido el saldo</strong> en lugar de Registrar pago.
        </p>
      </section>

      {/* Detail */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La página de la factura</h2>
        <p className="text-gray-600 mb-3">
          El cliente, las líneas, los impuestos y el descuento, el <strong>Importe pagado</strong> y el <strong>Saldo pendiente</strong>, los pagos
          con sus fechas y sus métodos &mdash; cada uno con la descarga de su recibo y, para los responsables, Eliminar &mdash; y el{' '}
          <strong>Historial de recordatorios</strong> (consulta <Link href={es('/docs/followups-reminders')} className="text-primary-600 underline hover:text-primary-700">Seguimientos y recordatorios</Link>).
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Descuento</strong> &mdash; en una factura estándar, debajo del subtotal, el botón <strong>Añadir descuento</strong> (o{' '}
          <strong>Cambiar</strong> al lado de uno que ya existe) admite un importe, o un porcentaje del subtotal, y muestra el nuevo
          total antes de que hagas clic en <strong>Guardar</strong>. Funciona también en una factura creada desde un viaje. El total no puede bajar a
          cero ni por debajo de lo que ya se ha pagado. Las facturas de depósito y las finales son una parte del viaje y no tienen descuento
          propio: baja en su lugar el precio del viaje.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Acción</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Qué hace</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              {ACTIONS.map(([a, d], i) => (
                <tr key={a} className={`border-b border-gray-100 ${i % 2 ? 'bg-gray-50/50' : ''}`}>
                  <td className="px-4 py-2.5 font-medium whitespace-nowrap">{a}</td>
                  <td className="px-4 py-2.5">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ScreenshotPlaceholder caption="Invoice page with lines, Amount Paid / Balance Due, payments and Reminder History" />
      </section>

      {/* Recording a payment */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Registrar un pago</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>En la factura, haz clic en <strong>Registrar pago</strong>.</li>
          <li>Escribe el importe, la fecha, el método (Transferencia bancaria, Tab, Tarjeta de crédito, Efectivo, PayPal, Stripe u Otro) y, si quieres, una referencia o unas notas.</li>
          <li>Haz clic en <strong>Registrar pago</strong>.</li>
        </ol>
        <Tip>
          Un pago va en la moneda de la factura, y no puede ser mayor que el saldo pendiente.
        </Tip>
      </section>

      {/* Payments */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Pagos</h2>
        <p className="text-gray-600 mb-3">
          La pestaña <strong>Pagos</strong> de Pagos enumera todos los pagos en un solo sitio: los registrados en facturas y los registrados en
          viajes. Cada fila muestra la fecha, de dónde viene, la factura o el viaje, el cliente, el importe, el método
          y la referencia, y abre la factura o el viaje.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Filtra por procedencia (pagos de facturas o de viajes) y por método; busca.</li>
          <li><strong>Total recibido</strong> y <strong>Este mes</strong> cuentan solo los pagos completados &mdash; no los pendientes, los fallidos ni los devueltos.</li>
          <li><strong>Añadir pago</strong> registra un pago en una factura o en un viaje (hace falta una cosa o la otra).</li>
        </ul>
        <DocScreenshot src="/docs/invoices-payments/payments-list.webp" alt="Pagos, pestaña Pagos: los pagos de facturas y de itinerarios juntos, con los filtros de procedencia y de método" />
      </section>

      {/* Receipts */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Recibos</h2>
        <p className="text-gray-600 mb-3">
          La pestaña <strong>Recibos</strong> de Pagos (el enlace <strong>Recibos</strong> del menú lateral) enumera un recibo por cada pago de factura y por cada pago de viaje completado, con{' '}
          <strong>Recibos en total</strong>, <strong>Total recibido</strong> y <strong>Recibidos este mes</strong>. Descarga un
          recibo, o envíalo por WhatsApp cuando el cliente tiene un número de teléfono. Un recibo también se puede descargar desde
          la página de la factura.
        </p>
        <DocScreenshot src="/docs/invoices-payments/receipts.webp" alt="Pagos, pestaña Recibos, con las tarjetas de totales, la búsqueda y la descarga del recibo de cada pago" />
      </section>

      {/* Receivables */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Por cobrar</h2>
        <p className="text-gray-600 mb-3">
          La pestaña <strong>Sin pagar</strong> de Facturas (el enlace <strong>Por cobrar</strong> del menú lateral; responsables y administradores). Lo que deben los clientes: todas las facturas enviadas con saldo, agrupadas <strong>Por cliente</strong> o enumeradas{' '}
          <strong>Por factura</strong>. Los borradores aún no se deben y quedan fuera.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Por antigüedad, según los días pasados desde la fecha de vencimiento: <strong>Sin vencer</strong>, <strong>1-30 días</strong>, <strong>31-60 días</strong> y <strong>Más de 60 días</strong>. Una factura sin fecha de vencimiento está sin vencer.</li>
          <li>Filtra por antigüedad, busca, y abre un cliente para ver sus facturas.</li>
          <li><strong>Enviar recordatorio</strong> abre un correo de recordatorio en tu propio programa de correo (los recordatorios de la aplicación están en la página Recordatorios de pago).</li>
        </ul>
        <DocScreenshot src="/docs/invoices-payments/accounts-receivable.webp" alt="Facturas, pestaña Sin pagar: el informe de antigüedad de lo que está por cobrar, con sus tramos" />
      </section>

      {/* To pay */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Por pagar</h2>
        <p className="text-gray-600">
          La primera pestaña de Facturas de proveedores: lo que debes a cada proveedor por tus reservas, y hasta cuándo, con recordatorios y un
          extracto mensual para enviárselo. Las condiciones de pago, el registro de los pagos y los viajes antiguos se explican en{' '}
          <Link href={es('/docs/supplier-payments')} className="text-primary-600 hover:underline">Pagos a proveedores</Link>.
        </p>
      </section>

      {/* Payables */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Gastos por pagar</h2>
        <p className="text-gray-600 mb-3">
          La pestaña <strong>Gastos por pagar</strong> de Facturas de proveedores (el enlace <strong>Por pagar</strong> del menú lateral). Lo que debes a los proveedores, leído de tus <Link href={es('/docs/expenses-commissions')} className="text-primary-600 hover:underline">gastos</Link>{' '}
          que están pendientes o aprobados. Una factura de proveedor a la que no está vinculado ningún gasto no aparece aquí &mdash; consulta
          la sección siguiente.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>
            Un gasto vence en la fecha de vencimiento de su factura de proveedor vinculada, o 14 días después de la fecha del gasto cuando no
            tiene ninguna. La antigüedad cuenta los días pasados desde entonces: <strong>Aún no vence</strong>, <strong>1-30</strong>, <strong>31-60</strong> y{' '}
            <strong>Vencido hace más de 60 días</strong>.
          </li>
          <li>Tres vistas: <strong>Por proveedor</strong>, <strong>Por gasto</strong> e <strong>Historial de pagos</strong> (los últimos 50 gastos pagados).</li>
          <li>Filtra por antigüedad, tipo de proveedor y estado (Pendiente de aprobación, Aprobado); busca proveedores o gastos.</li>
          <li><strong>Aprobar</strong> un gasto pendiente, y después <strong>Marcar como pagado</strong>. Marcar aquí un gasto como pagado no marca como pagada su factura de proveedor &mdash; paga la factura de proveedor en su propia página (pestaña Facturas), que paga también sus gastos.</li>
        </ul>
        <DocScreenshot src="/docs/invoices-payments/accounts-payable.webp" alt="Facturas de proveedores, pestaña Gastos por pagar: lo que se debe, con cuánto retraso, y la lista por proveedor" />
      </section>

      {/* Supplier invoices */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Facturas de proveedores</h2>
        <p className="text-gray-600 mb-3">
          La pestaña <strong>Facturas</strong> de <strong>Facturas de proveedores</strong>: las facturas que te envían tus proveedores, conciliadas con tus gastos, aprobadas y pagadas. Cada factura tiene su propia página.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-4 mb-2">Añadir una</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>
            <strong>Nueva factura</strong>, y después escribe los datos o sube la factura (PDF, PNG, JPG, WebP o GIF, hasta
            20&nbsp;MB) y la IA rellena el proveedor, el número, las fechas, el importe, los impuestos y la moneda. Revísalos y haz clic en{' '}
            <strong>Crear</strong>; el documento subido se adjunta a la nueva factura.
          </li>
          <li>Una moneda que la IA no puede leer se deja para que la elijas tú &mdash; nunca se adivina. El formulario empieza en la moneda de tu agencia.</li>
          <li>El importe debe ser mayor que 0; las fechas se comprueban.</li>
        </ul>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-2">Conciliar, aprobar, pagar</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>
            <strong>Vincular gastos</strong> &mdash; los gastos que cubre esta factura. Solo gastos pendientes o aprobados en la
            moneda de la factura, y cada gasto en una sola factura. Cuando suman lo mismo que la factura (al céntimo), queda{' '}
            <strong>Conciliada</strong>; si no, la conciliación es <strong>Parcial</strong> o hay una <strong>Diferencia</strong>.
          </li>
          <li><strong>Aprobar</strong> &mdash; una factura conciliada, o una parcial o con diferencia después de que lo confirmes. Una factura sin nada vinculado no se puede aprobar.</li>
          <li><strong>Marcar como pagada</strong> &mdash; una factura aprobada, con una referencia opcional. Sus gastos vinculados se marcan como pagados con ella; si no se puede, la página lo dice.</li>
        </ol>
        <p className="text-gray-600 mt-3">
          Se puede vincular y desvincular mientras la factura está recibida o conciliada. Puedes <strong>Disputar</strong> una factura que aún no
          está pagada; una factura disputada se puede <strong>resolver</strong> (vuelve a recibida) o <strong>anular</strong>. Cualquier factura
          que aún no esté pagada se puede anular.
        </p>
        <Tip>Las tarjetas cuentan todas las facturas, con el total por moneda.</Tip>
        <DocScreenshot src="/docs/invoices-payments/supplier-invoices.webp" alt="Facturas de proveedores, pestaña Facturas: cada factura con su estado de conciliación, su estado y su importe" />
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/invoices-payments" language="es" />
    </div>
  )
}
