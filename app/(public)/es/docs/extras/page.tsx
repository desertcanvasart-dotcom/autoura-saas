// Spanish copy of app/(public)/docs/extras/page.tsx. English as of: d2a721b0565c
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/extras', 'es')

export default function ExtrasPage() {
  return (
    <div>
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Extras y mejoras</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Extras y mejoras</h1>
      <p className="text-gray-600 mb-8">
        Lo que un viajero puede añadir al viaje: vía rápida en el aeropuerto, equipaje adicional, una salida
        tardía del hotel, un paseo en globo. Los tienes en una sola lista, <strong>Productos &rarr; Extras</strong> (administradores y
        responsables), y los añades a un presupuesto B2B o a una reserva.
      </p>

      {/* Catalogue */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La lista de extras</h2>
        <p className="text-gray-600 mb-3">
          <strong>Añadir extra</strong> pide:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Nombre</strong> y <strong>Categoría</strong></li>
          <li><strong>Lo que nos cuesta</strong> &mdash; tu coste de proveedor. Si lo dejas en blanco, el extra queda <em>sin precio</em>, no gratis.</li>
          <li><strong>Lo que cobramos</strong> &mdash; opcional. Pon un precio y eso <em>es</em> lo que paga el cliente, sin añadir margen. Déjalo en blanco y el precio es el coste más tu margen.</li>
          <li><strong>Por persona</strong> o <strong>Por reserva</strong> &mdash; un extra por persona se cobra por cada viajero</li>
          <li><strong>Ofrecer este extra</strong> &mdash; desactívalo para dejar de ofrecerlo sin eliminarlo</li>
        </ul>
        <p className="text-gray-600">
          Los importes van en la moneda de tus tarifas. La lista muestra Nombre, Categoría, Coste, Precio y Se cobra; busca en ella,
          duplica o elimina una fila, o impórtala y expórtala en CSV como tus demás tarifas.
        </p>
        <ScreenshotPlaceholder caption="The Extras list: Name, Category, Cost, Price and Charged for each extra" />
        <Tip>
          Un extra sin coste ni precio, o con precio pero sin coste, deja incompleto un presupuesto: rellena
          el coste para que el margen sea correcto.
        </Tip>
      </section>

      {/* B2B */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">En un presupuesto B2B</h2>
        <p className="text-gray-600">
          En la <Link href={es('/docs/b2b-pricing')} className="text-primary-600 hover:underline">calculadora B2B</Link>, marca
          los extras en la lista <strong>Extras</strong>. Cada uno muestra su precio («30 fijado», «20 de coste +
          margen» o «sin precio») y si es por persona o por reserva. Los extras elegidos
          aparecen como líneas marcadas <strong>Extra</strong> (o <strong>Extra &middot; precio fijado</strong>) y se incluyen
          en el precio del presupuesto, en todos los tamaños de grupo de la hoja de tarifas.
        </p>
      </section>

      {/* Booking */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">En una reserva</h2>
        <p className="text-gray-600 mb-3">
          El panel <strong>Extras y mejoras</strong> de una reserva reúne todo lo que se vende además del viaje.
          <strong> Añadir</strong> ofrece dos pestañas:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Del catálogo</strong> &mdash; tus extras, las <strong>Opciones de este programa</strong> (los servicios opcionales definidos en el tour, en el Gestor de tours) y los extras de las visitas. Cada uno tiene <strong>Añadir</strong> y <strong>Como mejora</strong>.</li>
          <li><strong>Escribirlo</strong> &mdash; algo puntual, como <strong>Extra</strong> o como <strong>Mejora</strong></li>
        </ul>
        <p className="text-gray-600 mb-3">
          Una <strong>mejora</strong> se cobra por la <strong>diferencia</strong>: lo que el viajero paga además
          de lo que ya está incluido, no el precio nuevo. Los precios van en la moneda de la reserva: un precio fijado se
          convierte desde la moneda de tus tarifas, y a un coste se le aplica tu margen por defecto.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">De la petición a la venta</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li><strong>Pendiente de precio</strong> &mdash; un viajero lo ha pedido; haz clic en <strong>Poner precio</strong></li>
          <li><strong>En manos del cliente</strong> &mdash; lo has ofrecido con un precio</li>
          <li><strong>Aceptado por el cliente</strong> &mdash; ha dicho que sí</li>
          <li><strong>Vendido</strong> &mdash; has hecho clic en <strong>Confirmar</strong></li>
        </ol>
        <p className="text-gray-600 mt-3">
          Solo <strong>Confirmar</strong> cambia lo que se debe: el extra se añade al total y al saldo del viaje (el
          depósito se queda como estaba: los extras se liquidan con el saldo) y a la lista de servicios de los proveedores. Un extra también
          puede quedar <strong>Rechazado</strong> o <strong>Retirado</strong>; un extra vendido se retira, no se elimina.
          Confirmar, y retirar un extra vendido, es cosa de responsables y administradores; los miembros ponen precio, ofrecen y rechazan.
        </p>
        <Tip>
          Un extra confirmado en una moneda distinta de la de la reserva no se añade al total del viaje; el panel
          lo indica. Factúralo aparte.
        </Tip>
      </section>

      {/* From a chat */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Desde un chat o un correo</h2>
        <p className="text-gray-600 mb-3">
          Cuando te escribe un cliente con un viaje por delante, su reserva aparece encima de la conversación en la Bandeja de entrada.
          Haz clic ahí en <strong>Extras</strong> para añadir uno sin salir del chat, o en <strong>Añadir como extra</strong> debajo de
          su mensaje de WhatsApp. Las palabras del cliente se guardan con el extra, solo para tu equipo.
        </p>
        <p className="text-gray-600 mb-3">
          Autoura también lee los mensajes nuevos de estos clientes. Cuando uno pide algo, o dice que sí a tu oferta,
          y no está en la reserva, queda a la espera en <strong>En los mensajes del cliente, aún no en la
          reserva</strong>, en el chat, en la reserva y en tu Panel. Elige <strong>Añadir</strong>,
          <strong> Marcar como aceptado</strong> para una oferta que ya está ahí, o <strong>No es un extra</strong>.
        </p>
        <p className="text-gray-600">
          <strong>Escribir la oferta</strong> pone el extra y su precio en el cuadro del mensaje para que lo leas y lo envíes.
          Nada se envía, se añade ni se cobra por sí solo, y <strong>Confirmar</strong> sigue siendo lo que cambia el total.
        </p>
        <Tip>
          Para esto, la conversación tiene que estar vinculada al cliente de la reserva, o tener ambos el mismo número de teléfono o la misma dirección de
          correo. Si hay varios viajes por delante, comprueba la reserva que se muestra: un mensaje nuevo se asocia al más cercano.
        </Tip>
      </section>

      {/* Invoices */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">En las facturas y en la página del viaje</h2>
        <p className="text-gray-600">
          Los extras confirmados que aún no se han facturado se añaden a la siguiente factura como líneas propias («(mejora)»
          en el caso de una mejora); nunca a una factura de depósito, y solo en la moneda de la factura. Una vez facturado,
          un extra ya no se puede cambiar. La página de viaje compartida con el cliente incluye los extras confirmados en su total.
        </p>
      </section>

      {/* Portal */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">En el portal del viajero</h2>
        <p className="text-gray-600">
          Los viajeros ven tus ofertas en <strong>Opciones y mejoras</strong> y responden <strong>Sí, añadir</strong> o
          <strong> No, gracias</strong>: un sí es «Aceptado por el cliente», y no se cobra nada hasta que
          confirmas. También pueden pedir otra cosa (<strong>Enviar petición</strong>), que te llega como
          «Pendiente de precio» con una notificación. Cuando bloqueas los datos de la reserva, las peticiones nuevas se
          rechazan, pero las ofertas que ya habías hecho se pueden seguir respondiendo.
        </p>
      </section>

      <DocPager href="/docs/extras" language="es" />
    </div>
  )
}
