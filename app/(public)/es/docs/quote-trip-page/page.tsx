// Spanish copy of app/(public)/docs/quote-trip-page/page.tsx. English as of: 19c12ad786bc
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/quote-trip-page', 'es')

export default function QuoteTripPageDoc() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Página de presupuesto y de viaje</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Página de presupuesto y de viaje</h1>
      <p className="text-gray-600 mb-3">
        Cada presupuesto para un cliente tiene su propia página web, con tus colores y tu logotipo. El cliente lee el viaje día a día y puede aceptarlo con un botón. Después de la reserva, el mismo enlace pasa a ser la página de su viaje, con los pagos, el guía y el conductor, los documentos y el chat.
      </p>
      <DocScreenshot src="/screens/quote-page.webp" alt="Una página de presupuesto con los colores de la agencia, tal como la ve el cliente en un ordenador" />

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Enviar el presupuesto</h2>
        <p className="text-gray-600 mb-3">
          Para enviarlo en el idioma del cliente (el PDF, esta página, la página del viaje y el mensaje), consulta{' '}
          <Link href={es('/docs/customer-language')} className="text-primary-600 hover:underline">Idioma del cliente</Link>.
        </p>
        <p className="text-gray-600 mb-3">
          Abre el presupuesto en <strong>Presupuestos</strong> y haz clic en <strong>Enviar correo</strong> o en <strong>WhatsApp</strong>. El cliente necesita una dirección de correo o un número de teléfono. Si el cliente te ha escrito por correo en los últimos 60 días y tu buzón está conectado, el presupuesto sale como respuesta en esa conversación. Después elige <strong>Qué enviar</strong>:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Página web</strong> &mdash; solo el enlace</li>
          <li><strong>PDF</strong> &mdash; solo el documento</li>
          <li><strong>Ambos</strong></li>
        </ul>
        <p className="text-gray-600 mb-3">
          En un correo, <strong>Vista previa del correo</strong> muestra el correo entero tal como lo recibirá el cliente, con tu propio texto. No sale nada hasta que pulsas <strong>Enviar</strong>.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Vista previa de la página</strong> muestra lo que verá el cliente. Si un servicio no tiene precio, Autoura te avisa y te pregunta antes de enviar.
        </p>
        <p className="text-gray-600 mb-3">
          En el mismo presupuesto, la tarjeta <strong>Página web del presupuesto</strong> tiene <strong>Copiar enlace</strong> y <strong>Abrir</strong>, para cuando quieres enviar el enlace tú mismo. Copiar no envía nada ni comprueba los precios, así que lee antes la página.
        </p>
        <p className="text-gray-600 mb-3">
          Desde un itinerario, <strong>Enviar &rsaquo; Crear enlace para compartir</strong> da la misma página de presupuesto cuando el viaje tiene un presupuesto para el cliente. Los presupuestos para colaboradores (B2B) no tienen página web.
        </p>
        <Tip>
          Al enviar otra vez la página web desde el presupuesto se crea un enlace nuevo y se cierra el anterior, incluido un enlace que hubieras copiado antes. <strong>Enviar por correo</strong>, en el itinerario, usa el enlace que copia <strong>Compartir</strong> mientras sigue siendo válido, así que un enlace ya enviado sigue funcionando. Cuando el viaje está reservado, el enlace no cambia.
        </Tip>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">Para un colaborador: el enlace sin precio</h3>
        <p className="text-gray-600 mb-3">
          <strong>Enlace sin precio</strong>, en la misma tarjeta, crea una página que un colaborador puede enseñar a su propio cliente. No tiene precio, ni botón de aceptar, ni PDF, ni chat, y no se convierte en la página del viaje.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Varios precios para un mismo viaje</h2>
        <p className="text-gray-600 mb-3">
          Un presupuesto para un cliente puede tener hasta otras tres versiones, cada una con su precio: hoteles de otra categoría, sin hoteles, sin restaurantes, con un guía en otro idioma, o varias de estas cosas a la vez. En el presupuesto, la tarjeta <strong>Versiones de este viaje</strong> tiene <strong>Crear otra versión</strong>.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li>Elige qué es distinto y haz clic en <strong>Continuar</strong>. Crear presupuesto se abre con los cambios hechos y te dice qué ha cambiado. No se guarda nada hasta que tú guardas</li>
          <li>Otra categoría de hotel pasa cada noche a un hotel de esa categoría en la misma ciudad: el único que hay en tus tarifas, o el marcado como preferido. Donde hay varios y ninguno es el preferido, eliges tú. Donde no hay ninguno, la noche conserva su hotel, y el presupuesto se lo dice al cliente</li>
          <li>El barco sigue siendo el mismo, salvo que marques <strong>Cambiar también el barco</strong></li>
          <li><strong>Sin restaurantes</strong> quita los almuerzos y las cenas. El desayuno y las comidas a bordo de un barco se quedan</li>
          <li>Un día sin guía en el idioma nuevo conserva su guía. Eliges otro o lo dejas, y el presupuesto le dice al cliente qué días son</li>
          <li>Para enviar varios precios a la vez, envía desde el presupuesto principal y marca los demás. El cliente recibe un solo enlace y cambia de una versión a otra en la página: cada una tiene sus días, su precio y su botón de aceptar</li>
          <li>En la página solo están las versiones que has enviado. La tarjeta dice <strong>En su página</strong> junto a cada una. Un borrador nunca se muestra</li>
          <li>Los mensajes del cliente le siguen de una versión a otra</li>
          <li>Cuando el cliente acepta una, las demás se cierran y sus páginas explican por qué</li>
          <li>Si más adelante cambias el presupuesto principal, sus versiones dicen <strong>Desactualizada</strong>. Haz clic en <strong>Crearla de nuevo</strong></li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qué puede hacer el cliente</h2>
        <div className="max-w-[300px] mx-auto"><DocScreenshot src="/screens/quote-page-price.webp" alt="El precio y el botón de aceptar en un móvil" /></div>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Aceptar este presupuesto</strong> &mdash; da su nombre y confirma. El presupuesto pasa a Aceptado y tu equipo recibe un aviso. No se cobra nada ni se crea ninguna reserva: eso lo haces tú después</li>
          <li><strong>Hacer una pregunta</strong> &mdash; abre WhatsApp o un correo para ti</li>
          <li><strong>Descargar PDF</strong></li>
          <li><strong>No es para mí</strong> &mdash; puede decirte por qué</li>
          <li><strong>Escríbanos</strong> &mdash; un chat con tu equipo, en la propia página</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Recibes un aviso cuando abre la página, cuando lo acepta y cuando lo rechaza. El presupuesto muestra cuántas veces se ha visto, y el <Link href={es('/docs/sales-board')} className="text-primary-600 hover:underline">Embudo de ventas</Link> marca la tarjeta. Tus propias visitas, mientras tienes la sesión iniciada, no se cuentan.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">Cuando el presupuesto cambia o caduca</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li>Pasada la fecha de <strong>válido hasta</strong>, el precio, el botón de aceptar y el PDF desaparecen. El viaje se puede seguir leyendo 30 días más</li>
          <li>Si cambias el precio, los viajeros, la categoría o la fecha de validez, el enlace antiguo dice que el presupuesto se ha actualizado. Envíalo de nuevo</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La página del viaje</h2>
        <p className="text-gray-600 mb-3">
          Cuando el cliente acepta, el viaje se reserva y su enlace se convierte solo en la página del viaje. Si no se ha podido crear la reserva, recibes un aviso: abre el presupuesto y haz clic en <strong>Convertir en reserva</strong>. Si necesitas enviarlo otra vez, usa <strong>Enlace del portal</strong> en la pestaña <strong>Pasajeros</strong> de la reserva.
        </p>
        <div className="max-w-[300px] mx-auto"><DocScreenshot src="/screens/trip-page-phone.webp" alt="La página del viaje en un móvil, con la reserva y sus pagos" /></div>
        <p className="text-gray-600 mb-3">
          El programa está abierto para cualquiera que tenga el enlace. Para ver el resto, el cliente escribe el número de reserva o su apellido:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Reserva y pagos</strong> &mdash; el total, lo pagado y lo que queda pendiente. No puede pagar en la página</li>
          <li><strong>Quién le acompaña</strong> &mdash; el guía, el conductor y las demás personas que has asignado, con botones para llamar y para WhatsApp</li>
          <li><strong>Novedades en directo</strong> &mdash; como «Recogida» o «Con retraso»</li>
          <li><strong>Sus documentos</strong> &mdash; facturas y recibos</li>
          <li><strong>Vuelos</strong> &mdash; rellena el vuelo de llegada y el de salida del grupo, y se te avisa</li>
          <li><strong>Viajeros</strong> &mdash; rellena sus datos y puede subir un pasaporte, o invitar a los demás a rellenar los suyos</li>
          <li><strong>Opciones y mejoras</strong> &mdash; extras que ofreces, y que acepta o rechaza</li>
          <li><strong>Informar de un problema</strong> &mdash; crea una tarea urgente para tu equipo</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Después del viaje, la página le da las gracias y, si has puesto un enlace para reseñas, le pide una reseña. Se cierra 30 días después del último día.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">Mis viajes</h3>
        <p className="text-gray-600 mb-3">
          Con <strong>Ajustes &rsaquo; Páginas para clientes &rsaquo; Mis viajes</strong> activado (está desactivado hasta que lo activas), tus viajeros pueden iniciar sesión para ver en un solo sitio todos sus viajes contigo. Escriben su correo y reciben un código de 6 cifras; no hay contraseña. La página de ajustes muestra la dirección de acceso, en tu dirección de los viajes (<strong>/my-trips</strong>). La lista muestra el viaje en el que están ahora, los próximos (el viajero principal también ve lo que queda por pagar), los presupuestos que has enviado y aún no están reservados, y los viajes pasados. Un viajero que va en la reserva de otra persona ve sus propios datos, no los pagos.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">Qué hace tu equipo</h3>
        <p className="text-gray-600 mb-3">Cómo comparten el viaje la oficina, el equipo sobre el terreno y el viajero mientras está en marcha: <Link href={es('/docs/on-the-ground')} className="text-primary-600 hover:underline">Sobre el terreno</Link>.</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Guía y conductor</strong> &mdash; asígnalos en el itinerario, en <strong>Operaciones</strong>. Aparecen en cuanto se confirma la asignación</li>
          <li><strong>Novedades en directo</strong> &mdash; el <strong>Seguimiento en directo</strong>, también en <strong>Operaciones</strong>. Las notas que añades allí no salen de tu equipo</li>
          <li><strong>Chat</strong> &mdash; responde en la Bandeja de entrada, en <strong>Chat del viaje</strong>, o en el itinerario, en <strong>Mensajes</strong></li>
          <li><strong>Datos de los viajeros</strong> &mdash; en la pestaña <strong>Pasajeros</strong> de la reserva, <strong>Bloquear datos</strong> impide más cambios</li>
          <li><strong>Reseña</strong> &mdash; después del viaje, <strong>Pedir una reseña</strong>, en la reserva, abre un mensaje listo para enviar</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">El relato</h2>
        <p className="text-gray-600 mb-3">
          Una página de presupuesto se lee mejor con un relato que con una lista. En el presupuesto, la tarjeta <strong>Relato de la página del viaje</strong> tiene <strong>Escribir el relato</strong>: la IA escribe una introducción y un texto para cada día, en inglés, a partir de los datos del viaje.
        </p>
        <p className="text-gray-600 mb-3">
          Léelo, cambia lo que quieras y haz clic en <strong>Aprobar para la página</strong>. No aparece nada hasta que alguien lo aprueba. El texto no puede contener precios, fechas ni promesas, porque eso sale del propio presupuesto.
        </p>
        <p className="text-gray-600 mb-3">
          Si el viaje cambia más adelante, las partes que ya no encajan se ocultan hasta que haces clic en <strong>Nuevo borrador</strong> y apruebas otra vez.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Tu imagen, tu dirección</h2>
        <p className="text-gray-600 mb-3">
          Un administrador lo configura una vez, en <strong>Ajustes &rsaquo; Empresa y marca &rsaquo; Páginas para clientes</strong>:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Colores</strong>, <strong>Tipos de letra y forma</strong> &mdash; con una vista previa al lado</li>
          <li><strong>Logotipo, sitio web y contacto</strong> &mdash; el logotipo y la imagen principal (como direcciones web), tu número de WhatsApp, la línea del pie y tu <strong>Enlace para reseñas</strong></li>
          <li><strong>Enlaces de la cabecera</strong> &mdash; hasta cinco enlaces a tu propio sitio web</li>
          <li><strong>Dirección de los viajes</strong> &mdash; tu propia dirección web, como trips.youragency.com. Pregúntanos antes: la añadimos y te damos un registro para tu proveedor de dominio. Después haz clic en <strong>Guardar dirección</strong></li>
          <li><strong>Incluido y no incluido</strong>: las líneas que quieres en todos los viajes, como el aparcamiento o una botella de agua al día. Se añaden a lo que incluyen los servicios propios de cada viaje, en la página del presupuesto, en la página del viaje y en los dos PDF</li>
        </ul>
        <DocScreenshot src="/docs/quote-trip-page/customer-pages.webp" alt="Páginas para clientes en Ajustes: colores, tipos de letra y una vista previa de la página del presupuesto" />
        <p className="text-gray-600 mb-3">
          <strong>Las fotos de los monumentos</strong> salen de <strong>Monumentos</strong>, en tus tarifas: haz clic en <strong>Añadir foto</strong> junto a un monumento, y aparece en los días que lo visitan.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>El depósito</strong> de la página sale de <strong>Ajustes &rsaquo; Empresa y marca &rsaquo; Empresa</strong>: <strong>% de depósito</strong>, y <strong>% de depósito de excursiones de un día</strong> para los viajes de un día.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Nombres de los hoteles hasta el depósito</h2>
        <p className="text-gray-600 mb-3">
          Un administrador puede marcar <strong>Mostrar los nombres de hoteles y cruceros por el Nilo solo después de pagar el depósito</strong>, en <strong>Nombres de los hoteles</strong>, dentro de <strong>Ajustes &rsaquo; Empresa y marca &rsaquo; Páginas para clientes</strong>. Está desactivado hasta que lo marcas.
        </p>
        <p className="text-gray-600 mb-3">
          Hasta que se paga el depósito, el cliente ve la categoría en lugar del nombre: «hotel de 4 estrellas en El Cairo», «su crucero por el Nilo de 5 estrellas». Las estrellas salen de la categoría de cada tarifa:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Económico</strong> &mdash; 3 estrellas</li>
          <li><strong>Estándar</strong> &mdash; 4 estrellas</li>
          <li><strong>Superior</strong> &mdash; 5 estrellas</li>
          <li><strong>Lujo</strong> &mdash; 5 estrellas de lujo</li>
        </ul>
        <p className="text-gray-600 mb-3">
          La categoría se usa en la página del presupuesto, la página para compartir, el PDF del presupuesto, el PDF del itinerario y los borradores de respuesta de Copilot. Esto abarca el texto de los días, el nombre del viaje y el relato, y en el mapa no se ponen las marcas de los hoteles. Las pantallas de tu equipo siempre muestran los nombres. Las facturas y tus documentos para proveedores no cambian.
        </p>
        <p className="text-gray-600 mb-3">
          Para mostrar los nombres en un viaje concreto, marca <strong>Mostrar los nombres de los hoteles en este viaje</strong> cuando lo envías. Si el texto de un día nombra un hotel o un barco que no está en tus tarifas, se te avisa: no se puede cambiar por una categoría, así que revisa el texto.
        </p>
        <p className="text-gray-600">
          Cuando se paga el depósito, el cliente ve los nombres en todas partes, sin que tengas que hacer nada.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quién puede hacer qué</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li>Todo el equipo puede enviar presupuestos, escribir y aprobar el relato, y responder al chat. Los usuarios de solo lectura no pueden abrir presupuestos</li>
          <li>Los responsables y los administradores añaden las fotos de los monumentos</li>
          <li>Los administradores cambian la imagen, la dirección y el depósito</li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/quote-trip-page" language="es" />
    </div>
  )
}
