// Spanish copy of app/(public)/docs/tours-rates/page.tsx. English as of: ec2034322961
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/tours-rates', 'es')

const CATEGORIES: Array<{ group: string; name: string; what: string }> = [
  { group: 'Alojamiento', name: 'Hoteles', what: 'Por ciudad, su zona dentro de la ciudad (cuando la ciudad tiene zonas), categoría y régimen. Los precios son periodos de tarifa con fechas (hasta 24): por persona en doble, suplemento individual, descuento de la triple — cada uno para pasaportes de la UE y de fuera de la UE — y suplementos de habitación opcionales (una vista, un régimen de comidas) con precios de temporada baja, alta y máxima, que se ofrecen en Crear presupuesto, en Servicios de hotel, en las noches de ese hotel. Un hotel por ciudad y categoría puede marcarse con la estrella de Preferido.' },
  { group: 'Alojamiento', name: 'Cruceros por el Nilo', what: 'Por barco y camarote, con las duraciones de la travesía y los días en que sale, las ciudades de embarque y de desembarque, las comidas y las visitas, en periodos con fechas. Un barco preferido por categoría, ruta y duración de la travesía.' },
  { group: 'Alojamiento', name: 'Trenes cama', what: 'Por ruta y cabina: tarifas de ida y de ida y vuelta, un billete del guía, horarios y temporada.' },
  { group: 'Alojamiento', name: 'Servicios de hotel', what: 'Maletero, ayuda en la entrada y en la salida y servicios parecidos, por categoría de hotel; con precio por grupo, por persona o por unidad.' },
  { group: 'Transporte y entradas', name: 'Transporte', what: 'Una ruta — un tour de día completo, de medio día, un traslado de aeropuerto o entre ciudades — con una tarifa y un rango de pasajeros por vehículo (tus tipos de vehículo), su zona de recogida (cuando la ciudad tiene zonas) y, en un día completo o medio día, los lugares que incluye. Varias fichas o empresas pueden servir para el mismo trayecto; marca con la estrella la que deben usar los presupuestos.' },
  { group: 'Transporte y entradas', name: 'Vuelos', what: 'Tarifas nacionales e internacionales por ruta, aerolínea y clase: tarifa base y tasas, equipaje, número de vuelo y horarios, un billete del guía.' },
  { group: 'Transporte y entradas', name: 'Trenes', what: 'Trenes diurnos por ruta y clase, con un billete del guía.' },
  { group: 'Transporte y entradas', name: 'Servicios de aeropuerto', what: 'Recibimiento y otras asistencias, por aeropuerto (cualquier código IATA) y sentido; por grupo, por persona o por unidad.' },
  { group: 'Guías y servicios', name: 'Guías turísticos', what: 'Por idioma, nivel (tus propios niveles: el primero es el que pide un presupuesto por defecto), ciudad y tipo de día (día completo, medio día, recibimiento), para un guía local o un guía acompañante. Un precio puede valer para varias ciudades y varios idiomas. Una tarifa sin ciudad (Cualquier ciudad) pone precio a todos los días cuya ciudad no tiene una propia: un solo precio de guía acompañante para todo el viaje.' },
  { group: 'Guías y servicios', name: 'Comidas', what: 'Por restaurante, ciudad y categoría, y las comidas a las que se aplica el precio: una fila puede servir para el almuerzo y para la cena. Un restaurante preferido por categoría y comida.' },
  { group: 'Guías y servicios', name: 'Monumentos', what: 'Entradas: un precio, descuentos de niño y de estudiante, vinculadas a un proveedor de tipo Lugares de interés (como el Consejo Supremo de Antigüedades). Un Extra opcional queda fuera del precio automático; Vender como extra permite a los viajeros añadirlo después de reservar.' },
  { group: 'Guías y servicios', name: 'Actividades', what: 'El catálogo de Actividades y extras: por persona, por unidad (una barca para seis), una tarifa fija, o por tramos según el tamaño del grupo.' },
  { group: 'Guías y servicios', name: 'Paquetes terrestres', what: 'Un viaje de varios días que se compra a un solo proveedor a un solo precio por persona — el safari por el desierto de Bahariya, por ejemplo: sus días, dónde se pasa cada noche (campamento en el desierto u hotel), las comidas de cada día, y si incluye el coche desde la ciudad de salida y de vuelta a ella, un 4x4, el guía y las entradas (y de qué lugares). Se cobra una vez en un presupuesto; en sus días, lo que incluye no se vuelve a cobrar.' },
  { group: 'Costes', name: 'Propinas', what: 'Por función, situación (tour de un día, crucero…), ciudad opcional y unidad (por día, servicio, noche, crucero o persona). Una propina de guía puede ser solo para guías de un idioma. Una fila con ciudad gana a la fila de cualquier ciudad.' },
  { group: 'Costes', name: 'Costes fijos', what: 'Costes por persona y día de visitas. El cálculo de precios lee el coste del agua; tu propia fila sustituye al valor común por defecto.' },
]

