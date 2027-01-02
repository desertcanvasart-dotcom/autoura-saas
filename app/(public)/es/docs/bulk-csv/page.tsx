// Spanish copy of app/(public)/docs/bulk-csv/page.tsx. English as of: c9b87b725e4a
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/bulk-csv', 'es')

const ROWS: Array<{ what: string; suppliers: string; properties: string; rates: string }> = [
  {
    what: 'Dónde',
    suppliers: 'Proveedores → Importar / Exportar: Hoja de ejemplo · Exportar proveedores · Importar proveedores',
    properties: 'Proveedores → Importar / Exportar: Exportar propiedades · Importar propiedades (no hay hoja de ejemplo: parte de una exportación)',
    rates: 'Todas las páginas de tarifas: Importar / Exportar → Exportar · Hoja de ejemplo · Importar',
  },
  {
    what: 'Una fila coincide por',
    suppliers: 'su Code y, si no, su Name',
    properties: 'su Property ID y, si no, el mismo proveedor, tipo y nombre',
    rates: 'su clave: el Service Code en la mayoría de las hojas; Cruise Code en cruceros; ruta, tipo de servicio, ciudad, zona y vehículo en transporte; Name en extras; Cost Type en costes fijos',
  },
  {
    what: 'Si coincide',
    suppliers: 'se actualiza',
    properties: 'se actualiza',
    rates: 'se actualiza',
  },
  {
    what: 'Si no coincide',
    suppliers: 'se crea, con el siguiente SUP-#### si no tiene código',
    properties: 'se crea dentro de su proveedor',
    rates: 'se crea. Una fila sin código se empareja por lo que identifica la tarifa (un hotel por nombre, ciudad, categoría y régimen; una comida por restaurante, comida, ciudad y categoría…) y la actualiza',
  },
  {
    what: 'Una celda vacía',
    suppliers: 'deja el valor guardado',
    properties: 'vacía el campo (una columna que la hoja no tiene no se toca)',
    rates: 'deja el valor guardado',
  },
  {
    what: 'Una fila con un problema',
    suppliers: 'se rechaza; el resto se importa',
    properties: 'se rechaza; el resto se importa',
    rates: 'se rechaza el archivo entero: corrige antes todas las filas; la vista previa las enumera',
  },
  {
    what: 'Vista previa antes de importar',
    suppliers: 'no',
    properties: 'no',
    rates: 'sí',
  },
]

