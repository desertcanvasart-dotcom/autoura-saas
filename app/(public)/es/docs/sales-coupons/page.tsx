// Spanish copy of app/(public)/docs/sales-coupons/page.tsx. English as of: 17145a7ba4a7
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/sales-coupons', 'es')

export default function SalesCouponsDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Ofertas y cupones</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Ofertas y cupones</h1>
      <p className="text-gray-600 mb-4">
        Una <strong>oferta</strong> rebaja durante un tiempo los tours que elijas, en los presupuestos a tus clientes. Un <strong>cupón</strong> hace lo mismo, pero solo para el cliente que te da su código. Los dos están en <strong>Ajustes &rsaquo; Precios y proveedores &rsaquo; Ofertas y descuentos</strong>, para responsables y administradores.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Las reglas</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Nunca por debajo de tu coste</strong> &mdash; cada presupuesto se compara con lo que te cuesta ese viaje. Si el descuento lo dejara por debajo, no se aplica</li>
          <li><strong>Nunca en fechas de temporada alta</strong> &mdash; un viaje que sale en una de tus <Link href={es('/docs/seasonal-premiums')} className="text-primary-600 hover:underline">temporadas altas</Link> paga el precio normal</li>
          <li><strong>Nunca en los precios de colaboradores</strong> &mdash; los presupuestos B2B y las hojas de tarifas no se tocan</li>
          <li><strong>Un solo descuento cada vez</strong> &mdash; el cliente recibe la mejor de dos ofertas, o lo mejor entre una oferta y un cupón, nunca los dos</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Crear una oferta</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Haz clic en <strong>Oferta nueva</strong> y ponle un nombre. Los clientes ven el nombre en su presupuesto</li>
          <li>Elige qué se descuenta: <strong>un porcentaje</strong> o <strong>un importe por persona</strong>. Un importe se resta del precio de cada adulto; un niño que paga la mitad recibe la mitad</li>
          <li>Pon el primer y el último día de la oferta. También puedes limitarla a los viajes que salen entre dos fechas</li>
          <li>Elige los tours. Búscalos, o muestra solo las visitas de un día o los paquetes y elígelos todos a la vez</li>
          <li>Haz clic en <strong>Guardar</strong>. La oferta es un borrador hasta que haces clic en <strong>Activar</strong></li>
        </ol>
        <p className="text-gray-600 mb-3">
          Mientras escribes un porcentaje, el formulario muestra cuánto queda de tu recargo habitual después de la oferta, y te avisa cuando quedaría por debajo del coste.
        </p>
        <p className="text-gray-600 mb-3">
          Puedes cambiar una oferta hasta su primer día. Cuando ya está activa, solo puedes pararla. Los presupuestos ya hechos conservan el precio y la fecha de fin que se les dio.
        </p>
        <Tip>
          El precio de oferta termina con la oferta: el cliente tiene que aceptar el presupuesto antes de que acabe su último día. El presupuesto lo dice.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Crear un cupón</h2>
        <p className="text-gray-600 mb-3">
          Haz clic en <strong>Cupón nuevo</strong>. Se crea como una oferta, con tres cosas más:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>El código</strong> que escriben los clientes, como WINTER10: de 3 a 30 letras, números o guiones. No importa si va en mayúsculas o en minúsculas</li>
          <li><strong>Para todos los tours</strong> &mdash; márcalo para que el código sirva en cualquier viaje, también en uno que no es uno de tus tours. Si no, elige los tours</li>
          <li><strong>Cuántas reservas pueden usarlo</strong> &mdash; opcional. Un uso cuenta cuando se confirma una reserva, y se devuelve si la reserva se cancela</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Cada cliente puede usar un código una sola vez. La tarjeta del cupón muestra cuántas reservas confirmadas lo han usado hasta ahora.
        </p>
        <Tip>
          Un código sigue siendo tuyo cuando el cupón termina, así que no se puede usar en un cupón nuevo. El año que viene, usa WINTER27 en lugar de WINTER otra vez.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">En un presupuesto</h2>
        <p className="text-gray-600 mb-3">
          Cuando un viaje se ha creado a partir de uno de tus tours en oferta (por ejemplo, con <strong>Presupuestar este tour</strong> en una solicitud del sitio web), el presupuesto a su cliente recibe la oferta por sí solo. La tarjeta <strong>Oferta</strong> del presupuesto muestra qué oferta tiene y hasta cuándo.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>¿Qué tour es este viaje?</strong> &mdash; si el presupuesto no sabe cuál es su tour, elígelo en la tarjeta y haz clic en <strong>Aplicar la oferta</strong>. Solo aparecen los tours que están ahora en oferta</li>
          <li><strong>Código del cliente</strong> &mdash; escribe el código que te ha dado el cliente y haz clic en <strong>Aplicar</strong>. La tarjeta dice si está en el presupuesto, o por qué no: un código desconocido, un tour o unas fechas que no corresponden, ya usado por este cliente, o agotado</li>
          <li><strong>Quitar</strong> retira el código</li>
        </ul>
        <p className="text-gray-600 mb-3">
          El cliente ve el nombre de la oferta en su presupuesto, con el código cuando ha usado uno. Si ya tiene el presupuesto, envíaselo de nuevo después de un cambio.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">En tu sitio web</h2>
        <p className="text-gray-600 mb-3">
          Si tu desarrollador web ha hecho tu propio sitio, la <Link href={es('/docs/website')} className="text-primary-600 hover:underline">fuente de datos</Link> puede decirle qué tours están ahora en oferta, para que muestre el precio de oferta, y si un código sirve, para que tu formulario de solicitud pueda ofrecer una casilla <strong>¿Tienes un código?</strong> Los códigos de los cupones nunca aparecen en la fuente de datos: un código solo sirve a quien lo escribe.
        </p>
        <p className="text-gray-600">
          Un código enviado con una solicitud llega como una línea de la solicitud. Escríbelo en la tarjeta Oferta del presupuesto.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/sales-coupons" language="es" />
    </div>
  )
}
