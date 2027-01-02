// Spanish copy of app/(public)/docs/b2c-pricing/page.tsx. English as of: f846f0ade0a6
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/b2c-pricing', 'es')

export default function B2CPricingPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Precios B2C</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Precios B2C</h1>
      <p className="text-gray-600 mb-8">
        El precio de los viajes para tus clientes directos se calcula en <strong>Crear presupuesto</strong> (Ventas &rarr; Crear presupuesto): cada servicio se busca en tus tarifas, se añade tu recargo y el precio se actualiza a medida que cambias el viaje. Cómo se monta el viaje en sí se explica en <Link href={es('/docs/itinerary-creation')} className="text-primary-600 hover:underline">Creación de itinerarios</Link>.
      </p>

      {/* How */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Cómo se forma el precio</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li><strong>Los servicios de grupo</strong> (transporte, guía, propinas, paseos en barco y otros costes de grupo) se reparten entre los viajeros</li>
          <li><strong>Los servicios por persona</strong> (alojamiento, entradas, vuelos, actividades, comidas, agua, crucero) se cuentan para cada viajero</li>
          <li>Los servicios de aeropuerto, los servicios de hotel y las actividades siguen la base de su propia tarifa: por grupo, por persona o por unidad (por ejemplo, por coche)</li>
          <li>Tu <strong>Recargo %</strong> se añade al coste por persona: venta por persona = coste por persona &times; (1 + recargo)</li>
        </ol>
        <p className="text-gray-600 mt-3">
          El precio se actualiza con cada cambio. Cuando <strong>guardas</strong>, se vuelve a poner precio a cada servicio con tus tarifas tal como están en ese momento, y se te avisa de los que han cambiado.
        </p>
      </section>

      {/* Sources */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">De dónde salen las tarifas</h2>
        <p className="text-gray-600 mb-3">
          De tus tarifas en <strong>Ajustes &rsaquo; Tarifas</strong> (responsables y administradores), filtradas por la ciudad de cada día:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Hoteles</strong> &mdash; En la categoría del viaje, con el precio del periodo de tarifas que cubre la fecha de inicio</li>
          <li><strong>Cruceros por el Nilo</strong> &mdash; En la categoría del viaje, por persona y noche, según el camarote. Un barco marcado con <strong>Visitas incluidas</strong> (Tarifas &rarr; Cruceros) cubre las entradas, el guía y el transporte de las visitas en sus días, así que se quitan cuando lo eliges. Los traslados al aeropuerto se quedan, y puedes añadir un extra igualmente</li>
          <li><strong>Transporte</strong> &mdash; Por ruta, vehículo y zona de recogida; en un crucero, los días de Luxor y Asuán llevan una excursión de un día, y Edfu, Kom Ombo y Esna no necesitan ninguna (el barco atraca junto al templo)</li>
          <li><strong>Guías turísticos</strong> &mdash; Por idioma y tipo de guía</li>
          <li><strong>Monumentos</strong> &mdash; un precio de entrada por monumento, sea cual sea el pasaporte</li>
          <li><strong>Comidas</strong>, <strong>Actividades</strong>, <strong>Vuelos</strong>, <strong>Servicios de aeropuerto</strong> y <strong>de hotel</strong>, y <strong>Propinas</strong> (según para quién es la propina)</li>
          <li><strong>Agua</strong> &mdash; Del coste fijo de la botella de agua</li>
        </ul>
      </section>

      {/* Accommodation */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Alojamiento</h2>
        <p className="text-gray-600">
          El precio de los hoteles y los cruceros es por persona en habitación doble (PPD), para cada día en que eliges uno. El <strong>Suplemento individual</strong> de un hotel se cobra cuando el viaje es para un solo viajero.
        </p>
      </section>

      {/* Children */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Niños</h2>
        <p className="text-gray-600 mb-3">
          Indica los <strong>Niños</strong> en la cabecera y elige la edad de cada uno. El precio se muestra entonces por adulto, por niño y en total, aquí y en el presupuesto del cliente:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>En hoteles, cruceros, comidas, entradas y otros servicios por persona, un niño paga una parte del precio de adulto, según la edad. Para empezar, los hoteles, los cruceros, las comidas y las entradas son gratis para menores de 6 años; de 6 a 11, los hoteles, los cruceros y las comidas cuestan la mitad y cada entrada aplica su propio descuento infantil; a partir de 12, un niño paga el precio de adulto. Los administradores lo cambian en <strong>Ajustes &rarr; Precios por defecto &rarr; Niños</strong></li>
          <li>El coche, el guía y otros servicios de grupo se reparten a partes iguales entre todos, y cada niño tiene su asiento</li>
          <li>Con un solo adulto, el niño mayor paga el precio de adulto por la habitación</li>
          <li>Para usar otro coste con un niño, abre los precios de niño debajo de un servicio y escríbelo. Es el coste antes de tu recargo, solo para este presupuesto</li>
          <li>Un niño sin edad paga el precio de adulto, y la barra inferior lo indica. También te pide que revises las habitaciones cuando hay más de un niño a precio de niño por cada dos adultos</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Un viaje guardado con niños conserva las reglas con las que se le puso precio. Los presupuestos B2B usan el precio de adulto para los niños.
        </p>
      </section>

      {/* Margin */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Tu recargo</h2>
        <p className="text-gray-600">
          <strong>Recargo %</strong>, en la cabecera, empieza en el recargo propio de tu empresa para B2C y en el 10 % para B2B (al cambiar de uno a otro se restablece; en B2B se aplica el recargo habitual del colaborador). Los administradores fijan el recargo de la empresa en <strong>Ajustes &rarr; Precios por defecto</strong>, como <strong>Recargo sobre el coste del proveedor</strong>; hasta que lo hacen, es del 25 %. <strong>Por tipo</strong>, junto a la casilla, da a los hoteles, los coches, los guías y otros tipos de servicio un recargo propio para este presupuesto; la casilla muestra entonces el recargo global.
        </p>
      </section>

      {/* Results */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Leer los resultados</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>La barra inferior</strong> &mdash; Siempre a la vista: el precio de venta, el precio por persona, el coste y el recargo, junto al botón de guardar</li>
          <li><strong>Cada día</strong> &mdash; Su propio coste por persona, también en la barra de días; al pie de un día abierto, cómo se compone</li>
        </ul>
        <p className="text-gray-600 mt-3">
          El ajuste <strong>Moneda</strong> muestra los precios en cualquiera de 12 monedas. El itinerario y su presupuesto se guardan en la moneda de tus tarifas.
        </p>
        <p className="text-gray-600 mt-3">
          <strong>Descargar costes (Excel)</strong>, en <strong>Más</strong>, junto al botón de guardar, te da el viaje como hoja de cálculo para tu propio uso: una fila por cada servicio con su día, ciudad, tipo de servicio, cómo se cobra, coste unitario, cantidad y coste neto, y el recargo con el que se vende. El precio de venta, el beneficio y los totales son fórmulas, así que cambiar el recargo de una fila en Excel actualiza todo el viaje. Una segunda hoja suma el viaje por tipo de servicio, y un presupuesto B2B tiene una tercera con cada tamaño de grupo. Las cifras están en la moneda que muestra Crear presupuesto. Los cambios hechos en el archivo no vuelven a Autoura, y los usuarios de solo lectura no tienen el botón.
        </p>
        <p className="text-gray-600 mt-3">
          <strong>Guardar en Google Drive</strong>, en el mismo menú, guarda la misma hoja en el Google Drive de tu empresa como hoja de Google, en una carpeta para el viaje. Un administrador conecta el Drive una vez en Ajustes → Google Drive. Cada guardado añade una hoja nueva con su fecha y nunca sustituye a una anterior. Si cambias el presupuesto después, Crear presupuesto te avisa de que la hoja está desactualizada: guarda otra vez para tener una nueva. Autoura solo puede ver los archivos que crea allí. Las hojas muestran tus costes netos, así que comparte esa carpeta con cuidado.
        </p>
        <DocScreenshot src="/docs/b2c-pricing/pricing-grid.webp" alt="Crear presupuesto: los días como pestañas, un día abierto con sus servicios y costes, y la barra de precio abajo" />
      </section>

      {/* B2C quotes */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Presupuestos B2C</h2>
        <p className="text-gray-600 mb-3">
          Al guardar un viaje B2C se crea su presupuesto, o se recalcula su borrador. Si el presupuesto ya se había enviado, antes se te pregunta: crear un presupuesto nuevo y dejar el del cliente como está, o cambiar el suyo. Un viaje reservado nunca se sobrescribe, así que la reserva conserva sus costes; guarda tus cambios como un viaje nuevo. Están en la pestaña <strong>Presupuestos B2C</strong> de <strong>Ventas &rarr; Presupuestos</strong> (la pestaña en la que se abre Presupuestos; los presupuestos B2B están en la otra, para responsables y administradores):
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Todos</strong>, <strong>Borrador</strong>, <strong>Enviado</strong>, <strong>Visto</strong>, <strong>Aceptado</strong>, <strong>Rechazado</strong> y <strong>Caducado</strong>, cada uno con su número; haz clic en uno para ver solo esos</li>
          <li><strong>Tabla</strong>, <strong>Tarjetas</strong> o <strong>Compacta</strong>: tres formas de mostrar la lista. Tu elección se recuerda en este navegador</li>
          <li><strong>Buscar</strong> por número de presupuesto, nombre del cliente o viaje, y <strong>Filtros</strong> por categoría, moneda, fecha de creación y validez</li>
          <li>Marca presupuestos para cambiar su estado, exportarlos en CSV o eliminarlos</li>
          <li><strong>Nuevo presupuesto</strong> abre Crear presupuesto</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Un presupuesto tiene <strong>PDF del presupuesto</strong>, <strong>Enviar correo</strong>, <strong>WhatsApp</strong>, su estado y <strong>Convertir en reserva</strong> cuando está aceptado. <strong>Editar</strong> cambia el coste base y el margen; el precio de venta y el precio por persona se calculan solos. El presupuesto también tiene una página web que el cliente puede aceptar: consulta <Link href={es('/docs/quote-trip-page')} className="text-primary-600 hover:underline">Página de presupuesto y de viaje</Link>.
        </p>
        <p className="text-gray-600 mt-3">
          La tarjeta <strong>Oferta</strong> de un presupuesto le aplica una oferta o el código de cupón de un cliente, nunca por debajo de tu coste: consulta <Link href={es('/docs/sales-coupons')} className="text-primary-600 hover:underline">Ofertas y cupones</Link>.
        </p>
        <DocScreenshot src="/docs/b2c-pricing/b2c-quotes.webp" alt="La pestaña Presupuestos B2C de Presupuestos, en forma de tabla, con los botones de estado, la búsqueda, los filtros y el selector de vista" />
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/b2c-pricing" language="es" />
    </div>
  )
}
