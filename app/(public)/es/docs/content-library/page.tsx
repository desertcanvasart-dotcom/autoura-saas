// Spanish copy of app/(public)/docs/content-library/page.tsx. English as of: 44432f426813
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/content-library', 'es')

export default function ContentLibraryPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Biblioteca de contenidos y documentos</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Biblioteca de contenidos y documentos</h1>
      <p className="text-gray-600 mb-8">
        <strong>Biblioteca de contenidos</strong>, <strong>Normas de redacción</strong> e <strong>Instrucciones de IA</strong> están en <strong>Ajustes &rsaquo; IA y contenidos</strong>, para administradores y responsables (abre Ajustes desde la parte inferior del menú lateral o desde el menú de tu cuenta, o pulsa &#8984;K y escribe el nombre de la página). Con la Biblioteca de contenidos y las Normas de redacción, <strong>Escribir descripciones</strong> de Crear presupuesto redacta tus días. El centro de <strong>Documentos</strong>, para los papeles de clientes y proveedores, está en la sección Operaciones del menú lateral.
      </p>

      {/* Content Library */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Biblioteca de contenidos</h2>
        <p className="text-gray-600 mb-3">
          La <strong>Biblioteca de contenidos</strong> guarda tus propias descripciones de lugares, hoteles, experiencias, restaurantes, cruceros, traslados, tipos de jornada y frases: escritas una sola vez, en cada nivel de confort:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Botones de categoría</strong> &mdash; <strong>Todas</strong> y un botón por categoría, cada uno con su recuento</li>
          <li><strong>Búsqueda</strong> &mdash; Encuentra entradas por nombre, descripción o lugar</li>
          <li><strong>Tarjetas</strong> &mdash; La categoría, el nombre, la ubicación, la descripción breve y las etiquetas, con <strong>Todas las categorías</strong> o <strong>2/4 categorías</strong> y un distintivo por categoría de servicio (gris cuando esa categoría aún falta)</li>
          <li><strong>Añadir contenido</strong> &mdash; Abre el editor; haz clic en el nombre de una entrada o en el lápiz para editarla, o en la papelera para eliminarla con todas sus categorías de servicio</li>
          <li><strong>Añadir categorías</strong> &mdash; Crea las categorías estándar que aún no tienes, cada una con sus propios campos en el editor. Una biblioteca nueva empieza aquí: el contenido necesita una categoría.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">El editor</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Datos básicos</strong> &mdash; Categoría, Nombre, Descripción breve, Ubicación y Etiquetas</li>
          <li><strong>Detalles de la categoría</strong> &mdash; Campos propios de la categoría, como las estrellas y los tipos de habitación de un hotel o la cocina y la etiqueta de vestir de un restaurante</li>
          <li><strong>Una pestaña por categoría de servicio</strong> (con los nombres de tus categorías, de Tu vocabulario) &mdash; Título, Descripción, Puntos destacados, Qué incluye (en algunas categorías) y Notas internas, que nunca aparecen en los itinerarios. Solo se guardan las categorías de servicio que tienen descripción.</li>
        </ul>
        <ScreenshotPlaceholder caption="Content Library with category pills and counts, the search bar, and content cards with their tier badges" />
        <Tip>
          <strong>Las categorías de servicio importan:</strong> <strong>Escribir descripciones</strong> usa las entradas que corresponden a lo que incluye cada día (sus lugares, hotel, crucero y experiencias) en la versión de la categoría del viaje. Cuando falta esa categoría, usa el texto de otra y te lo dice; las tarjetas muestran qué categorías faltan. El día a día de un crucero se usa para cada día de navegación, un Tipo de jornada de su ciudad muestra cómo se cuenta un día así, y las Frases marcadas para Itinerarios se usan donde encajan.
        </Tip>
      </section>

      {/* AI Prompts */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Instrucciones de IA</h2>
        <p className="text-gray-600 mb-3">
          <strong>Instrucciones de IA</strong> (<strong>Plantillas de instrucciones de IA</strong>) guarda tus propias instrucciones para que la IA escriba, agrupadas por uso: Itinerario completo, Descripción del día, Descripción del lugar, Correo, WhatsApp, Resumen y Traslado. <strong>Nueva plantilla</strong> pide:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Un <strong>Nombre</strong>, un <strong>Uso</strong> y una <strong>Descripción</strong></li>
          <li>Una <strong>Instrucción de sistema</strong> y una <strong>Plantilla de la instrucción de usuario</strong>, con marcadores <code>{'{{variable}}'}</code></li>
          <li>El <strong>Modelo</strong>, la <strong>Temperatura</strong> (0&ndash;2) y el <strong>Máximo de tokens</strong></li>
          <li><strong>Usar por defecto para este uso</strong> &mdash; la plantilla por defecto lleva una estrella; hay una por uso y no se puede eliminar</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Cada plantilla se puede ver (el icono del ojo), editar o eliminar, y el icono de copiar copia el texto de su instrucción. Estas plantillas son una referencia para tu equipo: las funciones de IA todavía no las leen.
        </p>
        <ScreenshotPlaceholder caption="AI Prompt Templates grouped by purpose, with the default marked by a star" />
      </section>

      {/* Writing Rules */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Normas de redacción</h2>
        <p className="text-gray-600 mb-3">
          Las <strong>Normas de redacción</strong> son el estilo de tu casa. <strong>Añadir norma</strong> pide:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Nombre de la norma</strong> y <strong>Descripción</strong> &mdash; lo que lee la IA (las normas para <strong>Itinerarios</strong> las usa <strong>Escribir descripciones</strong>; las normas para <strong>Correos</strong> y <strong>WhatsApp</strong>, la IA que escribe tus respuestas; las normas para <strong>Todo</strong>, ambas)</li>
          <li><strong>Categoría</strong> &mdash; Tono, Vocabulario, Estructura, Formato o Marca (también son los botones de filtro de la parte superior)</li>
          <li><strong>Tipo de norma</strong> &mdash; Obligatorio, Preferible o Evitar</li>
          <li><strong>Prioridad</strong> de 1 (baja) a 10 (alta), y <strong>Se aplica a</strong>: Todo, Itinerarios, Correos, WhatsApp</li>
          <li><strong>Malos ejemplos</strong> y <strong>Buenos ejemplos</strong> &mdash; se muestran como «Evitar» y «Mejor» al desplegar una norma</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Las normas se ordenan por tipo y prioridad. Una norma que ya no quieres se elimina; no hay interruptor para activarla o desactivarla.
        </p>
        <Tip>
          La IA sigue tus normas cuando escribe, empezando por las más fuertes: hasta 12 de tipo Obligatorio, 12 de tipo Preferible y 12 de tipo Evitar. Lee el nombre y la descripción de cada norma y hasta dos ejemplos buenos y dos malos. <strong>Escribir descripciones</strong>, en Crear presupuesto, usa las normas de Itinerarios y de Todo. <strong>Sugerir respuesta</strong>, las respuestas preparadas de antemano en tu Bandeja de entrada y <strong>Pulir</strong> usan las normas de Correos o de WhatsApp y las de Todo; las normas solo dan forma a la redacción, así que una respuesta sigue sin inventar nunca un precio, una fecha o una disponibilidad. La instrucción de empresa de tu Copilot, si la tienes, se sigue aplicando.
        </Tip>
        <ScreenshotPlaceholder caption="Writing Rules with the category pills, rules grouped by Must Follow / Preferred / Avoid, and one rule expanded with its Avoid / Better examples" />
      </section>

      {/* Documents */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Documentos</h2>
        <p className="text-gray-600 mb-3">
          <strong>Documentos</strong> (sección Operaciones) es un centro que te lleva a donde se hace cada tipo de papel:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Contratos de clientes</strong> &mdash; Se hacen desde un itinerario: su menú <strong>Documentos</strong> tiene el PDF del itinerario, el contrato y la factura (consulta <Link href={es('/docs/itineraries')} className="text-primary-600 hover:underline">Itinerarios</Link>)</li>
          <li><strong>Documentos de proveedores</strong> &mdash; Cinco tipos: Bonos de hotel, Bonos de transporte, Bonos de crucero, Encargos a guías y Órdenes de servicio (comidas y entradas)</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Para hacer documentos de proveedores, abre un itinerario y haz clic en <strong>Documentos para proveedores</strong>: sus servicios ya vienen agrupados por proveedor. <strong>Todos los documentos de proveedores</strong> los muestra por estado (Borrador, Enviado, Confirmado, Completado, Cancelado); desde un documento, envíalo por <strong>Correo</strong> o <strong>WhatsApp</strong> y pulsa <strong>Marcar como confirmado</strong> cuando el proveedor confirme.
        </p>
        <ScreenshotPlaceholder caption="Documents hub with Customer Contracts and the five supplier document types" />
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/content-library" language="es" />
    </div>
  )
}
