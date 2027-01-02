// Spanish copy of app/(public)/docs/profit-loss/page.tsx. English as of: a6cb86fd0c97
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/profit-loss', 'es')

export default function ProfitLossPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Pérdidas y ganancias</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Pérdidas y ganancias</h1>
      <p className="text-gray-600 mb-8">
        Lo que ha dejado de verdad cada viaje: lo que ingresa, menos lo que ha costado, más o menos sus comisiones; viaje por
        viaje y en todos juntos. <strong>Pérdidas y ganancias</strong> está en Finanzas, para responsables y administradores.
      </p>

      {/* What a trip earns */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Lo que ingresa un viaje</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Sus facturas</strong>, sin impuestos, cuando ya existe una factura normal o final. El IVA se recauda para el Estado, no es un ingreso.</li>
          <li><strong>Su presupuesto</strong> (más los extras vendidos en la reserva) mientras no hay nada facturado, o solo depósitos: un depósito del 20 % no es el ingreso del viaje. Si los depósitos suman más que el presupuesto, los depósitos. Se muestra con la marca <strong>presupuestado</strong>.</li>
          <li><strong>Un viaje cancelado</strong> ingresa solo lo que se facturó. Si no se facturó nada, no ingresa nada, y los costes que tenga son una pérdida.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Las facturas canceladas no se cuentan. Los borradores sí cuentan: emítelos o cancélalos para que la cifra sea correcta.
        </p>
      </section>

      {/* What it cost */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Lo que ha costado, y sus comisiones</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Los gastos</strong> vinculados al viaje, pagados o no. Los gastos rechazados no se cuentan.</li>
          <li><strong>Los extras vendidos</strong> en la reserva del viaje: hasta que su proveedor confirma, su coste de proveedor cuenta como coste; cuando confirma, el gasto del proveedor lo sustituye, así que nunca se cuenta dos veces.</li>
          <li><strong>Las comisiones</strong> del viaje: las que son por cobrar suman al beneficio y las que son por pagar restan. Una comisión por cobrar en disputa no se cuenta (dinero que quizá no veas nunca); una por pagar en disputa sí se cuenta (lo más probable es que la pagues). Las comisiones canceladas no se cuentan.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Las facturas de proveedores no se leen: su coste está en los gastos con los que están conciliadas.
        </p>
      </section>

      {/* The list */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La página Pérdidas y ganancias</h2>
        <p className="text-gray-600 mb-3">Ocho tarjetas arriba:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Total de viajes</strong>, <strong>Ingresos totales</strong>, <strong>Total de gastos</strong> (incluido el coste de proveedor de los extras que su proveedor aún no ha confirmado)</li>
          <li><strong>Comisión neta</strong> &mdash; con la comisión cobrada y la pagada debajo</li>
          <li><strong>Beneficio bruto</strong> y <strong>Margen medio</strong> &mdash; el beneficio sobre los ingresos en los viajes que se muestran</li>
          <li><strong>Rentables</strong> y <strong>Con pérdidas</strong> &mdash; cuántos viajes dan beneficio y cuántos dan pérdidas</li>
        </ul>
        <p className="mt-3 text-gray-600 mb-3">
          Debajo, cada viaje con sus ingresos, sus costes, su comisión, su beneficio y su margen, 15 por página. Busca; filtra por estado
          del viaje y por fechas (un viaje entra en el intervalo cuando lo hace alguno de sus días); ordena por fecha, beneficio o margen.
          El beneficio se ordena en la moneda de tu agencia, para que se puedan comparar viajes en monedas distintas.
        </p>
        <DocScreenshot src="/docs/profit-loss/pl-overview.webp" alt="Resumen de Pérdidas y ganancias con ocho tarjetas de resumen, los filtros y la lista de viajes" />
      </section>

      {/* Per-trip */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Las pérdidas y ganancias de un viaje</h2>
        <p className="text-gray-600 mb-3">
          Haz clic en un viaje. La página es una sola ecuación, <strong>Ingresos &minus; Gastos &plusmn; Comisión = Beneficio</strong>,{' '}
          y su margen.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Ingresos</strong> &mdash; como se explica arriba, con una marca cuando son el presupuesto; debajo, lo que ya se ha pagado.</li>
          <li><strong>Gastos</strong> &mdash; con lo que sigue pendiente, y el coste de proveedor de los extras que su proveedor aún no ha confirmado.</li>
          <li><strong>Comisión</strong> &mdash; la neta, con la cobrada y la pagada debajo.</li>
        </ul>
        <p className="mt-3 text-gray-600">
          Debajo: el gasto por categoría, los gastos y las facturas del viaje (cada uno en su moneda) y los datos del viaje.
        </p>
        <DocScreenshot src="/docs/profit-loss/trip-pl.webp" alt="Página de pérdidas y ganancias de un viaje con la ecuación Ingresos − Gastos ± Comisión, la etiqueta del margen y los paneles de desglose" />
      </section>

      {/* Currency */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Monedas</h2>
        <p className="text-gray-600 mb-3">
          Cada viaje se calcula en su propia moneda: un gasto, una factura o una comisión en otra moneda se convierte
          al tipo de cambio de su fecha (la fecha de pago cuando está pagado). Las tarjetas convierten cada viaje a{' '}
          <strong>la moneda de tu agencia</strong>, al tipo de cambio de la fecha de inicio del viaje. Un aviso indica cuándo las cifras
          no son exactas:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Convertido al tipo de cambio de hoy</strong> &mdash; no había ningún tipo de cambio guardado para esa fecha</li>
          <li><strong>No incluido</strong> &mdash; no hay ningún tipo de cambio para esa moneda, así que el margen que se muestra es mejor que el real; el viaje va marcado</li>
          <li><strong>Viajes sin convertir</strong> &mdash; no entran en las tarjetas</li>
          <li><strong>Comisiones no disponibles</strong> &mdash; no se han podido leer</li>
        </ul>
        <Tip>
          Si no se pueden leer las facturas o los gastos, el informe lo dice y no muestra nada, en lugar de dar cifras sin ellos.
        </Tip>
      </section>

      {/* Reports */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Informes</h2>
        <p className="text-gray-600">
          Todos tus viajes juntos (lo vendido y lo cobrado, lo que aún deben los clientes y lo que debes a los proveedores, el beneficio por viaje y
          las entradas y salidas de dinero por mes, para el periodo que elijas, con un CSV para tu contable) están en la pestaña
          <strong> Finanzas</strong> de <strong>Informes</strong>, que se explica en{' '}
          <Link href={es('/docs/analytics-reports')} className="text-primary-600 hover:underline">Informes</Link>.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/profit-loss" language="es" />
    </div>
  )
}
