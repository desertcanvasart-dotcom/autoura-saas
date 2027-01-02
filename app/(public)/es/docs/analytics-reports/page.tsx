// Spanish copy of app/(public)/docs/analytics-reports/page.tsx. English as of: 4bf778fd7595
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { DocScreenshot, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/analytics-reports', 'es')

export default function AnalyticsReportsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Informes</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Informes</h1>
      <p className="text-gray-600 mb-8">
        Tus cifras están en una sola página: <strong>Informes</strong>, en la parte superior del menú lateral, justo debajo de Panel. Tiene tres pestañas &mdash; <strong>Analítica</strong> para ver de un vistazo cómo va el negocio (todos, también los usuarios de solo lectura), <strong>Finanzas</strong> para los informes financieros detallados y <strong>Copilot</strong> para saber cómo lo está haciendo el Copilot de IA (las dos para administradores y responsables). Los importes se muestran en la moneda de tu empresa, salvo lo que debes a los proveedores, que se queda en la moneda de cada proveedor.
      </p>

      {/* Tabs */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Las tres pestañas</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Analítica</strong> &mdash; qué se ha reservado, qué requiere atención y cómo las solicitudes se convierten en reservas. Es la pestaña en la que se abre Informes.</li>
          <li><strong>Finanzas</strong> &mdash; el dinero de tus viajes: vendido, recibido, lo que te deben y lo que debes, y el beneficio por viaje</li>
          <li><strong>Copilot</strong> &mdash; borradores revisados, enviados y editados del Copilot (consulta <Link href={es('/docs/copilot')} className="text-primary-600 hover:underline">Copilot de IA</Link>)</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Una pestaña que no tienes permiso para ver no se muestra. Cada pestaña tiene su propia dirección, así que puedes guardarla en favoritos; los favoritos antiguos de Analítica o de Informes financieros abren la pestaña correspondiente. También puedes pulsar <strong>&#8984;K</strong> (Ctrl&nbsp;K en Windows) y escribir «informes financieros» o «estadísticas de Copilot» para ir directamente.
        </p>
      </section>

      {/* Analytics */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Analítica</h2>
        <p className="text-gray-600 mb-3">
          Abre <strong>Informes</strong> en el menú lateral; se abre en la pestaña <strong>Analítica</strong>. Elige el periodo arriba a la derecha: los últimos 7, 30 o 90 días, o el último año. Todas las cifras de la página son de ese periodo.
        </p>
        <DocScreenshot src="/docs/analytics-reports/analytics-overview.webp" alt="Informes, pestaña Analítica: el periodo, cuatro cifras clave, la lista Requiere atención, De la solicitud a la reserva y Reservado por semana" />
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Reservado</strong> &mdash; viajes confirmados y completados, al precio que muestra la página de cada viaje, con la media por viaje. Un viaje cuenta en el periodo en el que se <em>reservó</em>, no cuando se empezó ni cuando se viaja. El periodo anterior se muestra cuando en él se reservó algo</li>
          <li><strong>Solicitudes nuevas</strong> &mdash; personas que preguntaron por primera vez en el periodo, y cuántas han reservado hasta ahora</li>
          <li><strong>Presupuestos en espera</strong> &mdash; viajes empezados en el periodo cuyo presupuesto está enviado y sin responder. No son reservas</li>
          <li><strong>Respondidas en 2 horas</strong> &mdash; la parte de los clientes potenciales nuevos que recibió una primera respuesta en Autoura en menos de dos horas</li>
        </ul>
      </section>

      {/* Sections */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qué hay en la pestaña Analítica</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Requiere atención</strong> &mdash; clientes potenciales nuevos sin respuesta, clientes que dejaron de responder y a los que nadie volvió a escribir, y presupuestos en espera. Haz clic en <strong>Ver quiénes son</strong> para ver los nombres, y en un nombre para abrirlo</li>
          <li><strong>De la solicitud a la reserva</strong> &mdash; cuántas solicitudes se respondieron, recibieron un precio, reservaron y pagaron el depósito, y por qué se perdieron las demás</li>
          <li><strong>Reservado por semana</strong> &mdash; las semanas empiezan el lunes (UTC)</li>
          <li><strong>Rapidez de respuesta</strong> &mdash; por origen; abre <strong>Semana a semana</strong> para ver la tendencia</li>
          <li><strong>Cuando los clientes dejan de responder</strong> &mdash; qué pasó cuando volviste a escribir, y cuando nadie lo hizo</li>
          <li><strong>Antiguos clientes a los que se ha escrito</strong> &mdash; de los antiguos clientes a los que escribiste sobre un viaje nuevo, cuántos respondieron en 30 días, pidieron un viaje o reservaron, y qué resultado dieron los correos que redactó un agente de IA</li>
          <li><strong>Ciudades más pedidas</strong> &mdash; a partir de los días de los viajes empezados en el periodo, incluidos presupuestos y borradores</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Las partes sobre solicitudes necesitan el <Link href={es('/docs/sales-board')} className="text-primary-600 hover:underline">Embudo de ventas</Link>. El dinero se muestra en una sola moneda, convertido al cambio del día en que se reservó cada viaje; una nota ámbar avisa cuando se ha usado el cambio de hoy o ha habido que dejar fuera un viaje. Si una parte no se puede cargar, lo dice en lugar de mostrar ceros.
        </p>
      </section>

      {/* Finance */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Finanzas</h2>
        <p className="text-gray-600 mb-3">
          Abre <strong>Informes</strong> y elige la pestaña <strong>Finanzas</strong> (solo administradores y responsables). Muestra el dinero de tus viajes, tomado de tus reservas, para el periodo que elijas (este año, los últimos 30 o 90 días, o los últimos 12 meses):
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Vendido</strong> &mdash; las reservas hechas en el periodo, sin contar las canceladas, comparadas con el mismo tramo anterior</li>
          <li><strong>Recibido</strong> &mdash; los depósitos y los pagos registrados en las reservas</li>
          <li><strong>Los clientes aún deben</strong> &mdash; lo que a cada reserva le queda por pagar; <strong>Por cobrar</strong> las ordena por fecha de vencimiento, con las atrasadas en rojo</li>
          <li><strong>Debes a proveedores</strong> &mdash; los costes de proveedores de las reservas aún sin pagar, en la moneda de cada proveedor; <strong>Por pagar</strong> los agrupa por cuándo vencen (el plazo de pago de cada proveedor, menos los pagos parciales ya hechos: vencido, próximos 30 días, de 31 a 90 días, más adelante) y por proveedor</li>
          <li><strong>Beneficio por viaje</strong> &mdash; cada viaje reservado en el periodo: por cuánto se vendió, cuánto cuesta y cuánto queda. Un coste es lo que has pagado al proveedor; si no, su precio confirmado; si no, el precio del presupuesto (marcado como <em>estimado</em>). Los servicios que no tienen proveedor en la reserva, como las entradas, cuentan al precio del presupuesto</li>
          <li><strong>Entradas y salidas de dinero por mes</strong> &mdash; seis meses hacia atrás y tres hacia delante; las barras claras son lo que aún está por vencer</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Plegado al final: lo que se debe y se ha pagado a tus guías, conductores y transporte, el <strong>efectivo del viaje</strong> que aún tienen los guías y los representantes, y el IVA de las facturas que has enviado. <strong>Descargar</strong> da a tu contable el beneficio por viaje y las dos listas en un solo archivo CSV. Solo se cuenta el dinero de los viajes: un gasto que no pertenece a ningún viaje no forma parte de estas cifras. Los totales están en la moneda de tu empresa (los importes de proveedores de arriba siguen en la suya); una nota ámbar avisa cuando un importe no tenía tipo de cambio y se ha dejado fuera.
        </p>
        <DocScreenshot src="/docs/analytics-reports/finance-overview.webp" alt="Informes, pestaña Finanzas: Vendido, Recibido, Los clientes aún deben y Debes a proveedores, y después Por cobrar, Por pagar y Beneficio por viaje" />
        <Tip>
          <strong>¿Un viaje en detalle?</strong> Haz clic en un viaje de Beneficio por viaje para abrir sus <Link href={es('/docs/profit-loss')} className="text-primary-600 hover:underline">Pérdidas y ganancias</Link>.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/analytics-reports" language="es" />
    </div>
  )
}
