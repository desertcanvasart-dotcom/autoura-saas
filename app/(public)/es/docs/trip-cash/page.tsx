// Spanish copy of app/(public)/docs/trip-cash/page.tsx. English as of: 088664fee2ff
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/trip-cash', 'es')

export default function TripCashDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Efectivo del viaje</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Efectivo del viaje</h1>
      <p className="text-gray-600 mb-4">
        El efectivo del viaje es el dinero que lleva un guía, un representante de hotel o de aeropuerto, o el conductor de tu propio coche, para pagar en el momento: entradas, propinas, agua, ayuda con el registro en el hotel, combustible y peajes. Anotas lo que has entregado, lo que han gastado y lo que ha vuelto. Lo que gastan pasa a ser un coste del viaje. Abre una <Link href={es('/docs/bookings')} className="text-primary-600 hover:underline">reserva</Link> y elige la pestaña <strong>Efectivo del viaje</strong>.
      </p>
      <p className="text-gray-600 mb-4">
        Autoura anota el efectivo. No mueve dinero ni envía mensajes por su cuenta.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Entregar efectivo</h2>
        <p className="text-gray-600 mb-3">
          Cada persona tiene su propio efectivo, en libras egipcias, en dólares o en las dos monedas. Las libras y los dólares se llevan por separado. Nunca se suman ni se convierten entre sí.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Propuesto a partir de este viaje</strong> &mdash; Autoura suma, para cada persona, los servicios que no tienen proveedor reservado, en la moneda en la que tienen precio. Las entradas, las comidas y las propinas van al guía. La asistencia en el aeropuerto va al representante de aeropuerto, y la ayuda con el registro al representante de hotel. El combustible, los peajes y el aparcamiento van al conductor, en una reserva con tu propio coche. Escribe el nombre de la persona y haz clic en <strong>Añadir</strong></li>
          <li><strong>+ Dar efectivo a alguien</strong> &mdash; para cualquier otra persona: elige quién es (guía, representante de hotel, representante de aeropuerto o conductor), su nombre, la moneda y el importe</li>
          <li><strong>Previsto</strong> es lo que piensas entregar. Cámbialo cuando quieras antes de entregarlo</li>
          <li><strong>Entregar</strong> anota que se ha dado el importe previsto, y el día. Si has dado otro importe, escríbelo en <strong>Entregado</strong> y haz clic en <strong>Guardar</strong></li>
          <li><strong>Copiar para WhatsApp</strong> o <strong>Imprimir</strong> da a la persona una hoja de efectivo: lo que ha recibido y para qué es, día a día</li>
        </ul>
        <p className="text-gray-600">
          Un servicio que solo tiene precio en la moneda del viaje se pasa a libras. Si no hay tipo de cambio para ello, Autoura nombra el servicio en lugar de suponer un importe.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Añadir lo que han gastado</h2>
        <p className="text-gray-600 mb-3">
          Haz clic en <strong>+ Añadir lo que gastó</strong> debajo del efectivo de la persona. Indica lo que se pagó, el importe, el día y una foto o un PDF del recibo.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>La regla del recibo.</strong> Por encima de 1.000 EGP o 20 USD hace falta una foto del recibo. Por debajo es opcional. Cada pago se guarda como un gasto en efectivo del viaje, ya pagado. Al quitar un pago se quitan también su gasto y su recibo.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Enlázalo con un servicio con precio.</strong> Elige en <strong>Paga</strong> el servicio que cubre, por ejemplo las entradas de Karnak del día 3. Así el pago sustituye la estimación de ese servicio en el beneficio del viaje, en lugar de sumarse a ella, y nada se cuenta dos veces. Déjalo en <strong>algo que no está en el presupuesto</strong> si es un extra.
        </p>
        <p className="text-gray-600">
          Cuando alguien ha gastado bastante más de lo previsto, su efectivo muestra <strong>Se ha gastado más de lo previsto</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Su propio enlace</h2>
        <p className="text-gray-600 mb-3">
          La persona puede añadir lo que paga desde su móvil, sin acceso. Haz clic en <strong>Enviarle su enlace</strong> en su tarjeta. El enlace se copia con un mensaje breve. Si se conoce su número, WhatsApp se abre con él. Autoura nunca lo envía por ti.
        </p>
        <p className="text-gray-600 mb-3">En su enlace ve:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>su efectivo en este viaje, en cada moneda: lo que se le ha entregado, lo gastado y lo que le queda (o lo que se le debe);</li>
          <li><strong>Añada lo que ha pagado</strong>: para qué, el importe, la moneda, el día y una foto del recibo. Se aplica la misma regla del recibo;</li>
          <li>sus pagos, cada uno marcado como <strong>Pendiente de la oficina</strong>, <strong>Aceptado</strong> o <strong>No aceptado</strong>. Puede retirar un pago mientras está pendiente.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          No ve nada más: ni precios, ni el cliente, ni el efectivo de otras personas.
        </p>
        <p className="text-gray-600">
          <strong>Anular enlace</strong> desactiva el enlace. Puedes crear uno nuevo con <strong>Enviarle su enlace otra vez</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Aceptar lo que envían</h2>
        <p className="text-gray-600 mb-3">
          Lo que envían aparece en la pestaña como <strong>aún no cuenta</strong>. No cuenta en ningún sitio hasta que decides:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Aceptar</strong> &mdash; elige el servicio con precio que paga, si lo hay. Pasa a ser un coste pagado del viaje, igual que un pago que añades tú</li>
          <li><strong>Rechazar</strong> &mdash; se queda en la lista, tachado, y no cuenta</li>
        </ul>
        <p className="text-gray-600">
          El efectivo no se puede liquidar mientras haya un pago pendiente.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Fotos de recibos enviadas por WhatsApp</h2>
        <p className="text-gray-600 mb-3">
          Los guías suelen enviar la foto de un recibo a tu número de WhatsApp. Autoura puede leerla con IA y convertirla en un pago. Una foto solo se lee cuando se cumple todo esto:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>llega del número de WhatsApp guardado en su efectivo. El número se rellena cuando añades su efectivo, a partir de su efectivo en otra moneda o de su ficha en el viaje (el teléfono del guía en la línea del proveedor); si no, haz clic en <strong>Añadir número</strong> debajo de su nombre en su tarjeta, o en <strong>cambiar</strong> para corregirlo;</li>
          <li>llega entre el día anterior al viaje y 3 días después de que termine;</li>
          <li>en ese momento, ese número lleva efectivo en un solo viaje y para una sola persona.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Las fotos de clientes o de cualquier otra persona no se leen.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Qué se crea.</strong> Un pago por el total del recibo, en la moneda correcta, con la foto guardada como su recibo. Si el recibo tiene varios conceptos, se enumeran en el motivo del pago. Se usa la fecha del recibo cuando cae dentro del viaje; si no, el día en que se envió. El pago se marca como <strong>Leído de su foto de WhatsApp: comprueba el importe</strong>, y te espera igual que uno enviado desde su enlace. Comprueba el importe antes de aceptarlo.
        </p>
        <p className="text-gray-600 mb-3"><strong>No se crea nada cuando:</strong></p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>la foto no es un recibo;</li>
          <li>el total no está claro;</li>
          <li>el recibo está en una moneda que esa persona no lleva;</li>
          <li>no aparece ninguna moneda y lleva más de una.</li>
        </ul>
        <p className="text-gray-600">
          No se le envía ninguna respuesta. Una foto enviada dos veces crea un solo pago.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Liquidar después del viaje</h2>
        <p className="text-gray-600 mb-3">
          Cuando el viaje ha terminado, la pestaña dice <strong>El viaje ha terminado: liquida el efectivo.</strong> Para cada persona y moneda, elige lo que ha pasado:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Devolvió el dinero</strong> &mdash; ha devuelto lo que quedaba</li>
          <li><strong>Se lo queda para su próximo viaje</strong> &mdash; se lo queda, y queda anotado</li>
          <li><strong>Se le pagó la diferencia</strong> &mdash; ha gastado más de lo que se le entregó, y se lo has pagado</li>
          <li><strong>Liquidar: no queda nada</strong> &mdash; lo entregado y lo gastado coinciden</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Solo se muestran las opciones que encajan. Para cerrar el efectivo antes de que termine el viaje, haz clic en <strong>Liquidar ahora (antes de que acabe el viaje)</strong>.
        </p>
        <p className="text-gray-600">
          El efectivo liquidado queda bloqueado. Haz clic en <strong>Volver a abrir</strong> para cambiarlo.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Recordatorios y totales</h2>
        <p className="text-gray-600 mb-3"><strong>Requiere atención</strong>, en el <Link href={es('/docs/dashboard')} className="text-primary-600 hover:underline">panel</Link>, muestra:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>las reservas con pagos enviados desde un enlace o por WhatsApp que te esperan. Pasan a ser urgentes a los 2 días;</li>
          <li>los viajes que han terminado con efectivo sin liquidar. Pasan a ser urgentes a la semana, o cuando se le debe dinero a alguien.</li>
        </ul>
        <p className="text-gray-600">
          <Link href={es('/docs/analytics-reports')} className="text-primary-600 hover:underline">Informes &rsaquo; Finanzas</Link> muestra todo el efectivo que sigue fuera, en <strong>Efectivo de viaje de guías y representantes</strong>, con los totales de cada moneda: lo que tiene que volver y lo que debes.
        </p>
        <Tip>
          Pide a tus guías que guarden todos los recibos y que envíen una foto de cada uno. La hoja de efectivo ya lo dice.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quién puede hacer qué</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Los miembros, los responsables y los administradores entregan efectivo, añaden y aceptan pagos, envían enlaces y liquidan</li>
          <li>Los usuarios de solo lectura pueden ver el efectivo del viaje de una reserva, pero no cambiarlo</li>
          <li>Informes &rsaquo; Finanzas, con todo el efectivo que sigue fuera, es para responsables y administradores</li>
          <li>La persona que lleva el efectivo solo ve el suyo, a través de su enlace</li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/trip-cash" language="es" />
    </div>
  )
}
