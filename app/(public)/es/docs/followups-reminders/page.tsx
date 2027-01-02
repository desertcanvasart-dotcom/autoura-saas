// Spanish copy of app/(public)/docs/followups-reminders/page.tsx. English as of: 78bb825ec90c
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/followups-reminders', 'es')

export default function FollowupsRemindersPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Seguimientos y recordatorios</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Seguimientos y recordatorios</h1>
      <p className="text-gray-600 mb-8">
        Dos herramientas distintas te ayudan a llegar a tiempo: los <strong>Seguimientos</strong> son tus propios compromisos con un cliente (una llamada, un presupuesto, una petición de opinión), y los <strong>Recordatorios de pago</strong> son los correos que reclaman las facturas sin pagar. Los clientes que esperan demasiado una respuesta, o que dejan de contestar antes de reservar, se convierten por sí solos en una tarea para tu equipo (<Link href={es('/docs/chat-to-booking')} className="text-primary-600 hover:underline">cómo funciona</Link>). Un <Link href={es('/docs/ai-agents')} className="text-primary-600 hover:underline">agente de IA</Link> puede preparar esos mensajes para que los apruebes.
      </p>

      {/* Creating */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Programar un seguimiento</h2>
        <p className="text-gray-600 mb-3">
          Un seguimiento pertenece a un cliente. Abre el cliente y haz clic en <strong>Añadir seguimiento</strong>, en <strong>Acciones rápidas</strong> de la pestaña Resumen o en la pestaña <strong>Seguimientos</strong>. En <strong>Añadir seguimiento</strong>:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Tipo de seguimiento</strong> &mdash; Llamada, Correo, Mensaje de WhatsApp, Reunión, Enviar presupuesto, Confirmación de reserva, Recordatorio de pago, Pedir opinión u Otro. Pasa a ser el título del seguimiento, con el nombre del cliente.</li>
          <li><strong>Fecha límite</strong> &mdash; un día, hoy o posterior</li>
          <li><strong>Prioridad</strong> &mdash; Baja, Media o Alta</li>
          <li><strong>Asignado a</strong> &mdash; quién del equipo debe hacerlo (déjalo sin asignar para que lo tome cualquiera)</li>
          <li><strong>Notas (opcional)</strong> &mdash; cualquier detalle o contexto</li>
          <li>Haz clic en <strong>Programar seguimiento</strong></li>
        </ol>
        <p className="text-gray-600">
          La pestaña <strong>Seguimientos</strong> del cliente los enumera todos, también los hechos. El lápiz de uno pendiente abre <strong>Editar seguimiento</strong> (<strong>Guardar seguimiento</strong> o <strong>Eliminar</strong>), y <strong>Marcar como hecho</strong> lo cierra. Un cliente con seguimientos atrasados muestra un aviso rojo en la parte superior de su ficha, y los seguimientos aparecen en la cronología del cliente.
        </p>
      </section>

      {/* Dashboard */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La pestaña Seguimientos</h2>
        <p className="text-gray-600 mb-3">
          Abre <strong>Tareas</strong> en el menú lateral (Operaciones) y elige la pestaña <strong>Seguimientos</strong>: el <strong>Panel de seguimientos</strong>, con todo lo que sigue pendiente. Los responsables y los administradores ven todos los seguimientos y pueden reasignar uno; los miembros ven los que tienen asignados, los que han creado y los que están sin asignar. Se abre en los de hoy:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Para hoy</strong>, <strong>Esta semana</strong> (los próximos siete días), <strong>Atrasados</strong> y <strong>Todos los pendientes</strong> &mdash; haz clic en uno para mostrarlo</li>
          <li><strong>Filtros</strong> por prioridad y por tipo (Llamada, Correo, WhatsApp, Reunión, Enviar presupuesto)</li>
          <li><strong>Cada seguimiento</strong> &mdash; el cliente (haz clic para abrirlo), la prioridad, el tipo, la fecha límite (marcada como Hoy o Atrasado), la persona asignada, las notas, y el teléfono y el correo del cliente para llamarle o escribirle</li>
          <li><strong>Completar</strong>, <strong>Posponer 1 día</strong> o <strong>Posponer 1 semana</strong> (desde hoy), y <strong>Eliminar</strong></li>
        </ul>
        <p className="text-gray-600">
          Los seguimientos nuevos se crean desde el cliente, no aquí. Un seguimiento está atrasado cuando su día ha pasado: no hay ningún estado que poner. Cuando no hay nada que mostrar: <em>«¡Todo al día!»</em>
        </p>
        <DocScreenshot src="/docs/followups-reminders/followups.webp" alt="Página de Tareas, pestaña Seguimientos: el Panel de seguimientos con las tarjetas Para hoy, Esta semana, Atrasados y Todos los pendientes, y la lista de pendientes" />
      </section>

      {/* Payment Reminders */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Recordatorios de pago</h2>
        <p className="text-gray-600 mb-3">
          Los Recordatorios de pago escriben por correo a los clientes sobre las facturas sin pagar. La página no tiene entrada en el menú lateral: abre una factura y haz clic en <strong>Ver todos</strong> en su tarjeta <strong>Historial de recordatorios</strong>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Qué facturas y cuándo</h3>
        <p className="text-gray-600 mb-3">
          Una factura recibe recordatorios mientras está Enviada, Vista, Pagada en parte o Vencida, tiene fecha de vencimiento y saldo, y el cliente tiene correo. Una vez al día:
        </p>
        <ul className="list-disc list-inside space-y-1 text-gray-700 mb-3">
          <li>El <strong>primer recordatorio</strong> sale 7 días antes de la fecha de vencimiento, o al momento si la factura ya está más cerca de su vencimiento o lo ha pasado</li>
          <li>Después, <strong>uno cada 7 días</strong> hasta que la factura se paga, se pone en pausa o deja de estar a la espera de pago. Un recordatorio que no se ha podido enviar se intenta de nuevo al día siguiente.</li>
          <li>El texto del correo sigue la situación de la factura: próxima, vence, vencida y, si lleva mucho tiempo vencida, urgente</li>
        </ul>
        <p className="text-gray-600 mb-4">
          Los recordatorios son correos, enviados desde la dirección de tu empresa, y las respuestas van a tu correo de contacto. Los días siguen la zona horaria de tu empresa (<strong>Ajustes &rsaquo; Empresa y marca &rsaquo; Empresa</strong>).
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">La pestaña Pendientes</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Pendientes</strong>, <strong>Vencidas</strong>, <strong>Vencen pronto</strong> (en 7 días), <strong>En pausa</strong> y <strong>Seleccionadas</strong></li>
          <li>Cada factura: cliente, saldo, fecha de vencimiento, el tipo del siguiente recordatorio, cuántos se han enviado, y <strong>Activo</strong> o <strong>En pausa</strong></li>
          <li><strong>Enviar recordatorio</strong> te muestra el correo y lo envía cuando pulsas <strong>Enviar</strong>; el siguiente automático sale entonces una semana después</li>
          <li><strong>Pausar recordatorios</strong> / <strong>Reanudar recordatorios</strong> los detiene y los reactiva para esa factura; una factura en pausa queda fuera de los envíos en bloque</li>
          <li><strong>Seleccionar todos los activos</strong> y después <strong>Enviar seleccionados</strong>, o <strong>Enviar todos los activos</strong>, muestra antes todos los correos: elige un cliente para leer el suyo. El resultado dice cuántos se han enviado y cuántos han fallado</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mb-3">La pestaña Historial</h3>
        <p className="text-gray-600 mb-3">
          Todos los recordatorios enviados o intentados: fecha y hora, factura, destinatario, tipo, <strong>Enviado</strong> o <strong>Fallido</strong> (con el motivo) y asunto. Muestra <strong>Todos los recordatorios</strong>, <strong>Solo enviados</strong> o <strong>Solo fallidos</strong>; <strong>Cargar más</strong> muestra los más antiguos. Los recordatorios de cada factura están también en su tarjeta <strong>Historial de recordatorios</strong>.
        </p>
        <Tip>
          <strong>Enviar recordatorio</strong>, en la pestaña <strong>Sin pagar</strong> de Facturas, abre un borrador de correo en tu propio programa de correo; la aplicación no lo envía ni lo registra. Los Recordatorios de pago son solo para facturas: para cualquier otra cosa, programa un seguimiento en el cliente.
        </Tip>
        <DocScreenshot src="/docs/followups-reminders/reminders.webp" alt="Página de Recordatorios de pago, con las pestañas Pendientes e Historial, las tarjetas de cifras y la selección para el envío en bloque" />
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/followups-reminders" language="es" />
    </div>
  )
}
