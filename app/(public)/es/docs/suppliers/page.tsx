// Spanish copy of app/(public)/docs/suppliers/page.tsx. English as of: 389ea8f008c2
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/suppliers', 'es')

export default function SuppliersPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Proveedores</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Proveedores</h1>
      <p className="text-gray-600 mb-8">
        La página Proveedores es tu directorio de todas las empresas y personas a las que compras &mdash; hoteles,
        empresas de transporte, guías, navieras de cruceros, restaurantes y más. Está en{' '}
        <strong>Contactos &rarr; Proveedores</strong> en el menú lateral (administradores y responsables).
      </p>

      {/* Tabs */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Mis proveedores y Red</h2>
        <p className="text-gray-600 mb-3">La página tiene dos pestañas:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Mis proveedores</strong> &mdash; tu propio directorio, que se describe en el resto de esta página. Es la pestaña en la que se abre Proveedores.</li>
          <li>
            <strong>Red</strong> &mdash; la red compartida de Autoura: proveedores verificados que han elegido que otras agencias los encuentren.
            Busca por <strong>Ciudad</strong>, <strong>Idioma</strong> y <strong>Palabras</strong> (nombre o descripción), y después{' '}
            <strong>Añadir a mis proveedores</strong>; un proveedor ya añadido muestra <strong>En tu lista</strong>. Una vez añadido, pregúntale
            como a cualquier proveedor y acuerda cada precio con él &mdash; las demás agencias nunca ven tus tarifas ni tus notas, y tú nunca ves las suyas.
            <strong>Ajustes &rsaquo; Precios y proveedores &rsaquo; Red de proveedores</strong> también enlaza con esta pestaña, y los enlaces antiguos a Proveedores de la red llegan aquí.
          </li>
        </ul>
        <p className="text-gray-600 mb-3">
          Un proveedor con el que estás conectado &mdash; uno cuyo acceso has confirmado, o uno que has añadido desde la
          red &mdash; tiene un perfil propio: sus servicios, idiomas, ciudades y unas palabras sobre
          sí mismo. Aparece en su tarjeta en <strong>Su propio perfil</strong>, con el estado de su verificación
          por Autoura. Es de solo lectura: no cambia tu ficha ni tus tarifas. Los proveedores entran desde
          el enlace <strong>Acceso de proveedores</strong>, al pie del sitio web de Autoura. Para pedirles
          que confirmen un servicio, consulta <Link href={es('/docs/supplier-answers')} className="text-primary-600 hover:underline">Respuestas de proveedores</Link>.
        </p>
        <p className="text-gray-600 mb-3">
          Otras agencias solo encuentran a un proveedor después de que el equipo de Autoura haya comprobado su documentación. Quien
          ha pedido que lo encuentren pero no ha enviado la documentación recibe un correo de recordatorio a los dos días, y después cada semana &mdash; tres
          como máximo &mdash; hasta que la envía o deja de pedir que lo encuentren.
        </p>
        <p className="text-gray-600">
          Si reservas con tu propia lista, con la red o con las dos se decide en{' '}
          <strong>Ajustes &rsaquo; Precios y proveedores &rsaquo; Red de proveedores</strong> (los administradores lo cambian, los responsables pueden verlo). La misma
          página muestra los proveedores que esperan a que confirmes su acceso. Si la búsqueda en la red está desactivada para tu agencia, la pestaña Red
          lo dice y enlaza con Ajustes.
        </p>
      </section>

      {/* Types */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Tipos de proveedor</h2>
        <p className="text-gray-600 mb-3">
          Los tipos son <Link href={es('/docs/vocabulary')} className="text-primary-600 hover:underline">los tuyos</Link>{' '}
          (Ajustes &rsaquo; Creación de viajes &rsaquo; Vocabulario &rarr; Tipos de proveedor). La lista inicial tiene Hotel,
          Empresa de transporte, Conductor, Guía, Crucero, Operador ferroviario, Aerolínea, Proveedor de actividades,
          Lugar de interés, Turoperador, Agente de asistencia, Restaurante, Tienda y Otro; cámbiales el nombre, ocúltalos o añade
          los tuyos. Un proveedor puede tener <strong>varios</strong> papeles &mdash; un agente de asistencia que
          también opera un crucero &mdash; y de cada papel depende lo que puede tener (barcos, hoteles, trenes).
        </p>
        <p className="text-gray-600">
          Cada proveedor tiene un estado &mdash; <strong>activo</strong>, <strong>inactivo</strong> o{' '}
          <strong>pendiente</strong> &mdash; para que los contactos antiguos sigan guardados sin llenar la lista.
        </p>
      </section>

      {/* Browsing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">El directorio</h2>
        <p className="text-gray-600 mb-3">En la pestaña <strong>Mis proveedores</strong>:</p>
        <ul className="list-disc list-inside space-y-1 text-gray-700 mb-3">
          <li><strong>Vistas</strong> &mdash; cuadrícula, tabla y lista, con páginas de 12 o más</li>
          <li><strong>Pestañas por tipo</strong> &mdash; el tipo elegido se guarda en la dirección, así que puedes guardar en favoritos una vista filtrada</li>
          <li><strong>Buscar</strong> &mdash; nombre, nombre de contacto, correo y ciudad; y un filtro de <strong>estado</strong></li>
          <li><strong>Ordenar</strong> (vista de tabla) &mdash; por nombre, tipo, ciudad o estado</li>
          <li><strong>Seleccionar</strong> varios y <strong>Eliminar seleccionados</strong>; enlaces de WhatsApp, correo y teléfono en cada proveedor</li>
        </ul>
        <p className="text-gray-600">
          La cabecera tiene <strong>Añadir proveedor</strong>, el menú <strong>Importar / Exportar</strong> y{' '}
          <strong>Cuadrar códigos</strong> (más abajo).
        </p>
        <ScreenshotPlaceholder caption="Suppliers directory: type tabs, search, status filter, and the Import / Export menu" />
      </section>

      {/* Adding */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Añadir un proveedor</h2>
        <p className="text-gray-600 mb-3">
          <strong>Añadir proveedor</strong> pide el nombre y al menos un tipo, y después los datos de
          contacto (nombre de contacto, correo, teléfono, un segundo teléfono, WhatsApp, sitio web, dirección, ciudad), la
          comisión &mdash; un porcentaje, y si la recibes o la pagas &mdash; las condiciones de pago, el estado
          y las notas. El formulario es el mismo para todos los tipos. El país es el país en el que opera tu
          agencia (Ajustes &rsaquo; Empresa y marca &rsaquo; Empresa); las ciudades son tus ciudades de destino.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Ciudad</strong> es donde tiene su base el proveedor. Si también trabaja en otros sitios, elige esas
          ciudades en <strong>También trabaja en</strong>; marca <strong>Viaja a todas partes</strong> para uno que
          va adonde vaya el grupo &mdash; un guía acompañante, por ejemplo. Para un <strong>guía</strong>, el formulario también
          pide los <strong>Idiomas</strong> que habla (tus idiomas de guía, Ajustes &rsaquo; Creación de viajes &rsaquo; Vocabulario).
          Cuando asignas un guía en un viaje, el selector muestra a todos los que cubren la ciudad de ese día, no solo a
          los que tienen su base allí, y la tarjeta de un guía muestra todas sus ciudades («Todas las ciudades» para uno que
          viaja a todas partes) y sus idiomas. Lo que <em>cuesta</em> un guía por ciudad e idioma se indica en la
          hoja de tarifas (<Link href={es('/docs/tours-rates')} className="text-primary-600 hover:underline">Tours y tarifas</Link>).
        </p>
        <p className="text-gray-600">
          Al guardar un hotel, una naviera de cruceros o un operador ferroviario se abre su pestaña <strong>Propiedades</strong>, para
          que puedas añadir sus hoteles, barcos o trenes al momento.
        </p>
      </section>

      {/* Code */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">El código de proveedor (SUP-####)</h2>
        <p className="text-gray-600 mb-3">
          Cada proveedor nuevo recibe el siguiente código de tu agencia &mdash; <strong>SUP-0001</strong>,{' '}
          <strong>SUP-0002</strong>, etc. &mdash; que aparece en su pestaña Datos. Un código que llega en una
          importación se conserva tal cual, así que puedes traer tu propia numeración. Los códigos son únicos dentro de tu
          agencia; el SUP-0001 de otra agencia es suyo.
        </p>
        <p className="text-gray-600">
          El código es lo que hace que las tarifas sean <em>portátiles</em>: una hoja de tarifas nombra a su proveedor por el código, así que
          las tarifas exportadas aquí e importadas en otro sitio se vuelven a unir al proveedor con el mismo código, en lugar
          de llegar sin enlazar. <strong>Cuadrar códigos</strong> pone en tus proveedores los códigos de la exportación de proveedores de otra
          instalación, emparejándolos por correo o teléfono, después de una
          vista previa.
        </p>
      </section>

      {/* CSV */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Importar y exportar proveedores</h2>
        <p className="text-gray-600 mb-3">
          El menú <strong>Importar / Exportar</strong> tiene dos hojas.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-2">La hoja de proveedores</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Hoja de ejemplo</strong>, <strong>Exportar proveedores</strong>, <strong>Importar proveedores</strong>.</li>
          <li>
            La importación <strong>actualiza</strong> el proveedor con el que coincide una fila &mdash; por su <strong>Code</strong>{' '}
            (sin importar mayúsculas o minúsculas), y si no, por su <strong>Name</strong> &mdash; y <strong>crea</strong>{' '}
            los demás, cada uno con un código nuevo cuando la fila no tiene ninguno. Un proveedor al que se le ha cambiado el nombre se encuentra por su
            código. Una fila cuyo nombre pertenece a un proveedor con otro código se rechaza.
          </li>
          <li>
            En una actualización se escriben las celdas que la fila rellena; una celda en blanco deja el valor guardado.
            Una fila sin Type conserva los papeles del proveedor (uno nuevo entra como Otro, y se indica).
          </li>
          <li>
            La celda <strong>Type</strong> puede enumerar varios papeles (<code>hotel | transport_company</code>),
            con tus palabras o con las claves. <strong>Commission</strong> es un número (<code>10</code> o{' '}
            <code>10%</code>). Una celda <strong>Properties</strong> (<code>hotel:Nile Star | ship:MS Hapi</code>)
            añade los hoteles, barcos o trenes que el proveedor todavía no tiene.
          </li>
          <li>
            <strong>Also Works In</strong> enumera otras ciudades (<code>Luxor | Aswan</code>), <strong>All Cities</strong>{' '}
            es <code>yes</code> o <code>no</code> (viaja a todas partes), y <strong>Languages</strong> enumera los
            idiomas de un guía (<code>english | french</code>).
          </li>
          <li>
            Se rechaza, no se supone: un tipo desconocido, una comisión que no es un número, un nombre o un código
            repetido en un mismo archivo. El resto se importa igualmente. La fila de ejemplo de la hoja de ejemplo (código{' '}
            <code>EXAMPLE-SUP-0001</code>) se omite.
          </li>
        </ul>
        <h3 className="text-lg font-medium text-gray-900 mb-2">La hoja de propiedades</h3>
        <p className="text-gray-600 mb-3">
          <strong>Exportar propiedades</strong> e <strong>Importar propiedades</strong>: una fila por hotel,
          barco o tren, bajo su proveedor (por Supplier Code, y si no, por nombre). Una fila actualiza la propiedad
          que tiene su Property ID, y si no, la que tiene el mismo proveedor, tipo y nombre, y crea las demás.
          Una celda en blanco vacía ese campo; una columna que la hoja no tiene se deja como está. Nunca se
          elimina nada &mdash; retira una propiedad con Active = false.
        </p>
        <Tip>
          Importa los proveedores <em>antes</em> que sus tarifas. Una tarifa cuyo código de proveedor no está en tu
          agencia se indica y se omite &mdash; así que primero los proveedores y después las tarifas. Las reglas comunes de CSV
          están en <Link href={es('/docs/bulk-csv')} className="text-primary-600 hover:underline">Importación masiva (CSV)</Link>.
        </Tip>
      </section>

      {/* Viewing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Las pestañas de un proveedor</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Datos</strong> &mdash; contactos, código, estado, comisión y condiciones de pago, notas.</li>
          <li><strong>Tarifas</strong> &mdash; para empresas de transporte y conductores: las tarifas de transporte acordadas con ellos.</li>
          <li>
            <strong>Propiedades</strong> &mdash; para un proveedor que tiene hoteles, barcos o trenes. Un hotel
            lleva también su tipo de alojamiento (de tu vocabulario), que heredan sus tarifas de hotel.
            Cambiar el nombre de una propiedad lo cambia también en sus tarifas; una propiedad que sus tarifas siguen usando no se puede
            eliminar &mdash; márcala como inactiva.
          </li>
          <li>
            <strong>Documentos</strong> &mdash; contratos, hojas de tarifas, cupos, licencias y seguros:
            un archivo PDF, de imagen, .docx o .xlsx con sus fechas de validez, y si quieres, asociado a una propiedad.
            Los documentos que vencen en 60 días o menos se marcan con <em>Caduca pronto</em>; los archivos se abren con un
            enlace privado de corta duración.
          </li>
        </ul>
        <ScreenshotPlaceholder caption="A supplier's Details, Rates, Properties and Documents tabs" />
      </section>

      {/* Delete */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Eliminar un proveedor</h2>
        <p className="text-gray-600">
          Al eliminar un proveedor se eliminan con él sus propiedades y sus documentos. Si hay tarifas en uno
          de sus hoteles, barcos o trenes, la eliminación se rechaza y dice cuántas &mdash; elimina primero esas
          tarifas, o marca el proveedor como inactivo.
        </p>
      </section>

      {/* Finance */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Los proveedores y el dinero</h2>
        <p className="text-gray-600">
          Lo que debes a cada proveedor por los viajes reservados, y para cuándo, está en la pestaña <strong>Por pagar</strong> de <strong>Facturas de proveedores</strong>,
          con recordatorios y un extracto mensual para enviarles. La fecha sale de las condiciones que se indican allí (<strong>cambiar</strong>, junto a la condición de un proveedor, le da una propia),
          no de las condiciones de pago de texto libre del formulario del proveedor. Consulta{' '}
          <Link href={es('/docs/supplier-payments')} className="text-primary-600 hover:underline">Pagos a proveedores</Link>. Sus facturas están en la pestaña <strong>Facturas</strong> y lo que debes
          por gastos en <strong>Por pagar</strong> (todo en la sección Finanzas del menú lateral) &mdash; consulta{' '}
          <Link href={es('/docs/invoices-payments')} className="text-primary-600 hover:underline">Facturas y pagos</Link>.
          Sus tarifas están en las páginas de tarifas de este grupo &mdash; consulta{' '}
          <Link href={es('/docs/tours-rates')} className="text-primary-600 hover:underline">Tours y tarifas</Link>.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/suppliers" language="es" />
    </div>
  )
}