export default function ToursRatesPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Tours y tarifas</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-6">Tours y tarifas</h1>

      {/* Tour Inventory */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Inventario de tours</h2>
        <p className="text-gray-600">
          Los tours ya preparados se consultan en <strong>Productos &rarr; Inventario</strong> (Inventario de tours) y se crean y
          se editan en el <strong>Gestor de tours</strong> (<strong>Productos &rarr; Tours</strong>); los dos se explican en{' '}
          <Link href={es('/docs/tour-programs')} className="text-primary-600 hover:underline">Gestor de tours</Link>.
          Para programar salidas con fecha de un tour, usa <strong>Operaciones &rarr; Salidas</strong>.
        </p>
        <DocScreenshot src="/docs/tours-rates/tours-list.webp" alt="Página Inventario de tours con los filtros de categoría y las fichas de los tours" />
      </section>

      {/* Rates */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Tarifas</h2>
        <p className="text-gray-600 mb-4">
          Tus tarifas de compra están en <strong>Ajustes &rsaquo; Tarifas</strong> (administradores y responsables):
          quince hojas de tarifas en cuatro grupos &mdash; Alojamiento, Transporte y entradas, Guías y servicios, Costes.
          Los costes de tus proveedores se quedan con los administradores y los responsables: los miembros ponen precio a los presupuestos en Crear presupuesto sin
          poder abrir ni exportar las hojas de tarifas, y los usuarios de solo lectura no ven ningún coste.
          Hay tres maneras de llegar a una hoja:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>El menú de Ajustes</strong> &mdash; cada grupo es un título desplegable debajo de <strong>Resumen de tarifas</strong> y <strong>Revisión de tarifas</strong>; ábrelo para ver sus hojas. Un grupo que abres se queda abierto.</li>
          <li><strong>Resumen de tarifas</strong> &mdash; todas las hojas por grupo, con su número de tarifas y cuándo cambió por última vez.</li>
          <li><strong>&#8984;K</strong> &mdash; escribe el nombre de la hoja («hoteles», «propinas») y pulsa Intro.</li>
        </ul>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Página</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Qué contiene una tarifa</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              {CATEGORIES.map((c, i) => (
                <tr key={c.name} className={`border-b border-gray-100 ${i % 2 ? 'bg-gray-50/50' : ''}`}>
                  <td className="px-4 py-2.5 font-medium align-top whitespace-nowrap">{c.name}<div className="text-xs font-normal text-gray-400">{c.group}</div></td>
                  <td className="px-4 py-2.5">{c.what}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Añadir y editar</h3>
        <p className="text-gray-600 mb-3">
          Las tarifas se añaden y se cambian en su propia página: <strong>Añadir</strong> abre el formulario, el lápiz
          edita una tarifa, <strong>Duplicar</strong> empieza una nueva a partir de ella. Una tarifa se puede desactivar
          (Activo) en lugar de eliminarla; las páginas tienen búsqueda y filtros, y un interruptor para mostrar
          también las tarifas inactivas. La mayoría de las páginas vinculan una tarifa a su <Link href={es('/docs/suppliers')} className="text-primary-600 hover:underline">proveedor</Link>{' '}
          &mdash; y, en hoteles, barcos y trenes, a la propiedad del proveedor.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Varios proveedores para lo mismo.</strong> Dos empresas de transporte pueden poner precio las dos a
          Alejandría &rarr; El Cairo en sedán, cada una en su propia fila. Cuando más de una empresa pone precio a una ruta,
          la fila muestra una estrella: marca con ella la que deben usar los presupuestos. Con exactamente una marcada, los precios la usan; con
          ninguna o con varias, el presupuesto muestra un hueco con los nombres de las empresas en lugar de adivinar &mdash; la misma regla que
          con un hotel preferido. Aun así, puedes elegir otra empresa para un solo viaje en Crear presupuesto.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Varias fichas para el mismo trayecto.</strong> Una empresa suele tener varias fichas que sirven para el
          mismo trayecto &mdash; una docena de traslados locales en Luxor, por ejemplo. Con una de ellas marcada con la estrella, los presupuestos la usan. Sin ninguna
          marcada, el presupuesto usa la <strong>más barata</strong> y muestra un aviso con los nombres de las demás, para que sepas
          qué trayecto necesita todavía una estrella. El cálculo de precios nunca se detiene por esto, pero la más barata puede dar un precio demasiado bajo hasta que
          marques tu ficha habitual.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Transporte según la zona del hotel.</strong> Cuando una ciudad tiene zonas (Ajustes &rsaquo; Creación de viajes &rsaquo;{' '}
          <strong>Zonas</strong>, como Luxor: orilla este y orilla oeste), cada hotel de esa ciudad tiene una <strong>Zona</strong>,
          y es obligatoria. Los hoteles que no la tienen muestran <strong>Aún sin zona</strong>, y un filtro los enumera.
          Cada ficha de transporte tiene una <strong>Zona de recogida</strong>, que es la zona por defecto de la ciudad cuando se deja vacía.
          Los traslados, los tours de un día y los traslados locales o para cenar se calculan entonces para la zona del hotel de los huéspedes en
          esa ciudad: el hotel de esta noche a la llegada, el de la noche anterior cuando salen. Un día sin noche de hotel allí (un
          día de crucero) puede indicar su propia <strong>Zona de recogida</strong>; si no, se usa la zona por defecto de la ciudad. Sin
          ninguna ficha para la zona del hotel, el presupuesto muestra un hueco con el nombre de la zona («&hellip; en Luxor para hoteles de la
          orilla oeste»). Nunca recurre al precio de la ciudad. Una ciudad sin zonas se calcula exactamente igual que antes.
          Cuando un trayecto cuesta lo mismo se alojen donde se alojen los huéspedes, pon la Zona de recogida de la ficha en{' '}
          <strong>Cualquier zona</strong>: una sola ficha pone entonces precio a los hoteles de todas las zonas de la ciudad, y a los tours de un día sin hotel.
          Una ficha de una zona concreta sigue ganando para los hoteles de esa zona.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Lugares que incluye una ficha.</strong> Una ficha de tour de día completo o de medio día puede enumerar sus <strong>Lugares incluidos</strong>,
          elegidos de tu hoja de entradas. Una sola ficha incluye varios lugares: Karnak y el templo de Luxor
          en una ficha de la orilla este, en lugar de una ficha por lugar (una segunda ficha con el mismo nombre, zona y
          vehículo se rechaza, y el mensaje dice que añadas el lugar a la ficha que ya existe). Un día se
          calcula con la <strong>ficha más pequeña que incluye todos los lugares del día</strong>: Karnak solo usa la ficha de la orilla
          este; Karnak y el Valle de los Reyes usan la ficha de las dos orillas. En caso de empate gana la ficha con estrella
          y, si no la hay, la más barata, con un aviso. Si ninguna ficha incluye el día, se usa una ficha que no enumera lugares,
          y si tampoco hay ninguna de esas, el hueco nombra los lugares.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Jeeps (4x4).</strong> En una ficha de transporte, la línea del 4x4 tiene un precio para cada número de personas: 1, 2, 3 y
          4, o hasta su Máximo de personas. Cada uno es el precio del <strong>coche entero</strong>. Un grupo más grande usa más coches, y cada uno
          se llena antes de pasar al siguiente, así que 5 personas cuestan el precio de 4 más el precio de 1. Un 4x4 nunca se elige
          por el tamaño del grupo: elígelo en la línea de transporte del día en el tour, o en Transporte en
          Crear presupuesto, solo o junto al coche del día. En Ajustes &rarr; Tu vocabulario &rarr; Tipos de vehículo,{' '}
          <strong>solo cuando un día lo pide</strong> hace lo mismo con cualquier otro vehículo.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Crucero por el Nilo preferido.</strong> La estrella es de un barco por <strong>categoría, ruta (embarque &rarr; desembarque)
          y duración de la travesía</strong>. Marcar un barco para la travesía de 4 noches Luxor &rarr; Asuán no toca tu estrella de la de 3 noches
          Asuán &rarr; Luxor, y el mismo barco puede tener la estrella en varias rutas. El día de la semana no
          divide la estrella. Un presupuesto elige primero entre los barcos con la duración de travesía del viaje.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Un precio de comida para varias comidas.</strong> En el formulario de comidas, marca todas las comidas en{' '}
          <strong>Comidas a las que se aplica este precio</strong>. El mismo menú en el almuerzo y en la cena es entonces una sola fila, y un día
          puede tomar de ella cualquiera de las dos comidas. Al marcarla como preferida se quitan las demás estrellas de esa categoría que comparten una comida con ella.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Paquetes terrestres.</strong> Cuando un proveedor te vende un viaje entero a un solo precio por persona &mdash;
          el safari por el desierto de Bahariya con su coche desde El Cairo, el 4x4, una noche en el campamento del desierto o en un hotel, el guía,
          las comidas y la entrada a la zona protegida &mdash; añádelo en <strong>Paquetes terrestres</strong>, uno por versión
          (campamento, hotel, tres días&hellip;). Después ponlo en el día en que empieza: en el editor de días del Gestor de tours
          (<strong>Paquete terrestre que empieza este día</strong>), o vincula a él tus días estándar en Ajustes &rsaquo; Bloques
          de día (<strong>Parte de un paquete de tierra</strong>, día 1, día 2&hellip;) para que Crear presupuesto lo coloque cuando
          añadas esos días. Se cobra una vez, precio por persona &times; viajeros; en los días que abarca, el coche,
          el guía, las comidas, las noches y las entradas que incluye no se vuelven a cobrar, y todo lo que deja fuera se calcula
          como siempre. El último día de un paquete el grupo está de vuelta en su ciudad de salida, así que el hotel de esa noche está allí.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Un precio de guía para muchas ciudades o idiomas.</strong> Elige primero el guía: sus ciudades y
          sus idiomas se rellenan solos, y puedes cambiarlos. Marca cada <strong>Idioma</strong> y cada
          <strong> Ciudad</strong> a los que se aplica el precio, y se guarda una sola vez, como un único precio. Para una ciudad con un precio
          distinto, quítala de la lista y añádela como un precio propio. No elijas ninguna ciudad para un precio que se aplique
          allí donde una ciudad no tenga su propio precio de guía.
        </p>
        <Tip>
          Las tarifas ponen precio a todo: <strong>Crear presupuesto</strong>, los tours calculados a partir de sus días y
          la <strong>calculadora B2B</strong>. Un servicio sin tarifa aparece como un hueco en el precio,
          nunca se rellena con una suposición.
        </Tip>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Moneda</h3>
        <p className="text-gray-600">
          Los importes están en la moneda de tus tarifas (Ajustes &rsaquo; Empresa y marca &rsaquo; Empresa) salvo que una tarifa diga otra cosa:
          la <strong>Moneda de la tarifa</strong> de cada formulario permite introducir un contrato en, por ejemplo, EUR mientras
          el resto está en EGP. El importe se guarda tal como lo escribiste; el cálculo de precios lo convierte con tus
          tipos de cambio.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Pasaportes de la UE y de fuera de la UE</h3>
        <p className="text-gray-600">
          Los hoteles y los cruceros por el Nilo tienen precios distintos para titulares de pasaportes de la UE y de fuera de la UE. Todas las demás
          tarifas tienen un solo precio, que se usa para los dos. Un precio de fuera de la UE que se deja en 0 cuenta como no introducido, así que se usa el
          precio de la UE. A un viajero de fuera de la UE nunca se le pone un precio de cero.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">El Resumen de tarifas</h3>
        <p className="text-gray-600 mb-3">
          <strong>Resumen de tarifas</strong> (la página llamada <strong>Tarifas</strong>, antes «Rates Hub») muestra de un vistazo lo que hay guardado:
          <strong> Tarifas guardadas</strong>, <strong>Caducan en 30 días</strong> y <strong>Señaladas en la revisión de tarifas</strong> (haz clic
          para abrir la revisión), y después cada grupo con sus hojas &mdash; cuántas tarifas tiene cada una, cuándo cambió por última vez y
          cuántas caducan pronto. Haz clic en una hoja para abrirla. <strong>Importar tarifas</strong> y <strong>Añadir tarifa</strong> preguntan a qué hoja
          te refieres, porque cada hoja tiene sus propias columnas. Si los recuentos no se pueden cargar, la página lo dice en lugar de mostrar ceros.
          Los botones de algunas hojas y del Gestor de tours que dicen <strong>&larr; Tarifas</strong> abren esta página.
        </p>
        <DocScreenshot src="/docs/tours-rates/rates-hub.webp" alt="El Resumen de tarifas: las tarifas guardadas, las que están a punto de caducar y todas las hojas de tarifas con su última actualización" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Importar tarifas desde una hoja de cálculo</h3>
        <p className="text-gray-600">
          Todas las páginas de tarifas tienen un menú <strong>Importar / Exportar</strong>: <strong>Exportar</strong>,{' '}
          <strong>Hoja de ejemplo</strong> e <strong>Importar</strong>. Las hojas de tarifas que vinculan un proveedor llevan una columna de <strong>código de proveedor</strong>{' '}
          (Propinas y Costes fijos no la tienen), para que cada tarifa vuelva a unirse a su proveedor; un código que tu
          agencia no tiene se notifica y esa fila se omite. Consulta{' '}
          <Link href={es('/docs/bulk-csv')} className="text-primary-600 hover:underline">Importación masiva (CSV)</Link>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Leer el tarifario de un proveedor</h3>
        <p className="text-gray-600">
          En <strong>Hoteles</strong> y <strong>Cruceros</strong>, <strong>Leer un tarifario</strong> copia por ti los precios de un proveedor. Elige el proveedor
          y después un PDF o una imagen, o pega su correo o su mensaje de WhatsApp.
        </p>
        <ol className="list-decimal pl-5 mt-3 space-y-2 text-gray-600">
          <li>
            <strong>Comprueba lo que se ha leído</strong> al lado del original. Puedes corregirlo todo. Indica para qué pasaportes son
            los precios, y vincula el barco, los cruceros y los camarotes con los tuyos. Un precio que el tarifario no da se queda vacío.
          </li>
          <li>
            <strong>En hoteles, elige una habitación.</strong> Una tarifa de hotel guarda un precio por fecha, así que elige la habitación y el régimen de comidas que
            vendes. Un tarifario puede contener varios hoteles: vincula cada uno con el tuyo, añádelo o déjalo fuera.
          </li>
          <li>
            <strong>Mira las cuentas.</strong> Los precios por camarote o habitación, o de un crucero o una estancia enteros, se calculan por persona y noche. Un precio
            individual completo pasa a ser el suplemento individual, y un precio de triple pasa a ser el descuento.
          </li>
          <li>
            <strong>Compara con tus tarifas:</strong> fechas nuevas, precios nuevos (antiguo &rarr; nuevo) y lo que ya está guardado. Donde las fechas
            coinciden con un periodo guardado, elige el precio del tarifario o el guardado.
          </li>
          <li>
            <strong>Guarda.</strong> Solo se guardan los precios marcados, y las fechas que el tarifario no menciona conservan los suyos. El original va
            a los Documentos del proveedor.
          </li>
        </ol>
        <p className="text-gray-600 mt-3">
          La IA puede leer mal un tarifario, así que compara las cifras antes de guardar. Los precios de niño, los suplementos y otras condiciones se enumeran para que
          los leas, pero no se guardan. Pueden usarlo los responsables y los roles superiores.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Etiquetas con tus propias palabras</h3>
        <p className="text-gray-600">
          Las opciones de los formularios y las palabras de las tablas &mdash; categorías, vehículos, camarotes, tipos de comida y
          de servicio, temporadas &mdash; salen de tu{' '}
          <Link href={es('/docs/vocabulary')} className="text-primary-600 hover:underline">Vocabulario</Link>.
          Cambia un nombre allí y todas las páginas de tarifas lo muestran. Los títulos de las páginas y de las columnas son fijos.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/tours-rates" language="es" />
    </div>
  )
}
