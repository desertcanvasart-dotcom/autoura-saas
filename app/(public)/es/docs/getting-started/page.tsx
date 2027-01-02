// Spanish copy of app/(public)/docs/getting-started/page.tsx. English as of: f6c68bfc6b23
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { DocScreenshot, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/getting-started', 'es')

export default function GettingStartedPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Primeros pasos</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-6">Primeros pasos</h1>

      {/* Logging In */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Iniciar sesión</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Ve a la dirección de tu Autoura (por ejemplo, <code className="bg-gray-100 px-1.5 py-0.5 rounded text-sm">https://getautoura.net</code>)</li>
          <li>Escribe tu correo y tu contraseña</li>
          <li>Haz clic en <strong>Iniciar sesión</strong></li>
        </ol>
        <p className="mt-3 text-gray-600">
          ¿Has olvidado la contraseña? Usa el enlace <strong>¿Has olvidado la contraseña?</strong> de la página de acceso para restablecerla por correo.
        </p>
        <DocScreenshot src="/docs/getting-started/login-page.webp" alt="Página de acceso con los campos de correo y contraseña y el enlace para restablecer la contraseña" />
      </section>

      {/* Creating an Account */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Crear una cuenta nueva</h2>
        <p className="text-gray-600 mb-3">
          Si tu empresa es nueva en Autoura, haz clic en <strong>Regístrate</strong> en la página de acceso; no hace falta invitación. Escribe
          tus datos y confirma tu dirección desde el correo que te enviamos. La primera vez que entras, un asistente prepara tu
          empresa en siete pasos:
        </p>
        <ol className="list-decimal list-inside space-y-1 text-gray-700">
          <li><strong>Bienvenida</strong> &mdash; Una presentación breve</li>
          <li><strong>Empresa</strong> &mdash; Los datos de tu empresa</li>
          <li><strong>Tu vocabulario</strong> &mdash; Las ciudades que vendes, cómo llamas a tus categorías de servicio y los tipos de proveedores con los que trabajas. Vienen rellenados con los valores de Egipto; todos los desplegables de la aplicación siguen lo que elijas, y un administrador puede cambiarlos cuando quiera en Ajustes &rsaquo; Creación de viajes &rsaquo; Vocabulario</li>
          <li><strong>Imagen de marca</strong> &mdash; El logotipo y los colores de tus documentos</li>
          <li><strong>Equipo</strong> &mdash; Invita a tus compañeros: cada uno recibe un correo de invitación (si no se puede enviar, se te muestra el enlace para que se lo pases). Es opcional: puedes invitar más adelante desde Ajustes &rsaquo; Equipo y roles</li>
          <li><strong>Recorrido</strong> &mdash; Un recorrido breve por la aplicación</li>
          <li><strong>Listo</strong> &mdash; Ya puedes trabajar</li>
        </ol>
        <Tip>
          El asistente es del propietario y de los administradores: si lo dejas a medias, lo retomas en el paso siguiente la próxima vez que entres. Los compañeros que entran antes de que esté terminado van directamente al panel.
        </Tip>
      </section>

      {/* First-Time Setup */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Entrar con una invitación</h2>
        <p className="text-gray-600 mb-3">Si has recibido un correo de invitación (indica la empresa y tu rol):</p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Haz clic en el enlace de invitación del correo. Es válido durante 7 días; un administrador puede reenviarlo con un enlace nuevo.</li>
          <li>Escribe tu <strong>Nombre completo</strong>, una <strong>Contraseña</strong> y <strong>Confirma la contraseña</strong> (8 caracteres como mínimo)</li>
          <li>Pasas al panel; no hace falta otro correo de confirmación, porque el enlace de invitación ya demuestra que la dirección es tuya</li>
        </ol>
        <Tip>
          <strong>Consejo:</strong> Mira en la carpeta de correo no deseado si no ves la invitación en unos minutos.
          ¿Ya usas Autoura con otra empresa? Usa el mismo enlace y entra con tu contraseña de siempre: la empresa nueva se
          añade a tu acceso y se abre al momento.
        </Tip>
      </section>

      {/* Several companies */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Trabajar para varias empresas</h2>
        <p className="text-gray-600 mb-3">
          Un mismo acceso puede pertenecer a varias empresas, con un rol distinto en cada una. Cuando es así, el menú de la cuenta (tus iniciales, arriba
          a la derecha) las muestra en <strong>Cambiar de empresa</strong>: elige una y Autoura se recarga en ella, con sus clientes, viajes,
          tarifas, ajustes y tu rol allí. Autoura recuerda tu elección la próxima vez que entres.
        </p>
        <p className="text-gray-600">
          Si te han desactivado en la empresa que elegiste, pasas automáticamente a tu siguiente empresa.
        </p>
        <p className="text-gray-600 mt-3">
          Tu Gmail se conecta por empresa: en cada una, conecta el buzón que usas para ella en
          <strong> Ajustes &rsaquo; Cuenta &rsaquo; Correo y firma</strong> (puede ser la misma dirección). La bandeja de entrada, las respuestas y la sincronización del correo usan
          el buzón de la empresa en la que estás, y desconectarlo en una empresa deja conectadas las demás.
        </p>
      </section>

      {/* Finding your way */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Orientarte</h2>
        <p className="text-gray-600 mb-3">
          El <strong>menú lateral</strong> de la izquierda contiene tu trabajo diario, por secciones. Solo ves los enlaces que tu rol puede abrir:
        </p>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Sección</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Enlaces</th>
              </tr>
            </thead>
            <tbody className="text-gray-600">
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium text-gray-900 whitespace-nowrap">(arriba)</td>
                <td className="px-4 py-2.5">Panel &middot; Informes</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium text-gray-900 whitespace-nowrap">Comunicación</td>
                <td className="px-4 py-2.5">Bandeja de entrada &middot; Correo &middot; WhatsApp &middot; Solicitudes &middot; Copilot &middot; Plantillas de mensajes</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium text-gray-900 whitespace-nowrap">Ventas</td>
                <td className="px-4 py-2.5"><Link href={es('/docs/sales-board')} className="text-primary-600 hover:underline">Embudo de ventas</Link> &middot; Planes de viaje &middot; Crear presupuesto &middot; Presupuestos &middot; Itinerarios &middot; Reservas &middot; Calendario</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium text-gray-900 whitespace-nowrap">Operaciones</td>
                <td className="px-4 py-2.5">Tareas &middot; Salidas &middot; Documentos</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium text-gray-900 whitespace-nowrap">Productos</td>
                <td className="px-4 py-2.5">Tours &middot; Inventario &middot; Extras &middot; Sitio web</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium text-gray-900 whitespace-nowrap">Contactos</td>
                <td className="px-4 py-2.5">Clientes &middot; Colaboradores &middot; Proveedores &middot; Equipo</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium text-gray-900 whitespace-nowrap">Finanzas</td>
                <td className="px-4 py-2.5">Facturas &middot; Por cobrar &middot; Pagos &middot; Recibos &middot; Facturas de proveedores &middot; Por pagar &middot; Gastos &middot; Comisiones &middot; Pérdidas y ganancias</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600 mb-3">
          <strong>Ajustes</strong> está fijo al final del menú lateral y abre el área de Ajustes, con su propio menú por grupos (consulta{' '}
          <Link href={es('/docs/team-settings')} className="text-primary-600 hover:underline">Equipo y ajustes</Link>). Varias páginas tienen
          pestañas (Informes, Bandeja de entrada, Presupuestos, Tareas, Salidas, Proveedores, Facturas, Pagos y Facturas de proveedores), y algunos
          enlaces del menú lateral abren directamente una pestaña (Por cobrar es la pestaña Sin pagar de Facturas, por ejemplo). Cada pestaña tiene su propia dirección,
          así que puedes guardarla en favoritos. Los favoritos antiguos, de antes de que cambiara el menú, siguen funcionando: abren la página o la pestaña que ocupó su lugar.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">La barra superior</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Buscar o ir a</strong> &mdash; haz clic o pulsa <strong>&#8984;K</strong> (Ctrl&nbsp;K en Windows) en cualquier parte de la aplicación, Ajustes incluido. Escribe unas letras para ir a cualquier página que puedas abrir, a cualquier hoja de tarifas, a cualquier ajuste o a un cliente por su nombre.</li>
          <li><strong>La campana</strong> &mdash; tus notificaciones</li>
          <li><strong>Menú de la cuenta</strong> &mdash; tus iniciales: <strong>Perfil</strong>, <strong>Ajustes</strong>, <strong>Cambiar de empresa</strong> (cuando trabajas para más de una) y <strong>Cerrar sesión</strong></li>
        </ul>
        <p className="text-gray-600 mt-3">En un móvil, el botón de menú de arriba a la izquierda abre el menú lateral.</p>
      </section>

      {/* Roles */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Tu rol</h2>
        <p className="text-gray-600 mb-4">
          Tu rol se fija cuando te invitan (los administradores invitan a responsables, miembros y usuarios de solo lectura; los propietarios también pueden invitar a administradores). Decide lo que puedes ver y hacer:
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Rol</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Lo que puedes hacer</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-3 font-medium text-gray-900">Propietario</td>
                <td className="px-4 py-3 text-gray-600">Todo lo que puede hacer un administrador. Solo un propietario puede nombrar a otro propietario, cambiar el rol de un propietario o desactivarlo</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-3 font-medium text-gray-900">Administrador</td>
                <td className="px-4 py-3 text-gray-600">Todo, incluidas las páginas de Ajustes solo para administradores: empresa, equipo y roles, facturación, precios por defecto, monedas, destinos, vocabulario y los ajustes de WhatsApp y de Copilot</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-3 font-medium text-gray-900">Responsable</td>
                <td className="px-4 py-3 text-gray-600">Todo el trabajo diario y además Tarifas, todo Finanzas, Proveedores, Itinerarios, Salidas, Tours, Colaboradores, el directorio del Equipo, Documentos y las pestañas Finanzas y Copilot de Informes; en Ajustes, el grupo Tarifas y las páginas de Equipo, Precios y proveedores e IA y contenidos que no están marcadas para administradores</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-3 font-medium text-gray-900">Miembro</td>
                <td className="px-4 py-3 text-gray-600">La venta y la atención del día a día: la Bandeja de entrada (Correo y WhatsApp), Solicitudes, Copilot, Plantillas de mensajes, Planes de viaje, Crear presupuesto, presupuestos B2C, Reservas, el Calendario, Tareas (las suyas y las que no tienen asignación) y Seguimientos, Clientes, la pestaña Analítica de Informes, y Facturas, Pagos, Recibos y Gastos (añadir y editar, no eliminar). Los itinerarios se abren desde los enlaces de su trabajo (un presupuesto, una reserva, una notificación), pero no están en su menú lateral. Sin Tarifas, Proveedores, Tours, presupuestos B2B, Colaboradores, Equipo, Salidas, Documentos, Por cobrar, Facturas de proveedores, Por pagar, Comisiones ni Pérdidas y ganancias; en Ajustes, el grupo Cuenta (perfil, correo y firma, notificaciones), Aprobaciones, Plantillas de mensajes y Publicar</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-gray-900">Solo lectura</td>
                <td className="px-4 py-3 text-gray-600">El Panel (sin dinero), la pestaña Analítica de Informes, el Calendario, las notificaciones, y su propio perfil y sus ajustes de notificaciones</td>
              </tr>
            </tbody>
          </table>
        </div>
        <DocScreenshot src="/docs/getting-started/user-management.webp" alt="Página Equipo y roles con los usuarios y el rol de cada uno" />
      </section>

      {/* Getting Help */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Pedir ayuda</h2>
        <p className="text-gray-600">
          Todas las páginas de la aplicación tienen en una esquina el botón flotante del <strong>chat de ayuda</strong>. Úsalo para escribir directamente al equipo de soporte de Autoura: recibirás un aviso por correo cuando respondan, y toda la conversación queda en el chat.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/getting-started" language="es" />
    </div>
  )
}
