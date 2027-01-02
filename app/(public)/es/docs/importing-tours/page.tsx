// Spanish copy of app/(public)/docs/importing-tours/page.tsx. English as of: 5148ce41f2ce
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/importing-tours', 'es')

export default function ImportingToursPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Importar tours</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Importar tours desde hojas de cálculo</h1>
      <p className="text-gray-600 mb-8">
        Un tour son <strong>dos hojas</strong>, no una: el tour en sí y su itinerario día a día.
        Las une el código del tour. Esta página es el procedimiento completo &mdash; qué va en
        cada archivo, en qué orden se suben y las reglas que aplica la importación para que lo que entra sea
        exactamente lo que has escrito.
      </p>

      {/* Two sheets */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Dos hojas, un tour</h2>
        <p className="text-gray-600 mb-3">
          Las dos están en el menú <strong>Importar / Exportar</strong>, en la parte de arriba del Gestor de tours
          (Productos &rarr; Tours).
        </p>
        <div className="overflow-x-auto mb-4">
          <table className="min-w-full text-sm border border-gray-200 rounded-lg">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-left font-medium text-gray-700">Hoja</th>
                <th className="px-4 py-2 text-left font-medium text-gray-700">Opciones del menú</th>
                <th className="px-4 py-2 text-left font-medium text-gray-700">Qué contiene</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              <tr>
                <td className="px-4 py-3 font-medium text-gray-900">Hoja de tours</td>
                <td className="px-4 py-3 text-gray-700">Hoja de ejemplo &middot; Exportar tours &middot; Importar tours</td>
                <td className="px-4 py-3 text-gray-700">El tour en sí, una fila por tour: código, nombre, tipo, duraciones, ciudades, temática, puntos destacados, qué incluye, descripciones, imágenes e indicadores.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-gray-900">Hoja de días</td>
                <td className="px-4 py-3 text-gray-700">Hoja de días de ejemplo &middot; Exportar días &middot; Importar días: sustituye los itinerarios</td>
                <td className="px-4 py-3 text-gray-700">El itinerario: <strong>una fila por día</strong> &mdash; ciudad, noche, las tres comidas, monumentos, desplazamientos, visitas y los indicadores de servicio.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600 mb-3">
          ¿Por qué dos? Un día es un registro por sí mismo &mdash; tres comidas, una noche, monumentos, desplazamientos,
          varios indicadores &mdash; y un tour tiene varios. Eso no cabe en una sola fila de una
          hoja de cálculo sin inventar dentro de una celda un código que nadie puede editar con seguridad. Los proveedores
          tienen una hoja de propiedades aparte por el mismo motivo.
        </p>
        <Tip>
          Una hoja de tours por sí sola importa un tour <strong>sin días</strong>. Sin días no hay
          noches ni comidas, ni nada con lo que calcular el precio: el tour muestra un aviso de que le falta el
          «itinerario día a día» en lugar de un precio hasta que llegan sus días.
        </Tip>
        <ScreenshotPlaceholder caption="The Tour Manager's Import / Export menu: the tours sheet items above, the days sheet items below" />
      </section>

      {/* Procedure */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">El procedimiento</h2>
        <ol className="list-decimal list-inside space-y-3 text-gray-700 mb-4">
          <li>
            <strong>Consigue los dos archivos.</strong> Para tours nuevos, descarga <strong>Hoja de ejemplo</strong> y{' '}
            <strong>Hoja de días de ejemplo</strong> &mdash; cada una tiene una fila de ejemplo, y las dos usan el mismo
            código de muestra. Para tours que ya existen, usa <strong>Exportar tours</strong> y{' '}
            <strong>Exportar días</strong>.
          </li>
          <li>
            <strong>Rellénalos.</strong> Da al tour un código real en la columna <em>Code</em> de la
            hoja de tours y pon el <em>mismo</em> código en la columna <em>Template Code</em> de cada
            una de las filas de sus días. Ese código es el enlace.
          </li>
          <li>
            <strong>Importa primero la hoja de tours</strong>, con <strong>Importar tours</strong>.
          </li>
          <li>
            <strong>Después importa los días</strong>, con <strong>Importar días</strong>. El orden importa: una
            hoja de días nunca crea un tour, solo rellena uno que ya existe. Antes de sustituir
            nada, la importación muestra cuántos tours y días contiene el archivo, cuántas filas va a
            omitir y por qué, y las columnas que no va a leer &mdash; y te pide que confirmes.
          </li>
        </ol>
        <p className="text-gray-600">
          Después abre el tour (el botón del calendario de su fila) y comprueba el{' '}
          <strong>Itinerario día a día</strong> en la pestaña <strong>Detalles</strong>: el número de días y
          las comidas de cada día deben decir exactamente lo que decía tu hoja.
        </p>
      </section>

      {/* Tours sheet */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La hoja de tours</h2>
        <p className="text-gray-600 mb-3">
          Las columnas obligatorias son <strong>Code</strong>, <strong>Name</strong>, <strong>Type</strong> y{' '}
          <strong>Duration Days</strong>. Las demás son opcionales: Duration Nights, Duration Hours,
          Accommodation Nights, Cities, Destinations, Theme, Physical Level, Age Suitability, Best For,
          Highlights, Main Attractions, Inclusions, Exclusions, Short Description y Long Description, Image URL,
          Gallery URLs, Default Transport Service, Transport City, Pickup Required, Featured y Active.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>
            <strong>Las listas</strong> &mdash; ciudades, puntos destacados, monumentos, qué incluye, para quién es ideal y
            similares &mdash; se separan con punto y coma (un <code>|</code> también separa, así que no lo uses en
            el texto).
          </li>
          <li>
            <strong>Type, Theme, Physical Level, Best For</strong> salen de{' '}
            <Link href={es('/docs/vocabulary')} className="text-primary-600 hover:underline">tu vocabulario</Link>.
            Puedes escribir la palabra que ves en el formulario («Visita de un día») o su clave
            (<code>day_tour</code>). Un valor que no coincide con nada se rechaza indicando cuál es, con la lista de tus
            opciones válidas &mdash; nunca se guarda como algo que el formulario no puede mostrar.
          </li>
          <li>
            <strong>Los números</strong> son números enteros; <strong>Featured, Active, Pickup Required</strong>{' '}
            admiten <code>true</code> o <code>false</code> (yes / no y 1 / 0 también valen). Cualquier otra cosa
            &mdash; «two», «2.5», «ture» &mdash; hace que se rechace la fila,
            en lugar de leerse como vacío o como false.
          </li>
          <li>
            <strong>Image URL y Gallery URLs</strong> son la única forma de dar fotos a un tour: el
            formulario del Gestor de tours no tiene campo de imagen.
          </li>
          <li>
            <strong>Meals Included</strong> se escribe al exportar y <em>se ignora al importar</em>. Se
            calcula a partir de los días, así que puede describir el tour pero nunca contradecirlo. Las comidas van
            en la hoja de días.
          </li>
          <li>
            Los encabezados de las columnas son flexibles (se aceptan «Tour Code» y «Days») y
            el orden no importa. Las columnas que la importación no lee se <strong>nombran</strong> en el
            resultado; nunca se descartan en silencio.
          </li>
        </ul>
      </section>

      {/* Days sheet */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La hoja de días</h2>
        <p className="text-gray-600 mb-3">
          Las columnas obligatorias son <strong>Template Code</strong> y <strong>Day</strong>. Los días de un
          tour tienen que ir <strong>1, 2, 3 &hellip;</strong> sin huecos ni repeticiones (el orden de las filas no
          importa; el conjunto tiene que estar completo).
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-2">Todas las comidas de todos los días, indicadas</h3>
        <p className="text-gray-600 mb-3">
          Una comida es una línea de coste y parte del acuerdo con el cliente, así que{' '}
          <strong>Breakfast</strong>, <strong>Lunch</strong> y <strong>Dinner</strong> tienen que ser una de
          tres palabras en cada fila. Una celda en blanco se rechaza; no se lee como «none».
        </p>
        <div className="overflow-x-auto mb-4">
          <table className="min-w-full text-sm border border-gray-200 rounded-lg">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-left font-medium text-gray-700">Valor</th>
                <th className="px-4 py-2 text-left font-medium text-gray-700">Significado</th>
                <th className="px-4 py-2 text-left font-medium text-gray-700">¿Tiene precio?</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              <tr><td className="px-4 py-3 font-mono text-gray-900">included</td><td className="px-4 py-3 text-gray-700">En la tarifa del hotel o del crucero (régimen de comidas)</td><td className="px-4 py-3 text-gray-700">Dentro de la tarifa de la habitación</td></tr>
              <tr><td className="px-4 py-3 font-mono text-gray-900">external</td><td className="px-4 py-3 text-gray-700">Llevas al grupo a un restaurante</td><td className="px-4 py-3 text-gray-700"><strong>Sí</strong> &mdash; por persona, según tus tarifas de comidas</td></tr>
              <tr><td className="px-4 py-3 font-mono text-gray-900">none</td><td className="px-4 py-3 text-gray-700">No incluida; el cliente se organiza por su cuenta</td><td className="px-4 py-3 text-gray-700">No</td></tr>
            </tbody>
          </table>
        </div>
        <Tip>
          <strong>external es un coste, no «por cuenta del cliente»</strong> &mdash; por cuenta del cliente es{' '}
          <code>none</code>. Cualquier comida puede ser en un restaurante, también el desayuno: los viajeros que aterrizan
          antes de la hora de entrada al hotel comen en algún sitio.
        </Tip>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-2">Cada día dice si tiene visitas</h3>
        <p className="text-gray-600 mb-3">
          Un día enumera sus <strong>Attractions</strong>, pone <strong>Guide</strong> en true, o pone{' '}
          <code>none</code> en <strong>Sightseeing</strong>. Un día que no hace ninguna de estas cosas se rechaza
          &mdash; también un día de salida, así que ponle <code>none</code>. Poner <code>none</code> y a la vez
          enumerar monumentos o un guía también se rechaza. Un día en el aire queda exento. (A una hoja guardada
          antes de que existiera la columna Sightseeing no se le aplica esta regla.)
        </p>
        <p className="text-gray-600 mb-3">
          Un día de <strong>coche y guía</strong> (coche, guía, agua y la propina del conductor durante un máximo de ocho horas, sin
          ruta fija) pone <code>guide_only</code> en <strong>Sightseeing</strong>. El guía y el vehículo tienen precio y no se
          venden entradas, así que el tour no se marca como incompleto por no nombrar monumentos. <code>guide_only</code>{' '}
          junto a monumentos enumerados se rechaza.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-2">Las demás columnas</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Title</strong> y <strong>Description</strong> &mdash; el título y el texto del día.</li>
          <li><strong>City</strong> &mdash; una sola ciudad. «Cairo; Luxor» se rechaza: un día con desplazamiento está en la ciudad en la que termina.</li>
          <li><strong>Accommodation</strong> &mdash; <code>hotel</code>, <code>cruise</code>, <code>none</code>, o <code>in_the_air</code> para un vuelo nocturno. Las noches se cuentan a partir de estos valores, no de Duration Nights. Un día de salida es <code>none</code>. En blanco significa que el día no lo dice, y el cálculo de precios lo deduce.</li>
          <li><strong>Attractions</strong> &mdash; nombres, separados con punto y coma, que se emparejan por nombre con tus tarifas de monumentos.</li>
          <li><strong>Transport</strong> &mdash; <code>road</code> (el valor por defecto), <code>flight</code>, <code>train</code> o <code>sleeping_train</code>. Un vuelo o un tren diurno va de la ciudad del día <em>anterior</em> a la de este; un tren nocturno sale de la ciudad de este día hacia la siguiente. <strong>Leg From / Leg To</strong> dan a un billete su propia ruta, y se rechazan en un día por carretera.</li>
          <li><strong>Assist At Departure / Arrival</strong> &mdash; <code>yes</code> o <code>no</code>, asistencia en el aeropuerto solo en un día de vuelo.</li>
          <li><strong>Transport Lines, Road Transfers, Cruise Boarding Assist, Cruise Leaving Assist, Local Transfer, Day Trip From, Sightseeing Length</strong> &mdash; los mismos ajustes que el editor de días del Gestor de tours. En blanco los deja en manos de las reglas habituales.</li>
          <li><strong>Pickup Zone</strong> &mdash; la zona de la ciudad del día en la que recoge su transporte, para un día sin noche de hotel en esa ciudad (un día de crucero). En blanco significa la zona del hotel de los viajeros, o la zona por defecto de la ciudad.</li>
          <li><strong>Airport Arrival / Departure, Hotel Check-in / Check-out, Guide</strong> &mdash; <code>true</code> o <code>false</code> (yes / no y 1 / 0 también valen). Cualquier otra cosa hace que se rechace la fila.</li>
        </ul>
      </section>

      {/* Rules */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Lo que la importación hace y lo que no</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Las filas de tours se actualizan por código.</strong> Un código que ya existe se actualiza; un código nuevo se crea. Los códigos coinciden sin importar mayúsculas o minúsculas. Volver a importar nunca toca los días que ya has preparado.</li>
          <li><strong>Una celda en blanco vacía el campo; una columna que falta lo deja como está.</strong> Si vacías Image URL en una hoja exportada, el tour pierde su imagen; si quitas la columna de la hoja, la imagen se queda. (Un Duration Nights en blanco se lee como 0; una columna de sí/no en blanco conserva su valor.)</li>
          <li><strong>Una hoja de días sustituye el itinerario entero</strong> de cada tour que nombra, y no toca ningún tour que no nombra. Exporta de nuevo antes de editar, en lugar de reutilizar un archivo antiguo.</li>
          <li><strong>Un día rechazado rechaza todo su tour.</strong> Escribir los demás días eliminaría el rechazado, así que ese tour conserva su itinerario actual hasta que se corrige la hoja.</li>
          <li><strong>No se supone nada.</strong> Una fila con un problema se rechaza con el motivo, y el resto del archivo se importa igualmente. El resultado nombra el primer motivo; corrígelo y vuelve a importar para ver el siguiente.</li>
          <li><strong>La fila de ejemplo se omite.</strong> Cualquier código que empiece por <code>EXAMPLE-</code> se ignora, así que subir una hoja de ejemplo sin editar no crea nada &mdash; y si <em>todas</em> las filas siguen siendo de ejemplo, la importación lo dice en lugar de indicar que «no hay nada que hacer».</li>
          <li><strong>Un código solo puede aparecer una vez</strong> en una hoja de tours; una repetición se rechaza.</li>
          <li><strong>Los códigos son tuyos.</strong> Dos organizaciones pueden usar el mismo código de tour sin chocar.</li>
          <li><strong>Quién puede importar:</strong> administradores y responsables, como en el resto del Gestor de tours.</li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/importing-tours" language="es" />
    </div>
  )
}
