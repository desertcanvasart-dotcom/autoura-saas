// Spanish copy of app/(public)/docs/chat-to-booking/page.tsx. English as of: 4ea3be6fc553
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/chat-to-booking', 'es')

export default function ChatToBookingPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Del chat a la reserva</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Del chat a la reserva</h1>
      <p className="text-gray-600 mb-8">
        Un cliente te escribe, y la conversación se convierte en una solicitud, un presupuesto y una reserva sin que nadie la copie de un sitio a otro. Esta guía sigue a un cliente por todo el camino. Una persona de tu equipo sigue comprobando los datos, enviando el presupuesto y decidiendo qué decir.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Los pasos</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Te escribe</strong> &mdash; por WhatsApp, por correo, en el chat de tu sitio web o desde su formulario. Todo llega a la <strong>Bandeja de entrada</strong>, y la misma persona es un solo <Link href={es('/docs/clients')} className="text-primary-600 hover:underline">cliente</Link>, escriba por donde escriba</li>
          <li><strong>Se convierte en una solicitud</strong> &mdash; una tarjeta en el <Link href={es('/docs/sales-board')} className="text-primary-600 hover:underline">Embudo de ventas</Link>. La Bandeja de entrada la muestra encima de los mensajes: su etapa, su presupuesto, su reserva y quién la lleva</li>
          <li><strong>Se rellenan los datos del viaje</strong> &mdash; donde esto está activado, Autoura lee el chat y propone las fechas, los viajeros y las ciudades. Tú los confirmas</li>
          <li><strong>Presupuestas</strong> &mdash; <strong>Preparar presupuesto</strong> abre Crear presupuesto con los datos que has confirmado</li>
          <li><strong>Acepta</strong> &mdash; en la página del presupuesto, o en un mensaje cuando haces clic en <strong>Dijo que sí</strong>. Se crea la reserva</li>
          <li><strong>No se olvida a nadie</strong> &mdash; cuando un cliente espera demasiado o deja de responder, alguien de tu equipo recibe una tarea</li>
        </ol>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">El chat de tu sitio web</h2>
        <p className="text-gray-600 mb-3">
          Si tu sitio web tiene el conserje de IA, sus chats llegan a la Bandeja de entrada en cuanto el visitante deja un correo o un número de teléfono, con todo lo dicho hasta entonces. Un visitante que no deja ninguno de los dos se queda con la IA y no llega a Autoura. El equipo de Autoura te activa el conserje y lo conecta a tu sitio web.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Dónde encontrarlos</strong> &mdash; en la pestaña <strong>Todas</strong> de la Bandeja de entrada. <strong>Solo chat del sitio web</strong>, en la lista de canales, muestra solo estos. El aviso suena una vez cuando llega el chat, y otra si el visitante pide hablar con una persona</li>
          <li><strong>Responder</strong> &mdash; elige <strong>Chat del sitio web</strong> encima del cuadro de mensaje. Una línea dice ahí si el visitante está ahora en el sitio web y adónde va tu respuesta. En este chat no se pueden enviar archivos</li>
          <li><strong>La IA se detiene cuando respondes</strong> &mdash; desde entonces se calla en ese chat, y el aviso suena con cada mensaje nuevo. Sigue callada hasta que alguien hace clic en <strong>Devolver el chat a la IA</strong>. <strong>Detener la IA</strong> la calla antes de que hayas escrito</li>
          <li><strong>Si el visitante se ha ido</strong> &mdash; tu respuesta va a su correo. Si eso no es posible, va por WhatsApp cuando dio un número con su prefijo de país y las reglas de WhatsApp lo permiten. También le espera en el chat para cuando vuelva. Autoura te dice por dónde ha salido, o por qué no se ha podido enviar</li>
          <li><strong>Si el visitante elimina el chat</strong> &mdash; sus palabras se borran también en Autoura</li>
        </ul>
        <Tip>
          Un visitante que mira otra pestaña del navegador cuenta como que se ha ido, así que puede recibir tu respuesta en el chat y también por correo.
        </Tip>
        <p className="text-gray-600 mt-3">
          Estas personas están en la Bandeja de entrada y en el Embudo de ventas, como <strong>Conserje de IA</strong>. Aparecen en <Link href={es('/docs/concierge-leads')} className="text-primary-600 hover:underline">Solicitudes</Link> solo cuando el conserje envía además un resumen de planificación completo.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Los datos del viaje, leídos del chat</h2>
        <p className="text-gray-600 mb-3">
          El equipo de Autoura activa esto para tu empresa. Cuando un chat lleva más o menos un minuto en silencio, Autoura lo lee y propone los datos del viaje, cada uno con las palabras del propio cliente al lado. Están encima de los mensajes en la Bandeja de entrada, y en la solicitud en el Embudo de ventas.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Qué busca</strong> &mdash; primer y último día, número de días, adultos, niños y sus edades, ciudades, intereses, presupuesto disponible, idioma y nacionalidad</li>
          <li><strong>Decides tú</strong> &mdash; <strong>Confirmar</strong>, <strong>Corregir</strong> o <strong>No es correcto</strong> para cada uno, o <strong>Confirmar todos</strong>. No se usa nada hasta que lo confirmas</li>
          <li><strong>Cuando cambia de opinión</strong> &mdash; un dato que has confirmado nunca se cambia solo. El nuevo aparece a su lado como <strong>Ahora dice</strong>, para que lo confirmes</li>
          <li><strong>Leer de nuevo</strong> vuelve a leer el chat. También puedes escribir tú un dato</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Los chats que no son una solicitud de viaje, como la oferta de un proveedor, no reciben propuestas. Un segundo viaje distinto dentro de la misma solicitud abierta puede mezclarse con el primero, así que comprueba los datos antes de presupuestar.
        </p>
        <p className="text-gray-600 mb-0">
          Con la nacionalidad confirmada, Crear presupuesto usa la tarifa de la UE o la de fuera de la UE para los hoteles y los cruceros por el Nilo. Cuando no se conoce, usa la más alta de las dos y lo dice en el presupuesto.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Presupuestar y reservar</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Preparar presupuesto</strong> &mdash; encima de los mensajes, hasta que la solicitud tiene un presupuesto. Revisa los días y los precios antes de guardar</li>
          <li><strong>El presupuesto entra en la conversación</strong> &mdash; cuando el cliente ha escrito por correo en los últimos 60 días y tu buzón está conectado, el correo del presupuesto sale como respuesta en el mismo hilo</li>
          <li><strong>Aceptado en la página del presupuesto</strong> &mdash; la reserva se crea sola. Si algo lo impide, recibes un aviso con el motivo</li>
          <li><strong>Aceptado en un mensaje</strong> &mdash; haz clic en <strong>Dijo que sí</strong>. Si hay varios presupuestos abiertos, eliges cuál. Esto solo lo hace una persona, nunca la IA</li>
          <li><strong>Una comprobación de precios en los borradores de la IA</strong> &mdash; cuando un borrador nombra un importe que no está en tus tarifas, una nota amarilla te avisa antes de enviar</li>
        </ul>
        <p className="text-gray-600 mb-0">
          Más en <Link href={es('/docs/quote-trip-page')} className="text-primary-600 hover:underline">Página de presupuesto y de viaje</Link> y en <Link href={es('/docs/bookings')} className="text-primary-600 hover:underline">Reservas</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Cuando una solicitud se queda en silencio</h2>
        <p className="text-gray-600 mb-3">
          Esto funciona sin configurar nada:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Te están esperando</strong> &mdash; un cliente que lleva 8 horas laborables esperando tu respuesta se convierte en una tarea</li>
          <li><strong>Clientes que no responden</strong> &mdash; un cliente que lleva 3 días sin responder después de que le escribieras se convierte en una tarea de seguimiento, con una segunda 7 días más tarde. Nunca hay una tercera</li>
          <li><strong>WhatsApp está a punto de cerrarse</strong> &mdash; WhatsApp te deja escribir libremente durante las 24 horas siguientes al último mensaje del cliente. Si sigue esperando cuando quedan 4 horas, se avisa a una persona. Si tu oficina va a estar cerrada para entonces, el aviso llega una hora antes del cierre</li>
        </ul>
        <p className="text-gray-600 mb-3">
          La tarea va a la persona que tiene asignada la solicitud. Cuando no la tiene nadie, queda abierta a todos y se avisa al propietario. Se cierra sola cuando alguien escribe, o cuando la solicitud se reserva o se cierra. Una empresa recibe como mucho 10 tareas nuevas al día. Nada se envía solo al cliente.
        </p>
        <p className="text-gray-600 mb-0">
          Si un <strong>puesto</strong> del <Link href={es('/docs/ai-team')} className="text-primary-600 hover:underline">Equipo de IA</Link> hace el seguimiento de las consultas, las tareas van ahí, y un agente de IA puede preparar los mensajes para que los apruebes.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Una persona, una conversación</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Los mensajes se quedan con el viaje correcto</strong> &mdash; consulta <Link href={es('/docs/sales-board')} className="text-primary-600 hover:underline">A qué solicitud pertenece un mensaje</Link>, y cómo mover un chat</li>
          <li><strong>Dos fichas para una misma persona</strong> &mdash; los propietarios y los administradores las unen en <Link href={es('/docs/clients')} className="text-primary-600 hover:underline">Clientes &rarr; Duplicados</Link></li>
          <li><strong>Los proveedores no son clientes</strong> &mdash; un proveedor cuyo número está guardado abre un chat con el nombre del proveedor, fuera de tus clientes y del Embudo de ventas</li>
          <li><strong>STOP se respeta</strong> &mdash; quien escribe STOP en WhatsApp no recibe nada más por ahí hasta que vuelve a escribir. Consulta <Link href={es('/docs/communication')} className="text-primary-600 hover:underline">Cuándo puedes escribir</Link></li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/chat-to-booking" language="es" />
    </div>
  )
}
