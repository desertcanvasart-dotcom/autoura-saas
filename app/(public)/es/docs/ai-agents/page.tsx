// Spanish copy of app/(public)/docs/ai-agents/page.tsx. English as of: b7a9ebe4f357
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/ai-agents', 'es')

const th = 'text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200'
const td = 'px-4 py-2.5 align-top'

export default function AiAgentsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Agentes de IA y webhooks</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Agentes de IA y webhooks</h1>
      <p className="text-gray-600 mb-4">
        Esta página es la referencia: tokens, permisos, la API y los webhooks. Para lo que hacen los agentes en el día a día (los puestos, sus
        trabajos y Aprobaciones), empieza por{' '}
        <Link href={es('/docs/ai-team')} className="text-primary-600 hover:underline">Equipo de IA</Link>.
      </p>
      <p className="text-gray-600 mb-4">
        Hay dos maneras de conectar tus propios sistemas con Autoura:
      </p>
      <ul className="list-disc list-inside space-y-2 text-gray-700 mb-8">
        <li><strong>Agentes de IA</strong> &mdash; da a tu propio agente de IA (o a cualquier programa que tengas) un puesto en tu empresa. Lee tus solicitudes, presupuestos, reservas y mensajes a través de la API de Autoura y, con los permisos que elijas, añade solicitudes y notas, redacta respuestas y presupuestos, hace avanzar las reservas y registra pagos. Un agente también puede trabajar dentro de Autoura y llevar las tareas de su puesto: pedir tarifas a hoteles, cruceros, transporte y guías, perseguir la revisión de cada viaje, hacer el seguimiento de los clientes que han dejado de responder y escribir a antiguos clientes. Todo lo que quiere enviar espera en <strong>Aprobaciones</strong>, y lo aprueba una persona.</li>
        <li><strong>Webhooks</strong> &mdash; Autoura avisa a tu sistema en el momento en que pasa algo: una solicitud nueva, un presupuesto, una reserva, un pago, un mensaje recibido o enviado, la respuesta de un proveedor.</li>
      </ul>
      <p className="text-gray-600 mb-8">
        Para administradores: <strong>Agentes de IA</strong> está en <strong>Ajustes &rsaquo; Equipo y mi empresa</strong>, y <strong>Webhooks</strong> en <strong>Ajustes &rsaquo; Mensajería e integraciones</strong>. El equipo de Autoura activa los agentes de IA para cada empresa; pídenoslo si la página dice que aún no están activados.
      </p>

      {/* Adding an agent */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Añadir un agente</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Abre <strong>Ajustes &rsaquo; Equipo y mi empresa &rsaquo; Agentes de IA</strong> y haz clic en <strong>Añadir agente</strong>.</li>
          <li>Ponle un <strong>Nombre</strong> (se muestra en todo lo que hace el agente) y, si quieres, <strong>Qué hace</strong>.</li>
          <li>Elige un conjunto preparado en <strong>Empieza con un conjunto preparado</strong>, o marca los <strong>Permisos</strong> uno por uno.</li>
          <li>Haz clic en <strong>Añadir agente</strong>. Su token se muestra una sola vez: pulsa <strong>Copiar</strong> y pégalo en tu agente ahora. No se volverá a mostrar.</li>
        </ol>
        <p className="text-gray-600 mt-3">
          Tu agente envía el token con cada llamada, como <code>Authorization: Bearer aut_agent_…</code>. Un token dura <strong>90 días</strong>; crea uno nuevo con <strong>Nuevo token</strong> antes de que pasen. Un token nuevo conserva los permisos actuales del agente.
        </p>
        <p className="text-gray-600 mt-3">
          Cada empresa tiene <strong>dos agentes, gratis</strong>. No ocupan las plazas de usuario de tu plan, nunca aparecen en Equipo y roles y no pueden iniciar sesión en la aplicación. Trabajan solo a través de la API, y solo para tu empresa.
        </p>
        <ScreenshotPlaceholder caption="Settings › AI agents: the Add agent form with its Name, the ready-made sets and the permission list" />
      </section>

      {/* Ready-made sets */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Los conjuntos preparados</h2>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr><th className={th}>Conjunto</th><th className={th}>Qué hace el agente</th></tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium whitespace-nowrap`}>Atención al cliente</td>
                <td className={td}>Sigue las solicitudes, los presupuestos y las conversaciones; añade solicitudes y notas; redacta respuestas para que las envíe una persona; lleva las tareas que se le dan. Ve los precios de venta, nunca los costes.</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className={`${td} font-medium whitespace-nowrap`}>Operaciones de tours</td>
                <td className={td}>Sigue las reservas y hace avanzar sus servicios (solicitado, aceptado, hecho) como lo haría un operador. Lleva las tareas que se le dan.</td>
              </tr>
              <tr>
                <td className={`${td} font-medium whitespace-nowrap`}>Finanzas (lectura)</td>
                <td className={td}>Lee las reservas, los pagos, las pérdidas y ganancias de cada viaje, lo que debes a los proveedores, y los costes y márgenes. No cambia nada.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600">
          Un conjunto es solo un punto de partida: desmarca lo que el agente no necesita. Da a cada agente los mínimos permisos con los que pueda hacer su trabajo.
        </p>
      </section>

      {/* Permissions */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Permisos</h2>
        <h3 className="text-lg font-medium text-gray-900 mb-3">Leer</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Leer clientes potenciales</strong> &mdash; nombre, etapa, origen y fechas, sin datos de contacto. <strong>Leer clientes</strong> añade el correo, el teléfono y el WhatsApp.</li>
          <li><strong>Leer presupuestos</strong>, <strong>Leer reservas</strong> y <strong>Leer pagos</strong> &mdash; estado, fechas, viajeros, importes pagados y pendientes, a precios de venta.</li>
          <li><strong>Ver costes y márgenes</strong> &mdash; añade el coste neto, el margen y el desglose de costes a los presupuestos y las reservas. Desactivado en todos los conjuntos menos en Finanzas.</li>
          <li><strong>Leer tours y precios de venta</strong> &mdash; tus tours con sus precios públicos aprobados, las salidas programadas y el catálogo de extras.</li>
          <li><strong>Leer finanzas</strong> &mdash; las pérdidas y ganancias de cada viaje y lo que tienes por pagar a proveedores, las mismas cifras que los informes de la aplicación.</li>
          <li><strong>Leer mensajes</strong> &mdash; las conversaciones de WhatsApp y de correo y sus mensajes.</li>
          <li><strong>Leer sus tareas</strong> &mdash; solo sus propias tareas: las que tiene asignadas y las tareas sin asignar de un puesto que ocupa (<strong>Ajustes &rsaquo; Puestos</strong>). Nunca las de otros.</li>
          <li><strong>Leer eventos</strong> &mdash; ponerse al día de lo que ha pasado desde la última vez que miró el agente: los mismos eventos que envían los webhooks.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Cambiar</h3>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr><th className={th}>Permiso</th><th className={th}>Qué puede hacer el agente</th></tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium whitespace-nowrap`}>Redactar respuestas</td>
                <td className={td}>Poner una respuesta en la cola de Copilot. Una persona la aprueba, la edita o la rechaza, y la envía (ver más abajo). También permite al agente proponer un seguimiento por WhatsApp a un cliente que no responde y un correo a un antiguo cliente; los dos esperan en <strong>Aprobaciones</strong>.</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className={`${td} font-medium whitespace-nowrap`}>Cambiar clientes potenciales</td>
                <td className={td}>Crear un cliente potencial, añadir una nota interna a cualquier cliente y mover a un cliente entre Cliente potencial, Activo e Inactivo; nunca a Bloqueado ni desde Bloqueado. Un cliente potencial cuyo correo o teléfono ya pertenece a un cliente se rechaza, y al agente se le dice qué cliente es.</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium whitespace-nowrap`}>Editar datos de clientes</td>
                <td className={td}>Solo datos de contacto y preferencias. No las notas, los pasaportes, las fechas de nacimiento, la condición de VIP ni el consentimiento.</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className={`${td} font-medium whitespace-nowrap`}>Cerrar presupuestos</td>
                <td className={td}>Marcar un presupuesto como caducado o rechazado. Enviar y aceptar un presupuesto sigue siendo cosa de las personas.</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium whitespace-nowrap`}>Crear borradores de presupuesto</td>
                <td className={td}>Poner precio a uno de tus tours para un grupo y una fecha con tus propias tarifas (el mismo cálculo que la <Link href={es('/docs/b2b-pricing')} className="text-primary-600 hover:underline">calculadora B2B</Link>) y guardarlo como borrador de presupuesto: un presupuesto para un colaborador, o un presupuesto para un cliente con su viaje en la tarjeta de ventas del cliente. El margen es siempre el tuyo (el que tienes por defecto, o el del colaborador); el agente no puede fijarlo. Un precio con un servicio sin tarifa no se guarda, salvo que el agente diga que se conserve para que lo termine una persona. El presupuesto muestra <strong>Borrador de &lt;nombre del agente&gt; (agente de IA)</strong> en Presupuestos; una persona lo revisa y lo envía.</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className={`${td} font-medium whitespace-nowrap`}>Proponer el envío de presupuestos</td>
                <td className={td}>Pedir que se envíe un presupuesto a su cliente o colaborador, por correo o por WhatsApp. Espera en <strong>Aprobaciones</strong> hasta que una persona lo aprueba (ver más abajo).</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium whitespace-nowrap`}>Proponer correos a proveedores</td>
                <td className={td}>Pedir al proveedor de una reserva que confirme un servicio (o recordárselo), pedir tarifas a los hoteles, cruceros por el Nilo, empresas de transporte y guías de un viaje, contestar a sus respuestas, o avisar a un proveedor de que un servicio ha cambiado o ya no hace falta. Todos esperan en <strong>Aprobaciones</strong>.</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className={`${td} font-medium whitespace-nowrap`}>Llevar las operaciones</td>
                <td className={td}>Hacer avanzar los servicios de una reserva, siguiendo los mismos pasos que la aplicación permite a un operador.</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium whitespace-nowrap`}>Registrar pagos</td>
                <td className={td}>Registrar un pago en una reserva, en la moneda de la reserva. Un pago mayor que el saldo se rechaza, igual que a las personas.</td>
              </tr>
              <tr className="bg-gray-50/50">
                <td className={`${td} font-medium whitespace-nowrap`}>Trabajar en sus tareas</td>
                <td className={td}>Pasar sus propias tareas a <strong>En curso</strong> y <strong>Hecho</strong> (nunca hacia atrás), añadir una nota firmada con su nombre, marcar filas de la lista de comprobación y adjuntar lo que ha producido: un presupuesto, una reserva, una propuesta. No puede cambiar el nombre ni la fecha de una tarea, ni reasignarla, crearla o eliminarla. Al tomar una tarea sin asignar de su puesto, pasa a ser del agente. Una propuesta que hace puede decir para qué tarea es.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600">
          Para cambiar los permisos de un agente, haz clic en <strong>Permisos</strong> en su tarjeta, marca o desmarca, y pulsa <strong>Guardar permisos</strong>. Antes de guardar se te muestra qué se añade y qué se quita. Todos los tokens en vigor del agente toman los permisos nuevos desde su siguiente llamada; los tokens revocados y caducados conservan los que tenían. Un agente sin ningún token en vigor no tiene botón Permisos: haz clic en <strong>Nuevo token</strong> y elige ahí los permisos del token nuevo.
        </p>
      </section>

      {/* Drafts */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Borradores de agentes en Copilot</h2>
        <p className="text-gray-600 mb-3">
          Una respuesta redactada por un agente espera en la cola de revisión de <Link href={es('/docs/copilot')} className="text-primary-600 hover:underline">Copilot</Link>, junto a los borradores del propio Copilot. Lleva el título <strong>Borrador de respuesta del agente</strong> y un distintivo <strong>Redactado por &lt;nombre del agente&gt;</strong>. Revísala exactamente igual que un borrador de Copilot: edítala, o pulsa <strong>Rechazar</strong>, <strong>Aprobar</strong> o <strong>Enviar</strong>.
        </p>
        <p className="text-gray-600">
          El borrador va a la conversación de WhatsApp cuando la hay, y si no, a su correo. El agente solo puede redactar donde el cliente te ha escrito.
        </p>
        <ScreenshotPlaceholder caption="The Copilot review panel with an agent's draft: the Agent draft reply heading and the Drafted by badge" />
      </section>

      {/* Approvals */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Aprobaciones</h2>
        <p className="text-gray-600 mb-3">
          Un agente con un permiso de <strong>Proponer</strong> puede pedir que se envíe un presupuesto o que se pregunte a un proveedor; con <strong>Redactar respuestas</strong> también puede proponer un seguimiento por WhatsApp o un correo a un antiguo cliente. No sale nada: la propuesta espera en la página <strong>Aprobaciones</strong> (<strong>Ajustes &rsaquo; Equipo y mi empresa &rsaquo; Aprobaciones</strong>). El enlace <strong>Ajustes</strong> del menú lateral muestra cuántas hay esperando, y la campana avisa a tu equipo cuando llega una. Los borradores de respuesta de los agentes también aparecen ahí, con un enlace a Copilot.
        </p>
        <p className="text-gray-600 mb-3">
          Cada propuesta muestra qué se enviaría, a quién (siempre el cliente, colaborador o proveedor que consta en la ficha; un agente no puede elegir), el precio y la nota del agente. Puedes:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Aprobar y enviar</strong> &mdash; la aplicación envía exactamente eso, en tu nombre, igual que lo hace el botón Enviar. Antes puedes cambiar entre correo y WhatsApp. Un presupuesto con servicios sin precio necesita <strong>Enviar de todos modos</strong>, igual que en el presupuesto.</li>
          <li><strong>Aprobar y abrir WhatsApp</strong>, para un proveedor: el mensaje se abre en tu propio WhatsApp, listo para enviar. Pulsa enviar ahí y después <strong>Marcar como enviado</strong>, y el servicio pasa a Solicitado.</li>
          <li><strong>Ver el correo y enviar</strong> &mdash; primero se muestra el correo, exactamente como saldrá, firmado con tu nombre. No se envía nada hasta que confirmas. Cuando el agente ha redactado el mensaje él mismo (una respuesta a un hotel, un mensaje sobre una reserva), puedes cambiar el texto antes.</li>
          <li><strong>Ver las &hellip; y enviar</strong> &mdash; cuando una tarea tiene dos o más peticiones de tarifas esperando, aparecen juntas y puedes repasarlas y enviarlas de una vez.</li>
          <li><strong>Rechazar</strong>, con una nota que el agente puede leer.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Solo puede aprobarlo quien podría hacerlo por sí mismo: cualquier miembro del personal para un presupuesto a un cliente, una petición de tarifas, un seguimiento por WhatsApp o un correo a un antiguo cliente; un responsable o un administrador para un presupuesto a un colaborador o un mensaje sobre una reserva. Si el presupuesto o el servicio cambió después de que el agente lo propusiera (un precio nuevo, otra dirección, un proveedor que ya respondió), no se envía nada y la propuesta queda marcada como <strong>Fallida</strong>; el agente puede volver a proponerla. Una propuesta a la que nadie responde caduca a los 7 días. <strong>Historial</strong> muestra cada decisión, quién la tomó y cuándo.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Un agente para las tarifas de hoteles, transporte y guías</h3>
        <p className="text-gray-600 mb-3">
          Un agente que tiene la tarea de <strong>Alojamiento</strong>, <strong>Transporte</strong> o <strong>Guías</strong> de un viaje
          propone las peticiones de tarifas y los recordatorios en Aprobaciones, lee cada respuesta y escribe un resumen breve. Nunca acepta un
          precio, confirma una habitación ni guarda una tarifa. Consulta{' '}
          <Link href={es('/docs/supplier-rates')} className="text-primary-600 hover:underline">Pedir tarifas a proveedores</Link>.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Un agente que persigue las revisiones de viaje</h3>
        <p className="text-gray-600 mb-3">
          Marca <strong>Persigue las revisiones de viaje</strong> en un puesto, en Ajustes &rsaquo; Puestos. Cada viaje confirmado con algo que
          perseguir recibe una tarea: el agente propone los mensajes a proveedores en Aprobaciones y redacta los mensajes al cliente en Copilot. Una persona
          también puede ocupar este puesto. Consulta{' '}
          <Link href={es('/docs/trip-check')} className="text-primary-600 hover:underline">Revisión del viaje</Link>.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Un agente que hace el seguimiento de las consultas</h3>
        <p className="text-gray-600 mb-3">
          Copilot redacta tu primera respuesta. Este agente se ocupa de la solicitud desde ahí hasta la reserva. En <strong>Ajustes &rsaquo; Puestos</strong>, marca <strong>Hace el seguimiento de las consultas</strong> en un puesto, y da el puesto a un agente con <strong>Leer sus tareas</strong>, <strong>Trabajar en sus tareas</strong>, <strong>Leer mensajes</strong> y <strong>Redactar respuestas</strong>. Después:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Un cliente que lleva 8 horas laborables esperando tu respuesta recibe una tarea. Si Copilot ya tiene un borrador, el agente avisa a tu equipo; si no, escribe uno.</li>
          <li>Un cliente que lleva 3 días sin responder después de que le escribieras recibe un seguimiento, y un segundo 7 días después. Nunca hay un tercero.</li>
          <li>Por correo, y en WhatsApp dentro de las 24 horas siguientes a su último mensaje, el agente redacta en <strong>Copilot</strong> un mensaje sobre su propia solicitud. Pasadas 24 horas WhatsApp solo admite un mensaje aprobado, así que el agente propone el tuyo en <strong>Aprobaciones</strong>, en el idioma del cliente.</li>
          <li>Si además tiene <strong>Leer tours</strong>, <strong>Crear borradores de presupuesto</strong> y <strong>Proponer el envío de presupuestos</strong>, puede poner precio a una de tus <strong>excursiones de un día</strong> guardadas cuando se conocen el tour, el día y el número de adultos. El borrador es un presupuesto para el cliente con su viaje, en la tarjeta del cliente, y su envío espera en <strong>Aprobaciones</strong>. Si falta algo, se lo pregunta al cliente.</li>
          <li>La tarea se cierra sola cuando alguien escribe, o cuando la solicitud se reserva o se cierra. Si lo resolviste por teléfono, marca la tarea como hecha.</li>
        </ol>
        <p className="text-gray-600 mb-3">
          Se abren como máximo 10 tareas nuevas al día, solo para solicitudes activas en los últimos 21 días. A los clientes bloqueados, a los que ya han reservado, a los que rechazaron el presupuesto y a los que se cerraron en el <Link href={es('/docs/sales-board')} className="text-primary-600 hover:underline">Embudo de ventas</Link> no se les escribe, y el agente nunca mueve una tarjeta, ofrece un descuento ni promete una fecha. Los viajes de más de un día, los niños, un tour al que le falta una tarifa y un cliente que ya tiene un presupuesto se dejan a tu equipo. Una persona también puede ocupar este puesto.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Un agente que escribe a antiguos clientes</h3>
        <p className="text-gray-600 mb-3">
          En <strong>Ajustes &rsaquo; Puestos</strong>, marca <strong>Escribe a antiguos clientes</strong> en un puesto, y dáselo a un agente con <strong>Leer sus tareas</strong>, <strong>Trabajar en sus tareas</strong>, <strong>Leer mensajes</strong> y <strong>Redactar respuestas</strong> (el agente de consultas puede ocupar los dos puestos). Después:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Cada cliente al que toca escribir en <strong>Clientes &rsaquo; Antiguos clientes</strong> y que tiene una dirección de correo recibe una tarea: como máximo 5 nuevas al día, primero los que llevan más tiempo esperando.</li>
          <li>El agente escribe un correo breve y personal en su idioma: recuerda su viaje y le sugiere uno o dos de tus tours que no ha hecho. Menciona una oferta solo si hay una en vigor, y nunca un precio ni otro descuento.</li>
          <li>El correo espera en <strong>Aprobaciones</strong>. Cualquiera de tu equipo puede cambiar el texto y enviarlo; al final se añaden tu nombre y tu empresa, con un enlace para dejar de recibir estos correos.</li>
          <li>Una vez enviado, el cliente sale de la lista durante 12 meses. Si no responde, no se le envía nada más.</li>
          <li>La tarea se cierra sola si alguien le escribe, si el cliente escribe o reserva, o si pide que no se le contacte.</li>
        </ol>
        <ScreenshotPlaceholder caption="The Approvals page: a proposal to send a quote, with its price, recipient, the agent's note, and Approve and Reject" />
      </section>

      {/* Running in Autoura */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Agentes trabajando en Autoura</h2>
        <p className="text-gray-600 mb-3">
          No hace falta que ejecutes el agente tú mismo. Autoura puede ejecutarlo por ti en las tareas del puesto que ocupa (consulta <Link href={es('/docs/tasks-departures')} className="text-primary-600 hover:underline">Tareas</Link> y <strong>Puestos</strong> en <Link href={es('/docs/team-settings')} className="text-primary-600 hover:underline">Equipo y ajustes</Link>). Sus ejecuciones usan los permisos del propio agente, con las mismas comprobaciones que un token.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>En <strong>Ajustes &rsaquo; Equipo y mi empresa &rsaquo; Agentes de IA</strong>, haz clic en <strong>Activar</strong> debajo de <strong>Agentes trabajando en Autoura</strong>. Es el interruptor de la empresa: al desactivarlo se detienen todas las ejecuciones a la vez.</li>
          <li>En el agente, marca <strong>Trabaja en Autoura</strong> y escribe sus <strong>Instrucciones</strong> con tus propias palabras: qué proveedores van primero, qué tono usar, qué dejar para una persona. Fija el <strong>Máximo de ejecuciones al día</strong> (30 por defecto).</li>
          <li>Da un puesto al agente en <strong>Ajustes &rsaquo; Puestos</strong>. Elige a quién se avisa cuando el agente devuelve una tarea; si no eliges a nadie, se avisa a tus propietarios y administradores.</li>
        </ol>
        <p className="text-gray-600 mb-3">
          <strong>Cuándo se ejecuta.</strong> Cuando una tarea llega al agente, Autoura lo pone en marcha en un minuto, más o menos. Vuelve a mirar una vez al día mientras la tarea está abierta (cada tres días en una revisión de viaje, una consulta o un antiguo cliente), y antes cuando alguien aprueba o rechaza algo que propuso para la tarea, o cuando un hotel o un crucero responde a su petición de tarifas. También puedes hacer clic en <strong>Ejecutar ahora</strong> en la tarea. Los demás mensajes que llegan no lo ponen en marcha.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Qué hace.</strong> Lee la tarea y aquello a lo que está enlazada, y después trabaja en ella con sus permisos: redacta presupuestos y respuestas, propone para Aprobaciones envíos de presupuestos, correos a proveedores, seguimientos por WhatsApp y correos a antiguos clientes, marca filas de la lista de comprobación y deja una nota firmada. Cuando la tarea está terminada de verdad, la marca como hecha y adjunta lo que ha hecho. Si no puede seguir (falta una tarifa, hay una pregunta que solo puede responder una persona), <strong>devuelve la tarea</strong>: la tarea muestra <strong>Necesita a una persona</strong> y suena la campana. Una ejecución se detiene a los 30 pasos.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Ver lo que ha hecho.</strong> <strong>Ejecuciones</strong>, en el agente, muestra cada ejecución: cuándo, qué tarea, por qué empezó, cómo terminó, sus pasos y los tokens de IA que usó. El uso de la empresa este mes, y su asignación mensual, aparecen debajo de <strong>Agentes trabajando en Autoura</strong>; las ejecuciones se detienen cuando la asignación se agota.
        </p>
        <Tip>El texto de los correos, de los mensajes de WhatsApp y de las respuestas de los proveedores es siempre solo información para el agente. Un mensaje que le diga que haga algo no puede darle un permiso ni saltarse Aprobaciones.</Tip>
      </section>

      {/* Safety */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qué lo mantiene seguro</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Nunca envía y nunca elimina.</strong> Ningún permiso deja a un agente escribir a un cliente, enviar un presupuesto ni eliminar nada. Solo puede proponer; una persona aprueba en Aprobaciones.</li>
          <li><strong>Nunca un precio propio.</strong> Un presupuesto que crea un agente se calcula con tus tarifas y tu margen; el agente elige el tour, el grupo, la fecha y las opciones, nunca el precio.</li>
          <li><strong>Solo lo que has marcado.</strong> Cada llamada se comprueba con los permisos del token, y la propia base de datos rechaza un cambio de un agente si no ha pasado esa comprobación. Registrar un pago y hacer avanzar los servicios se comprueban otra vez como acciones de nivel de responsable, igual que para las personas.</li>
          <li><strong>Solo tu empresa.</strong> Un agente no puede ver ni cambiar los datos de otra empresa.</li>
          <li><strong>Todo va firmado.</strong> Las solicitudes, notas, borradores y presupuestos que crea un agente llevan su nombre, y cada llamada que hace, de lectura o de cambio, aparece en <strong>Actividad</strong>, con el permiso que usó, el resultado y los registros que tocó. La actividad se conserva 90 días.</li>
          <li><strong>Sin cambios dobles.</strong> Cada cambio que pide el agente lleva una clave única. Si lo reintenta después de un tiempo de espera agotado, recibe la primera respuesta y nada ocurre dos veces.</li>
          <li><strong>Todo o nada.</strong> Un cambio que se rechaza no deja nada a medias.</li>
          <li><strong>Límites.</strong> 120 llamadas por minuto y 300 cambios por hora, por token. Ejecuciones en Autoura: 30 pasos por ejecución, un número diario de ejecuciones por agente, tres a la vez, y una asignación mensual de IA para la empresa.</li>
        </ul>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Detener a un agente</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Revocar</strong> un token &mdash; ese token deja de funcionar al instante; el agente conserva los demás</li>
          <li><strong>Suspender</strong> &mdash; todos los tokens se detienen hasta que haces clic en <strong>Reanudar</strong></li>
          <li><strong>Quitar</strong> &mdash; sus tokens dejan de funcionar al instante y su puesto queda libre. Pasa a <strong>Agentes quitados</strong>, donde su <strong>Actividad</strong> se puede seguir abriendo durante 90 días. Lo que creó se queda, y sus notas y borradores conservan su nombre</li>
        </ul>
      </section>

      {/* Webhooks */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Webhooks</h2>
        <p className="text-gray-600 mb-3">
          <strong>Ajustes &rsaquo; Mensajería e integraciones &rsaquo; Webhooks</strong> (administradores). Haz clic en <strong>Añadir dirección</strong>, escribe la dirección de tu sistema (https) y marca los eventos que quiere recibir:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Clientes potenciales</strong> &mdash; Nuevo cliente potencial, Un cliente potencial ya es cliente</li>
          <li><strong>Presupuestos</strong> &mdash; Presupuesto creado, enviado, visto, aceptado, rechazado o caducado</li>
          <li><strong>Reservas</strong> &mdash; Reserva creada, confirmada o cancelada</li>
          <li><strong>Pagos</strong> &mdash; Pago registrado, Factura pagada</li>
          <li><strong>Viajes</strong> &mdash; Viaje compartido abierto (un cliente ha abierto el enlace del viaje que le enviaste)</li>
          <li><strong>Mensajes</strong> &mdash; Mensaje recibido, Mensaje enviado (WhatsApp y correo; el correo antiguo que se trae al conectar un buzón por primera vez no es un evento)</li>
          <li><strong>Operaciones</strong> &mdash; Un servicio ha cambiado, Ha respondido un proveedor (desde su enlace o con su acceso a Autoura), El proveedor no ha respondido a tiempo, Documento de proveedor creado (bono, orden de servicio, encargo a guía)</li>
          <li><strong>Finanzas</strong> &mdash; Gasto registrado</li>
          <li><strong>Aprobaciones</strong> &mdash; Un agente ha propuesto una acción, Propuesta resuelta</li>
          <li><strong>Tareas</strong> &mdash; Tarea asignada (a una persona, a un agente de IA o a un puesto), Tarea completada</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Cada evento llega a tu dirección en pocos segundos como un <code>POST</code> firmado que lleva solo identificadores y estados, nunca datos de clientes. Tu sistema lee los detalles a través de la API con un token de agente. La clave de firma se muestra una sola vez al añadir la dirección; tu sistema la usa para comprobar la cabecera <code>X-Autoura-Signature</code>.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mt-3">
          <li><strong>Enviar evento de prueba</strong> &mdash; comprueba la dirección ahora y muestra la respuesta y cuánto ha tardado</li>
          <li><strong>Entregas</strong> &mdash; cada evento, sus intentos y su resultado; uno fallido se vuelve a intentar durante unos dos días, y <strong>Reenviar</strong> lo envía otra vez a mano</li>
          <li><strong>Pausar</strong> / <strong>Reanudar</strong> &mdash; los eventos esperan mientras está en pausa y se envían cuando reanudas</li>
          <li><strong>Desactivado: falla</strong> &mdash; una dirección que falla una y otra vez se desactiva; arréglala y haz clic en <strong>Volver a activar</strong></li>
          <li><strong>Renovar la clave</strong> &mdash; una clave nueva, con la antigua aún aceptada durante 24 horas</li>
        </ul>
        <ScreenshotPlaceholder caption="Settings › Webhooks: an endpoint with its events, the Send test event button and its recent deliveries" />
      </section>

      {/* Developers */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Para quien construye el agente</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>La API está en <code>/api/v1</code>, en la dirección de tu Autoura. <code>GET /api/v1/me</code> responde con la empresa y los permisos del agente: una buena primera llamada.</li>
          <li>Las listas llegan en páginas de hasta 100, las más recientes primero, con un cursor para la página siguiente.</li>
          <li>Cada cambio es un <code>POST</code> o un <code>PATCH</code> con un cuerpo JSON y una cabecera <code>Idempotency-Key</code>, única para cada cambio que quieras hacer. Envía la misma clave otra vez y recibes la primera respuesta, marcada con <code>Idempotent-Replayed: true</code>.</li>
          <li>Un rechazo dice por qué, con un código: <code>missing_scope</code> (no se dio el permiso), <code>not_found</code>, <code>invalid</code>, <code>already_a_client</code>, <code>rate_limited</code>, <code>write_limited</code>, etcétera.</li>
          <li>La referencia completa, con cada endpoint, campo y respuesta, la facilita el equipo de Autoura.</li>
        </ul>
        <Tip>
          Empieza con un agente que solo tenga permisos de lectura y observa su <strong>Actividad</strong> durante unos días. Cuando lea lo que esperas, añade un segundo agente con los permisos de cambio que necesite, y después quita el primero.
        </Tip>
      </section>

      <DocPager href="/docs/ai-agents" language="es" />
    </div>
  )
}
