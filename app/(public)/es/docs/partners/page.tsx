// Spanish copy of app/(public)/docs/partners/page.tsx. English as of: 9648a5ca6b6e
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { es } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/partners', 'es')

export default function PartnersDocPage() {
  return (
    <div>
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={es('/docs')} className="hover:text-primary-600 transition-colors">Ayuda</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Colaboradores</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Colaboradores</h1>
      <p className="text-gray-600 mb-8">
        Los turoperadores y las agencias de viajes a los que vendes, en <strong>Contactos &rarr; Colaboradores</strong> del menú lateral. Se
        guardan aparte de tus <Link href={es('/docs/clients')} className="text-primary-600 hover:underline">clientes</Link>, que son
        los propios viajeros. Los administradores y los responsables ven y editan los colaboradores; los demás, no.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La lista de colaboradores</h2>
        <p className="text-gray-600 mb-3">
          Cuatro recuentos arriba &mdash; <strong>Total de colaboradores</strong>, <strong>Activos</strong>,{' '}
          <strong>Países</strong> y <strong>Margen medio</strong> &mdash; y debajo el nombre y el código de cada colaborador,
          su contacto, su país, su margen habitual y su estado. Busca por nombre o por código. La lista muestra los colaboradores activos;
          el botón <strong>Solo activos</strong> cambia a todos los colaboradores.
        </p>
        <DocScreenshot src="/docs/b2b-quotes/partners.webp" alt="La página Colaboradores B2B: el contacto, el país y el margen habitual de cada colaborador" />
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Añadir o editar un colaborador</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Nombre de la empresa</strong> &mdash; el único campo obligatorio.</li>
          <li>
            <strong>Código del colaborador</strong> &mdash; déjalo vacío y se le da el siguiente código libre: las tres primeras
            letras de la empresa y un número (<code>NIL-001</code>, y después <code>NIL-002</code> para el siguiente «Nile &hellip;»).
          </li>
          <li><strong>Persona de contacto</strong>, <strong>Correo</strong>, <strong>Teléfono</strong>.</li>
          <li><strong>País</strong> &mdash; escribe cualquier país; se sugieren los más habituales.</li>
          <li><strong>Moneda</strong> &mdash; la moneda con la que trabaja el colaborador, la de tu agencia salvo que elijas otra. Es un dato del colaborador; no cambia la moneda en la que se calculan los presupuestos.</li>
          <li><strong>Margen habitual (%)</strong> &mdash; de 0 a 100; el 0 % es un margen real (a precio de coste). Consulta más abajo.</li>
          <li><strong>Condiciones de pago</strong>, <strong>Límite de crédito</strong>, <strong>Notas</strong> &mdash; para tus registros.</li>
          <li><strong>El colaborador está activo</strong> &mdash; desmárcalo para retirar a un colaborador sin eliminarlo.</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">El margen habitual</h2>
        <p className="text-gray-600 mb-3">El margen del que parten los precios de un colaborador:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>
            En la <strong>calculadora B2B</strong>, elige el colaborador al lado de <strong>Recargo (%)</strong> antes de
            calcular &mdash; se pone su margen. Si eliges un colaborador solo en el cuadro de Guardar y el presupuesto se
            calculó con un margen distinto, el cuadro lo dice.
          </li>
          <li>En <strong>Crear presupuesto</strong> en modo B2B, al elegir el colaborador se pone su margen.</li>
          <li>Un margen que cambies después de eso es el que usa el presupuesto.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Más información: <Link href={es('/docs/b2b-pricing')} className="text-primary-600 hover:underline">Precios B2B</Link> y{' '}
          <Link href={es('/docs/b2b-quotes')} className="text-primary-600 hover:underline">Presupuestos B2B</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Eliminar un colaborador</h2>
        <p className="text-gray-600">
          Un colaborador con presupuestos, reservas o viajes no se puede eliminar &mdash; el mensaje dice cuántos tiene; desmarca{' '}
          <strong>El colaborador está activo</strong> en su lugar. Un colaborador que no tiene ninguno se elimina.
        </p>
        <Tip>Los colaboradores desactivados dejan de aparecer en los selectores, pero conservan sus presupuestos, reservas y viajes.</Tip>
      </section>

      <DocPager href="/docs/partners" language="es" />
    </div>
  )
}
