// Spanish copy of app/(public)/docs/resources-documents/page.tsx. English as of: 14540aa3c7e9
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/resources-documents', 'es')

export default function ResourcesDocumentsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Recursos y documentos</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Recursos y documentos</h1>
      <p className="text-gray-600 mb-8">
        Llevar un viaje: quién está asignado a él (guías, conductores, vehículos, hoteles y más) y los bonos y las órdenes de servicio que dicen a cada proveedor qué tiene que prestar. De tus proveedores en sí se habla en <Link href={es('/docs/suppliers')} className="text-primary-600 hover:underline">Proveedores</Link>.
      </p>

      {/* Assigning */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Asignar recursos a un viaje</h2>
        <p className="text-gray-600 mb-3">
          En un itinerario, abre la pestaña <strong>Operaciones</strong>.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Cobertura</strong> &mdash; lo que necesita cada día, según sus servicios, y quién está asignado: cada celda muestra la persona, <em>Falta</em>, o que no se necesita nada; la cabecera dice cuántos huecos quedan, o <em>Todo cubierto</em></li>
          <li><strong>Asignación de recursos</strong> &mdash; pestañas de Guías, Vehículos, Conductores, Hoteles, Restaurantes, Cruceros por el Nilo, Personal de aeropuerto y Personal de hotel (<strong>Más tipos</strong> muestra el resto). Añade uno con sus fechas, una cantidad (habitaciones o vehículos) y notas; las listas se pueden acotar por ciudad, aeropuerto o ruta. Un conductor o una persona del personal que no esté en tus listas se puede escribir a mano para este viaje.</li>
          <li><strong>Conflictos</strong> &mdash; cuando alguien está confirmado también en otro viaje los mismos días, un aviso <em>Hay conflictos de fechas</em> indica quién es y cuál es el otro viaje</li>
          <li>Para cada persona asignada: <strong>Enviar instrucciones</strong> (por WhatsApp o por correo), un <strong>Enlace para el personal</strong> que se puede copiar, y <strong>Cambiar fechas</strong> o <strong>Quitar</strong></li>
        </ul>
        <p className="text-gray-600">
          La <strong>Cronología del viaje</strong> está debajo. Cambiar o quitar una asignación es cosa de responsables y administradores.
        </p>
      </section>

      {/* Generating */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Documentos para proveedores</h2>
        <p className="text-gray-600 mb-3">
          En un itinerario, <strong>Documentos para proveedores</strong> genera el papeleo de sus servicios (el menú <strong>Documentos</strong>, al lado, es el del cliente: PDF del itinerario, contrato y factura). <strong>Generar todos</strong>, o un solo tipo:
        </p>
        <div className="overflow-x-auto mb-3">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Documento</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Número</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Para</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100"><td className="px-4 py-2.5 font-medium">Bono de hotel</td><td className="px-4 py-2.5">HV-</td><td className="px-4 py-2.5">Cada estancia en un hotel (noches consecutivas)</td></tr>
              <tr className="border-b border-gray-100 bg-gray-50/50"><td className="px-4 py-2.5 font-medium">Bono de transporte</td><td className="px-4 py-2.5">TV-</td><td className="px-4 py-2.5">Traslados y trayectos por carretera</td></tr>
              <tr className="border-b border-gray-100"><td className="px-4 py-2.5 font-medium">Encargo a guía</td><td className="px-4 py-2.5">GA-</td><td className="px-4 py-2.5">Cada guía asignado, con sus idiomas</td></tr>
              <tr className="border-b border-gray-100 bg-gray-50/50"><td className="px-4 py-2.5 font-medium">Orden de servicio</td><td className="px-4 py-2.5">SO-</td><td className="px-4 py-2.5">Comidas, entradas y actividades</td></tr>
              <tr><td className="px-4 py-2.5 font-medium">Bono de crucero</td><td className="px-4 py-2.5">CV-</td><td className="px-4 py-2.5">Cada travesía</td></tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600 mb-3">
          Los servicios se agrupan por proveedor; un servicio que no tiene ninguno se agrupa por tipo y lugar («Cairo Transportation»). Las propinas, el agua, los vuelos y las tasas de servicio no van en ningún documento. Al generar de nuevo se crea lo que falta y se ponen al día los borradores que nadie ha editado, y un viaje sin un precio que se pueda entregar no puede generar documentos.
        </p>
      </section>

      {/* List */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">El centro de documentos</h2>
        <p className="text-gray-600 mb-3">
          <strong>Documentos</strong> (Operaciones, responsables y administradores) abre <strong>Contratos de clientes</strong>, creados desde un itinerario, y los documentos de proveedores por tipo, o <strong>Todos los documentos de proveedores</strong>:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Agrupados por viaje, con <strong>Mostrar solo estos</strong> y <strong>Abrir itinerario &rarr;</strong></li>
          <li>Tarjetas de Total, Borradores, Enviados, Confirmados y Completados; botones de tipo; <strong>Busca por n.º de documento, proveedor o cliente&hellip;</strong> y un filtro de estado</li>
          <li>Con un solo viaje en pantalla, se indican los documentos que van por detrás de sus servicios: <em>«Los documentos no están al día con el viaje»</em> (<strong>Actualizar documentos</strong> crea, actualiza o cancela los borradores que nadie ha editado) o <em>«N documentos ya no coinciden con el viaje»</em> (los editados o enviados, que nunca se cambian solos)</li>
          <li>En cada uno: <strong>Ver</strong>, <strong>Editar</strong> y el paso siguiente (<strong>Marcar como enviado</strong>, <strong>Marcar como confirmado</strong>, <strong>Marcar como completado</strong>) o <strong>Volver a borrador</strong>. <strong>Eliminar</strong> es cosa de responsables y administradores.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Un documento pasa por Borrador &rarr; Enviado &rarr; Confirmado &rarr; Completado; <strong>Cancelado</strong> se pone desde su página de edición.
        </p>
        <DocScreenshot src="/docs/resources-documents/documents.webp" alt="Página de Documentos, con enlaces a los contratos de clientes y a cada tipo de documento de proveedor" />
      </section>

      {/* Sending */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Enviar un documento</h2>
        <p className="text-gray-600 mb-3">
          Abre un documento para ver su vista previa con tu imagen, con <strong>Editar</strong>, <strong>Descargar PDF</strong>, <strong>Imprimir</strong>, <strong>Correo</strong>, <strong>WhatsApp</strong> y, una vez enviado, <strong>Marcar como confirmado</strong>:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Correo</strong> envía el PDF al proveedor desde tu Gmail conectado (Ajustes &rsaquo; Cuenta &rsaquo; Correo y firma) y lo marca como Enviado. Se abre primero como vista previa.</li>
          <li><strong>WhatsApp</strong> abre un chat con el proveedor con los datos en forma de mensaje (adjunta tú el PDF) y después pregunta si lo marca como Enviado</li>
          <li>Cada botón aparece cuando el documento tiene el correo o el teléfono del proveedor</li>
        </ul>
        <p className="text-gray-600">
          <strong>Editar</strong> cambia los datos del proveedor y de los huéspedes, las fechas (entrada y salida, o fecha del servicio y hora de recogida), la recogida y el destino en el transporte, las peticiones especiales, las notas, el coste y las condiciones de pago, y en una orden de servicio sus entradas (<strong>Añadir visita</strong>). <strong>Guardar cambios</strong> lo conserva.
        </p>
        <Tip>
          Los bonos, los contratos, las facturas, los recibos y el PDF del itinerario se crean en tu navegador cuando los abres; los PDF de presupuesto se crean en el servidor.
        </Tip>
      </section>

      {/* Resources page */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La página Gestión de recursos</h2>
        <p className="text-gray-600">
          <strong>Gestionar recursos</strong>, en Acciones rápidas de tu perfil (Ajustes &rsaquo; Cuenta &rsaquo; Perfil), abre <strong>Gestión de recursos</strong>: tus guías, vehículos, hoteles, restaurantes, personal de aeropuerto y personal de hotel en pestañas, con <strong>Filtrar por ciudad</strong>, <strong>Mostrar inactivos</strong> y <strong>Exportar</strong>. Para añadir o cambiar un proveedor, usa <Link href={es('/docs/suppliers')} className="text-primary-600 hover:underline">Proveedores</Link>; el contenido que escribes sobre ellos está en la <Link href={es('/docs/content-library')} className="text-primary-600 hover:underline">Biblioteca de contenidos</Link>.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/resources-documents" language="es" />
    </div>
  )
}
