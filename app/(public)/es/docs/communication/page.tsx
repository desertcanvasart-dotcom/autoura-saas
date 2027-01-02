// Spanish copy of app/(public)/docs/communication/page.tsx. English as of: f75ab7f29fc2
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/communication', 'es')

export default function CommunicationPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Comunicación</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-6">Comunicación</h1>
      <p className="text-gray-600 mb-4">
        Todo lo que usas para hablar con los clientes está en la sección <strong>Comunicación</strong> del menú lateral, justo debajo de Panel e Informes. Contiene, por este orden:
      </p>
      <ul className="list-disc list-inside space-y-1 text-gray-700 mb-4">
        <li><strong>Bandeja de entrada</strong> &mdash; todos los canales en un solo lugar: WhatsApp, correo, chat del viaje y el chat de tu sitio web</li>
        <li><strong>Correo</strong> &mdash; tu Gmail conectado (la pestaña Correo de la Bandeja de entrada)</li>
        <li><strong>WhatsApp</strong> &mdash; la bandeja de WhatsApp (la pestaña WhatsApp de la Bandeja de entrada)</li>
        <li><strong>Solicitudes</strong> &mdash; todas las personas que han preguntado: los resúmenes del Conserje de IA y las consultas nuevas por correo, WhatsApp y sitio web (<Link href={es('/docs/concierge-leads')} className="text-primary-600 hover:underline">guía</Link>)</li>
        <li><strong>Copilot</strong> &mdash; respuestas redactadas por la IA (<Link href={es('/docs/copilot')} className="text-primary-600 hover:underline">guía</Link>)</li>
        <li><strong>Plantillas de mensajes</strong> (<Link href={es('/docs/message-templates')} className="text-primary-600 hover:underline">guía</Link>)</li>
      </ul>
      <p className="text-gray-600 mb-4">
        La configuración que hay detrás está en <strong>Ajustes</strong>: <strong>Correo y firma</strong> (tu conexión de Gmail y tus firmas, en Cuenta), <strong>WhatsApp</strong> (en Mensajería e integraciones, administradores), y la Biblioteca de contenidos, las Normas de redacción, las Instrucciones de IA y los Conocimientos de Copilot (en IA y contenidos, administradores y responsables &mdash; <Link href={es('/docs/content-library')} className="text-primary-600 hover:underline">guía</Link>).
      </p>
      <p className="text-gray-600 mb-8">
        Los usuarios de solo lectura no ven la sección Comunicación.
      </p>

      {/* Inbox tabs */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La Bandeja de entrada y sus pestañas de canal</h2>
        <p className="text-gray-600 mb-4">
          La <strong>Bandeja de entrada</strong> es una sola página con una pestaña por canal: <strong>Todas</strong>, <strong>Correo</strong> y <strong>WhatsApp</strong>. Los enlaces <strong>Bandeja de entrada</strong>, <strong>Correo</strong> y <strong>WhatsApp</strong> del menú lateral abren cada uno su pestaña, y los enlaces Correo y WhatsApp llevan un indicador con lo que hay nuevo. Cada pestaña tiene su propia dirección, así que un favorito o el enlace de una notificación abre la correcta; los enlaces antiguos a Conversaciones o a la bandeja de WhatsApp van a las pestañas Todas y WhatsApp.
        </p>
      </section>

      {/* Conversations */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Todos los canales</h2>
        <p className="text-gray-600 mb-4">
          La pestaña <strong>Todas</strong> de la Bandeja de entrada (antes Conversaciones) reúne en una sola lista tus chats de WhatsApp, tus hilos de correo, el <strong>chat del viaje</strong> (los mensajes que los viajeros envían desde la página compartida de su viaje) y el chat de tu sitio web, para que veas todo lo hablado con un cliente sea cual sea el canal.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Filtra</strong> por canal (Todos los canales, Solo WhatsApp, Solo correo, Solo chat del viaje, Solo chat del sitio web) y por estado (Activas, Archivadas, Todas), o <strong>busca</strong> conversaciones</li>
          <li><strong>Destaca</strong> las que quieras retomar; las conversaciones sin leer llevan un indicador. El correo leído, destacado y eliminado sigue a Gmail en los dos sentidos, y al abrir una conversación su correo queda marcado como leído en el buzón compartido para todos</li>
          <li><strong>Sincronizar correos</strong> trae el correo más reciente de tu Gmail conectado</li>
          <li><strong>Responde</strong> desde el cuadro de redacción de abajo: en WhatsApp, texto con saltos de línea y <strong>Pulir</strong> (más abajo), y los archivos se envían desde la pestaña WhatsApp; en el correo, un editor de texto con formato, con tus firmas y archivos adjuntos, y <strong>Vista previa</strong> para ver el correo antes de que salga. Los dos ofrecen la respuesta sugerida por Copilot.</li>
          <li><strong>Chat del sitio web</strong> &mdash; cuando un visitante del conserje de IA de tu sitio web deja un correo o un número de teléfono, el chat se abre aquí. Tu respuesta aparece en el sitio web, y la IA se detiene hasta que le devuelvas el chat. Consulta <Link href={es('/docs/chat-to-booking')} className="text-primary-600 hover:underline">Del chat a la reserva</Link></li>
          <li><strong>La solicitud de viaje</strong> &mdash; encima de los mensajes: su etapa, su presupuesto, su reserva y quién la lleva, con <strong>Preparar presupuesto</strong> y <strong>Dijo que sí</strong></li>
          <li><strong>Ver cliente</strong> abre la ficha del cliente vinculado</li>
        </ul>
        <Tip>
          Para que Crear presupuesto lea una conversación entera, ábrela en la pestaña <strong>WhatsApp</strong> o <strong>Correo</strong>.
        </Tip>
      </section>

      {/* WhatsApp Inbox */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">WhatsApp</h2>
        <p className="text-gray-600 mb-4">
          La pestaña <strong>WhatsApp</strong> de la Bandeja de entrada. Cuando un cliente escribe al número de WhatsApp de tu empresa, la conversación aparece aquí automáticamente y el equipo recibe el aviso.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Usar la pestaña WhatsApp</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Haz clic en <strong>WhatsApp</strong> en el menú lateral (en Comunicación), o en la pestaña <strong>WhatsApp</strong> de la Bandeja de entrada</li>
          <li>El panel de la izquierda muestra las conversaciones con el último mensaje, su hora, el número de mensajes sin leer y a quién está asignada. Usa la <strong>búsqueda</strong> para encontrar una, o las pestañas <strong>Todas</strong>, <strong>Mías</strong> (asignadas a ti) y <strong>Sin asignar</strong> para filtrar.</li>
          <li>Haz clic en una conversación para abrir el chat a la derecha; queda marcada como leída</li>
          <li>Escribe tu respuesta en el cuadro de mensaje y envíala. Debajo del texto están sus herramientas: adjuntar un archivo, <strong>Sugerir respuesta</strong>, <strong>Pulir</strong> y <strong>Traducir</strong>. Cada mensaje que envías muestra si se ha enviado, entregado, leído o si ha fallado.</li>
        </ol>
        <p className="text-gray-600 mt-3">La lista se actualiza sola cada 15 segundos; el botón de actualizar lo hace al momento.</p>
        <p className="text-gray-600 mt-3">Algunas personas usan un nombre de usuario de WhatsApp y no comparten su número de teléfono. Su chat muestra su nombre y <strong>No ha compartido su número de teléfono</strong>, y tú respondes como siempre. Si un mensaje posterior trae el número, se añade al mismo chat y al mismo cliente.</p>
        <DocScreenshot src="/docs/communication/whatsapp-inbox.webp" alt="Bandeja de entrada, pestaña WhatsApp: las conversaciones a la izquierda y un chat abierto con su solicitud, una respuesta lista para usar y un cuadro de mensaje con sus herramientas" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Dentro de una conversación</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Traducción con IA en los dos sentidos</strong> &mdash; Haz clic en <strong>Traducir</strong> debajo del cuadro de mensaje (pone <strong>Traducción activada</strong> mientras está en uso), y elige el idioma del cliente en <strong>Enviar en:</strong> y el tuyo en <strong>Leer en:</strong>. Los mensajes que llegan se traducen para ti, con el original debajo, y cada uno se puede cambiar con <strong>Traducir</strong> / <strong>Ver el original</strong>. Mientras escribes, la vista <strong>Se enviará:</strong> muestra el texto traducido que va a salir.</li>
          <li><strong>Asignación</strong> &mdash; El nombre de arriba a la derecha es la persona a la que pertenece el chat. Haz clic en él para elegir <strong>Me encargo yo</strong>, <strong>Asignar a</strong> un miembro del equipo, o <strong>Nadie</strong>. <strong>Gestionar el equipo de ventas</strong> (encima de la lista) añade a los miembros del equipo que atienden las conversaciones de WhatsApp y los marca como Disponible o Ausente.</li>
          <li><strong>Quién ha respondido</strong> &mdash; Tus mensajes muestran el nombre de la persona que los envió, tomado de su acceso. La primera persona que responde a un chat que no es de nadie pasa a llevarlo automáticamente; un chat que ya tiene a alguien lo conserva. Para esto, tu acceso tiene que estar vinculado a ti en la lista del equipo. Si no lo está, una nota amarilla encima de los chats lo dice: los propietarios, administradores y responsables eligen ahí quiénes son y hacen clic en <strong>Soy yo</strong>; los demás piden a un propietario o a un administrador que ponga su correo de acceso en su ficha del Directorio del personal.</li>
          <li><strong>Copilot de IA</strong> &mdash; Un borrador ya preparado para el último mensaje aparece encima del cuadro de mensaje; si no lo hay, haz clic en <strong>Sugerir respuesta</strong>. <strong>Usar</strong> lo pone en el cuadro para que lo edites y lo envíes, o puedes descartarlo.</li>
          <li><strong>El cliente</strong> &mdash; haz clic en el nombre del cliente para abrir su ficha. Cuando aún no es cliente, <strong>Añadir como cliente</strong> empieza un cliente nuevo con el número de teléfono ya puesto</li>
          <li><strong>Presupuestar</strong> &mdash; La línea de encima de los mensajes muestra la solicitud, con <strong>Datos</strong> y <strong>Preparar presupuesto</strong>, que abre Crear presupuesto con los datos del viaje que has confirmado. Si en tu empresa los chats no se leen para sacar los datos del viaje, el botón es <strong>Presupuestar este chat</strong> y lee el chat entero (más abajo)</li>
          <li><strong>El menú &#8942;</strong> &mdash; lo que necesitas de vez en cuando: <strong>Poner precio a partir de este chat</strong>, <strong>Primero el plan</strong>, <strong>Historial</strong>, <strong>Bloquear número</strong> y <strong>Eliminar chat</strong></li>
          <li><strong>Mensajes anteriores</strong> &mdash; Un chat se abre con sus 50 últimos mensajes. <strong>Mostrar mensajes anteriores</strong>, arriba, carga 50 más cada vez, hasta que pone <strong>Inicio de la conversación</strong></li>
          <li><strong>Historial</strong> &mdash; En el menú &#8942;: muestra lo que ha pasado en la conversación</li>
          <li><strong>Conversación nueva</strong> &mdash; El <strong>+</strong> verde abre <strong>Nueva conversación</strong>: escribe el número de teléfono y haz clic en <strong>Empezar chat</strong></li>
          <li><strong>Eliminar chat</strong> &mdash; En el menú &#8942;: oculta la conversación de la bandeja. Si el cliente vuelve a escribir, reaparece.</li>
          <li><strong>Bloquear número</strong> &mdash; (propietarios, administradores y responsables) En el menú &#8942;: bloquea el número, después de que lo confirmes. Desde entonces, un mensaje de ese número a tu empresa se ignora. No se guarda nada y no suena ningún aviso. No se crea ninguna solicitud y la IA no responde. La cabecera muestra una etiqueta roja <strong>Bloqueado</strong>, y <strong>Desbloquear número</strong>, en el mismo menú, lo deshace. La conversación que ya tienes se queda como está. La lista de bloqueados de tu empresa está en Ajustes &rsaquo; WhatsApp &rsaquo; <strong>Números bloqueados</strong>. El WhatsApp de quien escribe sigue mostrando el mensaje como entregado, porque Autoura lo ignora en lugar de rechazarlo.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Escribir un mensaje</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Los saltos de línea se conservan</strong> &mdash; <strong>Intro</strong> envía y <strong>Mayús+Intro</strong> empieza una línea nueva, como en WhatsApp Web. El texto pegado conserva su forma, y <code>*bold*</code> se ve en negrita en el móvil del cliente.</li>
          <li><strong>Mensajes largos</strong> &mdash; un mensaje más largo de lo que permite WhatsApp sale como varios mensajes, cortado en un párrafo, una línea o una frase.</li>
          <li><strong>Pulir</strong> &mdash; escribe tu respuesta a tu manera, en cualquier idioma o mezclando varios, como notas rápidas. Después elige un estilo (<strong>Profesional y cercano</strong>, <strong>Breve</strong>, <strong>Detallado</strong> o <strong>Formal</strong>) y haz clic en <strong>Pulir</strong>. El cuadro se llena con un mensaje listo para enviar en el idioma del último mensaje del cliente. No se envía nada hasta que pulsas Enviar. <strong>Deshacer</strong> recupera tus notas, y si vuelves a pulir con otro estilo se parte de tus notas. Pulir no añade ningún precio, fecha, hora ni número de personas que no esté en tus notas o en el chat. Si aun así aparece alguno, se marca para que lo compruebes. Pulir está en las pestañas WhatsApp, Correo y Todas.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Cuándo puedes escribir</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>24 horas</strong> &mdash; WhatsApp solo entrega un mensaje escrito a mano dentro de las 24 horas siguientes al último mensaje de la persona. El chat lo avisa cuando quedan menos de 4 horas. Después solo sale una plantilla aprobada por WhatsApp: aparece <strong>Enviar seguimiento</strong> encima del cuadro de mensaje, y un presupuesto, una confirmación de reserva o un mensaje a un guía o a un proveedor sale como tu plantilla aprobada para eso, si la tienes. Si no la tienes, no se envía nada, y Autoura dice por qué. Si tu empresa ha cambiado de número de WhatsApp, las 24 horas solo cuentan desde los mensajes escritos al número desde el que envías ahora.</li>
          <li><strong>Tus plantillas</strong> &mdash; Ajustes &rsaquo; Mensajería e integraciones &rsaquo; WhatsApp las guarda por finalidad (seguimiento, presupuesto listo, reserva confirmada, solicitud a proveedor) y por idioma, con el veredicto de WhatsApp sobre cada una. Se usa el idioma del cliente cuando la tienes en él; si no, el inglés.</li>
          <li><strong>STOP</strong> &mdash; cuando alguien escribe solo STOP, o lo mismo en su idioma, recibe un mensaje que dice que ya está hecho, y tu equipo recibe el aviso. No se le puede enviar nada más por WhatsApp hasta que vuelva a escribirte, y el chat lo dice. También deja de recibir ofertas y seguimientos por correo. Los mensajes sobre un viaje que ha reservado siguen saliendo por correo.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Notas de voz, fotos y archivos</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Lo que envían los clientes se ve en el chat</strong> &mdash; una nota de voz se reproduce ahí mismo, una foto o un vídeo se muestran (haz clic en una foto para abrirla a tamaño completo), y cualquier otro archivo, como un PDF, muestra su nombre con un enlace <strong>Abrir</strong>. Cada foto, vídeo y documento tiene también un enlace <strong>Descargar</strong>, que lo guarda con su propio nombre de archivo. Autoura guarda su propia copia de cada archivo que envía un cliente. Todos los archivos se abren a través de Autoura, que antes comprueba que puedes ver la conversación.</li>
          <li><strong>Enviar un archivo</strong> &mdash; el clip del cuadro de mensaje de la pestaña WhatsApp adjunta una foto (JPG, PNG, hasta 5 MB), un vídeo (MP4), o un archivo PDF, Word, Excel, PowerPoint, de texto o CSV (hasta 16 MB). Lo que hayas escrito va con él como pie.</li>
          <li><strong>Las notas de voz se convierten en texto</strong> &mdash; la nota de voz de un cliente se transcribe automáticamente unos segundos después de llegar, en árabe, inglés y la mayoría de los demás idiomas, y el texto aparece debajo del reproductor. Con la traducción activada, la transcripción se traduce como un mensaje escrito. Copilot y el resumen de la conversación también la leen, así que una pregunta hecha solo por voz recibe igualmente un borrador de respuesta. Las notas de voz anteriores a la transcripción tienen un botón <strong>Transcribir</strong>; si falla, <strong>Reintentar</strong>.</li>
          <li><strong>Enviar una nota de voz</strong> &mdash; cuando el cuadro de mensaje está vacío, el botón verde es un <strong>micrófono</strong>. Haz clic en él (la primera vez, el navegador pide permiso para usar tu micrófono), habla y pulsa el cuadrado para parar &mdash; hasta 5 minutos. Escúchala, y después pulsa <strong>Enviar</strong> o tírala con la papelera. Llega como un mensaje de voz normal de WhatsApp. La grabación funciona en Chrome, Edge, Firefox y Safari&nbsp;18.4 o posterior.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Tu número de WhatsApp</h3>
        <p className="text-gray-600 mb-3">
          <strong>Ajustes &rsaquo; Mensajería e integraciones &rsaquo; WhatsApp</strong> (administradores) muestra el número que ven tus clientes en <strong>Tu número de WhatsApp</strong>:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Tu propio número</strong> &mdash; Todos los mensajes que recibe llegan a tu empresa, incluso los de alguien que nunca había escrito: se añade a tus clientes como <strong>Cliente potencial</strong> nuevo, y todo lo que envías sale desde tu número. El equipo de Autoura te ayuda a conectarlo. Si la página muestra <strong>Conectar WhatsApp</strong>, puede hacerlo un administrador: ten a mano un acceso de Facebook, la razón social y el sitio web de tu empresa, un número que ahora no esté en WhatsApp y una tarjeta de pago. Meta te cobra directamente los mensajes por los que cobra.</li>
          <li><strong>El número compartido de la plataforma</strong> &mdash; Las respuestas de tus clientes actuales te llegan, pero quien escribe a ese número por primera vez no se puede asociar a tu empresa. Pide tu propio número al equipo de Autoura.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          La misma página tiene <strong>Probar la conexión</strong>, que envía un mensaje de prueba desde tu número a un teléfono que te haya escrito en las últimas 24 horas, y <strong>Mensajes enviados</strong>, un recuento de lo que tu empresa ha enviado cada mes, por tipo.
        </p>
        <p className="text-gray-600 mt-3">
          <strong>Plantillas de WhatsApp</strong>, en la misma página, muestra las plantillas de mensaje de tu cuenta de WhatsApp con el veredicto de WhatsApp sobre cada una: aprobada, en espera o rechazada, con el motivo. Los propietarios y los administradores pueden hacer clic en <strong>Plantilla nueva</strong>: ponle un nombre, un idioma y un tipo (servicio o marketing), escribe el mensaje con huecos como {'{{1}}'} y {'{{2}}'}, da un ejemplo para cada hueco y haz clic en <strong>Enviar a WhatsApp para su aprobación</strong>. El formulario comprueba las reglas de WhatsApp antes de enviar. Para esto hace falta tu propio número conectado a través de Meta; la tarjeta te avisa si el tuyo no lo está. Di para qué sirve la plantilla y qué va en cada hueco, y Autoura la usará en cuanto WhatsApp la apruebe.
        </p>
        <Tip>
          Las facturas, los presupuestos, los recibos y los recordatorios se envían por WhatsApp desde sus propias páginas (una factura, desde su página de detalle), no desde la bandeja.
        </Tip>
      </section>

      {/* A conversation into the Quote Builder */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Poner precio a una conversación entera</h2>
        <p className="text-gray-600 mb-4">
          La solicitud de un cliente puede ir a <strong>Crear presupuesto</strong> (la tabla de precios), que la lee, organiza el viaje día a día y pone precio a cada día con tus tarifas. O puede convertirse antes en un <Link href={es('/docs/itinerary-creation')} className="text-primary-600 hover:underline">plan de viaje</Link>: los días sin precio, para que el cliente los acepte antes de que les pongas precio.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Cómo se usa</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>En una conversación de WhatsApp, abre el menú <strong>&#8942;</strong> y elige <strong>Poner precio a partir de este chat</strong>. En la pestaña Correo de la Bandeja de entrada, haz clic en el icono morado de destellos del correo y después en <strong>Poner precio ya</strong>. <strong>Primero el plan</strong>, en los mismos sitios, hace un plan de viaje.</li>
          <li>Se abre Crear presupuesto y lee la solicitud: los días y sus ciudades, el número de viajeros, la fecha de inicio, la nacionalidad, el nombre del tour y el nombre del cliente ya vienen rellenados</li>
          <li>Desde un correo, también se rellena la dirección del cliente, incluso cuando el correo ha salido de ti: un formulario del sitio web enviado desde tu propia dirección, o una solicitud que un compañero ha reenviado a otro de tus buzones. Las direcciones de tu empresa no se usan nunca. Si el correo no nombra a ningún cliente, la casilla se queda vacía para que la rellenes tú.</li>
          <li>Revisa cada día, ajusta los servicios, la categoría y el margen, y haz clic en <strong>Guardar</strong></li>
        </ol>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">El cliente en tu CRM</h3>
        <p className="text-gray-600 mb-4">
          Al guardar, el itinerario y el presupuesto quedan en un cliente del CRM. Si la conversación ya está vinculada a un cliente, se usa ese cliente (en la tabla se ve una etiqueta verde <strong>Cliente del CRM</strong>). Si no, la tabla busca un cliente con el mismo correo y, después, con el mismo teléfono. Si no hay ninguno, se crea un <strong>Cliente potencial</strong> nuevo con el nombre y el correo o el teléfono &mdash; y un chat de WhatsApp que aún no tenía cliente queda vinculado a él. Los presupuestos B2B nunca crean un cliente potencial.
        </p>
        <Tip>
          Si cambias el correo o el teléfono en la tabla, se guarda en quien tenga esos datos nuevos; si corriges cómo está escrito el nombre, se mantiene el mismo cliente. La dirección de tu propia oficina nunca se guarda como correo del cliente.
        </Tip>
      </section>

      {/* Email Inbox */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Correo</h2>
        <p className="text-gray-600 mb-4">
          La pestaña <strong>Correo</strong> de la Bandeja de entrada (el enlace <strong>Correo</strong> del menú lateral) es el Gmail de tu empresa, dentro de Autoura.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Conectar Gmail</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Ve a <strong>Ajustes &rsaquo; Cuenta &rsaquo; Correo y firma</strong>, o haz clic en <strong>Conecta tu Gmail</strong> en una pestaña Correo vacía</li>
          <li>En la pestaña <strong>Conexión</strong>, haz clic en <strong>Conectar Gmail</strong></li>
          <li>Inicia sesión con tu cuenta de Google y concede todos los permisos que se piden</li>
        </ol>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Usar la pestaña Correo</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Quién ha respondido</strong> &mdash; cuando el equipo comparte un buzón, una conversación abierta muestra el nombre de la persona que envió cada respuesta, y <strong>Lo lleva</strong> nombra a la primera persona que la respondió. Una respuesta escrita en el propio Gmail, fuera de Autoura, no tiene nombre: solo Autoura sabe quién ha iniciado sesión.</li>
          <li><strong>Carpetas</strong> &mdash; Bandeja de entrada, Enviados y Borradores, además de tus propias carpetas (tus etiquetas de Gmail). <strong>Nueva carpeta</strong> crea una; <strong>Mover a una carpeta</strong> archiva un correo en ella.</li>
          <li><strong>Filtros</strong> &mdash; <strong>De trabajo</strong> (el predeterminado: deja fuera Promociones, Social y Foros de Gmail y los remitentes automáticos, como las direcciones no-reply &mdash; el correo de tus clientes, colaboradores y proveedores se muestra siempre), <strong>Todo</strong>, <strong>Sin leer</strong> y <strong>Destacados</strong>; o <strong>Buscar correos</strong></li>
          <li><strong>Acciones</strong> &mdash; Archivar, Eliminar (mueve el correo a la papelera de Gmail), marcar como leído o no leído, y destacar. Siguen a Gmail en los dos sentidos: lo que haces en Gmail se ve aquí en la siguiente sincronización. El correo eliminado se oculta, no se borra.</li>
          <li><strong>Redactar</strong>, <strong>Responder</strong> y <strong>Reenviar</strong> en un editor de texto con formato (formato, enlaces, imágenes). El correo al que respondes o que reenvías se mantiene aparte, debajo del cuadro, y se envía tal como era: <strong>Editar</strong> lo pasa al editor, <strong>Quitar</strong> envía sin él. Un correo reenviado muestra su texto completo, y las imágenes que hay dentro de un correo se muestran.</li>
          <li><strong>Vista previa</strong> &mdash; muestra el correo exactamente como va a llegar; <strong>Enviar</strong> lo envía, <strong>Volver</strong> regresa al editor</li>
          <li><strong>Copilot de IA</strong> &mdash; cuando respondes, <strong>Sugerir respuesta</strong> escribe un borrador; <strong>Usar</strong> lo pone en el correo para que lo edites y lo envíes</li>
          <li><strong>Pulir</strong> &mdash; reescribe lo que has tecleado como un correo terminado, en el idioma del último correo del cliente. Tu firma y el correo citado se quedan como están.</li>
          <li><strong>Traducir</strong> &mdash; muestra un correo recibido en el idioma que elijas</li>
          <li><strong>Enlaces</strong> &mdash; las direcciones web, las direcciones de correo y los números de teléfono internacionales de un correo se pueden pulsar, aquí, en su traducción y en la pestaña Todas</li>
          <li><strong>Plantillas</strong> &mdash; Inserta una plantilla de mensaje mientras redactas; sus marcadores se rellenan con los datos del cliente, del colaborador o del itinerario</li>
          <li><strong>Firmas</strong> &mdash; Tu firma predeterminada se añade automáticamente; elige otra en el menú Firmas</li>
          <li><strong>Archivos adjuntos</strong> &mdash; Descarga lo que ha enviado un cliente; en la pestaña Todas, los PDF, las imágenes y los archivos de texto también se abren en el navegador</li>
          <li><strong>Vincular a un cliente</strong> &mdash; Asocia el correo a la ficha de un cliente</li>
        </ul>
        <DocScreenshot src="/docs/communication/email-inbox.webp" alt="Bandeja de entrada, pestaña Correo, con la lista de mensajes y el remitente, el asunto y el comienzo de cada correo" />
      </section>

      {/* Copilot */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Copilot (respuestas redactadas por la IA)</h2>
        <p className="text-gray-600 mb-3">
          Copilot redacta respuestas a los mensajes que llegan; tú revisas cada una antes de que salga. Sus páginas:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Copilot</strong> (Comunicación) &mdash; La cola de revisión: <strong>Aprobar</strong> y <strong>Enviar</strong> un borrador de WhatsApp (un borrador de correo es <strong>Aprobar y abrir para enviar</strong>: se abre en la pestaña Todas de la Bandeja de entrada, ya rellenado, para que lo envíes tú), <strong>Volver a redactar</strong> o <strong>Rechazar</strong>. Elige el tono: profesional, cercano o formal.</li>
          <li><strong>Conocimientos de Copilot</strong> (Ajustes &rsaquo; IA y contenidos) &mdash; Las preguntas frecuentes, las políticas y los datos de los tours en los que se apoya Copilot</li>
          <li><strong>Ajustes de Copilot</strong> (Ajustes &rsaquo; IA y contenidos, administradores) &mdash; Incluye redactar las respuestas por adelantado, a medida que llegan los mensajes</li>
          <li>Pestaña <strong>Informes &rsaquo; Copilot</strong> (administradores y responsables) &mdash; Cuántos borradores hay y cuántos se aceptan</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Los borradores de Copilot nunca se envían solos. Un único interruptor, apagado hasta que un administrador lo enciende, responde sin revisión: <strong>Responder solo a las solicitudes de visitas de un día en grupo</strong>. Consulta la <Link href={es('/docs/copilot')} className="text-primary-600 hover:underline">guía de Copilot de IA</Link>.
        </p>
      </section>

      {/* Signatures */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ajustes de correo y firma</h2>
        <p className="text-gray-600">
          <strong>Ajustes &rsaquo; Cuenta &rsaquo; Correo y firma</strong> es una sola página con tres pestañas: <strong>Conexión</strong> (conectar o desconectar tu Gmail), <strong>Firmas</strong> (tus firmas personales) y <strong>Plantillas</strong> (tus plantillas de correo). La firma marcada como predeterminada se añade automáticamente cuando redactas o respondes en la pestaña Correo o Todas de la Bandeja de entrada.
        </p>
      </section>

      {/* Concierge */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Solicitudes</h2>
        <p className="text-gray-600">
          <strong>Solicitudes</strong>, en la sección Comunicación, es una sola lista de todas las personas que han preguntado: los resúmenes de planificación del <strong>Conserje de IA</strong> de tu sitio web, y las personas nuevas que han escrito por correo, por WhatsApp o desde el formulario de tu sitio web. Filtra por origen y por etapa &mdash; <strong>Cliente potencial</strong> o <strong>Cliente</strong> (alguien que ha reservado). Lleva los resúmenes del conserje por Por revisar, En curso y Respondida, y conviértelos en un itinerario con <strong>Crear itinerario</strong>. Consulta la <Link href={es('/docs/concierge-leads')} className="text-primary-600 hover:underline">guía de Solicitudes</Link>.
        </p>
      </section>

      {/* Support */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">¿Necesitas ayuda?</h2>
        <p className="text-gray-600">
          Usa el botón flotante del <strong>chat de ayuda</strong> (abajo a la derecha en todas las páginas) para escribir al equipo de soporte de Autoura &mdash; respondemos en el chat y por correo.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/communication" language="es" />
    </div>
  )
}
