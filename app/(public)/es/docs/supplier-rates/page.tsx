// Spanish copy of app/(public)/docs/supplier-rates/page.tsx. English as of: e44386c63e51
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/supplier-rates', 'es')

export default function SupplierRatesDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Pedir tarifas a proveedores</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Pedir tarifas a proveedores</h1>
      <p className="text-gray-600 mb-4">
        Antes de reservar un viaje, a menudo necesitas el precio y la disponibilidad de un hotel, un crucero por el Nilo, una empresa de transporte o un guía. <strong>Pedir tarifas</strong> les escribe desde el viaje, con las fechas y las cifras ya rellenadas, y guarda sus respuestas con el viaje.
      </p>
      <p className="text-gray-600 mb-4">
        No es lo mismo que pedir a un proveedor que <em>confirme</em> un servicio que ya está reservado. Eso se hace desde la reserva, con un enlace que responden en el móvil: consulta <Link href={es('/docs/supplier-answers')} className="text-primary-600 hover:underline">Respuestas de proveedores</Link>. Una solicitud de tarifas pregunta «¿Tienes disponibilidad, y a qué precio?»; una confirmación dice «Esto está reservado, confírmalo, por favor».
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Desde dónde se pide</h2>
        <p className="text-gray-600 mb-3">
          Las solicitudes de tarifas salen de las tareas de un viaje (consulta <Link href={es('/docs/tasks-departures')} className="text-primary-600 hover:underline">Tareas, salidas y capacidad</Link>). Abre la tarea y haz clic en <strong>Pedir tarifas</strong>:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Alojamiento</strong> &mdash; las estancias en hotel y los cruceros por el Nilo del viaje, una solicitud para cada uno</li>
          <li><strong>Transporte</strong> &mdash; las empresas de transporte del viaje, una solicitud para cada empresa</li>
          <li><strong>Guías</strong> &mdash; los guías del viaje, una solicitud para cada guía</li>
        </ul>
        <p className="text-gray-600">
          Cada proveedor aparece con el correo guardado: el correo de reservas o de contacto de la tarifa y, si no lo hay, el del proveedor. Un hotel o un crucero sin correo aparece en gris, con <strong>Añadir un correo</strong>. Una línea de transporte o de guía sin proveedor elegido aparece en gris hasta que eliges uno en el viaje.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qué dice la solicitud</h2>
        <p className="text-gray-600 mb-3">
          Marca los proveedores a los que quieres preguntar. <strong>Detalles</strong> muestra lo que se va a pedir, rellenado a partir del viaje; cámbialo antes de enviar si lo necesitas.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Hoteles</strong> &mdash; fechas de entrada y de salida, huéspedes, habitaciones y régimen de comidas</li>
          <li><strong>Cruceros por el Nilo</strong> &mdash; fechas de embarque y de desembarque, noches, huéspedes y camarotes</li>
          <li><strong>Empresas de transporte</strong> &mdash; todas sus líneas del viaje, cada una con su fecha y su ciudad, el número de huéspedes y el vehículo</li>
          <li><strong>Guías</strong> &mdash; todos sus días del viaje, cada uno con su fecha y su ciudad, el número de huéspedes y el idioma</li>
        </ul>
        <p className="text-gray-600 mb-3">
          En transporte y guías puedes cambiar los huéspedes y el vehículo o el idioma. Las líneas y las fechas salen siempre del viaje. El nombre del cliente nunca aparece en la solicitud.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Preguntar también a</strong> añade hasta tres proveedores más de tus tarifas, para comparar:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>hoteles de la misma ciudad y categoría</li>
          <li>cruceros por el Nilo de la misma categoría y duración</li>
          <li>empresas de transporte con una tarifa en la misma ciudad</li>
          <li>guías con una tarifa en la misma ciudad y el mismo idioma</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Enviarla</h2>
        <p className="text-gray-600 mb-3">
          <strong>Ver el correo</strong> lo muestra tal como va a salir. Haz clic en <strong>Enviar</strong>. Cada solicitud recibe su propia referencia, como <strong>RQ-4F2KM</strong>, que se añade al final del asunto. Gracias a la referencia, la respuesta vuelve a su solicitud.
        </p>
        <p className="text-gray-600 mb-3">
          Los correos salen del remitente de tu empresa, firmados con tu nombre, y las respuestas llegan a tu buzón conectado.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Por WhatsApp</h3>
        <p className="text-gray-600 mb-3">
          Muchas empresas de transporte y muchos guías solo tienen un teléfono. A quien no tiene correo se le pregunta <strong>por WhatsApp</strong>. Cuando están guardados los dos, eliges tú. Autoura no envía nada por su cuenta: muestra el mensaje con su referencia, y tú lo envías desde tu propio móvil con <strong>Abrir WhatsApp</strong> o <strong>Copiar</strong>. La solicitud queda registrada igualmente, así que puedes seguirla como cualquier otra.
        </p>
        <p className="text-gray-600">
          A los hoteles y a los cruceros solo se les pregunta por correo.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Cuando responden</h2>
        <p className="text-gray-600 mb-3">
          Cada vez que tu buzón se sincroniza, Autoura busca respuestas. Una respuesta se empareja con su solicitud:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>por la referencia <strong>RQ</strong> de su asunto, o</li>
          <li>sin referencia, por la dirección del remitente, pero solo cuando hay exactamente una solicitud a esa dirección en espera. Dos solicitudes abiertas al mismo hotel no se pueden distinguir, así que no se empareja ninguna</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Una respuesta emparejada aparece debajo de su solicitud, con <strong>Abrir en la bandeja de entrada</strong>. La solicitud pasa a <strong>Respondida</strong>, y suena la campana de quien la envió.
        </p>
        <p className="text-gray-600">
          Cuando un proveedor responde por WhatsApp o por teléfono, haz clic en <strong>Han respondido</strong>, pega lo que ha dicho y haz clic en <strong>Guardar respuesta</strong>. Se queda con la solicitud, marcada como <strong>Anotado a mano</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Sin respuesta, y recordatorios</h2>
        <p className="text-gray-600 mb-3">
          Una solicitud sin respuesta al cabo de <strong>24 horas</strong> pasa a <strong>Sin respuesta</strong>. Cuando el viaje empieza en menos de una semana, son <strong>4 horas</strong>. Tu campana suena una vez: «Sin respuesta de &hellip;».
        </p>
        <p className="text-gray-600 mb-3">Mientras una solicitud espera, puedes:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Recordar</strong> &mdash; envía por correo un recordatorio breve con el mismo asunto, con la primera solicitud debajo. Antes lo ves, exactamente como va a salir. El plazo vuelve a empezar. (En una solicitud por WhatsApp, usa <strong>Copiar el mensaje</strong> y vuelve a enviarlo tú.)</li>
          <li><strong>Han respondido</strong> &mdash; la marcas como respondida a mano</li>
          <li><strong>Rechazada</strong> &mdash; no pueden hacerlo</li>
          <li><strong>Cancelar</strong> &mdash; ya no necesitas la respuesta</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Guardar los precios</h2>
        <p className="text-gray-600 mb-3">
          Debajo de la respuesta de un hotel o de un crucero, <strong>Pasar a tarifas</strong> abre el lector de tarifarios con esa respuesta y su proveedor ya elegidos. Si los precios están en un archivo adjunto, elígelo ahí. Comprueba los precios y guárdalos. La solicitud muestra entonces <strong>Precios guardados en tus tarifas</strong>.
        </p>
        <p className="text-gray-600">
          No hay <strong>Pasar a tarifas</strong> para transporte ni para guías. Actualiza su precio tú a partir de la respuesta (consulta <Link href={es('/docs/tours-rates')} className="text-primary-600 hover:underline">Tours y tarifas</Link>).
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Tu propio texto</h2>
        <p className="text-gray-600 mb-3">
          Autoura tiene su propio texto para cada tipo. Para usar el tuyo, añade una plantilla en <strong>Ajustes &rsaquo; Plantillas de mensajes</strong> (consulta <Link href={es('/docs/message-templates')} className="text-primary-600 hover:underline">Plantillas de mensajes</Link>):
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Solicitud de tarifas</strong> &mdash; hoteles</li>
          <li><strong>Solicitud de tarifas de crucero</strong> &mdash; cruceros por el Nilo</li>
          <li><strong>Solicitud de tarifas de transporte</strong> &mdash; empresas de transporte</li>
          <li><strong>Solicitud de tarifas de guía</strong> &mdash; guías</li>
        </ul>
        <p className="text-gray-600 mb-3">Estos marcadores se rellenan solos:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><code>{'{{supplier_name}}'}</code> &mdash; el hotel, el barco, la empresa o el guía</li>
          <li><code>{'{{check_in}}'}</code> y <code>{'{{check_out}}'}</code> &mdash; las fechas (embarque y desembarque en un crucero; en transporte y guías, <code>{'{{check_in}}'}</code> es el primer día)</li>
          <li><code>{'{{nights}}'}</code> y <code>{'{{num_guests}}'}</code></li>
          <li><code>{'{{room_details}}'}</code> &mdash; las habitaciones o los camarotes, y <code>{'{{meal_plan}}'}</code></li>
          <li><code>{'{{service_list}}'}</code> &mdash; en transporte y guías: las líneas o los días, uno por línea, cada uno con su fecha y su ciudad</li>
          <li><code>{'{{requirements}}'}</code> &mdash; en transporte y guías: el vehículo o el idioma</li>
          <li><code>{'{{agent_name}}'}</code>, <code>{'{{company_name}}'}</code> y <code>{'{{company_phone}}'}</code> &mdash; quién pregunta</li>
        </ul>
        <p className="text-gray-600">
          Una línea cuyos marcadores están todos vacíos se omite, así que el proveedor nunca ve «Régimen de comidas:» sin nada detrás. La referencia <strong>RQ</strong> se añade siempre al asunto; no necesitas un marcador para ella.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Un agente de IA que pregunta por ti</h2>
        <p className="text-gray-600 mb-3">
          Un <Link href={es('/docs/ai-agents')} className="text-primary-600 hover:underline">agente de IA</Link> puede hacer este trabajo. Dale el puesto que recibe tus tareas de <strong>Alojamiento</strong>, <strong>Transporte</strong> o <strong>Guías</strong>, con <strong>Trabajar en sus tareas</strong> y <strong>Proponer correos a proveedores</strong>, y activa <strong>Trabaja en Autoura</strong>. Después, en cada viaje:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Propone las solicitudes de tarifas, y hasta tres alternativas para cada una. La dirección, las fechas, los huéspedes y las habitaciones salen de tus datos; el agente no puede fijarlos. El nombre del cliente nunca aparece en el correo</li>
          <li>Las propuestas aparecen en la tarea como pendientes de aprobación. Las apruebas en <strong>Aprobaciones</strong>, una a una o todas juntas con <strong>Ver todas y enviar</strong>. Salen firmadas por ti</li>
          <li>Cuando una respuesta se empareja con su solicitud, el agente la lee y escribe debajo un resumen breve: si hay disponibilidad o no, el precio, cuánto tiempo lo mantienen y las condiciones de cancelación. Compáralo con su correo</li>
          <li>Si el proveedor ha hecho una pregunta, propone una respuesta. Si nadie ha respondido a tiempo, propone un recordatorio</li>
          <li>A las empresas de transporte y a los guías solo les pregunta por correo. Un proveedor que solo tiene teléfono queda en su nota, para que una persona le pregunte por WhatsApp</li>
        </ol>
        <Tip>
          El agente nunca acepta un precio, confirma una habitación, guarda una tarifa ni cambia un presupuesto. Eso sigue en tus manos. Para guardar los precios, usa <strong>Pasar a tarifas</strong>.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/supplier-rates" language="es" />
    </div>
  )
}
