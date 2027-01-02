// Spanish copy of app/(public)/docs/message-templates/page.tsx. English as of: 13cbb97ffe3f
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/message-templates', 'es')

export default function MessageTemplatesPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Plantillas de mensajes</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Plantillas de mensajes</h1>
      <p className="text-gray-600 mb-8">
        Crea, gestiona y envía mensajes ya preparados a clientes, colaboradores, proveedores y miembros del equipo por correo, WhatsApp o SMS. Las plantillas ahorran tiempo: reutilizas los mensajes habituales con marcadores que se rellenan con datos reales.
      </p>

      {/* Viewing Templates */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ver las plantillas</h2>
        <p className="text-gray-600 mb-3">
          Ve a <strong>Plantillas de mensajes</strong> en el menú lateral (sección Comunicación); la misma página está también en <strong>Ajustes &rsaquo; Mensajería e integraciones &rsaquo; Plantillas de mensajes</strong>. Cada tarjeta muestra el nombre de la plantilla, su categoría y subcategoría, un icono del canal, la bandera de su idioma, el comienzo del mensaje y una etiqueta <strong>v2</strong>, <strong>v3</strong>&hellip; cuando se ha editado.
        </p>
        <ul className="list-disc list-inside space-y-1 text-gray-700 mb-3">
          <li><strong>Busca plantillas...</strong> encuentra plantillas por nombre, descripción o contenido</li>
          <li>Filtra por categoría: <strong>Todas las plantillas</strong>, <strong>Cliente</strong>, <strong>Proveedor</strong>, <strong>Colaborador B2B</strong>, <strong>Interna</strong></li>
          <li>Filtra por canal: <strong>Todos los canales</strong>, <strong>Correo</strong>, <strong>WhatsApp</strong>, <strong>SMS</strong>, <strong>Ambos</strong> (una plantilla para todos los canales aparece en cada uno)</li>
        </ul>
        <DocScreenshot src="/docs/message-templates/templates-list.webp" alt="Lista de plantillas de mensajes con el buscador, los filtros de categoría y de canal, y las tarjetas de plantilla con su botón Enviar" />
      </section>

      {/* Starter */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Plantillas iniciales</h2>
        <p className="text-gray-600">
          <strong>Añadir plantillas iniciales</strong> (en la cabecera, y en una página vacía) añade 37 plantillas en inglés ya preparadas &mdash; presupuestos, confirmaciones, recordatorios de pago, reservas de hotel y de transporte, ofertas para colaboradores, traspasos entre el equipo &mdash; para correo y WhatsApp, ya escritas con los marcadores de más abajo. Se salta las que ya tienes, así que puedes hacer clic otra vez sin problema. Edítalas con tus propias palabras.
        </p>
      </section>

      {/* Creating a Template */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Crear una plantilla</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Haz clic en <strong>Nueva plantilla</strong></li>
          <li>Escribe un <strong>Nombre</strong> (por ejemplo, «Confirmación de reserva») y, si quieres, una <strong>Descripción</strong></li>
          <li>Elige la <strong>Categoría</strong>:
            <ul className="list-disc list-inside ml-6 mt-2 space-y-1 text-gray-600">
              <li><strong>Cliente (viajeros B2C)</strong> &mdash; Para mensajes a clientes</li>
              <li><strong>Proveedor (hoteles, cruceros, guías)</strong> &mdash; Para hoteles, cruceros, transporte y guías</li>
              <li><strong>Colaborador B2B (turoperadores)</strong> &mdash; Para las agencias a través de las que vendes</li>
              <li><strong>Interna (equipo)</strong> &mdash; Para la comunicación del equipo</li>
            </ul>
          </li>
          <li>Si quieres, indica una <strong>Subcategoría</strong>. En las plantillas de proveedor decide a qué lista envías: <code className="bg-gray-100 px-1 py-0.5 rounded text-xs">cruise_hold</code> o <code className="bg-gray-100 px-1 py-0.5 rounded text-xs">cruise_voucher</code> &rarr; cruceros por el Nilo; <code className="bg-gray-100 px-1 py-0.5 rounded text-xs">transport_booking</code> o <code className="bg-gray-100 px-1 py-0.5 rounded text-xs">transport_voucher</code> &rarr; transporte; <code className="bg-gray-100 px-1 py-0.5 rounded text-xs">guide_booking</code> o <code className="bg-gray-100 px-1 py-0.5 rounded text-xs">guide_voucher</code> &rarr; guías; cualquier otra cosa &rarr; hoteles. Escríbela exactamente así.</li>
          <li>Elige el <strong>Canal</strong>:
            <ul className="list-disc list-inside ml-6 mt-2 space-y-1 text-gray-600">
              <li><strong>Correo</strong> &mdash; Lleva asunto y cuerpo</li>
              <li><strong>WhatsApp</strong> &mdash; Solo el texto del cuerpo</li>
              <li><strong>SMS</strong> &mdash; Solo el texto del cuerpo</li>
              <li><strong>Todos los canales</strong> &mdash; Eliges el canal al enviar</li>
            </ul>
          </li>
          <li>Elige el <strong>Idioma</strong></li>
          <li>Escribe el <strong>Asunto (correo)</strong> en las plantillas de correo, y el <strong>Cuerpo</strong>. Los botones de <strong>Marcadores rápidos</strong> añaden un marcador al final del cuerpo; la <strong>Vista previa</strong> resalta todos los marcadores que has usado.</li>
          <li>Haz clic en <strong>Crear plantilla</strong> (<strong>Guardar cambios</strong> cuando editas)</li>
        </ol>
        <ScreenshotPlaceholder caption="Template creation form with name, category, subcategory, channel, language, body, and live preview" />
      </section>

      {/* Placeholders */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Marcadores</h2>
        <p className="text-gray-600 mb-4">
          Un marcador es una palabra entre llaves dobles, como <code className="bg-gray-100 px-1.5 py-0.5 rounded text-sm">{'{{client_first_name}}'}</code>. Al enviar, se sustituye por datos reales &mdash; exactamente como está escrito, así que la ortografía y las mayúsculas importan.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Marcadores que se rellenan solos</h3>
        <p className="text-gray-600 mb-3">
          Cuáles se rellenan depende de la categoría de la plantilla y del destinatario que elijas. Las plantillas de cliente toman además los datos del viaje y del pago del <strong>itinerario más reciente</strong> del cliente.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Plantilla</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Marcadores</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium">Todas las plantillas (quien envía)</td>
                <td className="px-4 py-2.5 font-mono text-xs">{'{{agent_name}}'} {'{{company_name}}'} {'{{company_phone}}'} {'{{company_email}}'}</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium">Cliente &mdash; el cliente</td>
                <td className="px-4 py-2.5 font-mono text-xs">{'{{client_name}}'} {'{{client_first_name}}'} {'{{client_email}}'} {'{{client_phone}}'}</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium">Cliente &mdash; su último viaje</td>
                <td className="px-4 py-2.5 font-mono text-xs">{'{{trip_name}}'} {'{{itinerary_code}}'} {'{{booking_ref}}'} {'{{confirmation_number}}'} {'{{start_date}}'} {'{{end_date}}'} {'{{trip_dates}}'} {'{{total_days}}'} {'{{num_adults}}'} {'{{num_children}}'} {'{{total_travelers}}'}</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium">Cliente &mdash; dinero</td>
                <td className="px-4 py-2.5 font-mono text-xs">{'{{total}}'} {'{{deposit}}'} {'{{balance}}'} {'{{total_paid}}'} {'{{currency}}'} {'{{payment_status}}'} {'{{deposit_due_date}}'} {'{{final_payment_due}}'}</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium">Colaborador B2B</td>
                <td className="px-4 py-2.5 font-mono text-xs">{'{{partner_company}}'} {'{{partner_name}}'}</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium">Proveedor</td>
                <td className="px-4 py-2.5 font-mono text-xs">{'{{supplier_name}}'} &mdash; y {'{{HotelName}}'}, {'{{CruiseName}}'}, {'{{GuideName}}'} o {'{{TransportCompany}}'} según la subcategoría</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium">Interna</td>
                <td className="px-4 py-2.5 font-mono text-xs">{'{{team_member_name}}'}</td>
              </tr>
              <tr className=" bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium">Cualquier plantilla</td>
                <td className="px-4 py-2.5 font-mono text-xs">{'{{today}}'}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <Tip>
          Cualquier otro marcador &mdash; una hora de recogida, un tipo de habitación, la fecha de entrada en un hotel &mdash; tiene una casilla en <strong>Rellenar los marcadores</strong> al enviar, para que lo escribas tú. Un mensaje con un marcador todavía vacío no se envía: la aplicación indica lo que falta. Pon los marcadores en el cuerpo: uno que solo aparece en el asunto del correo no tiene casilla.
        </Tip>
      </section>

      {/* Sending a Template */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Enviar una plantilla</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Haz clic en <strong>Enviar</strong> en la tarjeta de una plantilla, o abre la <strong>Vista previa</strong> (el icono del ojo) y haz clic en <strong>Enviar esta plantilla</strong></li>
          <li>La lista de destinatarios sigue la categoría de la plantilla &mdash; <strong>Elige un cliente</strong>, <strong>Elige un colaborador B2B</strong>, <strong>Elige a alguien del equipo</strong> o, en una plantilla de proveedor, la lista de hoteles, cruceros por el Nilo, transporte o guías que indica su subcategoría</li>
          <li>Elige el destinatario; los marcadores de la tabla de arriba se rellenan</li>
          <li>Escribe lo que siga vacío en <strong>Rellenar los marcadores</strong>. La <strong>Vista previa</strong> muestra el mensaje tal como saldrá.</li>
          <li>En una plantilla para todos los canales, elige <strong>Enviar por</strong>: WhatsApp, SMS o Correo. Si la plantilla tiene traducciones, elige el <strong>Idioma</strong>.</li>
          <li>Haz clic en <strong>Enviar WhatsApp</strong>, <strong>Enviar SMS</strong> o <strong>Enviar correo</strong></li>
        </ol>
        <p className="text-gray-600 mt-3">
          El correo sale de tu propio Gmail conectado (conéctalo en <strong>Ajustes &rsaquo; Cuenta &rsaquo; Correo y firma</strong>); WhatsApp, del número de WhatsApp de tu empresa.
        </p>
        <ScreenshotPlaceholder caption="Send template dialog with recipient selection, Fill Placeholders, and the preview" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Enviar a varias personas</h3>
        <p className="text-gray-600">
          Marca <strong>Envío múltiple</strong>, selecciona los destinatarios (o <strong>Seleccionar todo</strong>) y haz clic en <strong>Enviar a N destinatarios</strong>. Cada uno recibe el mensaje con sus propios datos, y una barra de progreso muestra cómo va saliendo. Los destinatarios sin correo o sin teléfono para el canal elegido no se pueden seleccionar.
        </p>
      </section>

      {/* Inbox */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Plantillas en la Bandeja de entrada</h2>
        <p className="text-gray-600">
          Cuando redactas o respondes en la pestaña <strong>Correo</strong> de la Bandeja de entrada, el menú <strong>Plantillas</strong> muestra tus plantillas de Cliente, Colaborador B2B e Interna. Escribe en su buscador para encontrar una por nombre, asunto o texto (en cualquier idioma), elígela, rellena sus marcadores a partir del cliente, del colaborador o del itinerario, y haz clic en <strong>Aplicar plantilla</strong>. Las plantillas solo de WhatsApp aparecen en gris. Pon <code>{'{{payment_link}}'}</code> donde va un enlace de pago: la ventana te lo pide, y una dirección web que pegues se convierte en un enlace en el que el cliente puede hacer clic.
        </p>
      </section>

      {/* Languages */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Idiomas y traducciones</h2>
        <p className="text-gray-600">
          Una plantilla puede estar en inglés, árabe, español, francés, alemán, italiano, portugués, ruso, chino o japonés. <strong>Añadir traducción</strong> (en el menú de una plantilla) hace una copia en otro idioma enlazada con la original; al enviar, eliges el idioma.
        </p>
      </section>

      {/* Analytics */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Uso de las plantillas</h2>
        <p className="text-gray-600 mb-3">
          Haz clic en <strong>Analítica</strong> en la cabecera para abrir <strong>Uso de las plantillas</strong>:
        </p>
        <ul className="list-disc list-inside space-y-1 text-gray-700">
          <li><strong>Total de plantillas</strong></li>
          <li><strong>Mensajes enviados</strong> &mdash; En los últimos 30 días</li>
          <li><strong>Porcentaje de éxito</strong> &mdash; La parte de esos envíos que salió sin error</li>
          <li><strong>Programados</strong> &mdash; El envío programado aún no está disponible, así que se queda en 0</li>
          <li><strong>Plantillas más usadas</strong> &mdash; Tus cinco plantillas más usadas, con las veces que se usó cada una</li>
          <li><strong>Plantillas por canal</strong> &mdash; Cuántas plantillas tienes para cada canal</li>
        </ul>
        <ScreenshotPlaceholder caption="Template Analytics: Total Templates, Messages Sent, success rate, Most Used Templates and Templates by Channel" />
      </section>

      {/* Managing Templates */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Gestionar las plantillas</h2>
        <p className="text-gray-600 mb-3">Desde la tarjeta de una plantilla puedes:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Copiar</strong> &mdash; Copia el mensaje al portapapeles</li>
          <li><strong>Vista previa</strong> &mdash; Ver la plantilla entera</li>
          <li>Desde el menú de la tarjeta: <strong>Editar</strong>, <strong>Duplicar</strong> (una copia llamada «&lt;nombre&gt; (Copy)»), <strong>Añadir traducción</strong> o <strong>Eliminar</strong></li>
        </ul>
        <p className="text-gray-600 mt-3">Cada envío o copia cuenta como un uso en la analítica.</p>
      </section>

      {/* Example Template */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Plantilla de ejemplo</h2>
        <p className="text-gray-600 mb-3">Una plantilla de cliente en la que todos los marcadores se rellenan solos a partir del cliente y de su último itinerario:</p>
        <div className="bg-gray-50 rounded-lg p-5 border border-gray-200">
          <p className="text-sm font-medium text-gray-900 mb-2">Confirmación de reserva (WhatsApp, Cliente)</p>
          <div className="text-sm text-gray-700 space-y-2 font-mono">
            <p>Hola, {'{{client_first_name}}'}:</p>
            <p>¡Tu reserva de {'{{trip_name}}'} está confirmada!</p>
            <p>Fechas: {'{{trip_dates}}'}<br />
            Viajeros: {'{{total_travelers}}'}<br />
            Referencia: {'{{itinerary_code}}'}</p>
            <p>Total: {'{{total}}'}<br />
            Depósito: {'{{deposit}}'} antes del {'{{deposit_due_date}}'}</p>
            <p>Un saludo,<br />{'{{agent_name}}'}<br />{'{{company_name}}'}</p>
          </div>
        </div>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/message-templates" language="es" />
    </div>
  )
}
