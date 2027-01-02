// French copy of app/(public)/docs/seasonal-premiums/page.tsx. English as of: 6a06eb8551cb
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/seasonal-premiums', 'fr')

export default function SeasonalPremiumsPage() {
  return (
    <div>
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Majorations de saison</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Majorations de saison</h1>
      <p className="text-gray-600 mb-8">
        Certaines dates affichent complet : Noël, le Nouvel An, Pâques, une fête locale. Une majoration de saison est le supplément que vous
        décidez de facturer pour voyager à ces dates, sans toucher à un seul tarif de fournisseur.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Une majoration du prix de vente</h2>
        <p className="text-gray-600 mb-3">
          La majoration est un pourcentage du <strong>prix de vente entier, après votre marge</strong> ; elle ne
          touche jamais aux coûts. C’est différent d’une période de tarifs d’un hôtel ou d’une croisière, qui correspond à ce que le fournisseur vous facture à une
          date et se trouve déjà dans son tarif. Une période de tarifs est le contrat du fournisseur ; une majoration est votre propre décision, en plus.
        </p>
        <p className="text-gray-600">
          Elle s’applique partout où un prix est calculé : dans le <Link href={fr('/docs/b2b-pricing')} className="text-primary-600 hover:underline">calculateur B2B</Link>
          {' '}et dans tous les devis B2C, qu’ils soient enregistrés depuis « Créer un devis », créés à partir d’un itinéraire ou modifiés. Le devis l’affiche sur
          une ligne à part, avec le nom de la saison et le pourcentage, et le prix de vente la comprend. Votre marge est indiquée
          sans elle. Une modification du devis la recalcule d’après la date de début du voyage ; le PDF du client affiche le total.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Créer une saison</h2>
        <p className="text-gray-600 mb-3">
          Ouvrez <strong>Paramètres &rsaquo; Prix et fournisseurs &rsaquo; Majorations de saison</strong> (le <strong>calendrier de la demande</strong> ; administrateurs et responsables) :
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Ajoutez une <strong>saison</strong> &mdash; un nom (ex. : « Nouvel An ») et une majoration comprise entre 0 et 200 %.</li>
          <li>Donnez-lui une ou plusieurs <strong>périodes datées</strong> : De, Au et un libellé facultatif (ex. : « Nouvel An 2026/27 »). Les dates comprennent l’année : ajoutez donc la période de l’année suivante quand vous la connaissez.</li>
          <li><strong>Modifier</strong> change la majoration ou le nom ; les périodes et les saisons peuvent être supprimées.</li>
        </ol>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">À quels voyages elle s’applique</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>La date de départ</strong> décide. Un voyage qui part avant une période et se poursuit pendant celle-ci est un départ ordinaire.</li>
          <li><strong>Périodes qui se chevauchent</strong> &mdash; la majoration la plus élevée l’emporte ; elles ne s’additionnent jamais.</li>
          <li>La date à laquelle vous établissez le devis ne compte pas : un voyage de Noël chiffré en juillet prend tout de même la majoration de décembre.</li>
          <li><strong>Votre site web</strong> &mdash; un site qui lit votre flux de données Publication reçoit le même calendrier (<code>/api/publish/feed/v1/seasons</code>, avec un <code>?date=</code> facultatif). Il peut alors afficher le prix d’un départ en haute saison, c’est-à-dire le prix par personne &times; (1 + majoration), avec la même règle : la majoration la plus élevée l’emporte. Les saisons désactivées ou à 0 % n’y figurent pas. Publication &rsaquo; Sur votre propre site web montre un exemple d’appel.</li>
        </ul>
        <Tip>
          Gardez une longue saison « Haute saison d’hiver » avec une petite majoration et une courte période « Nouvel An » avec une majoration plus élevée : les départs
          de la période du Nouvel An prennent la majoration la plus élevée, le reste de l’hiver la plus basse.
        </Tip>
      </section>

      <DocPager href="/docs/seasonal-premiums" language="fr" />
    </div>
  )
}
