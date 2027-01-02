// Spanish copy of app/(public)/docs/ai-team/page.tsx. English as of: bd50ea060410
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/ai-team', 'es')

export default function AiTeamDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Equipo de IA</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Equipo de IA: puestos, trabajos y aprobaciones</h1>
      <p className="text-gray-600 mb-4">
        Tu empresa está hecha de trabajos: alguien pide tarifas a los hoteles, alguien persigue lo que aún le falta a un viaje, alguien hace el seguimiento de los clientes que no responden. En Autoura cada trabajo es un <strong>puesto</strong>. Lo puede ocupar una persona o un agente de IA. Cuando lo ocupa un agente, el agente hace el trabajo y una persona aprueba todo lo que sale de la empresa.
      </p>
      <p className="text-gray-600 mb-4">
        Esta página explica la idea con palabras sencillas. Para los tokens, los permisos, la API y los webhooks, consulta <Link href={es('/docs/ai-agents')} className="text-primary-600 hover:underline">Agentes de IA y webhooks</Link>.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Mi empresa</h2>
        <p className="text-gray-600 mb-3">
          Puestos, Aprobaciones y Agentes de IA forman parte de <strong>Mi empresa</strong>. El equipo de Autoura lo activa para tu empresa; pídenoslo si la página Puestos dice que aún no está activado.
        </p>
        <p className="text-gray-600">
          Una vez activado, el grupo <strong>Equipo y mi empresa</strong> de Ajustes contiene <strong>Aprobaciones</strong> (todos menos los de solo lectura), <strong>Departamentos</strong> (administradores y responsables), y <strong>Puestos</strong> y <strong>Agentes de IA</strong> (administradores).
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Puestos</h2>
        <p className="text-gray-600 mb-3">
          Un puesto es un trabajo con nombre dentro de un departamento, como «Mostrador de reservas». Abre <strong>Ajustes &rsaquo; Equipo y mi empresa &rsaquo; Puestos</strong> y haz clic en <strong>Añadir puesto</strong> debajo de un departamento. Cada puesto lo ocupa:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>una persona de tu equipo,</li>
          <li>un agente de IA, o</li>
          <li>nadie (<strong>Vacante</strong>).</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Cuando das un puesto a otra persona, Autoura te ofrece pasarle sus tareas abiertas: <strong>Cambiar y mover las tareas</strong>, o <strong>Cambiar y dejar las tareas</strong>. A la persona que ocupa un puesto se le avisa de sus tareas una sola vez.
        </p>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Puestos que reciben tareas generadas</h3>
        <p className="text-gray-600 mb-3">
          Cuando se reserva un viaje, Autoura crea sus tareas y envía cada una al departamento que lleva ese tipo de servicio (consulta <Link href={es('/docs/tasks-departures')} className="text-primary-600 hover:underline">Tareas y salidas</Link>). Marca <strong>Recibe las tareas generadas de &hellip;</strong> en un puesto de un departamento, y quien ocupa ese puesto recibe las tareas del departamento. Nadie tiene que elegir a una persona cada vez. Solo un puesto por departamento puede tenerlo.
        </p>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Trabajos de toda la empresa</h3>
        <p className="text-gray-600">
          Tres trabajos tienen un solo puesto cada uno para toda la empresa. Marca la casilla en el puesto que lo hace: <strong>Persigue las revisiones de viaje</strong>, <strong>Hace el seguimiento de las consultas</strong> y <strong>Escribe a antiguos clientes</strong>. Al marcarla en un puesto se quita de cualquier otro.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Los trabajos que puede ocupar un agente</h2>
        <p className="text-gray-600 mb-3">
          Una persona también puede ocupar cualquiera de estos puestos. Recibe las mismas tareas y hace el trabajo ella misma.
        </p>

        <h3 className="text-lg font-semibold text-gray-900 mb-2">Pide tarifas a los proveedores</h3>
        <p className="text-gray-600 mb-4">
          Da a un agente el puesto que recibe tus tareas de <strong>Alojamiento</strong>. Para cada viaje escribe una petición de tarifas a cada hotel y crucero por el Nilo, y puede añadir algunas alternativas de la misma ciudad y nivel. El puesto que recibe las tareas de <strong>Transporte</strong> o de <strong>Guías</strong> funciona igual, con un correo por empresa de transporte o por guía. Cuando un proveedor responde, el agente lee la respuesta y escribe un resumen breve en la tarea. Nunca acepta un precio ni guarda una tarifa: eso lo haces tú. Consulta <Link href={es('/docs/supplier-rates')} className="text-primary-600 hover:underline">Pedir tarifas a proveedores</Link>.
        </p>

        <h3 className="text-lg font-semibold text-gray-900 mb-2">Persigue las revisiones de viaje</h3>
        <p className="text-gray-600 mb-4">
          Cada mañana, cada viaje confirmado al que le falta algo recibe una tarea: un proveedor que no ha confirmado, los nombres de los viajeros, un vuelo, un saldo. El agente propone las peticiones y los recordatorios a los proveedores, y redacta un mensaje al cliente con lo que el cliente debe enviar. Vuelve a mirar cada tres días, y la tarea se cierra sola cuando todo está resuelto. Consulta <Link href={es('/docs/trip-check')} className="text-primary-600 hover:underline">Revisión del viaje</Link>.
        </p>

        <h3 className="text-lg font-semibold text-gray-900 mb-2">Hace el seguimiento de las consultas</h3>
        <p className="text-gray-600 mb-4">
          Un cliente que lleva 8 horas laborables esperando tu respuesta recibe una tarea. También un cliente que lleva 3 días sin responder después de que le escribieras: un seguimiento, un segundo 7 días después y nunca un tercero. El agente redacta el mensaje sobre su propia solicitud. Si preguntó por una de tus excursiones de un día y se conocen el día y el número de adultos, también puede crear un borrador de presupuesto con tus propias tarifas. Consulta <Link href={es('/docs/ai-agents')} className="text-primary-600 hover:underline">Agentes de IA y webhooks</Link>.
        </p>

        <h3 className="text-lg font-semibold text-gray-900 mb-2">Escribe a antiguos clientes</h3>
        <p className="text-gray-600">
          Cada antiguo cliente al que toca escribir recibe una tarea, como máximo 5 nuevas al día. El agente escribe un correo breve y personal en su idioma: recuerda su viaje y le sugiere uno o dos de tus tours que no ha hecho. Una vez enviado, al cliente no se le vuelve a escribir durante 12 meses. Consulta <Link href={es('/docs/clients')} className="text-primary-600 hover:underline">Clientes</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Aprobaciones</h2>
        <p className="text-gray-600 mb-3">
          Todo lo que un agente quiere enviar espera en la página <strong>Aprobaciones</strong> (<strong>Ajustes &rsaquo; Equipo y mi empresa &rsaquo; Aprobaciones</strong>). El enlace <strong>Ajustes</strong> del menú lateral muestra cuántas hay esperando, y la campana avisa a tu equipo cuando llega una. Lo que espera ahí:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>un presupuesto para enviar a un cliente o a un colaborador</li>
          <li>una petición o un recordatorio a un proveedor sobre un servicio reservado, o un aviso de que un servicio ha cambiado o ya no hace falta</li>
          <li>peticiones de tarifas a hoteles, cruceros, empresas de transporte y guías, sus recordatorios y las respuestas a sus preguntas</li>
          <li>un seguimiento por WhatsApp a un cliente que ha dejado de responder</li>
          <li>un correo a un antiguo cliente</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Cada una muestra qué se enviaría, a quién, y la nota del agente. Un correo se abre con <strong>Ver el correo y enviar</strong>: lo ves exactamente como llegará, y no sale nada hasta que pulsas Enviar. Cuando el texto lo ha escrito el propio agente, puedes cambiarlo antes. También puedes pulsar <strong>Rechazar</strong>, con una nota que el agente puede leer.
        </p>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Quién puede aprobar qué</h3>
        <p className="text-gray-600 mb-3">Solo puedes aprobar lo que podrías hacer tú mismo:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Cualquiera del equipo</strong> (menos los de solo lectura) &mdash; un presupuesto a un cliente, una petición de tarifas, un recordatorio o una respuesta, un seguimiento por WhatsApp, un correo a un antiguo cliente</li>
          <li><strong>Responsables y administradores</strong> &mdash; un presupuesto a un colaborador, y cualquier cosa a un proveedor sobre un servicio reservado</li>
        </ul>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Fallidas, caducadas e historial</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Fallida</strong> &mdash; el presupuesto o el servicio cambió después de que el agente lo propusiera: un precio nuevo, otra dirección, un proveedor que ya respondió. No se envía nada. El agente puede volver a proponerlo</li>
          <li><strong>Caducada</strong> &mdash; nadie decidió en 7 días</li>
          <li><strong>Historial</strong> &mdash; cada decisión, quién la tomó y cuándo</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Cuándo trabaja un agente</h2>
        <p className="text-gray-600 mb-3">
          Un administrador activa <strong>Agentes trabajando en Autoura</strong> para la empresa, y <strong>Trabaja en Autoura</strong> en el agente, en <strong>Ajustes &rsaquo; Equipo y mi empresa &rsaquo; Agentes de IA</strong>. Ahí escribes las instrucciones del agente con tus propias palabras.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Una tarea nueva en su puesto lo pone en marcha en un minuto, más o menos.</li>
          <li>Vuelve a mirar una vez al día mientras la tarea está abierta (cada tres días en una revisión de viaje, una consulta o un antiguo cliente).</li>
          <li>Se pone en marcha antes cuando apruebas o rechazas algo que propuso, o cuando un hotel o un crucero responde a su petición de tarifas.</li>
          <li><strong>Ejecutar ahora</strong>, en la tarea, lo pone en marcha al momento.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Cuando no puede seguir (falta una tarifa, hay una pregunta que solo puede responder una persona), devuelve la tarea. La tarea muestra <strong>Necesita a una persona</strong> y suena la campana. En el puesto, elige a quién se avisa; si no eliges a nadie, se avisa a tus propietarios y administradores.
        </p>
        <Tip>
          Nada llega a un proveedor ni a un cliente sin la aprobación de una persona. Un agente solo puede proponer y redactar. Sus correos esperan en Aprobaciones, y sus respuestas esperan en <Link href={es('/docs/copilot')} className="text-primary-600 hover:underline">Copilot</Link> a que alguien las envíe.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ver los resultados</h2>
        <p className="text-gray-600 mb-3">En <strong>Informes &rsaquo; Analítica</strong>:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Cuando los clientes dejan de responder</strong> &mdash; de los clientes que no respondieron durante 3 días, cuántos respondieron o reservaron cuando volviste a escribir, y cuántos cuando no escribió nadie. Dice cuántos de los seguimientos preparó un agente de IA, y qué resultado tuvieron</li>
          <li><strong>Antiguos clientes a los que se ha escrito</strong> &mdash; de los antiguos clientes a los que escribiste sobre un viaje nuevo, cuántos respondieron en 30 días, pidieron un viaje o reservaron, y lo mismo para los correos que escribió un agente de IA</li>
        </ul>
        <p className="text-gray-600">
          Las <strong>Ejecuciones</strong> y la <strong>Actividad</strong> de cada agente, en <strong>Ajustes &rsaquo; Equipo y mi empresa &rsaquo; Agentes de IA</strong>, muestran qué hizo y cuándo. Consulta <Link href={es('/docs/analytics-reports')} className="text-primary-600 hover:underline">Informes</Link>.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/ai-team" language="es" />
    </div>
  )
}
