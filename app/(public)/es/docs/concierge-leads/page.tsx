// Spanish copy of app/(public)/docs/concierge-leads/page.tsx. English as of: 88551d66e66a
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/concierge-leads', 'es')

export default function ConciergeLeadsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Solicitudes</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Solicitudes</h1>
      <p className="text-gray-600 mb-4">
        <strong>Solicitudes</strong> es una sola lista de todas las personas que han preguntado, vengan de donde vengan: los resúmenes de planificación del Conserje de IA de tu sitio web, y las personas nuevas que te han escrito por correo, por WhatsApp o desde el formulario de tu sitio web. Ves de un vistazo quién sigue siendo cliente potencial y quién ya ha reservado. Para seguir cada solicitud hasta que el viaje termine, usa el <Link href={es('/docs/sales-board')} className="text-primary-600 hover:underline">Embudo de ventas</Link>.
      </p>
      <p className="text-gray-600 mb-8">
        Cuando un visitante habla con el Conserje de IA de tu sitio web, la conversación se condensa en un resumen de planificación ordenado que llega directamente a tu equipo &mdash; la mayor parte de esta guía trata de cómo clasificar esos resúmenes. También puedes responder en el propio chat: en cuanto el visitante deja un correo o un número de teléfono, se abre en la Bandeja de entrada. Consulta <Link href={es('/docs/chat-to-booking')} className="text-primary-600 hover:underline">Del chat a la reserva</Link>.
      </p>

      {/* Every source */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Una sola lista para todos los orígenes</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Origen</strong> &mdash; filtra por <strong>Todas</strong>, <strong>Conserje de IA</strong>, <strong>Correo</strong>, <strong>WhatsApp</strong> o <strong>Sitio web</strong>. Cada tarjeta dice de dónde viene. Las solicitudes de correo, WhatsApp y sitio web enlazan con su conversación en la Bandeja de entrada.</li>
          <li><strong>Etapa</strong> &mdash; <strong>Solicitudes</strong>, <strong>Ya son clientes</strong> o <strong>Todos</strong>. Una tarjeta pone <strong>Cliente potencial</strong> hasta que la persona tiene una reserva; entonces pone <strong>&#9733; Cliente</strong>. El cambio se hace solo con su primera reserva.</li>
          <li><strong>El formulario de consulta de tu propio sitio web</strong> &mdash; un sitio web que ya tienes, no hecho en Autoura, puede enviar su formulario directamente aquí. Cada consulta se convierte en una solicitud de <strong>Sitio web</strong>: la persona se asocia a un cliente por su correo o su WhatsApp, o se añade como nueva, cada respuesta que dio se guarda como nota en el cliente, y el equipo recibe un aviso en la campana. Si la misma consulta se envía dos veces, se archiva una sola vez. El equipo de Autoura conecta tu formulario.</li>
          <li><strong>Formularios que envían un correo a tu oficina</strong> &mdash; cuando tu sitio web envía por correo una consulta desde tu propia dirección con el viajero en <em>Reply-To</em>, la bandeja la archiva como si el viajero te escribiera a ti, así que se convierte en una solicitud y tu respuesta le llega a él. El buzón al que se envía tiene que ser uno que hayas conectado.</li>
          <li>Las pestañas de revisión de más abajo (Por revisar, En curso&hellip;) aparecen cuando el origen es <strong>Conserje de IA</strong>. Los resúmenes archivados se dejan fuera de <strong>Todos los orígenes</strong>.</li>
        </ul>
      </section>

      {/* Setup */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Antes de tu primera solicitud</h2>
        <p className="text-gray-600">
          El Conserje de IA lo activa en tu cuenta el equipo de Autoura, que también lo conecta a tu sitio web. Hasta entonces la página está vacía: <em>«No hay solicitudes en esta vista»</em>. Pregunta al equipo de Autoura si esperas solicitudes y no llega ninguna.
        </p>
      </section>

      {/* Overview */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Vista general</h2>
        <p className="text-gray-600 mb-3">
          Abre <strong>Solicitudes</strong> en el menú lateral &mdash; en la sección <strong>Comunicación</strong>, debajo de Bandeja de entrada, Correo y WhatsApp. Los resúmenes llegan automáticamente &mdash; no hay nada que importar. La página se organiza en pestañas, cada una con su recuento:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Por revisar</strong> (la que se abre primero) &mdash; Resúmenes nuevos que nadie ha cogido todavía, y resúmenes que el visitante ha <strong>actualizado</strong> después (una actualización reabre la solicitud)</li>
          <li><strong>En curso</strong> &mdash; Resúmenes en los que alguien está trabajando</li>
          <li><strong>Respondida</strong> &mdash; Resúmenes que has respondido</li>
          <li><strong>Archivada</strong> &mdash; Resúmenes que has apartado</li>
          <li><strong>Todas</strong> &mdash; Todo en una sola lista</li>
        </ul>
        <p className="text-gray-600 mt-3">
          La página muestra los 200 resúmenes más recientes. Los recuentos reflejan la lista tal como se cargó &mdash; actualiza la página para ver los resúmenes que han llegado desde entonces.
        </p>
        <DocScreenshot src="/docs/concierge-leads/briefs-list.webp" alt="La página Solicitudes con todos los orígenes: los filtros de origen y de etapa, y resúmenes del conserje por revisar" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Cuando llega una solicitud</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Todo el equipo recibe un <strong>aviso en la campana</strong> &mdash; «Nueva solicitud del conserje de IA: &hellip;», o «Solicitud del conserje de IA actualizada: &hellip;» cuando un visitante revisa su resumen &mdash; y una <strong>notificación push</strong> si la tienen activada</li>
          <li>El menú lateral muestra un <strong>indicador</strong> con el número de solicitudes que esperan revisión, y en las demás páginas aparece un mensaje «Nueva solicitud del conserje de IA»</li>
          <li>Se busca al visitante entre tus <strong>clientes</strong> por su correo y, después, por su teléfono &mdash; o se añade como <strong>Cliente potencial</strong> nuevo &mdash; y al cliente se le añaden sus intereses, sus necesidades especiales y una nota interna con el resumen</li>
          <li>El resumen aparece también en <Link href={es('/docs/copilot')} className="text-primary-600 hover:underline">Copilot</Link>, para que se pueda redactar una respuesta en el canal que prefiere el visitante</li>
        </ul>
        <p className="text-gray-600 mt-3">No se envía ningún correo por una solicitud nueva.</p>
      </section>

      {/* Cards */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Leer la tarjeta de un resumen</h2>
        <p className="text-gray-600 mb-3">
          Cada tarjeta resume una solicitud de un vistazo:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Visitante y estado</strong> &mdash; El nombre del visitante (o «Solicitud del conserje») y una etiqueta de estado; una etiqueta roja <strong>Sin contacto</strong> cuando el visitante no dejó ni correo ni teléfono, y <strong>rev. 2</strong>, <strong>rev. 3</strong>&hellip; cuando ha actualizado su resumen</li>
          <li><strong>Plazo de respuesta</strong> &mdash; <strong>Fuera de plazo desde hace 3 h</strong> en rojo cuando ha pasado el tiempo de respuesta comprometido; <strong>Quedan 45 min</strong> en ámbar cuando quedan 2 horas o menos, o en verde si queda más tiempo. Desaparece cuando la solicitud está respondida o archivada.</li>
          <li><strong>Datos de contacto</strong> &mdash; Correo y teléfono, y cuándo se recibió el resumen</li>
          <li><strong>Datos del viaje</strong> &mdash; Viajeros, fechas (o un periodo de viaje, o un número de días), destinos y nivel de confort</li>
          <li><strong>Resumen y etiquetas</strong> &mdash; Un resumen breve y etiquetas con los intereses y con cualquier necesidad de dieta, de movilidad, religiosa o médica</li>
          <li><strong>Detalles</strong> abre el resumen completo; <strong>Cliente</strong> abre la ficha de cliente del visitante</li>
        </ul>
        <ScreenshotPlaceholder caption="A single brief card showing visitor name, status and deadline badges, contact details, trip facts (travelers, dates, destinations, comfort level), summary, interest chips, and constraint chips" />
      </section>

      {/* Status flow */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Mover los resúmenes por el flujo</h2>
        <p className="text-gray-600 mb-3">
          Cada estado ofrece los pasos siguientes en la tarjeta y en el panel de detalles:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Por revisar</strong> &rarr; <strong>Empezar a revisar</strong> o <strong>Archivar</strong></li>
          <li><strong>En curso</strong> &rarr; <strong>Marcar como respondida</strong> o <strong>Archivar</strong></li>
          <li><strong>Respondida</strong> &rarr; <strong>Reabrir</strong> (vuelve a Por revisar) o <strong>Archivar</strong></li>
          <li><strong>Archivada</strong> &rarr; <strong>Reabrir</strong></li>
        </ul>
        <p className="text-gray-600 mt-3">
          Los responsables y los administradores pueden <strong>Eliminar</strong> una solicitud desde cualquier pestaña, después de confirmarlo. En un resumen del conserje (<strong>Eliminar para siempre</strong> en el panel) esto quita definitivamente el resumen y su conversación con el conserje; la ficha del cliente se queda en Clientes. Una solicitud de correo, WhatsApp o sitio web se elimina junto con su ficha de cliente &mdash; solo mientras no tenga reservas, itinerarios ni facturas &mdash; y su conversación de la Bandeja de entrada se conserva. Una solicitud de correo eliminada no se vuelve a archivar cuando el buzón se sincroniza de nuevo. Los clientes no tienen botón Eliminar.
        </p>
        <Tip>
          <strong>Consejo sobre el plazo:</strong> El reloj se para cuando marcas un resumen como respondido, no cuando empiezas a revisarlo. Vigila las etiquetas ámbar «Quedan» para mantenerte dentro del plazo de respuesta comprometido.
        </Tip>
      </section>

      {/* Details drawer */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">El panel de detalles</h2>
        <p className="text-gray-600 mb-3">
          Haz clic en <strong>Detalles</strong> en una tarjeta para ver todo lo que recogió el Conserje. La cabecera repite las etiquetas de estado, de plazo y de Sin contacto (una verde <strong>Respondida</strong> cuando ya se ha respondido), con el resumen debajo:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Contacto</strong> &mdash; Correo, teléfono, canal preferido, zona horaria, nacionalidad e idioma</li>
          <li><strong>Viaje</strong> &mdash; Viajeros, fechas, ciudad de origen y vuelos internacionales</li>
          <li><strong>Preferencias</strong> &mdash; Nivel de confort, destinos, intereses, lo que no se quieren perder y lo que quieren evitar</li>
          <li><strong>Necesidades</strong> &mdash; De dieta, de movilidad, religiosas y médicas (cuando las hay)</li>
          <li><strong>Plazo de respuesta</strong> &mdash; <strong>Responder antes de</strong> en tu propia hora local, las horas de El Cairo y del visitante que indicó el Conserje, y cuándo se recibió</li>
          <li><strong>Conversación completa</strong> &mdash; Toda la conversación con el Conserje, en burbujas de chat</li>
          <li><strong>Otros datos</strong> &mdash; La referencia de la conversación, la revisión y las marcas</li>
        </ul>
        <ScreenshotPlaceholder caption="Details drawer open on a brief: contact, trip, preferences, constraints, response window, and the chat transcript rendered as bubbles" />
      </section>

      {/* Create itinerary */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Convertir un resumen en un itinerario</h2>
        <p className="text-gray-600 mb-3">
          El pie del panel pone <strong>Aún sin itinerario</strong> con un botón <strong>Crear itinerario</strong>. Crea un <strong>itinerario en borrador</strong> (código <strong>CON-&hellip;</strong>) para el cliente del visitante, rellenado con el resumen: el nombre del viaje a partir de sus destinos, las fechas, el número de viajeros, y el resumen en las notas. Donde al resumen le falta algo usa valores provisionales &mdash; un inicio a 30 días de hoy, 7 días, 2 adultos &mdash;, así que compruébalos. Los días en sí aún no están planificados.
        </p>
        <p className="text-gray-600 mb-3">
          Puedes hacer clic sin miedo &mdash; no crea duplicados, y después el botón pasa a ser <strong>Ver itinerario (CÓDIGO)</strong>, con un enlace al itinerario que ha creado. <strong>Ver cliente</strong> abre la ficha de cliente del visitante.
        </p>
        <ScreenshotPlaceholder caption="Details drawer footer showing the Create itinerary button (and the View itinerary state after creation) plus the View client button" />
        <p className="text-gray-600">
          A partir de ahí, sigue en <Link href={es('/docs/itineraries')} className="text-primary-600 hover:underline">Itinerarios</Link> para planificar los días y poner precio al viaje, y usa <Link href={es('/docs/communication')} className="text-primary-600 hover:underline">Comunicación</Link> para responder al visitante en el canal que prefiere.
        </p>
      </section>

      {/* Who */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quién puede usarlo</h2>
        <p className="text-gray-600">
          Los administradores, los responsables y los miembros ven Solicitudes; los usuarios de solo lectura, no. Solo los responsables y los administradores pueden eliminar una solicitud.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/concierge-leads" language="es" />
    </div>
  )
}
