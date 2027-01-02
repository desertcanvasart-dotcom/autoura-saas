// Spanish copy of app/(public)/docs/bookings/page.tsx. English as of: 0a354612a4d3
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/bookings', 'es')

export default function BookingsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Reservas</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Reservas</h1>
      <p className="text-gray-600 mb-8">
        Una reserva es un viaje vendido: sus viajeros, pagos, proveedores y extras en un solo lugar. Cada viaje tiene una reserva.
      </p>

      {/* Creating */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Crear una reserva</h2>
        <p className="text-gray-600 mb-3">Una reserva se crea de una de estas maneras:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Por sí sola</strong> &mdash; Cuando un cliente acepta un presupuesto en su página. Su estado es <strong>Pendiente de depósito</strong>, o <strong>Confirmada</strong> si no pides depósito. Si no se puede crear, recibes un aviso con el motivo y el cliente lee que estás confirmando su reserva. Comprueba que los hoteles y los guías están libres y después envía las solicitudes a los proveedores. Podemos desactivar esto para tu empresa.</li>
          <li><strong>Desde un chat</strong> &mdash; Cuando el cliente dice que sí en un mensaje, haz clic en <strong>Dijo que sí</strong>, encima de los mensajes. El presupuesto se marca como aceptado y se crea la reserva. Si hay varios presupuestos abiertos, eliges cuál.</li>
          <li><strong>Desde un presupuesto aceptado</strong> &mdash; Abre el presupuesto B2C o B2B, pon su estado en <strong>Aceptado</strong>, haz clic en <strong>Convertir en reserva</strong> y confirma con <strong>Crear reserva</strong>. El botón sigue desactivado hasta que el presupuesto está aceptado.</li>
          <li><strong>Desde un itinerario</strong> &mdash; Al confirmar un itinerario se crea su reserva. En la página del itinerario, <strong>Convertir en reserva</strong> lo confirma; <strong>Crear reserva</strong> reserva un itinerario que ya está confirmado; una vez reservado, <strong>Ir a la reserva BK-&hellip;</strong> la abre. Estas reservas llevan la marca <strong>DIRECTA</strong>.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Una reserva nueva empieza como <strong>Pendiente de depósito</strong>, con el depósito que fija la regla de depósito de tu empresa. Un viaje cuyo primer día ya ha pasado no se reserva: corrige antes sus fechas. La conversión se rechaza, y se dice por qué, cuando el presupuesto tiene servicios sin precio, no tiene precio o no indica el número de viajeros, cuando su itinerario no tiene fechas o cuando el viaje ya está reservado.
        </p>
        <Tip>
          Un presupuesto se convierte una sola vez: después, el botón dice <strong>Ver la reserva BK-&hellip;</strong> y la abre. Un presupuesto con servicios sin precio pregunta antes, y lo reserva tal cual si eliges <strong>Reservar tal como está</strong>.
        </Tip>
      </section>

      {/* List */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La lista de reservas</h2>
        <p className="text-gray-600 mb-3">
          Ve a <strong>Reservas</strong> en el menú lateral (sección Ventas):
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Todas las reservas</strong>, <strong>B2C (clientes directos)</strong> o <strong>B2B (colaboradores)</strong>, arriba a la derecha. Las reservas creadas desde un itinerario aparecen en Todas las reservas.</li>
          <li><strong>Estados</strong>, cada uno con su número: haz clic en uno para ver solo esas reservas</li>
          <li><strong>Buscar</strong> por número de reserva, nombre del cliente o viaje</li>
          <li><strong>Tabla</strong>, <strong>Tarjetas</strong> o <strong>Compacta</strong>: tres maneras de ver la lista. Tu elección se recuerda en este navegador</li>
        </ul>
        <DocScreenshot src="/docs/bookings/bookings-list.webp" alt="La lista de reservas en forma de tabla, con los botones de estado, la búsqueda y el selector de vista" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Estados</h3>
        <p className="text-gray-600 mb-3">Tres siguen los pagos por sí solos:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Pendiente de depósito</strong> &mdash; Se ha pagado menos que el depósito. Cuando ha entrado una parte, la reserva dice <strong>Depósito pagado en parte</strong> y muestra lo que falta. Si has acordado un depósito menor, un propietario, administrador o responsable hace clic en <strong>Aceptar como depósito</strong> en la reserva: queda confirmada y el resto sigue en el saldo</li>
          <li><strong>Confirmada</strong> &mdash; El depósito está pagado (o cualquier pago, cuando no hay depósito). Un reembolso en una reserva pagada por completo la devuelve a este estado.</li>
          <li><strong>Pagada por completo</strong> &mdash; Todo está pagado</li>
        </ul>
        <p className="text-gray-600 mt-3 mb-3">
          Los responsables y los administradores ponen los otros tres desde el menú de estado, en la parte superior de la reserva:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>En curso</strong> y <strong>Finalizada</strong> &mdash; La aplicación comprueba antes que todos los proveedores están confirmados; <strong>Seguir de todos modos</strong> avanza y deja anotado cuántos lo estaban</li>
          <li><strong>Cancelada</strong> &mdash; Después de que confirmes <strong>Cancelar reserva</strong>. Una reserva cancelada y sin pagos se puede eliminar después con <strong>Eliminar reserva</strong> (responsables y administradores), que te devuelve a su itinerario: un itinerario no se puede eliminar mientras una reserva siga apuntando a él.</li>
          <li><strong>Activa (sigue los pagos)</strong> &mdash; Reabre la reserva y deja que los pagos vuelvan a decidir</li>
        </ul>
      </section>

      {/* Detail */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La página de la reserva</h2>
        <p className="text-gray-600 mb-3">Una reserva tiene seis pestañas.</p>

        <h3 className="text-lg font-medium text-gray-900 mt-4 mb-3">Resumen</h3>
        <p className="text-gray-600">
          <strong>Datos de la reserva</strong> (cliente, viaje, fechas, tipo de presupuesto) y el <strong>Resumen de pagos</strong>: total, pagado, saldo pendiente y una barra con la parte pagada. Elige quién del equipo se ocupa de la reserva, y vende complementos y mejoras en <strong>Extras y mejoras</strong> (consulta <Link href={es('/docs/extras')} className="text-primary-600 hover:underline">Extras y mejoras</Link>).
        </p>
        <p className="text-gray-600 mt-3 mb-3">
          <strong>Revisión del viaje</strong>, arriba, enumera lo que aún queda por hacer antes del viaje: dinero, viajeros, vuelos y
          proveedores, cada línea con <strong>Toca</strong> o <strong>Tarde</strong>, con <strong>Abrir</strong> para resolverla y <strong>No hace falta</strong> para
          apartarla. <strong>Vuelos</strong> guarda la llegada y la salida del grupo, que el viajero también puede rellenar. Consulta{' '}
          <Link href={es('/docs/trip-check')} className="text-primary-600 hover:underline">Revisión del viaje</Link> para ver todas las reglas y el aviso de la mañana.
        </p>
        <ScreenshotPlaceholder caption="Booking Overview: Booking Information, the Payment Summary bar, and Extras and upgrades" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Proveedores</h3>
        <p className="text-gray-600">
          Todos los servicios del viaje que necesitan un proveedor, por fecha: <strong>Sincronizar con el itinerario</strong> rellena la lista. En cada uno, sigue el estado (Por gestionar, Solicitado, Aceptado, Asignado, Hecho, Rechazado, Sin respuesta, No hace falta) y el número de confirmación. Cuando un proveedor acepta, su coste pasa a ser un gasto pendiente. Cada coste se muestra con su moneda: la del proveedor (EGP para un guía, USD para un crucero por el Nilo) cuando su línea del itinerario se calculó en ella; si no, la del viaje. El gasto se registra en esa moneda, tal como se paga al proveedor.
        </p>
        <p className="text-gray-600 mt-3">
          Para pedir a un proveedor que confirme con un enlace, y para ver quién no ha contestado, consulta <Link href={es('/docs/supplier-answers')} className="text-primary-600 hover:underline">Respuestas de proveedores</Link>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Pasajeros</h3>
        <p className="text-gray-600 mb-3">
          Los viajeros de la reserva. <strong>Añadir pasajero</strong> pide el nombre y los apellidos, el número de pasaporte, el tipo (Adulto, Niño o Bebé) y si es el <strong>Pasajero principal</strong>. El resto (fecha de nacimiento, nacionalidad, datos del pasaporte) lo rellenan los propios viajeros en el portal.
        </p>
        <p className="text-gray-600">
          <strong>Enlace del portal</strong> crea el enlace del portal del viajero de la reserva (o reutiliza el que ya existe) y lo copia para que se lo envíes al viajero principal.
        </p>
        <ScreenshotPlaceholder caption="Passengers tab with the passenger list, Add Passenger and Portal link" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Habitaciones y listas de habitaciones</h3>
        <p className="text-gray-600 mb-3">
          Debajo de los viajeros, <strong>Habitaciones</strong> indica quién duerme con quién durante todo el viaje.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Proponer habitaciones</strong> hace un primer reparto: juntas las parejas que comparten apellido, los demás de dos en dos, una individual cuando el número es impar y los niños con uno de sus padres. Cambia cualquier habitación o su tipo (doble, dos camas, individual, triple, familiar) y haz clic en <strong>Guardar habitaciones</strong>. Los viajeros añadidos después aparecen en <strong>Aún sin habitación</strong>.</li>
          <li><strong>Listas de habitaciones</strong> (aquí y en la pestaña Proveedores) tiene una lista para cada hotel y cada crucero por el Nilo, con sus propias fechas de entrada y de salida, las habitaciones, los huéspedes y sus peticiones (comidas, movilidad, cualquier cosa que hayan pedido). Los datos médicos nunca se incluyen.</li>
          <li>Los números de pasaporte, la nacionalidad y las fechas de nacimiento solo se incluyen si marcas <strong>Incluir pasaportes</strong>.</li>
          <li><strong>Imprimir</strong>, <strong>Copiar para WhatsApp</strong> o <strong>Enviar por correo</strong> a la dirección guardada del hotel, después de ver el correo. La lista recuerda cuándo se envió. Si después cambia un nombre, una habitación o una fecha, muestra <strong>Ha cambiado desde que se envió</strong> y ofrece <strong>Enviar de nuevo</strong>.</li>
          <li>Un viajero que aún no tiene nombre aparece como «Persona 3 (falta el nombre)», así que una lista puede salir pronto. Se te avisa, pero puedes enviarla igualmente.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Pagos</h3>
        <p className="text-gray-600">
          Todos los pagos, con su número, tipo, estado, importe, método, fecha, referencia y notas. <strong>Registrar pago</strong> (responsables y administradores) pide el importe, el tipo (Depósito, Plazo, Saldo, Pago completo), el método (Transferencia bancaria, Tarjeta de crédito, Efectivo, PayPal), una referencia y notas. El estado de la reserva se actualiza con cada pago.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Efectivo del viaje</h3>
        <p className="text-gray-600 mb-3">
          La pestaña <strong>Efectivo del viaje</strong> registra el efectivo que lleva en el viaje un guía, un representante o tu propio conductor: lo que le
          diste, lo que gastó (anotado por ti, desde su propio enlace o leído de la foto de un recibo que envía por WhatsApp) y lo que
          devolvió. Consulta{' '}
          <Link href={es('/docs/trip-cash')} className="text-primary-600 hover:underline">Efectivo del viaje</Link>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Documentos</h3>
        <p className="text-gray-600">
          <strong>Documentos de los viajeros</strong>: los pasaportes escaneados y los documentos que los viajeros enviaron por el portal. Abre cada uno con <strong>Ver</strong>; los enlaces duran poco, y los archivos se eliminan automáticamente después del viaje. Los números de pasaporte y las fechas de caducidad se eliminan 30 días después de que termine el viaje; los nombres se conservan.
        </p>
      </section>

      {/* Portal */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">El portal del viajero</h2>
        <p className="text-gray-600 mb-3">
          El enlace del portal abre la página de viaje del cliente. <Link href={es('/docs/quote-trip-page')} className="text-primary-600 hover:underline">Página de presupuesto y de viaje</Link> describe todo lo que hay en ella; aquí va la parte del papeleo. Después de confirmar quiénes son, los viajeros:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Rellenan los datos de cada viajero y suben pasaportes y otros documentos</li>
          <li>(El viajero principal) Usan <strong>Invite a sus acompañantes</strong> para enviarles sus propios enlaces privados</li>
          <li>Piden traer a más personas, lo que te llega como una solicitud de cambio</li>
          <li>Responden a las opciones y mejoras que ofreces, y piden otras</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Una solicitud para añadir viajeros aparece en la pestaña <strong>Pasajeros</strong>: <strong>Aprobar</strong> recalcula el precio por persona y añade filas de pasajero vacías. Si el vehículo de un día no tiene plazas para todos, se te muestra el que sí las tiene y su coste, y eliges si lo cambias; <strong>Rechazar</strong> la deniega.
        </p>
        <p className="text-gray-600 mt-3">
          Cuando los datos son definitivos, <strong>Bloquear datos</strong> (junto a <strong>Enlace del portal</strong>) impide los cambios: los viajeros siguen viendo el portal, pero ya no pueden editar sus datos, subir documentos ni pedir extras. <strong>Desbloquear datos</strong> lo abre de nuevo.
        </p>
      </section>

      {/* Confirmations */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Enviar la confirmación</h2>
        <p className="text-gray-600">
          En una reserva B2C o directa, <strong>Enviar correo</strong> y <strong>WhatsApp</strong>, en la cabecera, envían al cliente la confirmación de su reserva (responsables y administradores); el correo se abre primero como vista previa. Cada botón aparece cuando hay adónde enviarla: el correo del cliente, o su número de WhatsApp o su teléfono, tomados de la ficha del cliente o del itinerario. Una reserva B2B se confirma al colaborador.
        </p>
      </section>

      {/* Calendar */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Calendario de reservas</h2>
        <p className="text-gray-600">
          <strong>Calendario</strong>, en el menú lateral (sección Ventas; todos los roles, también los de solo lectura), es el Calendario de reservas. Muestra tus viajes por mes, por semana o como cronología, con filtros, estadísticas y una exportación. Arrastra un viaje para mover sus fechas y asigna guías y vehículos: el calendario avisa de los solapamientos.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/bookings" language="es" />
    </div>
  )
}
