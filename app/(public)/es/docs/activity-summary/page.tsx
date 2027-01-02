// Spanish copy of app/(public)/docs/activity-summary/page.tsx. English as of: 24ef27bbe679
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { DocScreenshot, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/activity-summary', 'es')

export default function ActivitySummaryDocs() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Actividad del equipo</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-6">Actividad del equipo</h1>
      <p className="text-gray-600 mb-8">
        Actividad del equipo da a administradores y responsables una imagen honesta de cuánto usa Autoura cada miembro del equipo:
        cuándo accedió por última vez, cuánto tiempo de trabajo activo dedicó aproximadamente y qué produjo de verdad: tareas,
        itinerarios, mensajes, presupuestos y facturas. Está <strong>desactivada por defecto</strong>, es <strong>transparente por diseño</strong>{' '}
        (cada miembro ve exactamente las mismas cifras que ve su responsable) y mide <strong>el resultado, no la presencia</strong>.
      </p>

      {/* Enabling */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Cómo activarla</h2>
        <p className="text-gray-600 mb-4">
          Un administrador activa la función desde los ajustes de <strong>Empresa</strong> (la tarjeta <strong>Actividad del equipo</strong>):
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Activa el interruptor: aparece una confirmación</li>
          <li>Marca <strong>«He informado a mi equipo de que los resúmenes de actividad serán visibles»</strong>: no se puede activar hasta que lo confirmes</li>
          <li>Haz clic en <strong>Activar</strong>: cada miembro activo del equipo recibe un aviso en la aplicación de que los resúmenes de actividad están activados</li>
        </ol>
        <p className="text-gray-600 mb-3">
          Desactivarla tiene efecto al instante: no se muestra nada y no se registra presencia ni tiempo de trabajo activo mientras está desactivada. El último acceso sale siempre de los registros de inicio de sesión, y solo los administradores y los responsables ven el de otras personas.
        </p>
        <DocScreenshot src="/docs/activity-summary/team-activity-settings.webp" alt="Ajustes de la empresa con la tarjeta Actividad del equipo activada" />
      </section>

      {/* What it shows */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qué muestra</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Último acceso</strong> &mdash; de los registros de inicio de sesión; exacto desde el primer día</li>
          <li><strong>Última actividad</strong> &mdash; se actualiza cada 5 minutos mientras hay una pestaña de Autoura abierta, y solo se registra con los resúmenes activados</li>
          <li><strong>Tiempo de trabajo activo</strong> &mdash; una estimación en tramos de 5 minutos, que solo cuenta mientras la pestaña está visible <em>y</em> la persona la ha usado en los últimos 5 minutos; una pestaña abierta en segundo plano no suma nada, y varias pestañas cuentan una sola vez</li>
          <li><strong>Recuentos de resultados</strong> del periodo elegido (Hoy / 7 días / 30 días, días completos contados en UTC): tareas completadas (tareas asignadas a la persona y completadas en el periodo), itinerarios en los que ha trabajado, mensajes enviados (WhatsApp + correo), presupuestos creados, facturas emitidas y borradores de Copilot revisados o enviados</li>
        </ul>
        <Tip>
          Las respuestas automáticas nunca cuentan: los mensajes enviados por la respuesta automática de excursiones de un día en grupo o por un agente de IA
          no se atribuyen a nadie. Los recuentos de mensajes, presupuestos y facturas empiezan en agosto de 2026; los registros anteriores no están atribuidos a cada usuario.
        </Tip>
      </section>

      {/* Where to find it */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Dónde encontrarla</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Directorio del personal</strong> (el enlace <strong>Equipo</strong>, o Ajustes &rsaquo; Directorio del personal) &mdash; los miembros con acceso muestran un botón <strong>Actividad</strong> (para administradores y responsables) que abre el resumen</li>
          <li><strong>Tu perfil</strong> &mdash; menú de la cuenta (tus iniciales, arriba a la derecha) &rarr; <strong>Perfil</strong>: cada miembro ve su propia tarjeta <strong>Tu actividad</strong>, con las mismas cifras que ve su responsable</li>
        </ul>
        <DocScreenshot src="/docs/activity-summary/activity-modal.webp" alt="Resumen de actividad de un miembro del equipo: último acceso y última actividad, barras de tiempo de trabajo activo y casillas de resultados" />
        <DocScreenshot src="/docs/activity-summary/your-activity.webp" alt="La vista propia Tu actividad en la página de perfil" />
      </section>

      {/* Honest limits */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qué no hace</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Solo ve el trabajo <strong>dentro de Autoura</strong>: las llamadas de teléfono, las reuniones, las visitas a proveedores y los mensajes enviados desde dispositivos personales le resultan invisibles</li>
          <li>Ni capturas de pantalla, ni registro de teclas, ni acceso a la cámara, ni seguimiento fuera de la pestaña de la aplicación: nunca</li>
          <li>No es una puntuación de productividad: poco tiempo en la aplicación no demuestra que alguien no esté trabajando</li>
        </ul>
        <Tip>
          Lee las cifras como contexto, no como veredictos. «¿Qué ha producido esta persona esta semana?» es una pregunta justa;
          «¿por qué su tiempo de trabajo activo fue bajo el martes?» normalmente no lo es: gran parte del trabajo real de un operador turístico
          ocurre fuera de la aplicación.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/activity-summary" language="es" />
    </div>
  )
}
