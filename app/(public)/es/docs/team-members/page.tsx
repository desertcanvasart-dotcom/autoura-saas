// Spanish copy of app/(public)/docs/team-members/page.tsx. English as of: ce21eee6309c
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/team-members', 'es')

export default function TeamMembersDocPage() {
  return (
    <div>
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Directorio del personal</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Directorio del personal</h1>
      <p className="text-gray-600 mb-8">
        Tu directorio del personal (antes Miembros del equipo): <strong>Equipo</strong> en la sección Contactos del menú lateral, o <strong>Ajustes &rsaquo; Equipo y mi empresa &rsaquo; Directorio del personal</strong> &mdash; es la misma página. Enumera a los guías, los conductores y el personal de oficina
        a los que se asignan los viajes, las tareas y los chats de WhatsApp. Añadir a alguien aquí <strong>no</strong> le da un
        acceso &mdash; los accesos y sus permisos están en <strong>Ajustes &rsaquo; Equipo y roles</strong> (consulta{' '}
        <Link href={es('/docs/team-settings')} className="text-primary-600 hover:underline">Equipo y ajustes</Link>).
        Los administradores y los responsables ven y editan el directorio.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">El directorio</h2>
        <p className="text-gray-600 mb-3">
          Los recuentos de arriba dan las personas activas y cuántas tienen cada rol. Busca por nombre o por correo, filtra por rol o por
          departamento, y marca <strong>Mostrar inactivos</strong> para ver a las personas desactivadas. <strong>Gestionar departamentos</strong>{' '}
          abre la lista de departamentos (<strong>Ajustes &rsaquo; Equipo y mi empresa &rsaquo; Departamentos</strong>).
        </p>
        <p className="text-gray-600 mb-3">
          Los tres botones pequeños que hay al lado de <strong>Añadir persona</strong> cambian cómo se muestran las mismas personas:{' '}
          <strong>Tabla</strong> (una fila por persona con todos sus datos; haz clic en Nombre, Rol, Departamento o Estado para ordenar), <strong>Tarjetas</strong>{' '}
          (la vista habitual) o <strong>Compacta</strong> (una línea corta por persona, para una lista larga). La búsqueda, los filtros y
          los botones funcionan en las tres, y tu navegador recuerda la que elegiste.
        </p>
        <DocScreenshot src="/docs/team-settings/team-members.webp" alt="Directorio del personal con los roles (cargos), los departamentos y los filtros" />
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Añadir o editar a una persona</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Nombre</strong> &mdash; el único campo obligatorio.</li>
          <li><strong>Correo</strong> &mdash; opcional, pero dos personas no pueden compartir uno; el formulario lo dice si ocurre.</li>
          <li><strong>Teléfono</strong> &mdash; con el prefijo del país (+20 &hellip;).</li>
          <li><strong>Rol</strong> &mdash; un cargo: Propietario, Responsable, Coordinador, Ventas, Guía turístico, Conductor o Personal. No es un permiso.</li>
          <li>
            <strong>Tipo de personal</strong> &mdash; Oficina, Guía, Conductor, Personal de aeropuerto o Personal de hotel. Es lo que leen
            los selectores de asignación: un viaje o un vehículo que necesita un conductor te ofrece tus Conductores. Al elegir el rol
            Guía turístico o Conductor se pone en Guía o Conductor; aun así puedes cambiarlo. Una persona nueva es personal de Oficina
            salvo que elijas otra cosa.
          </li>
        </ul>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mt-2">
          <li><strong>Departamento</strong> y <strong>Notas</strong> &mdash; opcionales.</li>
        </ul>
        <p className="text-gray-600 mt-3">Si se rechaza un guardado, el motivo aparece en la parte de arriba del formulario.</p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Personas que también inician sesión</h2>
        <p className="text-gray-600">
          Una persona cuyo correo es el mismo que el del acceso de un usuario queda vinculada a ese usuario. Cambia el correo y el vínculo
          sigue a la dirección nueva. Cuando los resúmenes de actividad están activados, una persona vinculada muestra un botón <strong>Actividad</strong>{' '}
          &mdash; consulta <Link href={es('/docs/activity-summary')} className="text-primary-600 hover:underline">Actividad del equipo</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Desactivar</h2>
        <p className="text-gray-600">
          <strong>Desactivar</strong> saca a una persona del directorio y de los selectores sin eliminarla, así que las
          tareas y los viajes en los que trabajó conservan su nombre. <strong>Reactivar</strong> la trae de vuelta.
        </p>
        <Tip>Mantén bien puesto el tipo de personal de los guías y los conductores &mdash; así es como se te ofrecen cuando asignas un viaje.</Tip>
      </section>

      <DocPager href="/docs/team-members" language="es" />
    </div>
  )
}
