// Spanish copy of app/(public)/docs/vocabulary/page.tsx. English as of: 52a4c21dddda
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { VOCABULARY_GROUPS, SUPPLIER_BEHAVIORS } from '@/lib/vocabulary'
import { VOCABULARY_KIND_INFO } from '@/lib/vocabulary-info'
import frame from '@/public/locales/es/frame.json'
import rates from '@/public/locales/es/rates.json'
import settings from '@/public/locales/es/settings.json'
import team from '@/public/locales/es/team.json'
import suppliers from '@/public/locales/es/suppliers.json'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/vocabulary', 'es')

const KINDS = Object.values(VOCABULARY_KIND_INFO)

// The lists' names as the Spanish app shows them (its own lists); the English name where it has none.
const NAMES: Record<string, unknown> = { Driver: 'Conductor', Guide: 'Guía', ...team, ...rates, ...suppliers, ...frame, ...settings }
const name = (english: string) => {
  const own = NAMES[english]
  return typeof own === 'string' ? own : english
}

export default function VocabularyPage() {
  return (
    <div>
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Tu vocabulario</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Tu vocabulario</h1>
      <p className="text-gray-600 mb-8">
        Las opciones de tus desplegables (categorías de servicio, tipos de proveedor, vehículos, tipos de comida, idiomas de los guías y
        las demás) son tus propias listas. En <strong>Ajustes &rsaquo; Creación de viajes &rsaquo; Vocabulario</strong> (administradores) les cambias el nombre,
        las añades, las ocultas, las reordenas y las eliminas. Empiezan con un conjunto de valores por defecto de Egipto; cada empresa tiene las suyas.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Las listas</h2>
        <p className="text-gray-600 mb-3">{KINDS.length} listas en {VOCABULARY_GROUPS.length} grupos:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          {VOCABULARY_GROUPS.map(group => (
            <li key={group}>
              <strong>{name(group)}</strong> &mdash; {KINDS.filter(k => k.group === group).map(k => name(k.title)).join(', ')}
            </li>
          ))}
        </ul>
        <p className="text-gray-600 mt-3">Cada lista indica en la pantalla para qué sirve y dónde la vas a encontrar.</p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Cambiar una lista</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Cambiar el nombre</strong> &mdash; cambia la palabra que ve todo el mundo. Los registros guardados con ella la conservan: guardan la clave de la entrada, que no cambia.</li>
          <li><strong>Añadir</strong> &mdash; una entrada nueva. Dos entradas de una misma lista no pueden tener el mismo nombre.</li>
          <li><strong>Ocultar</strong> &mdash; la quita de los desplegables; los registros que ya la usan la conservan. Ocultar es la forma segura de retirar una palabra.</li>
          <li><strong>Reordenar</strong> &mdash; las flechas fijan el orden del desplegable. En las categorías de servicio, el orden es la escala de la más baja a la más alta, incluidas las categorías ocultas.</li>
          <li><strong>Eliminar</strong> &mdash; la borra. Si hay tarifas, proveedores o paquetes que todavía usan una categoría, un tipo de proveedor o un vehículo, se te dice cuáles y se te pide que confirmes; esos registros se quedan con una palabra que la lista ya no tiene.</li>
          <li><strong>Restablecer</strong> &mdash; sustituye una lista por los valores por defecto de Egipto. No es un deshacer: lo que hayas añadido o cambiado de nombre en esa lista se pierde. Las demás listas no se tocan.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Algunas listas no pueden bajar de un mínimo (un presupuesto necesita al menos dos categorías de servicio; necesitas al menos un tipo de proveedor).
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Listas con ajustes adicionales</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Tipos de proveedor</strong> &mdash; cada uno se comporta como uno de los tipos incluidos en la aplicación, que decide sus pestañas y qué formularios de tarifas lo eligen: {SUPPLIER_BEHAVIORS.map(b => name(b.label)).join(', ')}.</li>
          <li><strong>Tipos de vehículo</strong> &mdash; un intervalo de pasajeros (p. ej., 1&ndash;4 pax), que elige el vehículo para un tamaño de grupo.</li>
          <li><strong>Tipos de servicio de transporte</strong> &mdash; si el servicio va a un destino (un traslado de A a B) o no.</li>
          <li><strong>Aerolíneas</strong> &mdash; el código IATA (MS para EgyptAir), que rellena el código de servicio de una tarifa de vuelo.</li>
        </ul>
        <Tip>
          Tus listas son solo palabras para tus propios registros. No traducen lo que ven los clientes ni cambian el nombre de los menús de la aplicación.
        </Tip>
      </section>

      <DocPager href="/docs/vocabulary" language="es" />
    </div>
  )
}