export default function BulkCsvPage() {
  return (
    <div>
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Importación masiva (CSV)</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Importación masiva (CSV)</h1>
      <p className="text-gray-600 mb-8">
        Los proveedores, sus propiedades, todas las tablas de tarifas y tus tours se pueden cargar desde una hoja de cálculo
        en lugar de escribirlos uno a uno. El método es el mismo en todas partes &mdash; descarga una hoja de ejemplo o
        una exportación, rellénala, impórtala &mdash; y las diferencias que importan están en la tabla de abajo.
        Todo se importa en los datos de tu propia agencia y en ningún otro sitio, y solo los administradores y
        los responsables pueden importar.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Hoja de ejemplo &rarr; Exportar &rarr; Importar</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Hoja de ejemplo</strong> &mdash; los encabezados de columna correctos y una fila de ejemplo, para que nunca tengas que adivinar el formato.</li>
          <li><strong>Exportar</strong> &mdash; lo que hay ahora en la aplicación, con el mismo formato. Edítalo e impórtalo para cambiar muchos registros a la vez.</li>
          <li><strong>Importar</strong> &mdash; vuelve a leer una hoja rellenada.</li>
        </ul>
        <ScreenshotPlaceholder caption="The Import / Export menu on the Suppliers directory" />
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Cómo se importa cada hoja</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-3 py-2 font-semibold text-gray-900 border-b border-gray-200"></th>
                <th className="text-left px-3 py-2 font-semibold text-gray-900 border-b border-gray-200">Proveedores</th>
                <th className="text-left px-3 py-2 font-semibold text-gray-900 border-b border-gray-200">Propiedades de proveedores</th>
                <th className="text-left px-3 py-2 font-semibold text-gray-900 border-b border-gray-200">Tarifas</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              {ROWS.map((r, i) => (
                <tr key={r.what} className={`border-b border-gray-100 align-top ${i % 2 ? 'bg-gray-50/50' : ''}`}>
                  <td className="px-3 py-2 font-medium whitespace-nowrap">{r.what}</td>
                  <td className="px-3 py-2">{r.suppliers}</td>
                  <td className="px-3 py-2">{r.properties}</td>
                  <td className="px-3 py-2">{r.rates}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-gray-600 mt-3">
          Los códigos y las claves coinciden sin importar mayúsculas o minúsculas. Los tours tienen sus propias dos hojas y sus reglas
          &mdash; consulta <Link href={es('/docs/importing-tours')} className="text-primary-600 hover:underline">Importar tours</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Lo que una hoja lleva y lo que no</h2>
        <p className="text-gray-600">
          Una fila lleva datos simples &mdash; nombres, tipos, datos de contacto, precios, y listas separadas
          con punto y coma. Un registro que tiene elementos propios dentro recibe una segunda hoja para ellos, una fila cada uno:
          las propiedades de un proveedor, los días de un tour. Algunas listas caben en una celda: las
          varias funciones de un proveedor (<code>hotel | transport_company</code>), los nombres de sus
          propiedades (<code>hotel:Nile Star | ship:MS Hapi</code>), los tramos por tamaño de grupo de una actividad
          (<code>1-4:25; 5-8:40</code>), los días de salida de un crucero (<code>mon;fri</code>).
        </p>
        <p className="text-gray-600 mt-3">
          Listas de ese tipo en las hojas de tarifas: <strong>Other Cities</strong> y{' '}
          <strong>Other Languages</strong> de un precio de guía, <strong>Other Meal Types</strong> de un precio de comida, y <strong>Sights Covered</strong> de una ficha
          de transporte (<code>Karnak Temple; Luxor Temple</code>), cada uno comprobado con
          tu hoja de entradas. Hoteles y transporte tienen una columna <strong>Zone</strong>, la zona dentro de la
          ciudad de Ajustes &rsaquo; Zonas (un nombre como <code>West Bank</code>). Una zona que pertenece a otra ciudad se
          rechaza, y se indica la fila. Una celda vacía en cualquiera de estas columnas conserva lo guardado, así que las hojas antiguas se siguen importando.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">No se adivina nada</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>
            <strong>Las palabras de tu vocabulario</strong> (tipos, categorías, régimen, vehículos, temporadas) se pueden
            escribir como las ves en el formulario o con la clave que hay detrás. Una que no coincide con nada se rechaza.
          </li>
          <li>
            <strong>Los números y las celdas de sí/no</strong> se comprueban: «ten» o «ture» se
            rechaza, no se guarda como 0 ni como falso. En sí/no se aceptan true/false, yes/no, y/n y 1/0.
          </li>
          <li>
            <strong>Los duplicados se rechazan.</strong> Dos filas con el mismo código o la misma clave en un archivo, o una clave
            de tarifa que comparten dos de tus tarifas guardadas (una fila sobrescribiría las dos).
          </li>
          <li>
            <strong>Encabezados.</strong> Las hojas de proveedores y de propiedades aceptan variantes habituales del nombre de una columna;
            las hojas de tarifas necesitan los nombres de columna tal como los escriben la hoja de ejemplo y la exportación. Las columnas que una importación no
            lee se ignoran.
          </li>
          <li>
            <strong>La fila de ejemplo se omite.</strong> La fila de ejemplo de la hoja de ejemplo (un código que empieza por{' '}
            <code>EXAMPLE-</code>) nunca se importa, así que una hoja de ejemplo subida sin editar no crea nada &mdash; y
            un archivo de tarifas que solo tiene el ejemplo lo dice.
          </li>
          <li>
            <strong>Preferido.</strong> Una hoja de tarifas que marca un hotel, un barco o un restaurante como Preferido le quita
            la estrella al que la tenía, igual que hace la estrella en la página.
          </li>
        </ul>
        <Tip>
          Exporta desde la aplicación en la que vas a importar antes de editar. Una exportación de tarifas contiene solo las tarifas
          de tu agencia &mdash; las filas del catálogo común no están en ella, así que volver a importarla nunca las copia.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Las tarifas y el código de proveedor</h2>
        <p className="text-gray-600">
          Las hojas de tarifas que vinculan un proveedor llevan una columna de <strong>código de proveedor</strong>, para que cada tarifa
          vuelva a unirse al proveedor correcto. Un código que tu agencia no tiene se notifica y esa fila
          se omite &mdash; importa antes el proveedor (o corrige el código) y vuelve a importar. Una fila sin código
          pero con un nombre de proveedor se vincula por el nombre cuando exactamente un proveedor lo tiene, y se notifica cuando no.
          Por qué importan los códigos: <Link href={es('/docs/suppliers')} className="text-primary-600 hover:underline">Proveedores</Link>.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/bulk-csv" language="es" />
    </div>
  )
}
