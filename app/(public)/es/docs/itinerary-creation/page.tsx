// Spanish copy of app/(public)/docs/itinerary-creation/page.tsx. English as of: c635694c38ae
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/itinerary-creation', 'es')

export default function ItineraryCreationPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Creación de itinerarios</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Creación de itinerarios</h1>
      <p className="text-gray-600 mb-8">
        Los viajes se montan y se les pone precio en un solo sitio: <strong>Crear presupuesto</strong> (Ventas &rarr; Crear presupuesto). Pega la petición de un cliente, sube un archivo o carga un itinerario; la IA ordena los días, y cada día recibe su precio a partir de tus tarifas sobre la marcha.
      </p>

      {/* Entry points */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Formas de entrar</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Poner precio a partir de este chat</strong> en el menú <strong>&#8942;</strong> de una conversación de WhatsApp, o el icono morado de destellos en un correo de la pestaña Correo de la Bandeja de entrada, y luego <strong>Poner precio ya</strong> &mdash; Crear presupuesto se abre y lee la conversación. <strong>Primero el plan</strong> hace en su lugar un plan de viaje (más abajo)</li>
          <li><strong>Poner precio al plan</strong> en un plan de viaje &mdash; lo abre con los días del plan</li>
          <li><strong>Nuevo presupuesto</strong> en la pestaña Presupuestos B2C o Presupuestos B2B de Presupuestos &mdash; lo abre en ese modo</li>
          <li>Desde la página de un cliente &mdash; lo abre para ese cliente</li>
          <li><strong>Poner precio</strong> en el editor de itinerarios &mdash; abre ese itinerario</li>
          <li><strong>Crear presupuesto</strong> en el menú lateral</li>
        </ul>
        <Tip>
          Tu trabajo en Crear presupuesto se conserva en este navegador hasta que guardas, así que cerrar una pestaña no lo pierde.
        </Tip>
      </section>

      {/* Trip plans */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Planes de viaje: primero los días, después el precio</h2>
        <p className="text-gray-600">
          Un <strong>plan de viaje</strong> es solo el programa, con los días y sin precio, para que puedas acordarlo antes con el cliente
          y ponerle precio una sola vez con <strong>Poner precio al plan</strong>. Mira{' '}
          <Link href={es('/docs/trip-plans')} className="text-primary-600 hover:underline">Planes de viaje</Link>.
        </p>
      </section>

      {/* Settings */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Los ajustes del viaje</h2>
        <p className="text-gray-600 mb-3">La cabecera tiene los ajustes con los que se pone precio a todo el viaje:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Adultos</strong> y <strong>Niños</strong> &mdash; Quién viaja, con la edad de cada niño el primer día del viaje. El precio de los niños va por edad: mira <Link href={es('/docs/b2c-pricing')} className="text-primary-600 hover:underline">Precios B2C</Link></li>
          <li><strong>Inicio</strong> &mdash; La fecha de inicio: el precio de los hoteles sale del periodo de tarifas que la incluye</li>
          <li><strong>UE</strong> / <strong>No UE</strong> &mdash; Pasaporte, para las tarifas de hoteles y de cruceros por el Nilo (No UE de entrada)</li>
          <li><strong>Categoría</strong> &mdash; Tus categorías (Económico, Estándar, Superior, Lujo, o tus propios nombres); decide qué hoteles y cruceros se ofrecen</li>
          <li><strong>Guía</strong> / <strong>Sin guía</strong> &mdash; Sin guía quita el guía y las propinas del guía. <strong>Por ciudad</strong> o <strong>Acompañante +1</strong> (un guía para todo el viaje, con su cama, sus comidas y sus plazas de avión), y el <strong>Idioma del guía</strong>, que sigue el guía de cada día.</li>
          <li><strong>B2C</strong> / <strong>B2B</strong> (Precios) &mdash; Al cambiar, el recargo vuelve al de tu empresa (B2C) o al 10 % (B2B); en B2B, <strong>Elige un colaborador&hellip;</strong> toma el recargo habitual del colaborador</li>
          <li><strong>Moneda</strong> &mdash; Muestra los precios en cualquiera de 12 monedas; el viaje se guarda en la moneda de tus tarifas</li>
          <li><strong>Recargo %</strong> &mdash; Se suma al coste: precio de venta = coste &times; (1 + recargo)</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Debajo, <strong>Datos del cliente y del viaje</strong> guarda el nombre del tour y el nombre, el correo, el teléfono y la nacionalidad del cliente, con una etiqueta <strong>Cliente del CRM</strong> cuando el viaje está enlazado con un cliente.
        </p>
      </section>

      {/* Input */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Empezar los días</h2>
        <p className="text-gray-600 mb-3">
          Primero elige el <strong>Tipo de paquete</strong> &mdash; Excursiones de un día, Solo visitas, Paquete terrestre, Solo crucero, Crucero + tierra o Excursiones en puerto &mdash; para que la IA sepa qué compra el cliente. Marca <strong>Recogida en el aeropuerto</strong> o <strong>Traslado de vuelta al aeropuerto</strong> si el viaje empieza o termina en el aeropuerto; las dos valen con cualquier paquete. Después:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>A partir de un texto</strong> &mdash; Haz clic en <strong>Pegar texto</strong>, pega la petición y haz clic en <strong>Leer y crear presupuesto</strong>. Una petición poco concreta recibe un viaje propuesto por la IA, marcado como tal, para que lo revises.</li>
          <li><strong>A partir de un archivo</strong> &mdash; Un PDF, una imagen (PNG, JPG, WebP) o un archivo de Word (.docx), de hasta 32 MB; haz clic en <strong>Leer y crear presupuesto</strong></li>
          <li><strong>A partir de un viaje, o a mano</strong> &mdash; Abre un itinerario guardado por su ID, añade un día, o empieza un <strong>Día desde bloque</strong> &mdash; uno de tus bloques de día guardados</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Cuando el viaje ya tiene días, esto se pliega en una línea con <strong>Añadir un día</strong>, <strong>Día desde bloque</strong> y <strong>Presupuesto nuevo</strong>. <strong>Cambiar o importar</strong> lo vuelve a abrir.
        </p>
        <p className="text-gray-600 mt-3">
          La IA rellena los días y sus ciudades, los viajeros, la fecha de inicio, la nacionalidad, el nombre del tour y el nombre del cliente. Lee mensajes de WhatsApp, correos, planes día a día, PDF y fotos, y las abreviaturas habituales del sector. Lee cuántas personas viajan, no quién es un niño: indica tú los niños y sus edades.
        </p>
        <p className="text-gray-600 mt-3">
          Encima de los días, <strong>Lo que pidió el cliente</strong> recoge la petición punto por punto, con las propias palabras del cliente, y muestra qué tiene precio, qué está incluido y qué no está todavía en el presupuesto. Si la petición habla del aeropuerto, la casilla del aeropuerto ya viene marcada. Marca <strong>Resuelto</strong> en un punto del que te has ocupado de otra manera. Se te avisa de lo que sigue faltando cuando guardas el presupuesto y cuando lo envías desde su página. La petición original se guarda con el viaje.
        </p>
        <DocScreenshot src="/docs/itinerary-creation/parser-review.webp" alt="Crear presupuesto con su cabecera de ajustes y el tipo de paquete, y las formas de empezar: a partir de un texto, de un archivo, de un viaje o a mano" />
      </section>

      {/* Slots */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Los días y sus servicios</h2>
        <p className="text-gray-600 mb-3">Cada día tiene quince servicios, en dos secciones de color: verde para lo que comparte el grupo, arena para lo que paga cada persona. Cada sección muestra su propio total:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Compartido por el grupo</strong> &mdash; Transporte, Guía, Servicios de aeropuerto, Servicios de hotel, Propinas, Paseos en barco, Otros (grupo)</li>
          <li><strong>Por persona</strong> &mdash; Alojamiento, Entradas, Vuelos, Actividades, Comidas, Agua, Crucero por el Nilo, Otros (por persona)</li>
        </ul>
        <p className="text-gray-600 mt-3 mb-3">
          Los servicios vacíos están ocultos: <strong>Añadir un servicio</strong>, al pie del día, trae uno y abre su lista; <strong>Mostrar todos los servicios</strong>, en el mismo menú, los muestra todos. Pasa el puntero por un servicio para ver <strong>Cambiar</strong> y la &times; que quita lo elegido (en un móvil están siempre a la vista). Elige una tarifa de la lista (filtrada por la ciudad del día; en un día en que cambias de hotel, embarcas o dejas un barco, los servicios de hotel ofrecen las dos ciudades; si no hay nada en la ciudad, <strong>Elegir de todas las ciudades</strong>). Las propinas se añaden solas según la ocasión y la ciudad, a partir de tu hoja de propinas, y tus propios cambios se conservan; <strong>Otros (grupo)</strong> y <strong>Otros (por persona)</strong> aceptan un importe escrito. Al elegir un hotel se añaden sus comidas según su régimen. En un día con dos ciudades, <strong>Segundo guía</strong> da a cada ciudad su propio guía.
        </p>
        <p className="text-gray-600">
          Cada día tiene un tipo &mdash; llegada, visitas, traslado, crucero, libre o salida. El menú &#8942; del día tiene <strong>Qué ocurre este día</strong> (entrada en el hotel, aeropuerto, visitas, carretera o vuelo), <strong>Guardar como bloque de día</strong> para reutilizarlo y <strong>Quitar día</strong>. <strong>Abrir todos los días</strong> / <strong>Cerrar todos los días</strong> y la barra de días te llevan por el viaje.
        </p>
      </section>

      {/* Writing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Escribir los días</h2>
        <p className="text-gray-600 mb-3">
          El título y la descripción de cada día son lo que el cliente lee en el itinerario, en la página compartida y en el PDF. <strong>Escribir descripciones</strong> (encima de los días) las escribe a partir de lo que incluye cada día y de tu <Link href={es('/docs/content-library')} className="text-primary-600 hover:underline">Biblioteca de contenidos</Link>, siguiendo tus Normas de redacción:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Escribe solo los días sin descripción, así que tus propias palabras se quedan. Un título que elegiste se conserva; «Día 3» o solo la ciudad se sustituye.</li>
          <li>La descripción de un día muestra una línea: <strong>Leer y editar</strong> la abre. <strong>Reescribir desde la biblioteca</strong>, ahí mismo, vuelve a escribir ese día, después de preguntar.</li>
          <li>Después de leer un chat o un correo, los días llevan las descripciones breves del lector, y se te ofrece escribirlas todas a partir de tu biblioteca.</li>
          <li>Debajo de cada día escrito, <em>De tu biblioteca</em> indica las entradas que ha usado. Lo elegido para lo que tu biblioteca no tiene entrada aparece encima de los días, para añadirlo a la Biblioteca de contenidos.</li>
          <li>El texto nunca menciona precios, y solo describe lo que incluye el día. Edítalo con libertad; <strong>Guardar</strong> lo guarda. Cada ejecución cuenta como una generación de IA.</li>
        </ul>
      </section>

      {/* Pricing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">El precio</h2>
        <p className="text-gray-600">
          En cuanto algo tiene precio, la barra de abajo muestra siempre el precio de venta, el precio por persona, el coste y el recargo (venta menos coste), junto al botón de guardar. Cómo se forma el precio: <Link href={es('/docs/b2c-pricing')} className="text-primary-600 hover:underline">Precios B2C</Link>.
        </p>
      </section>

      {/* Saving */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Guardar</h2>
        <p className="text-gray-600 mb-3">
          <strong>Guardar como itinerario</strong> (B2C) o <strong>Guardar como presupuesto B2B</strong> guarda el viaje como un itinerario (código <strong>ITN-S-2026-&hellip;</strong>) con sus días y servicios. Al guardar:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Cada servicio recibe su precio de tus tarifas tal como están ahora. Si una tarifa ha cambiado desde que la elegiste, el viaje se guarda con la tarifa de hoy y se te dice cuál; una línea cuya tarifa ya no existe conserva su precio, y también se te avisa.</li>
          <li>En B2C, el cliente se enlaza o se añade a tus clientes como Cliente potencial, y se crea un <strong>presupuesto B2C</strong> &mdash; o se recalcula el precio del presupuesto abierto del itinerario</li>
          <li>En B2B, se crean el presupuesto B2B y una plantilla de tour, y se abre la calculadora B2B (mira <Link href={es('/docs/b2b-import')} className="text-primary-600 hover:underline">Convertir itinerarios a B2B</Link>)</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Después, el botón dice <strong>Actualizar itinerario y presupuesto</strong> (con el cambio de precio) o <strong>Actualizar presupuesto B2B</strong>, y <strong>Ver el itinerario</strong> a su lado, o <strong>Ver presupuesto</strong> en <strong>Más</strong>, te lleva allí.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/itinerary-creation" language="es" />
    </div>
  )
}
