// Spanish copy of app/(public)/docs/customer-language/page.tsx. English as of: 2a6ed07d11b8
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/customer-language', 'es')

export default function CustomerLanguageDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Idioma del cliente</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Idioma del cliente</h1>
      <p className="text-gray-600 mb-4">
        Un presupuesto para un cliente puede salir en el idioma que lee tu cliente. El PDF, la{' '}
        <Link href={es('/docs/quote-trip-page')} className="text-primary-600 hover:underline">página del presupuesto</Link>, la página del viaje
        después de reservar, y el correo o el WhatsApp con el que lo envías están todos en ese idioma. Tú lees y apruebas cada frase
        antes de que salga nada, así que al cliente no le llega nada que nadie haya revisado.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Los idiomas</h2>
        <p className="text-gray-600 mb-3">
          Inglés, español, francés, alemán, italiano, japonés, portugués (Brasil), neerlandés, ruso, chino (simplificado) y
          coreano. Las palabras que Autoura pone por su cuenta («Precio por persona», «Qué incluye», las
          líneas del depósito y de la validez) están escritas una vez para cada idioma. El texto propio de tu viaje, como el nombre del viaje,
          el relato, las notas y las líneas de precio, se traduce para cada presupuesto.
        </p>
        <p className="text-gray-600 mb-3">
          Las fechas y los precios se escriben como los escribe cada idioma: «15 de enero» y «1.250,00 US$»
          en español, «2027年1月15日» en chino.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Poner un presupuesto en otro idioma</h2>
        <p className="text-gray-600 mb-3">
          En un presupuesto para un cliente, la tarjeta <strong>Idioma del cliente</strong> muestra el idioma en el que el cliente lee el presupuesto.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Elige el idioma. Si el idioma guardado del cliente es otro, la tarjeta lo dice: haz clic en <strong>Usarlo</strong>. Al elegir un idioma, también se guarda en el cliente</li>
          <li>Haz clic en <strong>Traducir</strong>. La IA redacta cada frase que leerá el cliente</li>
          <li>Lee cada frase junto a su texto en inglés. Cambia las que quieras y haz clic en <strong>Aprobar</strong>, o en <strong>Aprobar las N tal como están</strong> para las que dejas como se muestran</li>
          <li>Cuando todas las frases están aprobadas, la tarjeta dice <strong>Lista</strong>, y el presupuesto sale en ese idioma</li>
        </ol>
        <div className="max-w-[360px] mx-auto"><DocScreenshot src="/docs/customer-language/card.webp" alt="La tarjeta Idioma del cliente de un presupuesto: cada frase en inglés con su texto en español debajo, tres aprobadas y cuatro por revisar" /></div>
        <p className="text-gray-600 mb-3">
          Hasta que todas las frases están aprobadas, el presupuesto no se puede enviar en ese idioma. Una frase se traduce una sola vez para tu
          empresa: el siguiente presupuesto que usa la misma frase la encuentra ya aprobada, así que solo revisas lo nuevo.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La revisión</h2>
        <p className="text-gray-600 mb-3">
          Cada traducción se compara con su texto en inglés antes de que la veas. Tiene que conservar los mismos números, los mismos precios y
          monedas, y los mismos meses y días de la semana. Una traducción que cambia alguno de ellos se pide de nuevo; si sigue
          fallando, se marca con <strong>No pasó la revisión</strong> y dice qué es distinto. Cuando editas una frase tú mismo, se hace la misma
          revisión antes de que se pueda aprobar.
        </p>
        <Tip>
          La revisión protege los datos, no el estilo. Lee cada frase como la leería tu cliente.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qué recibe el cliente</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>El PDF del presupuesto</strong>, con tipos de letra que imprimen cada idioma, incluidos el chino y el coreano</li>
          <li><strong>La página del presupuesto</strong>, con un botón para leerla en inglés</li>
          <li><strong>La página del viaje</strong> después de reservar: los días, el equipo, los documentos y los mensajes</li>
          <li><strong>El correo o el WhatsApp</strong> con el que envías el presupuesto, y los seguimientos habituales</li>
        </ul>
        <DocScreenshot src="/docs/customer-language/quote-page.webp" alt="La página del presupuesto en español, con Read in English arriba" />
        <p className="text-gray-600 mb-3">
          Si cambias el presupuesto o el viaje después de aprobar, o apruebas o retiras el relato de la página del viaje, las frases cambiadas son nuevas y hay que aprobarlas otra vez. Al aprobar una lista que ha cambiado mientras tanto, se te dice cuántas frases ya no están en el presupuesto y se muestran las actuales. Hasta
          entonces el cliente ve el inglés, nunca una traducción antigua.
        </p>
        <p className="text-gray-600 mb-3">
          Si muestras <Link href={es('/docs/quote-trip-page')} className="text-primary-600 hover:underline">las categorías de los hoteles hasta el depósito</Link>, apruebas las frases con las categorías. Cuando se paga el depósito, las frases que ahora nombran los hoteles son nuevas y hay que aprobarlas otra vez.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Editar el mensaje</h2>
        <p className="text-gray-600 mb-3">
          En la ventana <strong>Enviar</strong>, <strong>El mensaje</strong> muestra lo que recibirá el cliente, en su idioma.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Correo:</strong> cambia el asunto y el comienzo (el saludo y el primer párrafo). El resumen del precio, el botón que lleva al presupuesto y la despedida se quedan como dice el presupuesto</li>
          <li><strong>WhatsApp:</strong> cambia todo el texto. <strong>{'{link}'}</strong> marca dónde va el enlace al presupuesto. Si lo eliminas, el enlace se añade al final</li>
          <li><strong>Volver al texto habitual</strong> deshace tus cambios</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Respuestas de Copilot</h2>
        <p className="text-gray-600 mb-3">
          Cuando el último presupuesto de un cliente o su ficha de cliente está en otro idioma,{' '}
          <Link href={es('/docs/copilot')} className="text-primary-600 hover:underline">Copilot</Link> redacta sus respuestas en ese
          idioma, aunque te escriba en inglés. Solo cambia de idioma si te lo pide, o si escribe en un tercero.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Conviene saber</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Solo presupuestos para clientes. Los presupuestos para colaboradores (B2B) y las hojas de tarifas se quedan en inglés</li>
          <li>Las facturas, los recibos, los contratos, los itinerarios y los planes de viaje pueden estar en español, francés o japonés; en cualquier otro idioma van en inglés</li>
          <li>Las palabras que Autoura pone por su cuenta se redactaron con IA y las están leyendo hablantes nativos. Si una palabra suena rara en el idioma de tus clientes, dínoslo</li>
        </ul>
      </section>

      <DocPager href="/docs/customer-language" language="es" />
    </div>
  )
}
