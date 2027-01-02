// Spanish copy of app/(public)/docs/supplier-answers/page.tsx. English as of: 59361784cc6e
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/supplier-answers', 'es')

export default function SupplierAnswersDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Respuestas de proveedores</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Respuestas de proveedores</h1>
      <p className="text-gray-600 mb-4">
        Pide a un conductor, a un guía o a un hotel que confirme un servicio con un enlace. Responden desde el móvil, sin acceso y sin aplicación, y la reserva se actualiza sola. Siempre ves lo que está cubierto y lo que no.
      </p>
      <DocScreenshot src="/docs/supplier-answers/booking-suppliers.webp" alt="La pestaña Proveedores de una reserva: cada servicio con su proveedor, su estado y cuándo vence la respuesta" />

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Preguntar a un proveedor</h2>
        <p className="text-gray-600 mb-3">
          Abre la reserva y su pestaña <strong>Proveedores</strong>. Cada servicio tiene su propia fila; <strong>Sincronizar con el itinerario</strong> añade los servicios que faltan.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-4">
          <li>Si no hay nadie elegido, haz clic en <strong>Quién lo cubre</strong>. Los proveedores con tarifa para este servicio aparecen con el más barato primero. Tu propio equipo y tus coches también están ahí, y se asignan sin preguntar</li>
          <li>Haz clic en <strong>Añadir hora y recogida</strong>, para que el proveedor sepa cuándo y dónde</li>
          <li>Haz clic en <strong>Preguntar por WhatsApp</strong> o en <strong>Enviar por correo</strong></li>
        </ol>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>WhatsApp</strong> se abre en tu propio dispositivo con el mensaje escrito. Envíalo y después responde <strong>Sí</strong> a <strong>¿Lo has enviado?</strong>: así empieza a contar el plazo. También puedes usar <strong>Copiar enlace</strong></li>
          <li><strong>El correo</strong> se abre como vista previa, y sale desde Autoura cuando pulsas <strong>Enviar</strong>. El proveedor necesita una dirección de correo</li>
        </ul>
        <p className="text-gray-600">
          El mensaje indica el servicio, la fecha y la hora, la recogida y el destino, el número de viajeros, el nombre del cliente y el plazo para responder. No muestra precios. Si tu empresa tiene su propio número de WhatsApp, el mensaje también lo indica, para los proveedores que prefieren escribir.
        </p>
        <p className="text-gray-600 mt-3">
          Cuando un proveedor escribe al número de WhatsApp de tu empresa, el chat se abre en la <strong>Bandeja de entrada</strong> con el nombre del proveedor. No se añade a tus clientes ni a tu embudo de ventas. Para ello hace falta que su número esté en la ficha del proveedor, y quien ya es cliente lo sigue siendo. Un «OK» por escrito no cambia la reserva por sí solo: pon el estado en la pestaña <strong>Proveedores</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Lo que ve el proveedor</h2>
        <div className="max-w-[300px] mx-auto">
          <DocScreenshot src="/screens/supplier-answer.webp" alt="La solicitud en el móvil del proveedor, con Aceptar, Rechazar e Indicar el vehículo" />
        </div>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Aceptar</strong>, o <strong>Rechazar</strong> con un motivo si quiere</li>
          <li>Para el transporte, <strong>Indicar el vehículo (matrícula)</strong>: la matrícula y, si quiere, el nombre y el teléfono del conductor</li>
          <li>Para el guía, <strong>Indicar el guía</strong>: el nombre y, si quiere, el teléfono</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Puede cambiar el vehículo o el guía más adelante con el mismo enlace. Después de rechazar todavía puede aceptar, pero después de aceptar tiene que ponerse en contacto contigo para cancelar. En la página no puede proponer otra hora ni otro precio: acuérdalo con él directamente.
        </p>
        <p className="text-gray-600">
          El enlace funciona hasta el día siguiente al servicio. Deja de funcionar antes si eliges otro proveedor o marcas el servicio como <strong>No hace falta</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Seguir las respuestas</h2>
        <p className="text-gray-600 mb-3">La parte de arriba de la pestaña dice cuántos servicios están cubiertos. Cada fila tiene un estado:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Por gestionar</strong> &mdash; todavía no se ha preguntado</li>
          <li><strong>Solicitado</strong> &mdash; se ha preguntado, con la hora en que vence la respuesta y si han abierto el enlace</li>
          <li><strong>Aceptado</strong> &mdash; han dicho que sí</li>
          <li><strong>Asignado</strong> &mdash; el vehículo o el guía está indicado</li>
          <li><strong>Hecho</strong> &mdash; se pone solo después de la fecha del servicio</li>
          <li><strong>Rechazado</strong>, <strong>Sin respuesta</strong> y <strong>No hace falta</strong></li>
        </ul>
        <p className="text-gray-600 mb-3">
          Un proveedor tiene <strong>4 horas</strong> para responder, o <strong>1 hora</strong> cuando el servicio es en las próximas 48 horas.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Cuando responden, tu equipo recibe un aviso en Autoura</li>
          <li>A mitad del plazo, recibes un aviso de que no han respondido. Entonces puedes usar <strong>Recordar por WhatsApp</strong> o <strong>Recordar por correo</strong></li>
          <li>Pasado el plazo, la fila pasa a <strong>Sin respuesta</strong>, y el aviso propone a quién probar después: primero tus proveedores preferidos y luego el más barato</li>
        </ul>
        <p className="text-gray-600">
          Autoura nunca insiste al proveedor ni cambia de proveedor por su cuenta. La propuesta no tiene en cuenta los días libres, así que mira si aparece la nota <strong>día libre</strong> en <strong>Quién lo cubre</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Cuando cambian los planes</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Nueva hora o recogida</strong> &mdash; edítala en la fila. El enlace del proveedor muestra el cambio, pero nadie le avisa: envíale un mensaje</li>
          <li><strong>Otro proveedor</strong> &mdash; vuelve a poner la fila en <strong>Por gestionar</strong> si ya se había preguntado, y después elige quién lo cubre y pregúntale</li>
          <li><strong>Servicio cancelado</strong> &mdash; ponlo en <strong>No hace falta</strong> y después haz clic en <strong>Avisar de que no hace falta</strong></li>
        </ul>
        <Tip>
          Solo se registra una respuesta dada en la página. Si un proveedor contesta con un mensaje normal de WhatsApp, un correo o una llamada, pon tú el estado. <strong>Historial</strong>, en cada fila, muestra lo que ha pasado, con el motivo de un rechazo.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La página propia del proveedor</h2>
        <p className="text-gray-600 mb-3">
          Un proveedor que trabaja contigo a menudo puede tener todo su trabajo contigo en una sola página. Abre el proveedor y busca <strong>Página del proveedor</strong>: <strong>Enviar por WhatsApp</strong> o <strong>Copiar enlace</strong>. <strong>Desactivar</strong> la cierra.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Por responder</strong> y <strong>Próximos servicios</strong> &mdash; las solicitudes y los trabajos confirmados</li>
          <li><strong>Días que no puede trabajar</strong> &mdash; los días libres que marca él mismo. Recibes un aviso, y una advertencia cuando lo eliges para ese día</li>
          <li><strong>Hechos</strong> &mdash; los trabajos pasados</li>
          <li><strong>Lo que se le debe</strong> &mdash; lo que se está comprobando, lo aprobado y lo pagado</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Los proveedores que trabajan con varias agencias pueden usar <strong>Acceso de proveedores</strong>, al pie de nuestro sitio web. Escriben el número de teléfono que tienes guardado y reciben un código por WhatsApp o por correo. Después, un propietario o un administrador tiene que hacer clic en <strong>Confirmar que es él</strong> antes de que vean nada tuyo. Las agencias nunca se mezclan, y ninguna agencia ve el trabajo de otra.
        </p>
        <Tip>
          Un enlace funciona para cualquiera que lo tenga. Envíalo solo al proveedor, y desactiva la página si se pierde un móvil.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quién puede hacer qué</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Los responsables y los administradores preguntan a los proveedores, cambian quién cubre un servicio y envían la página del proveedor</li>
          <li>Los miembros y los usuarios de solo lectura pueden ver la pestaña, pero no cambiarla</li>
          <li>Los propietarios y los administradores confirman los accesos de proveedores, y eligen si usas también proveedores de la red de Autoura, en <strong>Ajustes &rsaquo; Precios y proveedores &rsaquo; Red de proveedores</strong></li>
        </ul>
        <p className="text-gray-600">
          Consulta también <Link href={es('/docs/suppliers')} className="text-primary-600 hover:underline">Proveedores</Link> para tu directorio y la red, y <Link href={es('/docs/resources-documents')} className="text-primary-600 hover:underline">Recursos y documentos</Link> para los bonos.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/supplier-answers" language="es" />
    </div>
  )
}
