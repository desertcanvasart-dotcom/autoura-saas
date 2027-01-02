// Spanish copy of app/(public)/docs/copilot/page.tsx. English as of: 0dd1df9b8815
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/copilot', 'es')

export default function CopilotPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Copilot de IA</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Copilot de IA</h1>
      <p className="text-gray-600 mb-8">
        El Copilot de IA redacta borradores de respuesta a los mensajes de WhatsApp y de correo que llegan, para que tu equipo los revise y los envíe en lugar de escribirlos desde cero. Un borrador de Copilot nunca llega a un cliente hasta que alguien de tu equipo lo envía. (La respuesta a las <strong>visitas de un día en grupo</strong> es un interruptor aparte que responde solo; mira Ajustes de Copilot, más abajo.)
      </p>

      {/* Review Queue */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La cola de revisión</h2>
        <p className="text-gray-600 mb-3">
          Abre <strong>Copilot</strong> en el menú lateral (sección Comunicación). Las conversaciones que esperan respuesta aparecen a la izquierda: primero las que tienen más borradores por revisar, luego las más recientes. Cada una muestra:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Punto de urgencia</strong> &mdash; rojo si es urgente, ámbar si es alta, gris en los demás casos</li>
          <li><strong>Icono del canal</strong> &mdash; WhatsApp o correo</li>
          <li><strong>El cliente</strong> (o su número o dirección), el asunto, cuánto tiempo hace y un fragmento del mensaje</li>
          <li><strong>«N borradores por revisar»</strong> cuando hay borradores esperando</li>
        </ul>
        <p className="text-gray-600 mt-3">
          En la cabecera, elige tu <strong>Tono</strong> &mdash; profesional, cercano o formal &mdash; para los borradores que pidas; se guarda para ti. El botón de actualizar vuelve a cargar la cola. Cuando no hay nada esperando: <em>«No hay conversaciones por revisar.»</em>
        </p>
        <DocScreenshot src="/docs/copilot/review-queue.webp" alt="La página de Copilot: la cola de revisión a la izquierda, el panel de revisión a la derecha y el selector de Tono en la cabecera" />
      </section>

      {/* Reviewing a Draft */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Revisar un borrador</h2>
        <p className="text-gray-600 mb-3">
          Los borradores están en el idioma del cliente: el de su último presupuesto o el de su ficha de cliente (mira{' '}
          <Link href={es('/docs/customer-language')} className="text-primary-600 hover:underline">Idioma del cliente</Link>); si no, el idioma en el que escribió.
        </p>
        <p className="text-gray-600 mb-3">
          Haz clic en una conversación para abrirla a la derecha:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Mensaje del cliente</strong> &mdash; El último mensaje que hay que responder, con un enlace al cliente</li>
          <li><strong>Ficha de contexto</strong> (se puede plegar) &mdash; Los datos del cliente con una estrella VIP, contacto, nacionalidad e idioma, y sus <strong>Viajes recientes</strong>, <strong>Facturas</strong> y <strong>Pagos</strong></li>
          <li><strong>Borrador de respuesta de la IA</strong> &mdash; El borrador, que puedes editar, con una etiqueta de <strong>confianza alta</strong>, <strong>confianza media</strong> o <strong>confianza baja</strong></li>
          <li><strong>Un aviso rojo</strong> &mdash; <em>«La IA avisa de que esto debe atenderlo una persona»</em>, con el motivo, cuando el mensaje necesita a una persona antes de enviar nada: una queja, una exigencia de reembolso o de cancelación, una emergencia, una amenaza legal</li>
        </ul>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Las acciones</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Rechazar</strong> &mdash; Descarta el borrador</li>
          <li><strong>Volver a redactar</strong> &mdash; Abre una instrucción opcional («ofrece un 10 % de descuento»); haz clic en <strong>Redactar</strong> para tener un borrador nuevo</li>
          <li><strong>Aprobar</strong> &mdash; Guarda el borrador con tus cambios, sin enviarlo</li>
          <li><strong>Enviar</strong> (WhatsApp) &mdash; Envía al momento el texto del editor y marca la conversación como resuelta</li>
          <li><strong>Aprobar y abrir para enviar</strong> (correo) &mdash; Los borradores de correo se envían desde la pestaña <strong>Todas</strong> de la Bandeja de entrada, para que la respuesta quede en el hilo del correo: haz clic en <strong>Abrir la conversación</strong> y el cuadro de respuesta ya está relleno con el borrador aprobado y su asunto. Revísalo y envíalo.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Un borrador escrito por uno de tus propios <Link href={es('/docs/ai-agents')} className="text-primary-600 hover:underline">agentes de IA</Link> espera en la misma cola, con el título <strong>Borrador de respuesta del agente</strong> y la etiqueta <strong>Redactado por &lt;nombre del agente&gt;</strong>. Tiene las mismas acciones; un agente nunca envía una respuesta por sí mismo.
        </p>
        <p className="text-gray-600 mt-3">
          Una conversación sin borrador dice <em>«Esta conversación aún no tiene borrador de la IA.»</em> Los borradores se escriben por adelantado solo cuando <strong>Preparar borradores por adelantado</strong> está activado (Ajustes de Copilot); si no, pide uno con <strong>Sugerir respuesta</strong> en la Bandeja de entrada.
        </p>
        <ScreenshotPlaceholder caption="Review panel showing the customer message, expanded context card with client details, an editable AI draft with confidence badge, and the Reject / Regenerate / Approve / Send actions" />
      </section>

      {/* Inline */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Copilot en la Bandeja de entrada</h2>
        <p className="text-gray-600 mb-3">
          La Bandeja de entrada tiene un panel <strong>Copilot de IA</strong> encima del cuadro de mensaje, en las pestañas <strong>WhatsApp</strong>, <strong>Correo</strong> y <strong>Todas</strong>. En la pestaña Correo aparece cuando respondes:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Haz clic en <strong>Sugerir respuesta</strong> &mdash; Copilot escribe dos opciones, <strong>Opción 1</strong> y <strong>Opción 2</strong>, con su confianza y su razonamiento. Un borrador escrito por adelantado aparece al momento, marcado como <strong>listo</strong>.</li>
          <li>Si un borrador menciona un importe que no está en tus tarifas, una nota amarilla dice <strong>Compruébalo antes de enviar</strong> e indica cuál es. La nota desaparece cuando cambias o quitas el importe.</li>
          <li><strong>Usar</strong> pone una opción en el cuadro de mensaje para editarla y enviarla; la <strong>&times;</strong> la descarta</li>
          <li><strong>Volver a redactar</strong> pide otras; <strong>Descartar todo</strong> las borra</li>
        </ol>
      </section>

      {/* Knowledge */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Conocimientos de Copilot</h2>
        <p className="text-gray-600 mb-3">
          <strong>Conocimientos de Copilot</strong> (<strong>Ajustes &rsaquo; IA y contenidos</strong>, administradores y responsables) es la <strong>base de conocimiento de Copilot</strong>: los datos en los que Copilot se apoya al redactar.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Tipos</strong> &mdash; <strong>Pregunta frecuente</strong>, <strong>Política</strong>, <strong>Tour</strong> y <strong>Otro</strong>, con filtros que muestran cuántas hay de cada uno</li>
          <li><strong>Añadir entrada</strong> &mdash; Elige el tipo y un título; una pregunta frecuente tiene una pregunta y su respuesta</li>
          <li><strong>Activar</strong> / <strong>Desactivar</strong>, <strong>Editar</strong> o <strong>Eliminar</strong> cada entrada; una entrada desactivada no se usa</li>
          <li><strong>Importar en bloque</strong> &mdash; Pega un documento (20 caracteres como mínimo). <strong>Ordenado con IA</strong> lo divide en entradas con su tipo (hasta 40); <strong>Como una sola entrada</strong> lo deja entero, con el tipo y el título que elijas. Un texto largo se divide en fragmentos automáticamente. El resultado dice «Entradas importadas: X de Y».</li>
          <li><strong>Tu tono en Copilot</strong> &mdash; La misma elección de tono que en la página de Copilot</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Los conocimientos son <em>lo que</em> dice Copilot; tus <strong>Normas de redacción</strong> (<strong>Ajustes &rsaquo; IA y contenidos</strong>) son <em>cómo</em> lo dice. Las normas para <strong>Correos</strong>, <strong>WhatsApp</strong> o <strong>Todos</strong> se siguen en todos los borradores y en <strong>Pulir</strong> (<Link href={es('/docs/content-library')} className="text-primary-600 hover:underline">Normas de redacción</Link>).
        </p>
        <DocScreenshot src="/docs/copilot/knowledge.webp" alt="Página Conocimientos de Copilot con tu tono, los filtros Pregunta frecuente, Política, Tour y Otro, y las entradas" />
      </section>

      {/* Settings */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ajustes de Copilot</h2>
        <p className="text-gray-600 mb-3">
          <strong>Ajustes de Copilot</strong> está en <strong>Ajustes &rsaquo; IA y contenidos</strong>, para administradores. Tiene dos interruptores para toda la empresa:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Preparar borradores por adelantado</strong> (desactivado de entrada) &mdash; Copilot redacta una respuesta en cuanto llega un mensaje de WhatsApp o de correo, para que esté esperando en la cola de revisión. Los borradores escritos así usan el tono profesional. No se envía nada.</li>
          <li><strong>Responder solo a las solicitudes de visitas de un día en grupo</strong> (desactivado de entrada) &mdash; Cuando un cliente pide por WhatsApp o por correo unirse a una visita de un día en grupo, Copilot responde al momento, en su idioma, y lo envía al sitio web que indiques. Puedes escribir lo que debe decir. Responde una vez por conversación, no dice nada si tu equipo ha escrito en las dos últimas horas y avisa a tu equipo cada vez.</li>
        </ul>
        <ScreenshotPlaceholder caption="Copilot Settings: the Proactive draft pre-generation switch and the group day tour answer" />
      </section>

      {/* Analytics */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Analítica de Copilot</h2>
        <p className="text-gray-600 mb-3">
          La analítica de Copilot es la pestaña <strong>Copilot</strong> de <strong>Informes</strong> (arriba en el menú lateral), para administradores y responsables. Elige <strong>Últimos 7 d</strong>, <strong>Últimos 30 d</strong> (la opción de entrada), <strong>Últimos 90 d</strong> o <strong>Todo</strong>:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Borradores generados</strong>, <strong>Enviados a clientes</strong>, <strong>Descartados</strong> y <strong>Pendientes de revisar</strong></li>
          <li><strong>Tasa de aceptación</strong>, <strong>Tasa de edición</strong> (con qué frecuencia se cambió un borrador antes de enviarlo), <strong>Uso del conocimiento</strong> (con qué frecuencia se usó la base de conocimiento) y <strong>Preparados de antemano</strong></li>
          <li><strong>Volumen diario</strong>, y los desgloses <strong>Por canal</strong>, <strong>Por tono</strong> y <strong>Confianza</strong></li>
          <li><strong>Conocimiento más usado</strong> &mdash; Las entradas que Copilot usa más</li>
          <li><strong>Actividad por usuario</strong> &mdash; Los borradores que cada persona revisó y envió, y su tasa de aceptación</li>
        </ul>
        <ScreenshotPlaceholder caption="Reports, Copilot tab: the period buttons, the draft counts, the rates, the daily volume chart and the breakdowns" />
      </section>

      {/* Who */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quién puede usarlo</h2>
        <p className="text-gray-600">
          Copilot está abierto a administradores, responsables y miembros. Conocimientos de Copilot y la pestaña Informes &rsaquo; Copilot son para administradores y responsables; Ajustes de Copilot, para administradores.
        </p>
        <Tip>
          Mantén al día la base de conocimiento &mdash; tus políticas, precios y preguntas frecuentes &mdash; y los borradores de Copilot mejoran con ella. Desactiva una entrada en lugar de eliminarla mientras compruebas si sigue siendo cierta.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/copilot" language="es" />
    </div>
  )
}
