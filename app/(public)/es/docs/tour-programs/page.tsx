// Spanish copy of app/(public)/docs/tour-programs/page.tsx. English as of: 304ad6400030
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/tour-programs', 'es')

export default function TourProgramsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Gestor de tours</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Gestor de tours</h1>
      <p className="text-gray-600 mb-8">
        El Gestor de tours (en la página se titula <strong>Gestor de programas de tours</strong>) guarda tu
        catálogo: tours reutilizables con su programa día a día, y las variantes que les ponen precio
        para los colaboradores. Está en <strong>Productos &rarr; Tours</strong> en el menú lateral (administradores y responsables).
      </p>

      {/* Concepts */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Conceptos clave</h2>
        <div className="space-y-4">
          <div className="border border-gray-200 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-1">Tour (plantilla)</h3>
            <p className="text-sm text-gray-600">
              El programa en sí: un nombre, un código, el tipo, la temática, la duración, las ciudades y el
              itinerario día a día que lee el cálculo de precios &mdash; la ciudad, la noche, las comidas, las visitas y
              los desplazamientos de cada día. Ejemplo: «El Cairo y Alejandría en 4 días».
            </p>
          </div>
          <div className="border border-gray-200 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-1">Variante</h3>
            <p className="text-sm text-gray-600">
              Una forma de vender el tour: una de tus categorías de servicio (de tu vocabulario), privado o
              compartido, con un rango de pasajeros. Un tour tiene como máximo una variante por categoría.
            </p>
          </div>
        </div>
        <Tip>
          <strong>Flujo:</strong> Tour &rarr; Variante &rarr; Calculadora B2B &rarr; presupuesto para el colaborador. El tour
          guarda los días; la variante dice en qué categoría y para cuántas personas se calcula el precio.
        </Tip>
      </section>

      {/* Viewing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La lista</h2>
        <ul className="list-disc list-inside space-y-1 text-gray-700 mb-3">
          <li><strong>Tarjetas de cifras</strong> &mdash; total de tours, variantes, activos y destacados (de todos los tours, no solo de los filtrados)</li>
          <li><strong>Buscar</strong> &mdash; encuentra un tour por su nombre, su código o su ciudad</li>
          <li><strong>Filtros</strong> &mdash; <strong>Temática</strong> y <strong>Tipo</strong> (tu vocabulario), y un interruptor <strong>Solo activos / Mostrar todos</strong></li>
          <li><strong>Vistas</strong> &mdash; tabla, tarjetas o lista compacta</li>
          <li><strong>Cabecera</strong> &mdash; <strong>Añadir tour</strong>, el menú <strong>Importar / Exportar</strong>, <strong>Ver los tours</strong> (abre el Inventario de tours) y <strong>&larr; Tarifas</strong> (abre el resumen de Tarifas)</li>
        </ul>
        <p className="text-gray-600 mb-3">
          La tabla tiene las columnas <strong>Tour, Tipo, Duración, Ciudades, Variantes, Estado,
          Acciones</strong>. Las acciones de cada tour son <strong>Editar días</strong> (el icono del calendario),{' '}
          <strong>Editar</strong>, <strong>Duplicar</strong> y <strong>Eliminar</strong>; las vistas de tarjetas y
          compacta ofrecen las mismas.
        </p>
        <ScreenshotPlaceholder caption="Tour Programs Manager: stat cards, search, Theme/Type filters, and the tour table" />
      </section>

      {/* Creating */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Crear un tour</h2>
        <h3 className="text-lg font-medium text-gray-900 mb-2">1. Añadir tour</h3>
        <p className="text-gray-600 mb-3">
          <strong>Añadir tour</strong> abre un formulario en tres pasos:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Datos básicos</strong> &mdash; nombre, código (se crea solo si lo dejas en blanco), tipo, temática, duración, ciudades, nivel físico, descripción breve y larga, Destacado y Activo.</li>
          <li><strong>Detalles</strong> &mdash; puntos destacados, monumentos principales (con buscador), el <strong>Itinerario día a día</strong>, qué incluye y qué no incluye, y para quién es ideal.</li>
          <li><strong>Variantes</strong> &mdash; marca las categorías con las que empezar, privado o compartido para cada una.</li>
        </ol>
        <p className="text-gray-600 mb-4">
          <strong>Crear tour y variantes</strong> guarda el tour y sus primeras variantes
          a la vez. Un tour no tiene campo de imagen: las fotos llegan con la hoja de tours (Image URL,
          Gallery URLs).
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-2">2. Duplicar un tour que ya existe</h3>
        <p className="text-gray-600 mb-4">
          <strong>Duplicar</strong> copia los datos y los días de un tour con un código nuevo, con el nombre
          «&hellip; (Copy)». Sus variantes no se copian: añádelas a la copia.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-2">3. Desde un presupuesto B2B en Crear presupuesto</h3>
        <p className="text-gray-600 mb-3">
          Al guardar un viaje en <strong>Crear presupuesto</strong> en modo <strong>B2B</strong> se crea un tour
          a partir de él cuando se guarda el presupuesto B2B, con una variante en la categoría del viaje, y se abre la
          Calculadora B2B en esa variante (consulta{' '}
          <Link href={es('/docs/b2b-import')} className="text-primary-600 hover:underline">Convertir itinerarios a B2B</Link>).
          Hay un tour de este tipo por itinerario, con el código <code>TPL-&lt;itinerary code&gt;</code>.
        </p>
        <Tip>
          <strong>Nota:</strong> el tour guarda la estructura de días del viaje &mdash; ciudades, comidas,
          días y noches de crucero &mdash; y no sus hoteles ni sus precios. Al guardar otra vez el viaje en modo B2B
          se actualizan los días, la duración y las ciudades del tour a partir del viaje (el presupuesto B2B se calcula
          con ellos); su nombre, tipo, descripción y Activo / Destacado se quedan como los pusiste aquí. Al guardar
          en otra categoría se añade una variante para ella.
        </Tip>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-2">4. Desde una hoja de cálculo</h3>
        <p className="text-gray-600 mb-3">
          Muchos tours a la vez entran por el menú <strong>Importar / Exportar</strong>: una hoja de tours
          (una fila por tour) y una hoja de días (una fila por día), unidas por el código del tour. Importa
          primero los tours y después sus días.
        </p>
        <Tip>
          El procedimiento, las columnas y las reglas que aplica la importación están en{' '}
          <Link href={es('/docs/importing-tours')} className="text-primary-600 hover:underline">Importar tours</Link>.
          El funcionamiento común con proveedores y tarifas está en{' '}
          <Link href={es('/docs/bulk-csv')} className="text-primary-600 hover:underline">Importación masiva (CSV)</Link>.
        </Tip>
        <ScreenshotPlaceholder caption="The tour form's Details step with the Day-by-Day Itinerary" />
      </section>

      {/* Days */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Editar los días</h2>
        <p className="text-gray-600 mb-3">
          <strong>Editar días</strong> (el icono del calendario) abre el tour en su paso <strong>Detalles</strong>,
          en el <strong>Itinerario día a día</strong>. Ahí puedes añadir, editar o quitar un día; en cada
          uno indicas:
        </p>
        <ul className="list-disc list-inside space-y-1 text-gray-700 mb-3">
          <li>la <strong>ciudad</strong> y la <strong>noche</strong> &mdash; hotel, crucero, ninguna o en ruta</li>
          <li>las tres <strong>comidas</strong> &mdash; incluida, en un restaurante o no incluida</li>
          <li>los <strong>monumentos</strong>, elegidos de tus entradas, y las <strong>actividades</strong></li>
          <li>los <strong>desplazamientos</strong> &mdash; un vuelo, un tren o un tren nocturno y su ruta, una excursión de un día desde otra ciudad, la duración de las visitas y el transporte del día</li>
          <li>un <strong>hotel por categoría</strong> cuando el tour nombra sus hoteles</li>
        </ul>
        <p className="text-gray-600 mb-3">
          <strong>Rellenar desde un bloque</strong> empieza un día a partir de uno de tus{' '}
          <strong>Bloques de día</strong> (Ajustes &rsaquo; Creación de viajes &rsaquo; Bloques de día). Una vista previa muestra lo que costará
          el transporte del día. Pulsa <strong>Guardar cambios</strong> para guardar.
        </p>
      </section>

      {/* Variations */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Gestionar las variantes</h2>
        <p className="text-gray-600 mb-3">
          En la vista de tabla, despliega un tour para ver sus variantes. Cada una muestra:
        </p>
        <ul className="list-disc list-inside space-y-1 text-gray-700 mb-3">
          <li>el <strong>nombre de la variante</strong>, con el color de su categoría</li>
          <li><strong>privado o compartido</strong>, y el <strong>rango de pasajeros</strong></li>
          <li>un icono de <strong>editar</strong> &mdash; cambia o elimina la variante</li>
          <li>un icono de <strong>calculadora</strong> &mdash; abre la Calculadora B2B en esta variante</li>
          <li><strong>Opciones</strong> &mdash; los servicios opcionales y las mejoras que vende esta variante</li>
        </ul>
        <p className="text-gray-600 mb-3">
          <strong>Añadir variante</strong> (o <strong>Añadir variantes</strong> en un tour que no tiene ninguna) abre
          una lista de tus categorías: marca una o varias, elige privado o compartido para cada una y créalas.
          El rango de pasajeros, el vehículo, el alojamiento y el nivel de comidas salen de los valores por defecto de cada categoría. Una
          categoría que el tour ya tiene se omite, y el mensaje lo dice.
        </p>
        <p className="text-gray-600">
          El icono de <strong>editar</strong> de una variante cambia su nombre, privado o compartido, el rango de
          pasajeros y Activo, o la elimina (sus opciones y sus precios se van con ella). Si se crearon presupuestos B2B o
          salidas a partir de ella, se te dice cuántos y se te vuelve a preguntar: conservan sus propios
          precios, pero dejan de estar enlazados con ella. La categoría no se puede cambiar &mdash; añade en su lugar una variante en la
          otra categoría.
        </p>
      </section>

      {/* Status */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Activo y Destacado</h2>
        <ul className="list-disc list-inside space-y-1 text-gray-700">
          <li><strong>Activo</strong> &mdash; aparece en el Inventario de tours y se ofrece cuando creas una salida.</li>
          <li><strong>Inactivo</strong> &mdash; queda fuera de los dos, y oculto aquí hasta que cambias <strong>Solo activos</strong> a <strong>Mostrar todos</strong>. Sus variantes se pueden seguir calculando en la Calculadora B2B.</li>
          <li><strong>Destacado</strong> &mdash; una insignia con una estrella, cuenta en la tarjeta Destacados y aparece primero en el Inventario de tours.</li>
        </ul>
      </section>

      {/* Tour Inventory */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Inventario de tours</h2>
        <p className="text-gray-600 mb-3">
          <strong>Productos &rarr; Inventario</strong> (o <strong>Ver los tours</strong>) es el
          catálogo tal como lo consulta el equipo &mdash; dentro de la aplicación, no es una página pública. Muestra tus
          tours activos, con los destacados primero, y tarjetas con el número de tours, cuántos tienen precio,
          las temáticas y el precio «desde» más bajo.
        </p>
        <ul className="list-disc list-inside space-y-1 text-gray-700 mb-3">
          <li>Busca por nombre, descripción o ciudad; filtra por categoría (tus categorías) y por temática.</li>
          <li>Cada tarjeta muestra las ciudades, las categorías, el rango de pasajeros y la duración; su precio se carga un momento después, en tu moneda.</li>
          <li><strong>Ver detalles</strong> abre el tour: descripción, puntos destacados, el itinerario día a día, qué incluye y qué no incluye, y un precio para el número de viajeros, la fecha del viaje y el tipo de pasaporte que elijas (lo calcula la Calculadora B2B).</li>
        </ul>
      </section>

      {/* Departures */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Programar salidas</h2>
        <p className="text-gray-600">
          Un tour es el <em>qué</em>; <strong>Salidas</strong> (Operaciones &rarr; Salidas)
          es el <em>cuándo</em>. Una salida se crea sobre uno de tus tours activos (o con un nombre
          propio). Consulta <Link href={es('/docs/tasks-departures')} className="text-primary-600 hover:underline">Tareas, salidas y capacidad</Link>.
        </p>
      </section>

      <p className="text-gray-600 mb-10">
        Para mostrar estos tours al público, consulta <Link href={es('/docs/website')} className="text-primary-600 hover:underline">Tu sitio web</Link>.
      </p>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/tour-programs" language="es" />
    </div>
  )
}
