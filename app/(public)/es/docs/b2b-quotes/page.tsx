// Spanish copy of app/(public)/docs/b2b-quotes/page.tsx. English as of: 1ff45b5e4382
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/b2b-quotes', 'es')

export default function B2BQuotesPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Presupuestos B2B</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Presupuestos B2B</h1>
      <p className="text-gray-600 mb-8">
        Los presupuestos B2B son hojas de tarifas para tus colaboradores: lo que cuesta un viaje con cada tamaño de grupo. Se crean en la calculadora B2B o a partir de un viaje en Crear presupuesto, y todos llegan a la pestaña <strong>Presupuestos B2B</strong> de <strong>Ventas &rarr; Presupuestos</strong> (responsables y administradores). <strong>Presupuestos</strong> tiene dos pestañas, <strong>Presupuestos B2C</strong> y <strong>Presupuestos B2B</strong>; los miembros solo ven la pestaña B2C. Los enlaces antiguos a la lista de presupuestos B2B abren la pestaña B2B, y cada presupuesto conserva su propia dirección.
      </p>

      {/* Creating */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Guardar un presupuesto desde la calculadora</h2>
        <p className="text-gray-600 mb-3">
          La calculadora se abre desde <strong>Productos &rarr; Tours</strong> (el Gestor de tours) (el icono de la calculadora de una variante), o después de guardar en B2B en Crear presupuesto.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Calcula el precio (consulta <Link href={es('/docs/b2b-pricing')} className="text-primary-600 hover:underline">Precios B2B</Link>) y crea la hoja de tarifas si el colaborador debe ver varios tamaños de grupo</li>
          <li>Haz clic en <strong>Guardar como presupuesto</strong> (<strong>Actualizar presupuesto</strong> cuando la calculadora se ha abierto desde Crear presupuesto; recalcula el presupuesto de ese viaje)</li>
          <li>En <strong>Guardar presupuesto</strong>, elige el <strong>Colaborador</strong> (o <em>Sin colaborador / cliente directo</em>) y añade los datos del cliente y las notas para tu propia referencia</li>
          <li>Haz clic en <strong>Guardar presupuesto</strong></li>
        </ol>
        <p className="text-gray-600 mt-3">
          El servidor vuelve a poner precio al presupuesto con los datos que usaste en el cálculo; si una tarifa ha cambiado mientras tanto, el aviso lo dice y muestra el precio guardado. Un precio con servicios sin tarifa solo se guarda si eliges <strong>Guardar igualmente</strong>. El presupuesto empieza como borrador, válido durante 30 días; <strong>Ver presupuesto</strong> lo abre y muestra los datos del cliente y las notas que escribiste.
        </p>
        <ScreenshotPlaceholder caption="Save Quote dialog with the partner, client details and notes" />
      </section>

      {/* Partners */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Colaboradores</h2>
        <p className="text-gray-600">
          Tus colaboradores (turoperadores y agencias) están en <strong>Contactos &rarr; Colaboradores</strong>, aparte de tus clientes. Cada uno tiene un <strong>Margen habitual (%)</strong> (el 0 % cuenta), que Crear presupuesto pone en el margen cuando eliges al colaborador; si después cambias el margen, el presupuesto usa el que has puesto.
        </p>
        <DocScreenshot src="/docs/b2b-quotes/partners.webp" alt="La página de colaboradores B2B: el contacto, el país y el margen habitual de cada colaborador" />
      </section>

      {/* List */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La lista de presupuestos</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Tabla</strong>, <strong>Tarjetas</strong> o <strong>Compacta</strong>: tres formas de mostrar la lista. Tu elección se recuerda en este navegador</li>
          <li><strong>Buscar</strong> por número de presupuesto, colaborador o viaje; haz clic en un estado (Borrador, Enviado, Aceptado, Rechazado, Caducado, cada uno con su número) para ver solo esos; <strong>Filtros</strong> añade categoría, moneda, jefe de grupo, fecha de creación y validez</li>
          <li><strong>Cada presupuesto</strong> muestra su número, estado, categoría, colaborador, viaje y fecha de inicio, y su precio por persona más bajo (<strong>Desde</strong>). Haz clic en él para abrirlo.</li>
          <li><strong>Marca presupuestos</strong> para aplicarles a la vez <strong>Cambiar estado&hellip;</strong>, <strong>Exportar CSV</strong> o <strong>Eliminar</strong></li>
          <li><strong>Nuevo presupuesto</strong> abre Crear presupuesto en modo B2B</li>
        </ul>
        <DocScreenshot src="/docs/b2b-quotes/quotes-list.webp" alt="La pestaña Presupuestos B2B de Presupuestos, en forma de tabla, con los botones de estado, la búsqueda, los filtros y el selector de vista" />
      </section>

      {/* Detail */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Un presupuesto</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Cabecera</strong> &mdash; Número de presupuesto, estado (haz clic para cambiarlo: Borrador, Enviado, Aceptado, Rechazado, Caducado), el precio por persona, y cuándo se creó y hasta cuándo es válido</li>
          <li><strong>Precio según el tamaño del grupo</strong> &mdash; El precio por persona y el total para el colaborador con cada tamaño de grupo</li>
          <li><strong>Servicios de este presupuesto</strong>, por día, el <strong>Desglose de costes</strong> con el suplemento individual, y tus <strong>Términos y condiciones</strong></li>
          <li>A la derecha: el <strong>colaborador</strong>, el <strong>viaje</strong> con su categoría, temporada, jefe de grupo y guía, el cliente y tus <strong>Notas internas</strong></li>
        </ul>
        <p className="text-gray-600 mt-3">
          Un presupuesto con servicios sin precio muestra un aviso; su PDF, su envío y su reserva te piden antes que confirmes.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Acciones</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>PDF del presupuesto</strong> &mdash; Descarga la <strong>hoja de tarifas del colaborador</strong>: tu imagen de marca, los datos del colaborador, los datos del viaje, la tabla por número de viajeros con el suplemento individual, la validez y tus términos, si los has definido</li>
          <li><strong>Enviar correo</strong> &mdash; Lo envía por correo al colaborador con la imagen de tu empresa y el PDF adjunto (hace falta el correo del colaborador). Primero se abre como vista previa.</li>
          <li><strong>WhatsApp</strong> &mdash; Envía al colaborador un enlace al PDF</li>
          <li><strong>Convertir en reserva</strong> &mdash; Cuando el presupuesto está <strong>Aceptado</strong>; un presupuesto se convierte una sola vez, y después el botón pasa a ser <strong>Ver la reserva</strong></li>
          <li><strong>Editar</strong> &mdash; Categoría, moneda, jefe de grupo, los componentes del coste, estado, validez, notas y términos. Guardar estos cambios no modifica la tabla de precios del colaborador: para cambiar los precios del colaborador, vuelve a poner precio al viaje. La moneda se muestra, no se cambia; a un presupuesto en otra moneda se le pone precio de nuevo.</li>
        </ul>
        <p className="text-gray-600 mt-3">Al enviarlo por correo o por WhatsApp, un borrador pasa a <strong>Enviado</strong>.</p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/b2b-quotes" language="es" />
    </div>
  )
}
