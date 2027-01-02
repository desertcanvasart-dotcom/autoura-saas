// Spanish copy of app/(public)/docs/tasks-departures/page.tsx. English as of: 99cff04fb170
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/tasks-departures', 'es')

export default function TasksDeparturesPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Tareas, salidas y capacidad</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Tareas, salidas y capacidad</h1>
      <p className="text-gray-600 mb-8">
        Dos enlaces de la sección <strong>Operaciones</strong> del menú lateral: <strong>Tareas</strong>, para todos los que trabajan en la aplicación, y <strong>Salidas</strong>, para responsables y administradores. Salidas tiene dos vistas: la <strong>Lista</strong> de salidas de tours y el calendario de <strong>Capacidad</strong> (solo administradores).
      </p>

      {/* Tasks */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Tareas</h2>
        <p className="text-gray-600 mb-3">
          <strong>Tareas</strong> abre una página con dos pestañas: <strong>Tareas</strong>, el tablero de pendientes del equipo, y <strong>Seguimientos</strong>, los recordatorios programados en los clientes (consulta <Link href={es('/docs/followups-reminders')} className="text-primary-600 hover:underline">Seguimientos y recordatorios</Link>). Cada pestaña tiene su propia dirección, y los enlaces antiguos a la página de Seguimientos abren la pestaña Seguimientos.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Quién ve qué tareas</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Los responsables y los administradores</strong> ven todas las tareas y todos los seguimientos, y pueden reasignar cualquiera</li>
          <li><strong>Los miembros</strong> (el personal) también ven la pestaña Tareas, pero solo las tareas que tienen asignadas, las que aún no tiene nadie y las de un puesto que ocupan. En la pestaña Seguimientos ven los seguimientos que tienen asignados, los que han creado y los que están sin asignar.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          La pestaña se abre en <strong>Mis tareas</strong>: las tareas que tienes asignadas y todas las que aún no tiene nadie (ni una persona ni un agente de IA), para que nada quede fuera de la vista. <strong>Todas las tareas</strong>, al lado, muestra todo lo que puedes ver; las tarjetas cuentan la opción en la que estés. Si tu acceso no tiene ficha en el Directorio del personal, se abre en Todas las tareas.
        </p>
        <p className="text-gray-600 mb-3">
          Si tu empresa usa puestos (<strong>Ajustes &rsaquo; Puestos</strong>), cada tarea muestra su puesto. Una tarea de la que se encarga un agente de IA lleva la insignia violeta del agente, y lo que el agente ha producido (un presupuesto, una reserva, una propuesta a la espera en Aprobaciones) aparece en ella en forma de enlaces. Una tarea que ha terminado un agente lo indica. Si Autoura ejecuta el agente, <strong>Ejecutar ahora</strong> en la tarea lo pone en marcha al momento y muestra cómo ha acabado la ejecución; una tarea que el agente ha devuelto muestra <strong>Necesita a una persona</strong>. Consulta <Link href={es('/docs/ai-agents')} className="text-primary-600 hover:underline">Agentes de IA</Link>.
        </p>
        <p className="text-gray-600 mb-3">
          La pestaña Tareas es el tablero de pendientes. Tiene tres vistas, con los iconos de arriba a la derecha: <strong>Tablero</strong> (la vista por defecto, con las columnas Por hacer, En curso y Hecho), <strong>Tabla</strong> y <strong>Lista</strong>.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Tarjetas</strong> &mdash; Total, Por hacer, En curso, Hecho, Atrasadas, Para hoy, Prioridad alta (alta y urgente) y Archivadas, de todas las tareas</li>
          <li><strong>Busca tareas&hellip;</strong>, los filtros rápidos <strong>Atrasadas</strong>, <strong>Para hoy</strong> y <strong>Esta semana</strong> (los próximos siete días), y <strong>Filtros</strong> por estado, prioridad, persona asignada y fecha límite</li>
          <li><strong>Tabla</strong> ordena por título, estado, prioridad, fecha límite o persona asignada; Tabla y Lista muestran de 10 a 100 por página</li>
          <li>Las tareas atrasadas van teñidas de rojo; una tarea que vence hoy tiene la fecha en ámbar</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Añadir una tarea</h3>
        <p className="text-gray-600 mb-3">
          <strong>+ Añadir tarea</strong> pide un <strong>Título</strong>, una <strong>Descripción</strong>, la <strong>Fecha límite</strong>, la <strong>Prioridad</strong> (Baja, Media, Alta, Urgente), <strong>Asignar a</strong>, <strong>Vincular a</strong> (un cliente o un itinerario de una lista; una factura o un gasto por su ID) y <strong>Notas</strong>. Una tarea nueva empieza en Por hacer. La persona a la que se asigna recibe un aviso en la aplicación y por correo, con la fecha límite, y otra vez si se reasigna a otra persona.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Avanzar con las tareas</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Empezar</strong>, <strong>Completar</strong> y <strong>Reabrir</strong> en una tarjeta; <strong>Marcar como hecho</strong> en la tabla; en Lista, haz clic en el icono de estado</li>
          <li><strong>Archivar</strong> guarda cualquier tarea; <strong>Archivar hechas</strong> archiva de una vez todas las terminadas. <strong>Mostrar archivadas</strong> las enseña, y <strong>Desarchivar</strong> recupera una.</li>
          <li><strong>Eliminar</strong> borra una tarea para siempre, después de preguntar</li>
          <li>Quien se hace cargo de un puesto recibe un solo aviso sobre las tareas abiertas que venían con él</li>
          <li>La persona asignada recibe un recordatorio el día antes de la fecha límite de una tarea, y otra vez mientras está atrasada (cada tres días), según lo que permitan tus ajustes de notificaciones</li>
          <li>Cuando se completa una tarea que creó otra persona, esa persona recibe un aviso (su ajuste <strong>Tarea completada</strong> decide cómo)</li>
        </ul>
        <DocScreenshot src="/docs/tasks-departures/tasks.webp" alt="Página de Tareas en la vista de tablero, con las tarjetas de cifras arriba, la barra de filtros y las columnas Por hacer, En curso y Hecho" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Tareas de operaciones a partir de un viaje</h3>
        <p className="text-gray-600 mb-3">
          En un itinerario, la tarjeta <strong>Tareas</strong> (<strong>Generar tareas</strong> / <strong>Actualizar tareas</strong>) o <strong>&#8943; &rarr; Generar tareas</strong> convierte los servicios del viaje en una tarea por cada tipo (Alojamiento, Vuelos, Transporte, Guías, Servicios de aeropuerto, Servicios de hotel, Comidas, Entradas, Otros servicios), cada una para el departamento que lo reserva:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Cada una vence un número fijo de días antes del viaje (dos semanas para hoteles y vuelos, una semana para transporte y guías, menos para el resto) y va a la persona que elijas para cada departamento. Cuando un departamento tiene un puesto que recibe sus tareas generadas, el cuadro de diálogo muestra el puesto y le deja la elección: quien lo ocupa, una persona o un agente de IA, recibe las tareas, salvo que elijas a otra persona.</li>
          <li>La tarea contiene una <strong>Lista de comprobación</strong>: día, fecha, ciudad, servicio y proveedor de cada línea, con una casilla para marcar y el número de confirmación del proveedor. Su estado sigue las casillas marcadas.</li>
          <li><strong>Actualizar tareas</strong> después de que cambie el viaje: se añaden las líneas nuevas, se conservan las casillas marcadas y los números de confirmación, y una línea que ha salido del viaje queda marcada como <em>«Ya no está en el itinerario: cancela esta reserva»</em> hasta que la marques como <strong>Cancelado</strong></li>
          <li>Los tipos que no tienen un departamento configurado se omiten, y se indica</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Pedir tarifas a proveedores</h3>
        <p className="text-gray-600 mb-3">
          Las tareas de <strong>Alojamiento</strong>, <strong>Transporte</strong> y <strong>Guías</strong> tienen <strong>Pedir tarifas</strong>,
          para escribir por correo o por WhatsApp a sus hoteles, cruceros, empresas de transporte y guías y pedirles precio y disponibilidad antes de
          reservar el viaje. Consulta{' '}
          <Link href={es('/docs/supplier-rates')} className="text-primary-600 hover:underline">Pedir tarifas a proveedores</Link>.
        </p>
      </section>

      {/* Departures */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Salidas: Lista</h2>
        <p className="text-gray-600 mb-3">
          Salidas de grupo programadas: un tour en una fecha al que se apuntan los viajeros. Abre <strong>Salidas</strong> en el menú lateral; muestra la vista <strong>Lista</strong> (el selector <strong>Lista</strong> / <strong>Capacidad</strong> de arriba la cambia). La lista se abre en <strong>Próximas</strong>; el filtro también ofrece Todas, Abierta, Pocas plazas, Completa, Garantizada y Cancelada, y <strong>Busca tours&hellip;</strong> encuentra un tour por su nombre o su código. Cada fila muestra el tour, su fecha y su duración, <strong>reservadas/máximo (quedan N)</strong> con una barra (amarilla desde el 80 %, roja cuando está completa), el precio por persona y su estado.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Estado</strong> &mdash; cámbialo desde la fila. A medida que entran reservas pasa por sí solo a <strong>Pocas plazas</strong> al 80 % y a <strong>Completa</strong> al 100 %, y a <strong>Garantizada</strong> cuando una salida garantizada alcanza su mínimo.</li>
          <li><strong>Duplicar</strong> &mdash; el mismo tour en otra fecha</li>
          <li><strong>Eliminar</strong> &mdash; solo mientras no tenga reservas pendientes ni confirmadas</li>
        </ul>
        <DocScreenshot src="/docs/tasks-departures/departures.webp" alt="Lista de salidas, con filas que muestran las insignias de estado, la ocupación (reservadas/máximo) con las plazas que quedan, las barras de ocupación y el precio por persona" />
        <p className="text-gray-600 mt-3">
          <strong>Nueva salida</strong> pide la <strong>Plantilla de tour</strong> (o, sin ella, un <strong>Nombre del tour</strong> y una <strong>Duración</strong>), la <strong>Fecha de inicio</strong>, el <strong>Máximo de personas</strong> y el <strong>Mínimo de personas</strong>, el <strong>Precio por persona</strong> y el <strong>Estado</strong>: <em>Borrador (no visible)</em> o <em>Abierta (acepta reservas)</em>. Una salida por tour y por fecha.
        </p>
        <DocScreenshot src="/docs/tasks-departures/new-departure-modal.webp" alt="Ventana Nueva salida, con los campos de plantilla, nombre, fecha de inicio, duración, máximo y mínimo de personas, precio por persona y estado" />
        <Tip>
          La IA de WhatsApp ofrece tours en grupo a partir de tus salidas que están en Abierta, Pocas plazas o Garantizada, tienen sitio para el grupo y empiezan después de la fecha límite de reserva.
        </Tip>
      </section>

      {/* Capacity */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Salidas: Capacidad</h2>
        <p className="text-gray-600 mb-3">
          La vista <strong>Capacidad</strong> de Salidas (solo administradores; antes, el Calendario de capacidad) es un calendario mensual de cuánto puedes asumir cada día, que lee la IA de WhatsApp. Los enlaces antiguos al Calendario de capacidad la abren. Tiene dos vistas propias: <strong>Capacidad general</strong> y <strong>Salidas de tours</strong>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Capacidad general</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Haz clic en una fecha (hoy o posterior). <strong>Estado rápido</strong> la pone en <strong>Disponible</strong>, <strong>Limitado</strong>, <strong>Casi lleno</strong> o <strong>Cerrado</strong>.</li>
          <li><strong>Editar capacidad</strong> fija su <strong>Máximo de grupos</strong>, los grupos <strong>Reservados fuera de Autoura</strong> (tus reservas de aquí se cuentan solas: cada reserva activa cuenta todos los días desde su inicio hasta su final), un <strong>Motivo</strong> para un día cerrado y <strong>Notas</strong></li>
          <li><strong>Ajustes por defecto</strong> &mdash; el límite de cualquier día que no tenga el suyo; <strong>Guardar</strong> lo conserva. En blanco significa sin límite.</li>
          <li>Una reserva que superaría el límite de un día, o que cae en un día Cerrado, se rechaza indicando los días, tanto desde un presupuesto como al confirmar un itinerario (el itinerario se confirma igualmente). Un responsable o un administrador puede usar <strong>Reservar de todos modos</strong>.</li>
          <li>Las fechas cambiadas quedan marcadas; <strong>Guardar N cambios</strong> las guarda todas. Si sales de la página antes de guardar, se pierden.</li>
        </ul>
        <DocScreenshot src="/docs/tasks-departures/capacity.webp" alt="Salidas, vista Capacidad: un mes con el estado de cada fecha (disponible, limitado, casi lleno o cerrado) y el límite por defecto de cada día" />
        <Tip>
          <strong>Qué hace con ello la IA de WhatsApp:</strong> en una fecha en <strong>Cerrado</strong> le dice al cliente que no operas, con tu motivo; cuando una fecha está llena (sus grupos han llegado al límite) dice que esas fechas están ocupadas y ofrece otras; en los demás casos dice que las fechas van bien. Para un viaje que empieza en menos de tres días no consulta el calendario y responde que hay poca antelación.
        </Tip>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Salidas de tours</h3>
        <p className="text-gray-600">
          Elige un tour o un itinerario en <strong>Selecciona un tour o un itinerario&hellip;</strong>. Para un tour, el calendario muestra sus salidas del mes, con los días que dura cada una; haz clic en una fecha para ver <strong>Salidas del &hellip;</strong> con las plazas reservadas y las que quedan. Para un itinerario, marca el inicio del viaje y cada uno de sus días.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/tasks-departures" language="es" />
    </div>
  )
}
