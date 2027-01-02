// Spanish copy of app/(public)/docs/website/page.tsx. English as of: 5d051119aa14
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/website', 'es')

export default function WebsiteDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Tu sitio web</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Tu sitio web</h1>
      <p className="text-gray-600 mb-3">
        Muestra tus tours en el sitio web que ya tienes, o usa un sitio web completo creado con ellos. Los días, lo que incluyen y los precios salen de Autoura, así que no los escribes dos veces. Ábrelo con <strong>Ajustes › Publicar</strong> (en el grupo Empresa y marca).
      </p>
      <DocScreenshot src="/docs/website/overview.webp" alt="La página del sitio web: el sitio, su dirección y las páginas de tours en cada idioma" />

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Antes de empezar</h2>
        <p className="text-gray-600 mb-3">
          Preparamos el sitio web contigo. Hasta entonces la página dice que no está activado para tu empresa: <Link href={es('/contact')} className="text-primary-600 hover:underline">escríbenos</Link> y lo crearemos. Puede que también haya que activar tu propio dominio y las reseñas de Google.
        </p>
        <p className="text-gray-600 mb-3">
          Después puedes usarlo de dos formas, o de las dos a la vez:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>En tu propio sitio web</strong> &mdash; pegas un código corto, y tus tours y un formulario de consulta aparecen ahí</li>
          <li><strong>Como sitio web completo</strong> &mdash; con página de inicio, tours, destinos, Quiénes somos y Contacto, en tu propio dominio</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Añadir un tour</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-4">
          <li>En <strong>Páginas de tours</strong>, elige <strong>Añadir una página para un tour…</strong> y haz clic en <strong>Añadir</strong></li>
          <li>Abre el tour y elige un idioma</li>
          <li>Comprueba el <strong>Precio público</strong> y publícalo</li>
          <li>Añade los detalles que quieras: punto de encuentro, idiomas del guía y preguntas con sus respuestas. Para una visita de un día, también su duración y sus paradas</li>
          <li>Haz clic en <strong>Publicar esta página</strong></li>
        </ol>
        <p className="text-gray-600 mb-3">
          Una página necesita los días del tour, al menos una cosa incluida y un precio aprobado. Todo lo demás es opcional, pero el texto mejora mucho una página.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">El precio</h3>
        <p className="text-gray-600 mb-3">
          El precio es por persona, para cada tamaño de grupo, y es el mismo para todas las nacionalidades. Autoura lo calcula a partir de tus tarifas y tu margen. Necesita el grupo más pequeño y el más grande que admite el tour, que indicas en sus variantes en el <Link href={es('/docs/tour-programs')} className="text-primary-600 hover:underline">Gestor de tours</Link>. Cada idioma de guía tiene su propio precio, así que un guía que habla español puede costar más.
        </p>
        <p className="text-gray-600 mb-3">
          Cuando cambian tus tarifas, el sitio web <strong>mantiene el precio que aprobaste</strong> y te avisa de que hay uno nuevo. Solo cambia cuando lo publicas. Los suplementos de temporada no se añaden a estos precios.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">El texto</h3>
        <p className="text-gray-600 mb-3">
          Para el resumen, los puntos destacados, cada día y el título para buscadores, haz clic en <strong>Escribir con IA</strong>, o escribe tu propio texto. Después, <strong>Guardar y comprobar</strong>, y <strong>Aprobar y publicar este texto</strong>.
        </p>
        <p className="text-gray-600 mb-3">
          La comprobación detiene los textos que afirman cifras, precios, fechas o promesas. Eso sale siempre de tus datos, así que el texto no puede contradecirlos. Las afirmaciones como «el mejor» se te señalan para que decidas tú.
        </p>
        <p className="text-gray-600 mb-3">
          Si más adelante cambias los días o las visitas de un tour, el texto que ya no encaja se oculta hasta que apruebas uno nuevo. Los responsables reciben un aviso.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">Fotos</h3>
        <p className="text-gray-600 mb-3">
          Las fotos de un tour son direcciones web en la hoja de cálculo de tours (<strong>image_url</strong> y <strong>gallery_urls</strong>). <Link href={es('/docs/importing-tours')} className="text-primary-600 hover:underline">Importar tours</Link> explica cómo funciona esa hoja. Sin fotos, la página muestra un dibujo o un color.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">En el sitio web que ya tienes</h2>
        <p className="text-gray-600 mb-3">
          Haz clic en <strong>En tu propio sitio web</strong>:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-4">
          <li>Escribe las direcciones de tus sitios web y haz clic en <strong>Guardar y crear mi código</strong></li>
          <li>Pega <strong>el cargador</strong> una vez en cada página</li>
          <li>Pega <strong>Tus tours</strong>, <strong>Formulario de consulta</strong> o el bloque de un solo tour donde lo quieras</li>
        </ol>
        <p className="text-gray-600 mb-3">
          Solo aparecen los tours publicados. <strong>Clave nueva</strong> hace que el código antiguo deje de funcionar, así que úsala solo cuando haga falta.
        </p>
        <p className="text-gray-600 mb-3">
          Para tu desarrollador web hay también una <strong>fuente de datos</strong> con tus tours publicados, tus fechas de temporada alta, los tours <Link href={es('/docs/sales-coupons')} className="text-primary-600 hover:underline">en oferta</Link> ahora y la comprobación del código de cupón de un cliente. Los ejemplos para desarrolladores están en la misma página. Si quieres conservar tu propio formulario de consulta, podemos conectarlo con Autoura por ti.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Como sitio web completo</h2>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">La imagen</h3>
        <p className="text-gray-600 mb-3">
          <strong>Aspecto</strong> tiene tres temas:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Moderno</strong> &mdash; con las fotos por delante, los datos clave y un precio para cada tamaño de grupo. Es el único tema que muestra tu equipo, las preguntas y respuestas, el horario y el mapa de la ruta</li>
          <li><strong>Viajes privados</strong> &mdash; sobrio y editorial, para viajes a medida</li>
          <li><strong>Precio transparente</strong> &mdash; los precios claros por delante</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Elige uno de los conjuntos de colores o tus propios colores, y un par de tipos de letra. Autoura rechaza los colores que se leen mal.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">Idiomas</h3>
        <p className="text-gray-600 mb-3">
          <strong>Idiomas</strong> añade hasta siete más además del inglés. La IA escribe y traduce en inglés, francés y español. En los demás idiomas la página muestra los datos y los precios, y tú añades el texto. Cada idioma se publica por separado. El árabe y otros idiomas que se escriben de derecha a izquierda no están disponibles.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">La dirección, y hacerlo público</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-4">
          <li>Haz clic en <strong>La dirección de tu sitio web</strong></li>
          <li>Elige <strong>Conecta tu propio dominio</strong> y añade en tu proveedor de dominios los registros que se muestran; después haz clic en <strong>Comprobar ahora</strong>. Si se ofrece una dirección gratuita, puedes elegirla en su lugar</li>
          <li>Haz clic en <strong>Hacer público el sitio web</strong></li>
        </ol>
        <p className="text-gray-600 mb-3">
          Antes de hacerse público, el sitio web necesita la razón social de tu empresa, las condiciones de reserva, la página de privacidad, el número de licencia, la dirección y el número de WhatsApp. La página te dice lo que falta.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qué pasa con una consulta</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li>La persona pasa a ser una solicitud en <Link href={es('/docs/concierge-leads')} className="text-primary-600 hover:underline">Solicitudes</Link> y una tarjeta en el <Link href={es('/docs/sales-board')} className="text-primary-600 hover:underline">Embudo de ventas</Link></li>
          <li>Todo tu equipo recibe un aviso, también en el móvil si lo han activado</li>
          <li><strong>Presupuestar este tour</strong>, en la tarjeta, abre Crear presupuesto con el cliente, las fechas, los viajeros (los niños con sus edades, cuando se indican) y los días del tour ya rellenados</li>
        </ul>
        <Tip>
          Una consulta enviada con el formulario no llega como correo. Mira los avisos y el Embudo de ventas, y responde desde ahí.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Conviene saber</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li>Los visitantes envían una consulta. No pueden reservar, pagar ni ver la disponibilidad al momento</li>
          <li>No hay blog. Un sitio web creado por Autoura todavía no muestra precios de oferta: las <Link href={es('/docs/sales-coupons')} className="text-primary-600 hover:underline">ofertas y los cupones</Link> van en el presupuesto del cliente</li>
          <li><strong>Reseñas de Google</strong> muestra tu valoración y hasta cinco reseñas, elegidas por Google y sin editar</li>
          <li><strong>Descargar todo el sitio web</strong> te da una copia en un archivo zip</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quién puede hacer qué</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li>Los miembros pueden redactar y editar textos</li>
          <li>Los responsables y los administradores aprueban textos y precios, publican páginas y cambian el aspecto y la dirección</li>
          <li>Los usuarios de solo lectura no tienen esta página</li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/website" language="es" />
    </div>
  )
}
