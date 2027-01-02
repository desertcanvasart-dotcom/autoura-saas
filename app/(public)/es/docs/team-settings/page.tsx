// Spanish copy of app/(public)/docs/team-settings/page.tsx. English as of: 30350e681ce0
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/team-settings', 'es')

export default function TeamSettingsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Equipo y ajustes</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-6">Equipo y ajustes</h1>
      <p className="text-gray-600 mb-8">
        Autoura separa tu <strong>directorio del personal</strong> (las personas a las que asignas trabajo) del <strong>acceso de los usuarios</strong> (quién puede iniciar sesión y qué puede hacer). Esta página explica los dos, tus propios ajustes y el resto de la zona de <strong>Ajustes</strong>.
      </p>

      {/* Settings area */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La zona de Ajustes</h2>
        <p className="text-gray-600 mb-4">
          Ajustes es una zona aparte de la aplicación, con su propio menú a la izquierda. Ábrela desde <strong>Ajustes</strong>, al final del menú lateral principal, o desde el <strong>menú de la cuenta</strong> (tus iniciales, arriba a la derecha). <strong>&larr; Volver a la aplicación</strong>, al principio de su menú, te devuelve a la página en la que estabas. En un móvil, el menú es un único selector de página encima de la página.
        </p>
        <p className="text-gray-600 mb-3">
          El menú está agrupado, y cada persona ve solo las páginas que su rol puede abrir. Las páginas marcadas con <strong>Solo administradores</strong> son para los administradores:
        </p>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Grupo</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Páginas</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Cuenta</td>
                <td className="px-4 py-2.5">Perfil &middot; Correo y firma &middot; Notificaciones &mdash; los tuyos, para todos los roles</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Empresa y marca</td>
                <td className="px-4 py-2.5">Empresa &middot; Páginas para clientes &middot; Facturación y plan &mdash; todas para administradores</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Equipo y mi empresa</td>
                <td className="px-4 py-2.5">Aprobaciones (todo el personal) &middot; Equipo y roles (administradores) &middot; Directorio del personal &middot; Departamentos &middot; Puestos (administradores) &middot; Agentes de IA (administradores)</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Tarifas</td>
                <td className="px-4 py-2.5">Resumen de tarifas &middot; Revisión de tarifas, y después las <Link href={es('/docs/tours-rates')} className="text-primary-600 hover:underline">hojas de tarifas</Link> en cuatro grupos plegables &mdash; administradores y responsables</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Precios y proveedores</td>
                <td className="px-4 py-2.5">Precios por defecto (administradores) &middot; Monedas y tipos de cambio (administradores) &middot; Suplementos de temporada &middot; Red de proveedores</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Creación de viajes</td>
                <td className="px-4 py-2.5">Destinos &middot; Bloques de día &middot; Zonas &middot; Tiempos por carretera &middot; Nombres de monumentos &middot; Vocabulario &mdash; todas para administradores</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Mensajería e integraciones</td>
                <td className="px-4 py-2.5">Plantillas de mensajes &middot; WhatsApp (administradores) &middot; Webhooks (administradores) &middot; Google Drive (administradores)</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">IA y contenidos</td>
                <td className="px-4 py-2.5">Biblioteca de contenidos &middot; Normas de redacción &middot; Instrucciones de IA &middot; Conocimientos de Copilot &middot; Ajustes de Copilot (administradores)</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600">
          Las páginas que no están marcadas para administradores están abiertas a administradores y responsables, salvo el grupo Cuenta y Plantillas de mensajes, que también usan los miembros. Los marcadores antiguos de las anteriores pestañas de Ajustes, de Gestión de usuarios, de Miembros del equipo y de Plantillas de mensajes abren sus páginas nuevas.
        </p>
        <Tip>
          Pulsa <strong>&#8984;K</strong> (Ctrl&nbsp;K en Windows), o haz clic en el cuadro de búsqueda de la barra superior, y escribe el nombre de un ajuste para ir directamente a él. El mismo cuadro encuentra cualquier página, hoja de tarifas o cliente por su nombre.
        </Tip>
      </section>

      {/* Personal settings */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Cuenta: tus propios ajustes (todos los roles)</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Perfil</strong> &mdash; menú de la cuenta &rarr; <strong>Perfil</strong>, o Ajustes &rsaquo; Cuenta &rsaquo; Perfil. Cambia tu nombre, tu teléfono y tu foto, cambia tu contraseña y consulta <strong>Tu actividad</strong> (cuando tu empresa tiene activados los resúmenes de actividad). Tu correo y tu rol se muestran, pero no se editan aquí.</li>
          <li><strong>Correo y firma</strong> (administradores, responsables y miembros) &mdash; una página con tres pestañas: <strong>Conexión</strong> conecta tu propio Gmail, que se usa para leer y responder el correo de los clientes en la Bandeja de entrada; <strong>Firmas</strong> guarda tus firmas (la predeterminada se añade al redactar una respuesta); <strong>Plantillas</strong> guarda tus plantillas de correo.</li>
          <li><strong>Notificaciones</strong> &mdash; de qué se te avisa, y dónde:
            <ul className="list-disc list-inside ml-6 mt-1 space-y-1">
              <li>Los interruptores <strong>Correo</strong> y <strong>En la aplicación</strong> (debajo de la campana de la barra superior) de tus notificaciones.</li>
              <li>Los recordatorios <strong>Tarea a punto de vencer</strong> (24 horas antes) y <strong>Tarea vencida</strong> siguen sus interruptores.</li>
              <li><strong>Tarea asignada</strong> &mdash; cuando se te asigna o reasigna una tarea (no cuando te la asignas tú). <strong>Tarea completada</strong> &mdash; cuando otra persona completa una tarea que creaste tú. Las dos por correo y en la aplicación, según permitan los dos interruptores de arriba.</li>
            </ul>
          </li>
        </ul>
        <p className="text-gray-600 mt-3">
          Quien trabaja para más de una empresa en Autoura pasa de una a otra con <strong>Cambiar de empresa</strong>, en el menú de la cuenta.
        </p>
      </section>

      {/* Team & roles */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Equipo y roles</h2>
        <p className="text-gray-600 mb-4">
          <strong>Ajustes &rsaquo; Equipo y mi empresa &rsaquo; Equipo y roles</strong> (administradores y propietarios; antes Gestión de usuarios) controla quién puede iniciar sesión en tu espacio de trabajo:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Invitar usuario</strong> &mdash; escribe un correo y elige un rol. Puedes dar un rol inferior al tuyo: un administrador invita a responsables, miembros y usuarios de solo lectura, y un propietario también puede invitar a administradores. No se invita a nadie como propietario. Cada invitación ocupa una plaza de tu plan, y la invitación se rechaza cuando el plan está completo.</li>
          <li>Si no se ha podido enviar el correo de invitación, la página lo dice y te da el enlace para que lo pases tú.</li>
          <li>Las invitaciones <strong>Pendientes</strong> y <strong>Caducadas</strong> se pueden reenviar (con un enlace nuevo y una nueva fecha de caducidad) o revocar.</li>
          <li>Cambia el rol de un usuario en el desplegable, o desactívalo. No puedes cambiar tu propio rol ni desactivarte, solo un propietario actúa sobre un propietario, y al último propietario o administrador activo no se le puede desactivar ni bajar de rol.</li>
          <li>Desactivar a alguien le quita el acceso solo a <em>este</em> espacio de trabajo; cualquier otra empresa con la que trabaje queda igual.</li>
          <li>Quien ya trabaja para otra empresa en Autoura acepta con su contraseña de siempre; pasa de una empresa a otra con <strong>Cambiar de empresa</strong>, en el menú de la cuenta.</li>
        </ul>
        <DocScreenshot src="/docs/getting-started/user-management.webp" alt="Página Equipo y roles con los usuarios, los roles y la gestión de invitaciones" />
        <Tip>
          Lo que puede ver cada rol está en{' '}
          <Link href={es('/docs/getting-started')} className="text-primary-600 underline hover:text-primary-700">Primeros pasos</Link>.
        </Tip>
      </section>

      {/* Staff directory */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Directorio del personal</h2>
        <p className="text-gray-600 mb-4">
          <strong>Ajustes &rsaquo; Equipo y mi empresa &rsaquo; Directorio del personal</strong> (administradores y responsables; antes Miembros del equipo) es también el enlace <strong>Equipo</strong> de la sección Contactos del menú lateral. Muestra las personas a las que asignas tareas. Añadir a alguien aquí <strong>no</strong> le da un acceso.
        </p>
        <p className="text-gray-600 mb-3">
          Su rol es un cargo, no un permiso, y su tipo de personal es lo que leen los selectores de guía y de conductor.
          La página entera está en <Link href={es('/docs/team-members')} className="text-primary-600 underline hover:text-primary-700">Directorio del personal</Link>.
        </p>
        <DocScreenshot src="/docs/team-settings/team-members.webp" alt="Directorio del personal con los roles como cargos, los departamentos y los filtros" />
      </section>

      {/* Pricing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Precios por defecto y Monedas y tipos de cambio (administradores)</h2>
        <p className="text-gray-600 mb-3">
          Antes eran las Preferencias propias de cada persona; ahora se ponen una sola vez para toda la empresa. Los cambios esperan en una barra al final de la página hasta que haces clic en <strong>Guardar</strong>.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3">Precios por defecto</h3>
        <p className="text-gray-600 mb-3">Se usan en cada presupuesto e itinerario nuevo; cada itinerario puede seguir cambiándolos.</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Cálculo de costes</strong> &mdash; el modo en el que empieza un itinerario nuevo: <strong>Cálculo automático</strong> (los costes salen de tus tarifas) o <strong>Entrada manual</strong> (el personal escribe cada coste). El interruptor de cada itinerario sigue cambiando un solo viaje.</li>
          <li><strong>Categoría de servicio por defecto</strong> &mdash; una de tus categorías (de Tu vocabulario), ya elegida en los presupuestos nuevos; Copilot elige proveedores de esta categoría para los itinerarios nuevos.</li>
          <li><strong>Recargo sobre el coste del proveedor</strong> &mdash; el recargo de tu casa, que se añade al coste total de proveedores para obtener el precio de venta. Un ejemplo muestra el precio de venta y el margen de beneficio que da. Un margen escrito en un presupuesto siempre gana; se admite el 0 %. Hasta que lo pongas, los presupuestos nuevos empiezan con el valor por defecto de la plataforma.</li>
          <li><strong>Recargo por tipo de servicio</strong> &mdash; opcional: un recargo distinto para hoteles, cruceros por el Nilo, coches y trenes, guías, entradas, actividades, comidas, vuelos o todo lo demás. Una casilla vacía usa el recargo de arriba; una casilla de cruceros por el Nilo vacía usa el recargo de los hoteles cuando este está puesto. Los viajes y presupuestos guardados conservan el suyo.</li>
          <li><strong>Niños</strong> &mdash; lo que paga un niño, como parte del precio de adulto, por edad y por tipo de servicio. Se usa en los presupuestos nuevos a tus propios clientes; los viajes guardados con niños conservan lo suyo.</li>
          <li>Un enlace a <strong>Suplementos de temporada</strong>, que se aplican después del recargo.</li>
        </ul>
        <DocScreenshot src="/docs/team-settings/settings-preferences.webp" alt="Precios por defecto: cálculo de costes, categoría de servicio, recargo con un ejemplo resuelto y vuelos en el precio público" />
        <h3 className="text-lg font-medium text-gray-900 mb-3">Monedas y tipos de cambio</h3>
        <p className="text-gray-600 mb-3">A los clientes se les cobra en la moneda de tu agencia. Estos ajustes solo cambian cómo se <em>muestra</em> un presupuesto en otra moneda:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Moneda por defecto de los presupuestos</strong> &mdash; los presupuestos nuevos empiezan en esta moneda; el personal puede cambiarla en cada presupuesto.</li>
          <li><strong>Margen de cambio</strong> &mdash; del 0 al 20 %, añadido a los precios que se muestran en otra moneda, para protegerte si el tipo de cambio se mueve entre el presupuesto y el pago. Nunca se aplica al importe que se cobra. 0 significa desactivado.</li>
          <li><strong>Tipos de cambio</strong> &mdash; una fila por moneda: <strong>En uso</strong> (si los selectores de los presupuestos la ofrecen), el <strong>Tipo de la API</strong>, que es el de mercado, y <strong>Tu tipo</strong> si quieres sustituirlo. Un tipo que pones tú muestra quién lo puso y cuándo.</li>
        </ul>
      </section>

      {/* Lists and pricing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Creación de viajes: tus palabras, tus lugares y tus días estándar (administradores)</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Destinos</strong> &mdash; los países en los que operas y las ciudades que vendes. Todos los desplegables de ciudad siguen esta lista. Se puede añadir un país o una ciudad que falte en el catálogo (los nombres se comparan sin distinguir mayúsculas, así que «luxor» encuentra Luxor); lo que añades pasa al catálogo compartido.</li>
          <li><strong>Bloques de día</strong> &mdash; tus días estándar, guardados una sola vez: qué incluye cada uno y dónde se pasa la noche. Exporta la hoja, edítala en Excel o en Google Sheets e impórtala de nuevo; ves lo que cambiaría antes de que se guarde nada. Se señala un lugar de pago que no tiene una entrada detrás. Un bloque se puede marcar como día 1, día 2&hellip; de un <strong>paquete terrestre</strong> (Ajustes &rsaquo; Tarifas &rsaquo; Guías y servicios &rsaquo; Paquetes terrestres): Crear presupuesto pone entonces el paquete una sola vez y deja fuera lo que ya incluye, y un lugar que su entrada cubre no necesita una entrada propia. Para un día fuera de la ciudad, empieza su línea de transporte con la ruta, por ejemplo <em>road Hurghada-Luxor-Hurghada, 15h</em>: el coche se calcula entonces desde esa ciudad de salida, aunque el día no tenga hotel.</li>
          <li><strong>Zonas</strong> &mdash; las áreas de una ciudad por las que se calcula el transporte, como Luxor: Orilla Este y Orilla Oeste. Elige una ciudad de tus Destinos y añade sus zonas. Puedes cambiarles el nombre, reordenarlas y marcar una como la <strong>predeterminada</strong> de la ciudad; la primera zona que se añade pasa a ser la predeterminada. Los hoteles de una ciudad con zonas necesitan entonces un área, y las tarjetas de transporte tienen un área de recogida (consulta <Link href={es('/docs/tours-rates')} className="text-primary-600 hover:underline">Tours y tarifas</Link>). Una zona que usan hoteles o tarjetas de transporte no se puede eliminar; el mensaje dice cuáles son. La predeterminada solo se puede eliminar cuando es la última zona de la ciudad. Una ciudad sin zonas se calcula como siempre.</li>
          <li><strong>Nombres de monumentos</strong> &mdash; tus tours llaman a un lugar de una forma, y tu hoja de entradas puede llamarlo de otra. Indica a qué entrada se refiere una expresión, y todos los tours que la usan se calculan con esa entrada. El panel de arriba muestra cada expresión de tus tours que no llega a ninguna entrada: cada una es un hueco en el precio.</li>
          <li><strong><Link href={es('/docs/vocabulary')} className="text-primary-600 hover:underline">Vocabulario</Link></strong> &mdash; las 41 listas que hay detrás de tus desplegables: categorías, tipos de proveedor, vehículos, tipos de comida y más.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          <strong><Link href={es('/docs/seasonal-premiums')} className="text-primary-600 hover:underline">Suplementos de temporada</Link></strong> (administradores y responsables) está en el grupo Precios y proveedores. <strong><Link href={es('/docs/extras')} className="text-primary-600 hover:underline">Extras</Link></strong>, los complementos que vendes además de un viaje, está en el menú lateral principal, en Productos.
        </p>
        <p className="text-gray-600 mt-3">Los cambios en las listas y en los destinos llegan a todas las pantallas abiertas en cinco minutos, o al momento si recargas.</p>
      </section>

      {/* Other admin pages */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Empresa, Facturación y lo demás</h2>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Empresa</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Datos básicos</strong> &mdash; el nombre de la empresa y el correo de contacto; tus porcentajes de margen mínimo y de depósito y los días en que vence un depósito (si los dejas en blanco, se aplican los valores por defecto de la plataforma); la zona horaria de la empresa; el país en el que operas y la ley aplicable a los contratos; la moneda de tu agencia; y la <strong>moneda de las tarifas</strong>, en la que se guardan las tarifas de tus proveedores (al cambiarla se te pide que confirmes, porque las tarifas existentes no se convierten). Tu recargo se muestra aquí y se pone en Precios por defecto.</li>
          <li><strong>Límites</strong> &mdash; los fija tu plan.</li>
          <li><strong>Actividad del equipo</strong> &mdash; activa los <Link href={es('/docs/activity-summary')} className="text-primary-600 hover:underline">resúmenes de actividad</Link>.</li>
          <li><strong>Imagen de marca</strong> &mdash; el logotipo y los colores principal y secundario, que se usan en tus documentos. Si el logotipo no se puede subir, no se guarda nada.</li>
          <li><strong>Cabecera y pie de los documentos</strong> &mdash; lema, teléfono, sitio web, dirección, números de licencia y fiscal, y una nota al pie.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Facturación y plan</h3>
        <p className="text-gray-600 mb-4">
          Tu plan, su precio y tu uso frente a sus límites; <strong>Mejorar</strong> abre los planes; <strong>Gestionar la facturación</strong> abre el portal de Stripe para las tarjetas y las facturas.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Departamentos</h3>
        <p className="text-gray-600 mb-4">
          (Administradores y responsables.) Los equipos a los que se dirigen las tareas: cada departamento indica los tipos de servicio que lleva, y las tareas generadas para un viaje van al departamento que las tiene como suyas.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Puestos (Mi empresa)</h3>
        <p className="text-gray-600 mb-4">
          (Administradores, donde Autoura ha activado Mi empresa para tu empresa.) Un puesto es un trabajo con nombre dentro de un departamento, como «Mesa de reservas», que ocupa una persona, un <Link href={es('/docs/ai-agents')} className="text-primary-600 hover:underline">agente de IA</Link> o nadie. Un puesto por departamento puede <strong>recibir las tareas generadas</strong>: quien lo ocupa recibe las tareas del departamento que salen de un viaje, salvo que se elija a otra persona. Hay tres trabajos más con un solo puesto cada uno para toda la empresa: <strong>Persigue las comprobaciones de viaje</strong> (una tarea por cada viaje reservado con un proveedor o un viajero al que escribir), <strong>Hace el seguimiento de las consultas</strong> (clientes que esperan demasiado o dejan de responder antes de reservar) y <strong>Escribe a clientes anteriores</strong> (aquellos a los que toca escribir sobre un viaje nuevo, como máximo 5 al día). Al cambiar quién ocupa un puesto se ofrece pasarle sus tareas abiertas; a una persona que ocupa un puesto se le avisa de ellas una vez. En un puesto que ocupa un agente de IA, elige a quién se avisa cuando el agente devuelve una tarea; si no se elige a nadie, se avisa a los propietarios y a los administradores. Con Mi empresa activado, <strong>Aprobaciones</strong> y (para los administradores) <strong>Puestos</strong> y <strong>Agentes de IA</strong> están en Ajustes, en el grupo <strong>Equipo y mi empresa</strong>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Red de proveedores</h3>
        <p className="text-gray-600 mb-4">
          (Los administradores la cambian; los responsables pueden leerla.) De dónde reserva proveedores tu agencia (tu propia lista, la red de Autoura o las dos) y los proveedores que esperan a que confirmes su acceso. Las solicitudes de acceso también aparecen en <Link href={es('/docs/suppliers')} className="text-primary-600 hover:underline">Proveedores</Link>, donde las ves en el día a día.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Ajustes de Copilot</h3>
        <p className="text-gray-600 mb-4">
          (IA y contenidos.) <strong>Preparar borradores por adelantado</strong> redacta respuestas en segundo plano para que estén listas cuando alguien abre la conversación; sigue haciendo falta que una persona las envíe.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">WhatsApp</h3>
        <p className="text-gray-600 mb-4">
          (Mensajería e integraciones.) Tu propio número se conecta con la ayuda del equipo de Autoura; si ves <strong>Conectar WhatsApp</strong>, un administrador puede conectarlo o desconectarlo aquí. La página muestra si está configurado, envía un mensaje de prueba, guarda las plantillas aprobadas que se envían cuando un cliente lleva 24 horas sin escribir, y cuenta los mensajes que has enviado cada mes.
          <strong> Números bloqueados</strong> muestra los números que tu empresa ha bloqueado, con cuándo, por qué, cuántos mensajes se han ignorado y la hora del último. Puedes bloquear un número escribiéndolo, o desbloquear uno. Los propietarios, los administradores y los responsables pueden cambiar la lista. El resto del personal solo puede verla.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Webhooks y agentes de IA</h3>
        <p className="text-gray-600 mb-4">
          (Administradores.) Los <strong>Webhooks</strong> avisan a tus propios sistemas cuando cambia una solicitud, un presupuesto, una reserva o un pago. <strong>Agentes de IA</strong> da a tu propio agente de IA un puesto con los permisos que elijas: dos por empresa, gratis, aparte de las plazas de usuario de tu plan. Consulta <Link href={es('/docs/ai-agents')} className="text-primary-600 hover:underline">Agentes de IA y webhooks</Link>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Calendario de capacidad</h3>
        <p className="text-gray-600 mb-4">
          No está en Ajustes: es la vista <strong>Capacidad</strong> de <strong>Salidas</strong> (menú lateral, Operaciones; administradores). Una vista mensual de tus salidas y de tu límite de grupos por día. Pon el valor <strong>por defecto</strong> para todos los días (en blanco = sin límite) y cambia días sueltos, o cierra uno. Los grupos de un día son tus reservas activas que están sobre el terreno ese día, más los que anotes como reservados fuera de Autoura. Una reserva que superaría el límite de un día, o que cae en un día cerrado (desde un presupuesto o al confirmar un itinerario), se rechaza indicando los días; un responsable o un administrador puede reservarla de todos modos. Las respuestas sobre disponibilidad del asistente de WhatsApp cuentan de la misma forma. Consulta <Link href={es('/docs/tasks-departures')} className="text-primary-600 hover:underline">Tareas, salidas y capacidad</Link>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">chat de ayuda</h3>
        <p className="text-gray-600">
          El botón de chat de cada página escribe al equipo de ayuda de Autoura; las respuestas llegan al propio chat y por correo.
        </p>
      </section>

      {/* Multilingual */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Trabajar en otros idiomas</h2>
        <p className="text-gray-600 mb-4">
          Autoura te ayuda a leer y escribir <strong>mensajes</strong> en el idioma de tu cliente. El
          <strong> presupuesto</strong> de un cliente (el PDF, la página de presupuesto, la página del viaje y el mensaje) se puede enviar en
          11 idiomas: consulta <Link href={es('/docs/customer-language')} className="text-primary-600 hover:underline">Idioma del cliente</Link>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Traducir una conversación</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Abre una conversación de WhatsApp o de correo</li>
          <li>Haz clic en <strong>Traducir</strong> en un mensaje que haya enviado el cliente</li>
          <li>Elige el idioma en el que quieres leerlo</li>
        </ol>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Responder en el idioma del cliente</h3>
        <p className="text-gray-600 mb-3">
          El Copilot de IA redacta las respuestas en el idioma en el que haya escrito el cliente. Tú revisas y
          apruebas cada borrador antes de que se envíe; nada sale de forma automática, salvo que un
          administrador haya activado la respuesta a las solicitudes de excursiones de un día en grupo.
        </p>

        <Tip>
          La aplicación está en inglés, español y francés. Cada persona elige su idioma en su
          <strong> Perfil</strong>, y <strong>Ajustes &rsaquo; Empresa</strong> fija el idioma del equipo. Estas
          opciones cambian los textos de la aplicación, no el idioma que usas con los clientes.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/team-settings" language="es" />
    </div>
  )
}
