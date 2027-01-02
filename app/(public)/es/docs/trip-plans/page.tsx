// Spanish copy of app/(public)/docs/trip-plans/page.tsx. English as of: 22a10e129b4a
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/trip-plans', 'es')

export default function TripPlansDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Planes de viaje</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Planes de viaje</h1>
      <p className="text-gray-600 mb-4">
        Muchos viajeros cambian el primer programa, o todavía no saben lo que quieren. Un <strong>plan de viaje</strong> es solo el programa: los días, las ciudades, dónde duermen, qué ven, las comidas, cómo se desplazan y la categoría de hotel. No tiene proveedores ni precio, así que se escribe y se cambia rápido. Primero acuerdas los días con el cliente, y pones precio al viaje una sola vez. Abre tus planes con <strong>Planes de viaje</strong> en el menú lateral (Ventas).
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Empezar un plan</h2>
        <p className="text-gray-600 mb-3">Hay cuatro formas de empezar. En ninguna se consultan tarifas ni precios.</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Desde una conversación de WhatsApp o un correo</strong> &mdash; en WhatsApp abre el menú <strong>&#8942;</strong> y elige <strong>Primero el plan</strong>; en un correo haz clic en el icono morado de destellos y luego en <strong>Primero el plan</strong>. La IA lee los días, y el plan se abre con el cliente, la fecha de llegada, los viajeros y la petición al lado</li>
          <li><strong>Desde Crear presupuesto</strong> &mdash; haz clic en <strong>Primero el plan</strong>, junto a <strong>Leer y crear presupuesto</strong>, tanto para un texto pegado como para una foto, un PDF o un archivo de Word subidos. El cliente que elegiste en Crear presupuesto pasa con él</li>
          <li><strong>Desde una conversación que pegas</strong> &mdash; en <strong>Planes de viaje</strong>, haz clic en <strong>Nuevo plan</strong> y luego en <strong>A partir de una conversación</strong>. Pega los mensajes, el correo o las notas, o añade una foto, un PDF o un archivo de Word, o las dos cosas. Elige el cliente si quieres, y haz clic en <strong>Escribir el plan</strong></li>
          <li><strong>Vacío</strong> &mdash; <strong>Nuevo plan</strong> y luego <strong>Empezar un plan vacío</strong>, para escribirlo tú</li>
        </ul>
        <p className="text-gray-600">
          Si la IA no consigue leer los días, el plan se abre vacío, con la petición al lado.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">El editor del plan</h2>
        <p className="text-gray-600 mb-3">Arriba están el <strong>Cliente</strong>, la <strong>Fecha de llegada</strong>, los <strong>Adultos</strong> y los <strong>Niños</strong> con sus edades. La <strong>Categoría de hotel</strong> es una de tus categorías, o <strong>Sin hoteles</strong>. Después, cada día tiene:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>un título y una ciudad</li>
          <li>dónde duermen (<strong>Noche en</strong>)</li>
          <li>qué ven y cómo se desplazan</li>
          <li>el día contado con palabras, y las comidas</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Sube o baja los días, quítalos, usa <strong>Añadir un día</strong>, o <strong>Añadir desde bloques de día</strong> para usar un día que ya tienes escrito. Las <strong>Notas para el equipo</strong> nunca se muestran al cliente. <strong>El plan como texto</strong> da los días listos para pegar en WhatsApp.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Guardar para reutilizar</strong> guarda una copia sin cliente y sin fechas en <strong>Planes de viaje &rsaquo; Planes guardados</strong>. <strong>Crear un plan a partir de él</strong> lo copia para un cliente nuevo, y la lista muestra cuántas veces se ha usado cada uno. Un plan nuevo te ofrece los planes guardados con las mismas ciudades y más o menos la misma duración.
        </p>
        <p className="text-gray-600">
          <strong>Archivar</strong> aparta un plan que el cliente no aceptó. <strong>Eliminar</strong> lo borra para siempre; un viaje al que ya se puso precio a partir de él se queda.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Hasta 3 opciones</h2>
        <p className="text-gray-600 mb-3">
          <strong>Añadir una opción</strong> da al plan otra forma de hacer el viaje, como «Crucero por el Nilo» y «Hoteles y tren». Un plan puede tener hasta 3 opciones. Cada opción nueva empieza como una copia de la que está en pantalla: ponle un nombre y luego cambia sus días.
        </p>
        <p className="text-gray-600">
          El cliente ve todas las opciones y elige una. La opción que ha elegido queda marcada en el editor. Solo se pone precio a una opción.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Enviar el plan</h2>
        <p className="text-gray-600 mb-3">
          Haz clic en <strong>Enviar plan</strong>. Envíalo por <strong>WhatsApp</strong> o por <strong>Correo</strong>, desde el número o el remitente de tu empresa, como <strong>Página web</strong>, como <strong>PDF</strong> o <strong>Ambos</strong>. Los dos llevan la imagen de tu empresa, sin precio en ningún sitio.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Puedes escribir <strong>Una nota encima del mensaje</strong></li>
          <li><strong>Ver el PDF</strong> muestra el PDF antes de que salga, y <strong>Vista previa</strong> muestra el correo</li>
          <li><strong>Copiar enlace</strong> solo crea la página web y copia su enlace, para que lo pegues donde quieras. No se envía nada</li>
          <li>Con el PDF solo, el cliente te responde en la conversación</li>
        </ul>
        <p className="text-gray-600">
          <strong>Enviado al cliente</strong>, en el plan, recoge todos los envíos: cómo, a quién, si se abrió, y la respuesta con la nota del cliente. Cada envío guarda el plan tal como se envió, así que los cambios posteriores nunca alteran lo que vio el cliente. Enviar otra vez cierra el enlace anterior.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Lo que ve el cliente</h2>
        <p className="text-gray-600 mb-3">
          La página web lleva la imagen de tu empresa. Muestra la duración, las fechas, los lugares, los viajeros y la categoría de hotel, y después cada día con sus visitas, desplazamientos, comidas y dónde duermen. Con varias opciones, muestra una tras otra. Dice que todavía no hay precio.
        </p>
        <p className="text-gray-600 mb-3">El cliente responde en la página:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Nos parece bien</strong> &mdash; con varias opciones, dice cuál</li>
          <li><strong>Me gustaría hacer cambios</strong> &mdash; escribe qué quiere cambiar, con sus propias palabras</li>
        </ul>
        <p className="text-gray-600 mb-3">
          También puede usar <strong>Descargar PDF</strong> o <strong>Contacto</strong>. Tu equipo recibe un aviso en la campana, y el plan muestra <strong>Aprobado</strong> o <strong>Pide cambios</strong>.
        </p>
        <p className="text-gray-600">
          Cuando abres el enlace con la sesión iniciada, ves una vista previa: tu visita no se cuenta y los botones no hacen nada.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">En el embudo de ventas</h2>
        <p className="text-gray-600">
          En el <Link href={es('/docs/sales-board')} className="text-primary-600 hover:underline">Embudo de ventas</Link>, una solicitud cuyo plan se ha enviado está en <strong>Plan enviado</strong>, entre En conversación y Presupuestada, hasta que sale un presupuesto. La tarjeta dice <strong>Ha aprobado el plan</strong> o <strong>Quiere cambios en el plan</strong>, y la solicitud enlaza con el plan.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Poner precio al plan</h2>
        <p className="text-gray-600 mb-3">
          <strong>Poner precio al plan</strong> guarda el plan y abre <Link href={es('/docs/itinerary-creation')} className="text-primary-600 hover:underline">Crear presupuesto</Link> con todos los días rellenos y emparejados con tus bloques de día, para el cliente, la fecha y los viajeros del plan. La categoría de hotel pasa a ser la categoría del viaje; <strong>Sin hoteles</strong> pone precio solo a las visitas.
        </p>
        <p className="text-gray-600 mb-3">
          Pone precio a la opción que está en pantalla. Si el cliente eligió otra opción, se te avisa antes. La opción a la que pones precio pasa a ser la elegida.
        </p>
        <p className="text-gray-600">
          Cuando guardas el viaje, el plan muestra <strong>Con precio</strong> y enlaza con él. Puedes seguir cambiando el plan y ponerle precio otra vez.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La IA aprende de tus clientes</h2>
        <p className="text-gray-600 mb-3">
          Cuando un cliente pide cambios en la página del plan, su nota se recuerda. Los siguientes primeros borradores de la IA tienen en cuenta los cambios más habituales de tus clientes, como más noches en algún sitio, ir en avión en lugar de por carretera, o un ritmo más tranquilo. Lo que dice la petición siempre manda.
        </p>
        <p className="text-gray-600 mb-3">
          Solo se usan las notas de tu propia empresa: las 15 más recientes, sin correos, números de teléfono ni enlaces. Cuando unos cambios anteriores han influido en un borrador, un mensaje lo dice y te pide que revises los días.
        </p>
        <Tip>
          Cambia el plan y envíalo otra vez tantas veces como haga falta: no se pone precio a nada hasta que haces clic en Poner precio al plan.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/trip-plans" language="es" />
    </div>
  )
}
