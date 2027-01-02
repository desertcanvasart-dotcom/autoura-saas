// Spanish copy of app/(public)/docs/clients/page.tsx. English as of: e31f17e2d3bf
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/clients', 'es')

export default function ClientsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Clientes</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Clientes</h1>
      <p className="text-gray-600 mb-8">
        Tus viajeros, en <strong>Contactos &rarr; Clientes</strong> del menú lateral. Los turoperadores y las agencias a los que
        vendes se guardan aparte, en <Link href={es('/docs/partners')} className="text-primary-600 hover:underline">Colaboradores</Link>;
        tu propio personal está en <Link href={es('/docs/team-members')} className="text-primary-600 hover:underline">Directorio del personal</Link> (el enlace <strong>Equipo</strong>).
      </p>

      {/* Stages */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Cliente potencial, Cliente, Inactivo, Bloqueado</h2>
        <p className="text-gray-600 mb-3">Cada cliente tiene una fase:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Cliente potencial</strong> &mdash; ha preguntado, pero aún no ha reservado nada. Un cliente creado a partir de un correo recibido, un mensaje de WhatsApp, un chat del sitio web o un resumen del concierge empieza aquí.</li>
          <li><strong>Cliente</strong> &mdash; ha reservado al menos una vez. La primera reserva pasa aquí a un cliente potencial sin que hagas nada.</li>
          <li><strong>Inactivo</strong> y <strong>Bloqueado</strong> &mdash; se ponen a mano en la página de edición.</li>
        </ul>
      </section>

      {/* Conversations */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Los clientes y sus conversaciones</h2>
        <p className="text-gray-600 mb-3">
          Esta página trata de la ficha del cliente. Lo que te escribe está en la <strong>Bandeja de entrada</strong>, y cada viaje que pide es una tarjeta en el <Link href={es('/docs/sales-board')} className="text-primary-600 hover:underline">Embudo de ventas</Link>. Las tres cosas van juntas:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>El cliente se crea solo</strong> &mdash; cuando alguien nuevo escribe por WhatsApp, envía una consulta por correo o deja sus datos de contacto en tu sitio web. Su solicitud se abre con él</li>
          <li><strong>Un cliente, todos los canales</strong> &mdash; a la misma persona se la reconoce por su correo o su número de teléfono, escriba por donde escriba</li>
          <li><strong>Un cliente, varios viajes</strong> &mdash; cada viaje tiene su propia solicitud, y sus mensajes se quedan con ella</li>
        </ul>
        <p className="text-gray-600">
          Para seguir a un cliente desde el primer mensaje hasta la reserva, lee <Link href={es('/docs/chat-to-booking')} className="text-primary-600 hover:underline">Del chat a la reserva</Link>.
        </p>
      </section>

      {/* The list */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La lista de clientes</h2>
        <p className="text-gray-600 mb-3">
          Arriba hay cinco recuentos: <strong>Total de clientes</strong>, <strong>Clientes con reserva</strong>,{' '}
          <strong>Clientes VIP</strong>, <strong>Nuevos (este mes)</strong> y <strong>Clientes potenciales</strong>. Debajo, cada
          cliente muestra su nombre y su código, su contacto, su tipo y su fase, su origen, el número de reservas y los ingresos.
        </p>
        <DocScreenshot src="/docs/clients/client-list.webp" alt="Lista de clientes con las tarjetas de recuentos, la búsqueda, los filtros y las columnas de cliente, contacto, tipo y estado, origen, reservas e ingresos" />
        <ul className="list-disc list-inside space-y-2 text-gray-700 mt-4">
          <li><strong>La búsqueda</strong> encuentra por nombre, correo, teléfono o código de cliente.</li>
          <li><strong>Los filtros</strong> acotan por fase, tipo de cliente, origen, VIP o la fecha en que se añadió el cliente. <strong>Quitar los filtros</strong> los restablece.</li>
          <li><strong>Ordena</strong> por más recientes, más antiguos, nombre, ingresos (de mayor a menor o de menor a mayor) o más reservas.</li>
          <li>
            <strong>Reservas</strong> cuenta las reservas del cliente que no están canceladas. <strong>Ingresos</strong>{' '}
            las suma en la moneda de tu agencia; muestra &mdash; cuando una reserva está en una moneda que
            no se puede convertir, en lugar de un total que la deje fuera.
          </li>
          <li>
            <strong>Origen</strong> es el que se eligió en el cliente. Cuando no se eligió ninguno, es el canal por el que
            llegó el cliente (WhatsApp, correo, concierge).
          </li>
        </ul>
      </section>

      {/* Adding */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Añadir un cliente</h2>
        <p className="text-gray-600 mb-3">
          <strong>Nuevo cliente</strong> abre un formulario de cinco pasos. Puedes saltar de un paso a otro o guardar desde el último.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li><strong>Datos básicos</strong> &mdash; nombre, correo, teléfonos, nacionalidad, tipo de pasaporte (<strong>Pasaporte de la UE</strong> u <strong>Otro pasaporte</strong>, que decide si un presupuesto usa las tarifas de hotel y de crucero por el Nilo de la UE o de fuera de la UE), fecha de nacimiento, idioma. El idioma se propone para sus presupuestos, y Copilot redacta en él las respuestas (<Link href={es('/docs/customer-language')} className="text-primary-600 hover:underline">Idioma del cliente</Link>).</li>
          <li><strong>Contacto</strong> &mdash; medio de contacto preferido, mejor hora, zona horaria (al principio, la de tu agencia), dirección.</li>
          <li><strong>Preferencias</strong> &mdash; nivel de alojamiento, necesidades de dieta y de accesibilidad, intereses.</li>
          <li><strong>Empresa</strong> &mdash; empresa, cargo, si es agente de viajes y su comisión, moneda preferida (al principio, la de tu agencia).</li>
          <li><strong>Clasificación</strong> &mdash; tipo de cliente, VIP, origen, consentimientos de marketing, etiquetas, notas internas.</li>
        </ol>
        <p className="text-gray-600 mt-3">
          Solo es obligatorio el <strong>nombre</strong> &mdash; un cliente potencial que llega por una llamada puede no tener todavía apellidos ni
          correo. Si falta al guardar, el formulario vuelve al paso 1 y lo dice. Un correo que no es una
          dirección de correo se rechaza.
        </p>
        <DocScreenshot src="/docs/clients/new-client-wizard.webp" alt="Asistente Nuevo cliente en el paso Datos básicos, con los campos Nombre, Apellidos, nacionalidad y tipo de pasaporte" />
        <Tip>
          Desde un chat de WhatsApp, <strong>Añadir como cliente</strong> en la cabecera de la conversación abre este formulario con el teléfono ya
          rellenado y WhatsApp como origen, y vincula el chat al nuevo cliente cuando guardas.
        </Tip>
      </section>

      {/* Profile */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La ficha del cliente</h2>
        <p className="text-gray-600 mb-3">Haz clic en un cliente para abrir su ficha. Tiene cinco pestañas:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Resumen</strong> &mdash; sus datos, VIP, reservas, ingresos y valor medio por reserva, intereses y etiquetas.</li>
          <li><strong>Comunicaciones</strong> &mdash; los correos de la bandeja de entrada vinculados a él, y las llamadas, las reuniones y los mensajes registrados con él.</li>
          <li><strong>Viajes</strong> &mdash; todos sus itinerarios, del más reciente al más antiguo, con las fechas, los viajeros y el total del viaje tal como lo muestra la página del viaje. <strong>Nuevo viaje</strong> abre Crear presupuesto para él.</li>
          <li><strong>Notas</strong> &mdash; notas internas, solo para tu equipo. Cada una muestra quién la escribió (<strong>Por:</strong> un compañero o uno de tus agentes de IA); el nombre se conserva aunque después se quite a esa persona o a ese agente.</li>
          <li><strong>Seguimientos</strong> &mdash; recordatorios vinculados a él; márcalos cuando estén hechos.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Las acciones rápidas &mdash; <strong>Registrar comunicación</strong>, <strong>Añadir seguimiento</strong>, <strong>Añadir nota</strong>{' '}
          &mdash; están en el lateral de la pestaña Resumen.
        </p>
        <ScreenshotPlaceholder caption="Client profile with the Overview tab" />
      </section>

      {/* Edit / delete */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Editar y eliminar</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Editar cliente</strong> cambia los datos, la fase, VIP, el origen, los intereses y las etiquetas. Cambiar el nombre de un cliente lo cambia en todas partes &mdash; la lista, la búsqueda y los documentos.</li>
          <li>
            <strong>Eliminar</strong> (en la lista o en la ficha) elimina al cliente con sus notas, sus seguimientos, sus preferencias
            y su registro de comunicaciones. Un cliente con viajes, reservas, facturas, pagos o historial de correo no se puede eliminar
            &mdash; el mensaje dice cuáles tiene. Su chat de WhatsApp se conserva y se desvincula.
          </li>
        </ul>
      </section>

      {/* Past clients */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Antiguos clientes</h2>
        <p className="text-gray-700 mb-3">
          <strong>Clientes &rarr; Antiguos clientes</strong> enumera a quién volver a escribir sobre un nuevo viaje. Nada se envía solo. Escribes tú y después haces clic en <strong>Ya le he escrito</strong>, o un <Link href={es('/docs/ai-agents')} className="text-primary-600 hover:underline">agente de IA</Link> redacta el correo y una persona lo aprueba.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>A un viajero le toca 11 meses después de que terminara su último viaje, para que puedas escribirle antes de que vuelva su temporada.</li>
          <li>A una solicitud cerrada como perdida con el motivo <em>No viaja por ahora</em> o <em>Fechas no disponibles</em> le toca 10 meses después de cerrarse. Las solicitudes perdidas por el precio o frente a otra empresa quedan fuera.</li>
          <li>A nadie se le propone más de una vez en 12 meses. También quedan fuera: quien esté marcado con <strong>No volver a contactar</strong>, quien esté bloqueado, los colaboradores, y quien tenga una solicitud abierta o un viaje que aún no ha terminado.</li>
          <li><strong>Importar antiguos clientes</strong> toma un archivo CSV con los viajeros que tuviste antes de Autoura: nombre y apellidos, correo, teléfono, país, idioma, el día en que terminó su último viaje y unas palabras sobre él. <strong>Archivo de ejemplo</strong> da las columnas. Ves lo que añadiría antes de guardar. A quien ya está en Autoura (mismo correo o teléfono) no se le añade dos veces; solo se rellena su último viaje. Pueden subirlo los responsables y los administradores.</li>
          <li><strong>Informes &rsaquo; Analítica</strong> muestra lo que vino después: quién respondió, pidió un viaje o reservó.</li>
          <li>Un correo redactado por el agente termina con un enlace para dejar de recibir estos correos. Un cliente que lo usa queda marcado con <strong>No volver a contactar</strong>.</li>
          <li><strong>No volver a contactar</strong> está en la lista y en la ficha de cada cliente, al lado de su fase, con <strong>deshacer</strong>.</li>
        </ul>
      </section>

      {/* Roles */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Clientes duplicados</h2>
        <p className="text-gray-600 mb-3">
          WhatsApp, el correo, tu sitio web y Crear presupuesto reconocen a un cliente por su correo o su número de teléfono, se escriba como se escriba el número, así que la misma persona se guarda una sola vez. Cuando dos fichas sí comparten un correo o un número, los propietarios y los administradores las encuentran en <strong>Clientes &rarr; Duplicados</strong>.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Elige la ficha que quieres conservar y haz clic en <strong>Fusionar</strong>. Los chats, las solicitudes, los presupuestos, las reservas y las notas de la otra ficha pasan a ella, y los datos vacíos se rellenan. Una fusión no se puede deshacer</li>
          <li><strong>Son personas distintas</strong> &mdash; una pareja con un solo teléfono, por ejemplo. No se vuelven a proponer</li>
          <li><strong>Fusionados anteriormente</strong> enumera todas las fusiones, con quién las hizo y cuándo</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quién puede hacer qué</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Los miembros, los responsables y los administradores</strong> añaden y editan clientes.</li>
          <li><strong>Los responsables y los administradores</strong> los eliminan.</li>
          <li><strong>Los usuarios de solo lectura</strong> no ven clientes, correos, chats ni notas. Su panel muestra cuántos mensajes necesitan respuesta.</li>
        </ul>
        <Tip>
          Guarda las preferencias &mdash; necesidades de dieta, gustos de hotel, intereses &mdash; en el cliente, para que el próximo viaje parta de ellas.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/clients" language="es" />
    </div>
  )
}
