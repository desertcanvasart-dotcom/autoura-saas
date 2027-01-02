// Spanish copy of app/(public)/docs/trip-check/page.tsx. English as of: 20fa7077e9ac
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/trip-check', 'es')

export default function TripCheckDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Revisión del viaje</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Revisión del viaje</h1>
      <p className="text-gray-600 mb-4">
        Cada viaje reservado tiene una lista de lo que aún queda por hacer antes de que empiece: dinero, viajeros, vuelos y proveedores. La encuentras en la parte superior de la pestaña <strong>Resumen</strong> de la reserva, en <strong>Revisión del viaje</strong>. La misma lista, para todos tus próximos viajes, está en el panel, en <strong>Requiere atención</strong>.
      </p>
      <p className="text-gray-600 mb-4">
        Las reglas son fijas, no de IA. La reserva y el panel leen las mismas reglas, así que siempre coinciden.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Cómo se lee una comprobación</h2>
        <p className="text-gray-600 mb-3">Cada comprobación está en uno de cuatro estados:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>En orden</strong> &mdash; no hay nada que hacer</li>
          <li><strong>Para más adelante</strong> &mdash; falta algo, pero es pronto para reclamarlo. La lista dice desde qué día cuenta</li>
          <li><strong>Toca</strong> &mdash; hay que hacerlo ahora</li>
          <li><strong>Tarde</strong> &mdash; ya tendría que estar hecho</li>
        </ul>
        <p className="text-gray-600 mb-3">
          La tarjeta enumera las líneas con <strong>Toca</strong> y <strong>Tarde</strong>, primero las que van tarde. <strong>Abrir</strong> te lleva al lugar donde se resuelve: la pestaña Pagos, Pasajeros o Proveedores, a menudo en la línea de servicio correcta. Una línea como «3 para más adelante, 9 en orden» abre el resto.
        </p>
        <p className="text-gray-600">
          Un viaje se revisa desde el día en que se reserva hasta que termina: mientras espera su depósito, una vez confirmado o pagado por completo, y mientras está en curso. Los viajes finalizados y los cancelados no se revisan. Si algo no se ha podido leer, la tarjeta lo dice, en lugar de darlo por bueno.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qué comprueba</h2>
        <p className="text-gray-600 mb-3">
          Los días se cuentan antes del inicio del viaje. «30 / 7» significa que toca desde 30 días antes y va tarde desde 7 días antes.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-4 mb-3">Dinero</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Depósito</strong> &mdash; mientras el viaje espera su depósito, es la única línea de la lista. No se reclama nada más hasta que llega el depósito</li>
          <li><strong>Saldo</strong> &mdash; toca desde 14 días antes de la fecha límite de pago (o antes del viaje, si no hay fecha límite). Va tarde cuando ha pasado la fecha límite, o desde 7 días antes del viaje</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-4 mb-3">Viajeros</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Viajeros introducidos</strong> &mdash; menos viajeros en la reserva que su número de viajeros: 60 / 30</li>
          <li><strong>Datos de los viajeros</strong> &mdash; falta un número de pasaporte o una fecha de nacimiento: 60 / 21</li>
          <li><strong>Pasaportes</strong> &mdash; un pasaporte que caduca menos de 6 meses después de que termine el viaje. Va tarde al momento</li>
          <li><strong>Necesidades</strong> &mdash; necesidades de dieta, movilidad o médicas que hay que comunicar a los proveedores: 30 / 7. Aquí el botón dice <strong>Hecho</strong>, para cuando ya se lo has dicho</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Una vez empezado el viaje, las comprobaciones de los viajeros se detienen: es tarde para pedirlo. Aquí solo se muestra el número de viajeros con un problema, nunca los datos de su pasaporte ni de su salud.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-4 mb-3">Vuelos</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Vuelo de llegada y de salida</strong> &mdash; falta, o no tiene número, fecha y hora: 30 / 7. Una vez empezado el viaje, solo se pide el de salida</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-4 mb-3">Proveedores</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Hoteles y cruceros sin solicitar</strong> &mdash; toca en cuanto se reserva el viaje, va tarde desde 60 días antes</li>
          <li><strong>Hoteles y cruceros sin confirmar</strong> &mdash; solicitados, aún sin confirmación: 60 / 30</li>
          <li><strong>Guías sin solicitar</strong>: 30 / 14. <strong>Guías sin confirmar</strong>: 14 / 5</li>
          <li><strong>Coches sin solicitar</strong>: 30 / 14. <strong>Coches sin confirmar</strong>: 14 / 5</li>
          <li><strong>Rechazado o sin respuesta</strong> &mdash; un proveedor ha dicho que no, o no ha contestado nunca. Va tarde al momento</li>
          <li><strong>Datos del coche</strong> &mdash; un coche sin hora o sin lugar de recogida: 7 / 3</li>
          <li><strong>Sin guía</strong> &mdash; cuando la reserva aún no tiene líneas de servicio, el guía se lee del itinerario: 30 / 14</li>
          <li><strong>Doble reserva</strong> &mdash; un guía, un conductor o un coche en dos viajes el mismo día. Toca al momento, va tarde desde 14 días antes</li>
        </ul>
        <p className="text-gray-600">
          Un guía, un conductor o un coche asignado en Operaciones del viaje cuenta como cubierto, igual que un servicio confirmado en la pestaña <strong>Proveedores</strong>. Los servicios cuya fecha ya ha pasado se dejan fuera. Para pedir a un proveedor que confirme, consulta <Link href={es('/docs/supplier-answers')} className="text-primary-600 hover:underline">Respuestas de proveedores</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">No hace falta</h2>
        <p className="text-gray-600 mb-3">
          Si una línea no procede (por ejemplo, el cliente reserva sus propios vuelos), haz clic en <strong>No hace falta</strong>. Pasa a la parte cerrada de la tarjeta, con tu nombre y la fecha. <strong>Deshacer</strong> la recupera.
        </p>
        <p className="text-gray-600">
          Una línea que has apartado vuelve por sí sola si cambia la situación: se añade otro servicio, otro pasaporte se queda corto de validez. Apartar una línea en la reserva también la oculta en el panel, y al revés.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Vuelos</h2>
        <p className="text-gray-600 mb-3">
          <strong>Vuelos</strong>, en el Resumen de la reserva, guarda la llegada y la salida del grupo: número de vuelo, aeropuerto, fecha, hora local y una nota. Si alguien vuela por separado, ponlo en la nota.
        </p>
        <p className="text-gray-600">
          Rellénalos tú, o deja que lo hagan los viajeros. Ven el mismo formulario en el enlace del viajero donde introducen los datos de su pasaporte, en su idioma. Cuando un viajero añade o cambia un vuelo, la persona que se ocupa del viaje recibe un aviso, con las horas antiguas y las nuevas. Cuando haces clic en <strong>Bloquear datos</strong> en la reserva, los viajeros ya no pueden cambiarlos.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">El aviso de la mañana</h2>
        <p className="text-gray-600 mb-3">
          Cada mañana, temprano, Autoura pasa las comprobaciones a todos los viajes. La persona que se ocupa de un viaje recibe una sola notificación con lo nuevo de sus viajes: una línea que ayer no estaba, una que ha pasado a ir tarde o una que ha crecido (dos hoteles sin confirmar en lugar de uno). Cuando nadie se ocupa de un viaje, la reciben los responsables.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Una notificación al día como mucho, nunca una por problema. Si nada ha cambiado, no hay ninguna</li>
          <li>Las líneas marcadas con <strong>No hace falta</strong> se dejan fuera</li>
          <li>No se envía nada a los viajeros ni a los proveedores. Solo avisa a tu equipo</li>
        </ul>
        <p className="text-gray-600">
          Elige quién se ocupa de una reserva en su pestaña Resumen (consulta <Link href={es('/docs/bookings')} className="text-primary-600 hover:underline">Reservas</Link>).
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Requiere atención en el panel</h2>
        <p className="text-gray-600 mb-3">
          <strong>Requiere atención</strong> muestra las líneas con Toca y Tarde de todos los próximos viajes, y de los viajes que ya están en curso. Van agrupadas por viaje, para que veas junto todo lo de un viaje, con el viaje que más te necesita en primer lugar. Cada línea enlaza con la pantalla donde se resuelve.
        </p>
        <p className="text-gray-600 mb-3">
          A su lado hay otras filas: mensajes de clientes a la espera de respuesta, cambios y extras pedidos desde el portal del viajero, y dinero por pagar o por liquidar (consulta <Link href={es('/docs/dashboard')} className="text-primary-600 hover:underline">Panel</Link>).
        </p>
        <p className="text-gray-600">
          <strong>Descartar</strong> oculta una línea a todo el equipo hasta que algo cambie en ella. <strong>Deshacer</strong> aparece después durante unos segundos, por si has hecho clic sin querer.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Alguien que se encargue de reclamar</h2>
        <p className="text-gray-600 mb-3">
          La revisión del viaje encuentra lo que falta. Puedes encargar la tarea de reclamarlo a una persona o a un <Link href={es('/docs/ai-agents')} className="text-primary-600 hover:underline">agente de IA</Link>. En <strong>Ajustes &rsaquo; Puestos</strong> (administradores, con Mi empresa activado), marca <strong>Persigue las comprobaciones de viaje</strong> en un puesto. Hay un solo puesto de este tipo para toda la empresa. Está desactivado hasta que alguien lo marca.
        </p>
        <p className="text-gray-600 mb-3">Después, cada mañana:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Cada viaje confirmado con un proveedor o un viajero al que escribir recibe <strong>una tarea</strong>, asignada a quien ocupa el puesto. Enumera lo que hay que reclamar y se mantiene al día</li>
          <li>La tarea se cierra sola cuando todo lo que contiene está resuelto, o cuando el viaje ha terminado o se ha cancelado</li>
          <li>Si cierras la tarea a mano, sigue cerrada hasta que surja algo nuevo</li>
        </ul>
        <p className="text-gray-600 mb-3">
          En la tarea solo entra lo que se puede resolver escribiendo a alguien: el saldo, los viajeros que faltan, los datos y los vuelos, y los proveedores sin solicitar o sin confirmar. Un depósito no se reclama. Un proveedor que ha rechazado, una doble reserva, un pasaporte que caduca y las necesidades de salud o de dieta siguen en manos de tu equipo, en el aviso de la mañana.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Cuando un agente ocupa el puesto</h3>
        <p className="text-gray-600 mb-3">
          Da al agente <strong>Leer reservas</strong>, <strong>Trabajar en sus tareas</strong>, <strong>Proponer correos a proveedores</strong>, <strong>Leer mensajes</strong> y <strong>Redactar respuestas</strong>. Después:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Para un hotel, un crucero, un guía o un coche sin solicitar o sin confirmar, propone el mensaje que les pide que confirmen, o un recordatorio. Lo ves en <strong>Aprobaciones</strong>, exactamente como saldrá</li>
          <li>Para viajeros que faltan, datos, vuelos o un saldo, redacta un solo mensaje al cliente en <strong>Copilot</strong>, en su idioma, con el enlace a su página de viaje cuando lo hay</li>
          <li>No se envía nada hasta que una persona lo aprueba o envía el borrador</li>
          <li>Vuelve a mirar cada tres días, y antes cuando se encuentra algo nuevo o cuando decides sobre una de sus propuestas</li>
        </ol>
        <p className="text-gray-600 mb-3">
          El agente ve a cuántos viajeros les falta algo, nunca los números de pasaporte ni los datos de salud. Las líneas marcadas con <strong>No hace falta</strong> no se reclaman.
        </p>
        <p className="text-gray-600">
          Una persona también puede ocupar este puesto. Recibe las mismas tareas y escribe ella misma.
        </p>
        <Tip>
          Si nadie ocupa el puesto, no se crean tareas. El aviso de la mañana sigue informando a la persona que se ocupa de cada viaje.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/trip-check" language="es" />
    </div>
  )
}
