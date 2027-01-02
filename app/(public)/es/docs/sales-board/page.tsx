// Spanish copy of app/(public)/docs/sales-board/page.tsx. English as of: 7eee05fe0337
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/sales-board', 'es')

export default function SalesBoardDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Embudo de ventas</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Embudo de ventas</h1>
      <p className="text-gray-600 mb-4">
        El embudo de ventas muestra todas las solicitudes de viaje, desde el primer mensaje hasta el final del viaje. Ves de un vistazo quién espera una respuesta, qué presupuestos están enviados y por qué se pierden solicitudes. Ábrelo con <strong>Embudo de ventas</strong> en el menú lateral (Ventas).
      </p>
      <DocScreenshot src="/screens/sales-board.webp" alt="El embudo de ventas: una tarjeta por cada solicitud de viaje, en columnas desde Nueva hasta Finalizada" />

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Las columnas</h2>
        <p className="text-gray-600 mb-3">
          Las tarjetas se mueven solas. No las arrastras: la columna sale de tus mensajes, presupuestos y reservas, así que el embudo siempre coincide con ellos.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Nueva</strong> &mdash; nadie ha respondido todavía</li>
          <li><strong>En conversación</strong> &mdash; has respondido, pero no ha salido ningún precio</li>
          <li><strong>Plan enviado</strong> &mdash; has enviado un plan de viaje (los días, sin precio) y aún no ha salido ningún presupuesto. La tarjeta dice cuándo el cliente aprobó el plan o pidió cambios</li>
          <li><strong>Presupuestada</strong> &mdash; se envió un presupuesto, o marcaste la solicitud con <strong>Precio dado por mensaje</strong></li>
          <li><strong>Pendiente de depósito</strong> &mdash; hay una reserva y su depósito no se ha recibido</li>
          <li><strong>Confirmada</strong> &mdash; la reserva está confirmada o pagada del todo</li>
          <li><strong>De viaje</strong> &mdash; el viaje está en curso hoy</li>
          <li><strong>Finalizada</strong> &mdash; el viaje ha terminado. Haz clic en <strong>Mostrar viajes finalizados</strong> para cargarlos</li>
        </ul>
        <p className="text-gray-600">
          Las solicitudes llegan de tu sitio web, de WhatsApp, del correo y del Conserje de IA, y cuando añades un cliente. Una persona tiene una sola solicitud a la vez hasta que reserva; los mensajes siguientes se unen a ella. Los presupuestos para colaboradores (B2B) no están en el embudo.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quién está esperando</h2>
        <p className="text-gray-600 mb-3">
          Una tarjeta muestra cuánto tiempo lleva el cliente esperando tu respuesta. Se pone en <strong>ámbar</strong> después de 2 horas laborables y en <strong>rojo</strong> después de 8.
        </p>
        <p className="text-gray-600 mb-3">
          Después de 8 horas laborables, alguien de tu equipo recibe además una tarea para responder. Mira <Link href={es('/docs/chat-to-booking')} className="text-primary-600 hover:underline">Cuando una solicitud se queda sin actividad</Link>.
        </p>
        <p className="text-gray-600 mb-3">
          Un administrador define los días y las horas con <strong>Horario laboral</strong>, en la parte de arriba del embudo. Hasta entonces cuentan todos los días de 09:00 a 18:00, en la zona horaria de tu empresa (<strong>Ajustes &rsaquo; Empresa y marca &rsaquo; Empresa</strong>).
        </p>
        <p className="text-gray-600">
          Las tarjetas dicen también <strong>Ha abierto el presupuesto</strong>, <strong>Ha aceptado el presupuesto</strong> o <strong>Ha dicho «No es para mí»</strong> cuando el cliente ha usado la <Link href={es('/docs/quote-trip-page')} className="text-primary-600 hover:underline">página de presupuesto</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">A qué solicitud pertenece un mensaje</h2>
        <p className="text-gray-600 mb-3">Cada chat pertenece a una solicitud de viaje. La Bandeja de entrada la muestra encima de los mensajes: su etapa, su presupuesto, su reserva y quién la lleva.</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>La solicitud está abierta</strong> &mdash; los mensajes nuevos se quedan en ella</li>
          <li><strong>El viaje está reservado</strong> &mdash; los mensajes se quedan con ese viaje hasta que termina</li>
          <li><strong>La solicitud se perdió, el viaje se canceló o ha terminado, o nadie ha escrito en 60 días</strong> &mdash; el siguiente mensaje abre una solicitud nueva. Los mensajes antiguos se quedan en la antigua</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Los <strong>Datos del viaje</strong> se pueden leer del chat: fechas, viajeros, ciudades, presupuesto disponible y nacionalidad, cada uno para que lo confirmes. El equipo de Autoura lo activa para tu empresa. Mira <Link href={es('/docs/chat-to-booking')} className="text-primary-600 hover:underline">Del chat a la reserva</Link>.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Preparar presupuesto</strong>, encima de los mensajes, abre Crear presupuesto con el cliente y los datos del viaje que has confirmado. <strong>Dijo que sí</strong> marca el presupuesto como aceptado y crea la reserva.
        </p>
        <p className="text-gray-600 mb-3">
          Si un chat ha ido a parar al sitio equivocado, elige la solicitud correcta en <strong>Mover a otra solicitud</strong>, encima de los mensajes. Una solicitud cerrada se vuelve a abrir, y una nueva que no tiene nada se quita.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Trabajar en una solicitud</h2>
        <p className="text-gray-600 mb-3">Haz clic en una tarjeta para ver qué pidió, sus últimos mensajes, sus presupuestos y lo que se hizo antes. Desde ahí:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Responder</strong> abre la conversación en la Bandeja de entrada</li>
          <li><strong>Presupuestar este tour</strong> (o <strong>Preparar presupuesto</strong>) abre Crear presupuesto para esa persona</li>
          <li><strong>Asignado a</strong> indica la persona responsable</li>
          <li><strong>Precio dado por mensaje</strong> &mdash; diste el precio por WhatsApp, por correo o por teléfono. Escribe el total y la tarjeta pasa a Presupuestada</li>
          <li><strong>Perdida</strong> &mdash; elige un motivo, con una nota si quieres. Si vuelve a escribir, se abre una solicitud nueva y esta sigue cerrada</li>
          <li><strong>No es una solicitud</strong> &mdash; di qué era: un proveedor o colaborador, alguien que busca trabajo, correo no deseado u otra cosa. Queda fuera de las cifras, y sigue cerrada si solo vuelve a escribir</li>
        </ul>
        <DocScreenshot src="/docs/sales-board/request.webp" alt="Una solicitud abierta desde el embudo, con Responder, Presupuestar este tour, la persona responsable y el motivo por el que se perdió" />
        <p className="text-gray-600 mb-3">
          «No es para mí» no cierra una solicitud. Ves el motivo del cliente, y puedes enviar un presupuesto cambiado o cerrarla como perdida. Una solicitud con reserva no se puede cerrar aquí: cancela la reserva y pasa a <strong>Reserva cancelada</strong>.
        </p>
        <p className="text-gray-600">
          <strong>Nueva solicitud</strong> es para un cliente que pide otro viaje por teléfono o en persona. Una persona nueva se añade en <Link href={es('/docs/clients')} className="text-primary-600 hover:underline">Clientes</Link>, y su solicitud se abre con ella.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Mantener el embudo limpio</h2>
        <p className="text-gray-600 mb-3">No hace falta abrir una tarjeta para ocuparte de ella. Haz clic en <strong>&#8943;</strong> en la tarjeta:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Asignar</strong> indica la persona responsable</li>
          <li><strong>No es una solicitud</strong> y <strong>Perdida</strong> la cierran</li>
          <li><strong>Bloquear</strong> &mdash; (responsables y administradores) bloquea el número de WhatsApp, de modo que sus mensajes nuevos ya no llegan a Autoura, y cierra la tarjeta como correo no deseado</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Para hacer lo mismo con varias, marca sus casillas, o haz clic en <strong>Seleccionar todas</strong> encima de una columna. Los botones aparecen en la parte de abajo de la página. Solo se cambian las tarjetas que ves, así que puedes filtrar o buscar antes.
        </p>
        <p className="text-gray-600 mb-3">
          Después de cerrar o bloquear, <strong>Deshacer</strong> se queda en pantalla un minuto. Más tarde, abre la tarjeta en <strong>Cerradas</strong> y haz clic en <strong>Reabrir</strong>. No se elimina nada: la conversación sigue en la Bandeja de entrada y la persona sigue en Clientes.
        </p>
        <p className="text-gray-600">
          El buscador encuentra una solicitud por nombre, teléfono, correo o viaje.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Sin actividad y Cerradas</h2>
        <p className="text-gray-600 mb-3">
          <strong>Sin actividad</strong> recoge las solicitudes en las que no ha pasado nada durante 21 días. Nada se cierra solo. Marca varias, haz clic en <strong>Perdida</strong> y elige el motivo, o haz clic en <strong>No es una solicitud</strong>.
        </p>
        <p className="text-gray-600 mb-3">
          Las personas que <strong>esperan nuestra respuesta</strong> están en su propia lista. Respóndeles, o ciérralas con el motivo verdadero.
        </p>
        <DocScreenshot src="/docs/sales-board/gone-quiet.webp" alt="Sin actividad: solicitudes sin movimiento durante 21 días, con varias seleccionadas para cerrarlas juntas" />
        <p className="text-gray-600">
          <strong>Cerradas</strong> guarda las solicitudes perdidas, las que no eran solicitudes y las reservas canceladas. Abre una que esté perdida o que no fuera una solicitud y haz clic en <strong>Reabrir</strong> para recuperarla.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Lo que aprendes con él</h2>
        <p className="text-gray-600 mb-3">En <strong>Informes &rsaquo; Analítica</strong>:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>De la solicitud a la reserva</strong> &mdash; cuántas solicitudes se respondieron, recibieron un precio, reservaron y pagaron el depósito</li>
          <li><strong>Por qué se perdieron</strong> &mdash; cada motivo, y cuántas habían recibido ya un precio</li>
          <li><strong>Cuando los clientes dejan de responder</strong> &mdash; de los clientes que no respondieron en 3 días, cuántos respondieron o reservaron cuando volviste a escribir, y cuántos cuando nadie lo hizo. Un <Link href={es('/docs/ai-agents')} className="text-primary-600 hover:underline">agente de IA</Link> puede encargarse del seguimiento</li>
          <li><strong>Rapidez de respuesta</strong> &mdash; con qué rapidez se responde a las solicitudes nuevas, según su origen</li>
        </ul>
        <Tip>
          El embudo solo sabe lo que pasa en Autoura. Si diste un precio en otro sitio, márcalo con <strong>Precio dado por mensaje</strong>: lleva unos segundos y mantiene las cifras fieles a la realidad.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quién puede hacer qué</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Todo el equipo ve todas las tarjetas y puede trabajar en ellas. Quienes tienen el rol Solo lectura no tienen el embudo</li>
          <li>Los responsables y administradores ven además el valor total de cada columna</li>
          <li>Los administradores definen el horario laboral, y la lista de motivos en <strong>Ajustes &rsaquo; Creación de viajes &rsaquo; Vocabulario</strong></li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/sales-board" language="es" />
    </div>
  )
}
