// Spanish copy of app/(public)/docs/on-the-ground/page.tsx. English as of: e00585db8e89
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/on-the-ground', 'es')

/** A phone screen at phone size: a full-width picture would be taller than the page. */
function PhoneShot({ src, alt }: { src: string; alt: string }) {
  return (
    <figure className="my-6">
      {/* eslint-disable-next-line @next/next/no-img-element -- static screenshot, like DocScreenshot */}
      <img src={src} alt={alt} width={640} height={1313} loading="lazy" className="mx-auto w-[260px] max-w-full h-auto border border-gray-200 rounded-2xl shadow-sm" />
      <figcaption className="text-xs text-gray-400 mt-2 text-center">{alt}</figcaption>
    </figure>
  )
}

export default function OnTheGroundDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Sobre el terreno</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Sobre el terreno</h1>
      <p className="text-gray-600 mb-4">
        <strong>Operaciones en directo:</strong> una sola imagen en directo de cada viaje en curso, compartida por la oficina, las personas que están sobre el terreno y el viajero.
      </p>
      <p className="text-gray-600 mb-6">
        Cuando empieza un viaje, Autoura mantiene a la oficina, al equipo sobre el terreno y al viajero al tanto de lo mismo. Los guías, los conductores y el personal de aeropuerto y de hotel reciben un enlace privado: con un toque dicen «recogidos», «he llegado» o «voy con retraso». La oficina ve en directo todos los viajes en curso hoy, desde un escritorio o desde un móvil. La página de viaje del viajero muestra quién le acompaña hoy y las últimas novedades, con un chat con la oficina y un botón para informar de un problema. Sin aplicaciones que instalar y sin chats de grupo que perseguir.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quién hace qué</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border border-gray-200 mb-4">
            <thead className="bg-gray-50 text-gray-900">
              <tr>
                <th className="px-3 py-2 border-b border-gray-200">Quién</th>
                <th className="px-3 py-2 border-b border-gray-200">Dónde</th>
                <th className="px-3 py-2 border-b border-gray-200">Qué hace</th>
              </tr>
            </thead>
            <tbody className="text-gray-700 align-top">
              <tr>
                <td className="px-3 py-2 border-b border-gray-100 font-medium">Tu oficina</td>
                <td className="px-3 py-2 border-b border-gray-100"><strong>Operaciones</strong> del itinerario, <strong>Viajes de hoy</strong> en el Panel y la <strong>vista de operaciones</strong></td>
                <td className="px-3 py-2 border-b border-gray-100">Asigna el equipo, envía a cada persona sus instrucciones y un enlace de personal, sigue todos los viajes en curso hoy y responde al viajero</td>
              </tr>
              <tr>
                <td className="px-3 py-2 border-b border-gray-100 font-medium">Tu equipo sobre el terreno</td>
                <td className="px-3 py-2 border-b border-gray-100">Su <strong>enlace de personal</strong>, una página privada sin acceso con contraseña</td>
                <td className="px-3 py-2 border-b border-gray-100">Toca para decir cómo van las cosas. Cada toque aparece al momento para la oficina y en la página del viajero</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-medium">El viajero</td>
                <td className="px-3 py-2">Su <Link href={es('/docs/quote-trip-page')} className="text-primary-600 hover:underline">página de viaje</Link>, el mismo enlace que su presupuesto</td>
                <td className="px-3 py-2">Ve quién le acompaña hoy y las novedades en directo, escribe a la oficina o informa de un problema</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">1. Asigna el equipo</h2>
        <p className="text-gray-600 mb-3">
          En el itinerario, abre <strong>Operaciones</strong> y asigna el guía, el conductor, el vehículo y el personal de aeropuerto o de hotel a sus días (consulta <Link href={es('/docs/resources-documents')} className="text-primary-600 hover:underline">Recursos y documentos</Link>). Para cada persona:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Enviar instrucciones</strong> &mdash; los datos del viaje que le corresponden, por WhatsApp o por correo</li>
          <li><strong>Enlace para el personal</strong> &mdash; copia su enlace privado, o lo envía desde tu propio WhatsApp</li>
        </ul>
        <p className="text-gray-600">
          Cuando una asignación está confirmada, la persona aparece en la página de viaje del viajero, en <strong>Quién le acompaña</strong>, con los botones Llamar y WhatsApp.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">2. El equipo sobre el terreno toca</h2>
        <p className="text-gray-600 mb-3">
          El enlace de personal se abre en cualquier móvil, sin aplicación y sin contraseña. Muestra a la persona su propia asignación y nada más, y un botón grande para cada paso:
        </p>
        <p className="text-gray-700 mb-3">
          He salido &middot; De camino &middot; He llegado &middot; Recogidos &middot; Dejados en destino &middot; Entrada hecha &middot; Salida hecha &middot; Voy con retraso &middot; Terminado
        </p>
        <p className="text-gray-600">
          Cuando el móvil lo permite, el toque lleva también su ubicación, y el viajero ve un enlace <strong>Mapa</strong> junto a la novedad.
        </p>
        <PhoneShot src="/screens/ground-field.webp" alt="El enlace de personal de un guía: un botón para cada paso, y lo que ha anotado hasta ahora" />
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">3. La oficina sigue todos los viajes</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Viajes de hoy</strong> &mdash; en el Panel: todos los viajes en curso hoy, con su última novedad y los mensajes sin leer</li>
          <li><strong>Vista de operaciones</strong> &mdash; la misma lista para tu móvil. Ábrela desde <strong>ver operaciones</strong> en el Panel y añádela a tu pantalla de inicio. Toca un viaje para ver su registro completo y su chat</li>
          <li><strong>Avisos</strong> &mdash; activa los avisos en el móvil en la vista de operaciones, y te llega cada toque del equipo sobre el terreno, como «Ahmed &mdash; Con retraso»</li>
          <li><strong>Seguimiento en directo</strong> &mdash; en el itinerario, en <strong>Operaciones</strong>. Las notas que tu equipo añade ahí se quedan dentro de tu equipo</li>
        </ul>
        <PhoneShot src="/screens/ground-office.webp" alt="La vista de operaciones en un móvil: todos los viajes en curso hoy, su última novedad y sus mensajes sin leer" />
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">4. El viajero también lo ve</h2>
        <p className="text-gray-600 mb-3">En su página de viaje, tras la comprobación del número de reserva o del apellido:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Quién le acompaña</strong> &mdash; las personas asignadas, con «Con usted hoy» el día que toca</li>
          <li><strong>Novedades en directo</strong> &mdash; los toques del equipo sobre el terreno, según ocurren</li>
          <li><strong>Chat del viaje</strong> &mdash; un mensaje a tu oficina. Respondes en la Bandeja de entrada, en <strong>Chat del viaje</strong>, en el itinerario, en <strong>Mensajes</strong>, o en la vista de operaciones</li>
          <li><strong>Informar de un problema</strong> &mdash; crea una tarea urgente para tu equipo</li>
        </ul>
        <PhoneShot src="/screens/ground-traveller.webp" alt="La página de viaje del viajero: su guía y su conductor, con usted hoy, y las novedades en directo" />
        <Tip>
          El chat del viaje es entre el viajero y tu oficina. Tu equipo sobre el terreno no está en él: ponte en contacto con ellos por WhatsApp o por teléfono, y ellos informan a través de su enlace de personal.
        </Tip>
      </section>

      <DocPager href="/docs/on-the-ground" language="es" />
    </div>
  )
}
