// Spanish copy of app/(public)/docs/emails/page.tsx. English as of: d5ed42c72dc8
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/emails', 'es')

const th = 'text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200'
const td = 'px-4 py-2.5 align-top'

export default function EmailsDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Los correos que envías</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Los correos que envías</h1>
      <p className="text-gray-600 mb-4">
        Esta página recoge todos los correos que Autoura envía por ti: a clientes, a colaboradores y a proveedores. De cada uno dice desde dónde lo envías, de qué buzón sale y si lo ves antes.
      </p>
      <p className="text-gray-600 mb-4">
        La respuesta corta: casi todos los correos se abren primero como <strong>vista previa</strong>, exactamente como van a llegar. Pulsas <strong>Enviar</strong>, o <strong>Volver</strong> para cambiar algo. Mirar una vista previa no envía nada ni cambia nada.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Dos buzones</h2>
        <p className="text-gray-600 mb-3">Un correo sale de uno de estos dos sitios:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Tu propio Gmail</strong> &mdash; el buzón que conectaste en <strong>Ajustes &rsaquo; Cuenta &rsaquo; Correo y firma</strong>. Lo que escribes en la Bandeja de entrada y los documentos para proveedores salen de aquí. Quedan en la carpeta Enviados de tu Gmail como cualquier otro correo.</li>
          <li><strong>El remitente de Autoura</strong> &mdash; para presupuestos, planes, correos de reservas, recordatorios y solicitudes a proveedores. El correo lleva el nombre de tu empresa. Sale de la dirección de Autoura hasta que un administrador añade vuestro propio dominio en <strong>Dominio de envío</strong>, en la misma página de ajustes; cuando el dominio está verificado, estos correos salen de vuestra propia dirección.</li>
        </ul>
        <p className="text-gray-600">
          Cuando el cliente o el proveedor pulsa <strong>Responder</strong> en un correo del remitente de Autoura, la respuesta va al correo de contacto de tu empresa (<strong>Ajustes &rsaquo; Empresa y marca &rsaquo; Empresa</strong>), no a Autoura. Las solicitudes de tarifas son la única diferencia: sus respuestas van a un Gmail conectado, para que Autoura pueda leerlas y asociarlas a la solicitud.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Todos los correos, en una tabla</h2>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border border-gray-200 rounded-lg">
            <thead className="bg-gray-50">
              <tr><th className={th}>Correo</th><th className={th}>Quién lo recibe</th><th className={th}>Desde dónde lo envías</th><th className={th}>Sale de</th><th className={th}>Vista previa antes</th></tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Presupuesto</td>
                <td className={td}>Cliente</td>
                <td className={td}>La ventana de envío del presupuesto (<strong>Vista previa del correo</strong>), o <strong>Enviar por correo</strong> en un itinerario que tiene un presupuesto de cliente</td>
                <td className={td}>El remitente de Autoura</td>
                <td className={td}>Sí</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Tarifario para colaboradores</td>
                <td className={td}>Colaborador</td>
                <td className={td}><strong>Enviar correo</strong> en un presupuesto B2B</td>
                <td className={td}>El remitente de Autoura</td>
                <td className={td}>Sí</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Plan de viaje</td>
                <td className={td}>Cliente</td>
                <td className={td}><strong>Enviar plan</strong> y luego <strong>Vista previa</strong></td>
                <td className={td}>El remitente de Autoura</td>
                <td className={td}>Sí</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>PDF del itinerario</td>
                <td className={td}>Cliente</td>
                <td className={td}><strong>Enviar por correo</strong> en un itinerario sin presupuesto de cliente</td>
                <td className={td}>El remitente de Autoura</td>
                <td className={td}>Sí</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Confirmación de reserva</td>
                <td className={td}>Cliente</td>
                <td className={td}><strong>Enviar correo</strong> en la parte de arriba de una reserva</td>
                <td className={td}>La dirección de Autoura, con el nombre de tu empresa</td>
                <td className={td}>Sí</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Detalles del día</td>
                <td className={td}>Cliente</td>
                <td className={td}><strong>Por correo</strong> en un día de la reserva</td>
                <td className={td}>El remitente de Autoura</td>
                <td className={td}>Sí</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Recordatorio de pago</td>
                <td className={td}>Cliente</td>
                <td className={td}><strong>Recordatorios de pago</strong>, uno o varios a la vez</td>
                <td className={td}>El remitente de Autoura</td>
                <td className={td}>Sí</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Recordatorio de pago automático</td>
                <td className={td}>Cliente</td>
                <td className={td}>Lo envía Autoura por su cuenta (mira más abajo)</td>
                <td className={td}>El remitente de Autoura</td>
                <td className={td}>No</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Petición de reseña</td>
                <td className={td}>Cliente</td>
                <td className={td}><strong>Pedir una reseña</strong> en una reserva</td>
                <td className={td}>La dirección de Autoura, con el nombre de tu empresa</td>
                <td className={td}>Lees y cambias el texto antes</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Solicitud de servicio, recordatorio o «ya no hace falta»</td>
                <td className={td}>Proveedor</td>
                <td className={td}><strong>Enviar por correo</strong> o <strong>Recordar por correo</strong> en una línea de servicio de la reserva</td>
                <td className={td}>El remitente de Autoura</td>
                <td className={td}>Sí</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Lista de habitaciones</td>
                <td className={td}>Hotel</td>
                <td className={td}><strong>Enviar por correo</strong> en <strong>Listas de habitaciones</strong>, en una reserva</td>
                <td className={td}>El remitente de Autoura</td>
                <td className={td}>Sí</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Bono, orden de servicio o asignación de guía</td>
                <td className={td}>Proveedor</td>
                <td className={td}><strong>Correo</strong> en el documento</td>
                <td className={td}>Tu propio Gmail</td>
                <td className={td}>Sí</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Solicitud de tarifas</td>
                <td className={td}>Hotel, crucero, empresa de transporte o guía</td>
                <td className={td}><strong>Solicitudes de tarifas</strong> en una tarea</td>
                <td className={td}>El remitente de Autoura; las respuestas van a tu Gmail</td>
                <td className={td}>La primera solicitud: ves su texto en el formulario. Un recordatorio: sí</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Correo nuevo, respuesta, reenvío</td>
                <td className={td}>Cualquiera</td>
                <td className={td}>La Bandeja de entrada (<strong>Vista previa</strong> junto a <strong>Enviar</strong>)</td>
                <td className={td}>Tu propio Gmail</td>
                <td className={td}>Sí</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Plantilla guardada</td>
                <td className={td}>Cualquiera</td>
                <td className={td}><Link href={es('/docs/message-templates')} className="text-primary-600 hover:underline">Plantillas de mensajes</Link></td>
                <td className={td}>Tu propio Gmail</td>
                <td className={td}>Ves antes el texto ya rellenado</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>El correo de un agente de IA</td>
                <td className={td}>Cliente, colaborador o proveedor</td>
                <td className={td}><strong>Ver el correo y enviar</strong> en <Link href={es('/docs/ai-team')} className="text-primary-600 hover:underline">Aprobaciones</Link></td>
                <td className={td}>El remitente de Autoura</td>
                <td className={td}>Sí</td>
              </tr>
              <tr>
                <td className={`${td} font-medium`}>Respuesta a visitas de un día en grupo</td>
                <td className={td}>Cliente</td>
                <td className={td}>Se envía sola, cuando está activada (mira más abajo)</td>
                <td className={td}>El Gmail al que llegó la pregunta</td>
                <td className={td}>No</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600 mb-3">
          Con varios recordatorios de pago, aparecen todos los correos. Elige un cliente para leer el suyo y luego pulsa <strong>Enviar</strong> para todos. En Aprobaciones, dos o más solicitudes de tarifas de una misma tarea se pueden leer y enviar juntas con <strong>Ver las N y enviar</strong>.
        </p>
        <p className="text-gray-600">
          La vista previa de un presupuesto o de un plan muestra un enlace de muestra a la página. El enlace real se crea al enviar. Los enlaces de una vista previa no se abren.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Lo que sale sin vista previa</h2>
        <p className="text-gray-600 mb-3">Tres tipos de correo salen sin ninguna ventana en la que pulsar Enviar:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Recordatorios de pago automáticos.</strong> Un proceso se ejecuta cada día. Una factura sin pagar recibe su primer recordatorio una semana antes del vencimiento, y después uno por semana como máximo. No hay nadie para pulsar Enviar, así que no hay vista previa. Para pararlos en una factura, ponla en pausa en <strong>Recordatorios de pago</strong>.</li>
          <li><strong>Peticiones de reseña.</strong> <strong>Pedir una reseña</strong> muestra el propio mensaje, y puedes cambiar el asunto y el texto. Es texto sin formato con tu enlace de reseñas, así que no hay nada más que previsualizar. A un cliente se le pide una sola vez.</li>
          <li><strong>La respuesta a visitas de un día en grupo.</strong> Un administrador puede activar <strong>Responder solo a las solicitudes de visitas de un día en grupo</strong> en <strong>Ajustes &rsaquo; IA y contenidos &rsaquo; Ajustes de Copilot</strong>. Copilot responde entonces al cliente que pide unirse a una visita de un día en grupo, al momento, en su idioma, y lo dirige a tu sitio web de visitas en grupo. Responde en el mismo hilo de correo (o por WhatsApp), una vez por conversación, no dice nada si tu equipo ha escrito en las dos últimas horas y avisa a tu equipo cada vez. Mira <Link href={es('/docs/copilot')} className="text-primary-600 hover:underline">Copilot de IA</Link>.</li>
        </ul>
        <p className="text-gray-600">
          Un agente de IA nunca envía por su cuenta. Sus correos esperan en Aprobaciones y se abren como vista previa cuando los apruebas.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">El correo del presupuesto con la imagen de tu empresa</h2>
        <p className="text-gray-600 mb-3">
          El correo del presupuesto de cliente y el tarifario para colaboradores llevan la misma imagen que tu <Link href={es('/docs/quote-trip-page')} className="text-primary-600 hover:underline">página de presupuesto</Link>. La defines una vez, en <strong>Ajustes &rsaquo; Empresa y marca &rsaquo; Páginas para clientes</strong>:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Logotipo</strong> &mdash; el logotipo de tus páginas para clientes. Gmail no muestra imágenes SVG, así que cuando ese logotipo es un SVG, el correo usa en su lugar el logotipo subido en <strong>Imagen de marca</strong>, en <strong>Ajustes &rsaquo; Empresa y marca &rsaquo; Empresa</strong>. Sube ahí un PNG</li>
          <li><strong>Colores</strong>, y un tipo de letra con serifa o sin ella, con esquinas redondas o rectas</li>
          <li><strong>Foto de portada</strong> &mdash; la foto del propio viaje; si no tiene, la de tu empresa. Una foto que no se puede recortar al tamaño del correo se deja fuera</li>
          <li><strong>Línea de licencia</strong> &mdash; la nota breve al pie de tus páginas para clientes, con tus datos de contacto</li>
        </ul>
        <p className="text-gray-600 mb-3">
          El correo de un presupuesto de cliente tiene un solo botón, <strong>Ver su presupuesto</strong>, que abre la página del presupuesto. Los datos del viaje y el precio van en filas debajo. Si elegiste enviar también el PDF, el correo dice que va adjunto.
        </p>
        <p className="text-gray-600">
          Los demás correos &mdash; recordatorios de pago, confirmaciones de reserva, solicitudes a proveedores &mdash; son más sencillos. Los recordatorios de pago llevan tu logotipo, tu color y tus datos de contacto de <strong>Ajustes &rsaquo; Empresa y marca &rsaquo; Empresa</strong>. Los demás llevan el nombre de tu empresa.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Presupuesto de cliente o tarifario para colaboradores</h2>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border border-gray-200 rounded-lg">
            <thead className="bg-gray-50">
              <tr><th className={th}></th><th className={th}>Presupuesto de cliente</th><th className={th}>Tarifario para colaboradores</th></tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Asunto</td>
                <td className={td}>Tu propio asunto, o el estándar con el número del presupuesto</td>
                <td className={td}>«Partner rate sheet», el número del presupuesto y el viaje</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Qué muestra</td>
                <td className={td}>El viaje, el precio y el botón <strong>Ver su presupuesto</strong></td>
                <td className={td}>El viaje y una tabla de tarifas: tamaño del grupo, precio por persona, total</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Qué eliges</td>
                <td className={td}>La página, el PDF o ambos; tus propias palabras de apertura; el idioma del cliente</td>
                <td className={td}>El PDF va siempre adjunto</td>
              </tr>
              <tr>
                <td className={`${td} font-medium`}>Quién puede enviarlo</td>
                <td className={td}>Cualquiera del equipo, salvo quienes tienen el rol Solo lectura</td>
                <td className={td}>Responsables y administradores</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600">
          Un tarifario muestra hasta seis tamaños de grupo. Si hay más, muestra los cinco primeros y el mayor, y dice que el resto está en el PDF. El PDF y el mensaje de WhatsApp usan el mismo nombre, «Partner rate sheet». Mira <Link href={es('/docs/b2b-quotes')} className="text-primary-600 hover:underline">Presupuestos B2B</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Respuestas y copias</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Reply-To</strong> &mdash; los correos del remitente de Autoura llevan el correo de contacto de tu empresa como dirección de respuesta. Las solicitudes de tarifas llevan en su lugar un Gmail conectado, para que las respuestas vuelvan a Autoura.</li>
          <li><strong>Copia oculta</strong> &mdash; <strong>Enviar por correo</strong> en un itinerario envía una copia oculta al correo de contacto de tu empresa, tanto si envía el correo del presupuesto como el PDF solo. Los demás correos no.</li>
          <li><strong>Direcciones devueltas</strong> &mdash; a una dirección que ya devolvió un correo o lo marcó como no deseado no se le vuelve a escribir. Se te avisa de que la revises en el cliente o en el proveedor.</li>
        </ul>
        <Tip>
          Indica el correo de contacto de tu empresa antes de enviar nada. Es adonde llegan las respuestas de los clientes cuando contestan a un presupuesto, a un recordatorio o a una confirmación.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/emails" language="es" />
    </div>
  )
}
