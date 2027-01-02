// French copy of app/(public)/docs/vocabulary/page.tsx. English as of: 52a4c21dddda
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { VOCABULARY_GROUPS, SUPPLIER_BEHAVIORS } from '@/lib/vocabulary'
import { VOCABULARY_KIND_INFO } from '@/lib/vocabulary-info'
import frame from '@/public/locales/fr/frame.json'
import rates from '@/public/locales/fr/rates.json'
import settings from '@/public/locales/fr/settings.json'
import team from '@/public/locales/fr/team.json'
import suppliers from '@/public/locales/fr/suppliers.json'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/vocabulary', 'fr')

const KINDS = Object.values(VOCABULARY_KIND_INFO)

// The lists' names as the French app shows them (its own lists); the English name where it has none.
const NAMES: Record<string, unknown> = { Driver: 'Chauffeur', Guide: 'Guide', ...team, ...rates, ...suppliers, ...frame, ...settings }
const name = (english: string) => {
  const own = NAMES[english]
  return typeof own === 'string' ? own : english
}

export default function VocabularyPage() {
  return (
    <div>
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Votre vocabulaire</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Votre vocabulaire</h1>
      <p className="text-gray-600 mb-8">
        Les choix de vos menus déroulants (catégories de service, types de fournisseurs, véhicules, types de repas, langues des guides et
        les autres) sont vos propres listes. C’est dans <strong>Paramètres &rsaquo; Création de voyages &rsaquo; Vocabulaire</strong> (administrateurs) que vous pouvez
        renommer, ajouter, masquer, réorganiser et supprimer ces choix. Les listes partent de valeurs par défaut pour l’Égypte ; chaque entreprise a les siennes.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les listes</h2>
        <p className="text-gray-600 mb-3">{KINDS.length} listes en {VOCABULARY_GROUPS.length} groupes :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          {VOCABULARY_GROUPS.map(group => (
            <li key={group}>
              <strong>{name(group)}</strong> &mdash; {KINDS.filter(k => k.group === group).map(k => name(k.title)).join(', ')}
            </li>
          ))}
        </ul>
        <p className="text-gray-600 mt-3">À l’écran, chaque liste indique à quoi elle sert et où vous la retrouverez.</p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Modifier une liste</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Renommer</strong> &mdash; change le mot que tout le monde voit. Les fiches classées sous ce mot le gardent : elles contiennent la clé de l’entrée, qui ne change pas.</li>
          <li><strong>Ajouter</strong> &mdash; une nouvelle entrée. Deux entrées d’une même liste ne peuvent pas porter le même nom.</li>
          <li><strong>Masquer</strong> &mdash; retire l’entrée des menus déroulants ; les fiches qui l’utilisent déjà la gardent. C’est la façon sûre d’abandonner un mot.</li>
          <li><strong>Réorganiser</strong> &mdash; les flèches fixent l’ordre du menu déroulant. Pour les catégories de service, cet ordre est l’échelle de la plus basse à la plus haute, catégories masquées comprises.</li>
          <li><strong>Supprimer</strong> &mdash; efface l’entrée. Si des tarifs, des fournisseurs ou des forfaits utilisent encore une catégorie, un type de fournisseur ou un véhicule, l’application vous dit lesquels et vous demande de confirmer ; ces fiches gardent alors un mot que la liste n’a plus.</li>
          <li><strong>Réinitialiser</strong> &mdash; remplace une liste par les valeurs par défaut pour l’Égypte. Ce n’est pas une annulation : ce que vous avez ajouté ou renommé dans cette liste est perdu. Les autres listes ne changent pas.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Certaines listes ne peuvent pas descendre sous un minimum (un devis a besoin d’au moins deux catégories de service ; il vous faut au moins un type de fournisseur).
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Listes avec des réglages supplémentaires</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Types de fournisseurs</strong> &mdash; chacun se comporte comme l’un des types prévus par l’application, ce qui détermine ses onglets et les formulaires de tarifs qui le proposent : {SUPPLIER_BEHAVIORS.map(b => name(b.label)).join(', ')}.</li>
          <li><strong>Types de véhicule</strong> &mdash; un nombre de passagers (ex. : 1&ndash;4 pers.), qui sert à choisir le véhicule selon la taille du groupe.</li>
          <li><strong>Types de services de transport</strong> &mdash; si la prestation mène à une destination (un transfert de A à B) ou non.</li>
          <li><strong>Compagnies aériennes</strong> &mdash; le code IATA (MS pour EgyptAir), qui remplit le code de prestation d’un tarif de vol.</li>
        </ul>
        <Tip>
          Vos listes ne sont que des mots pour vos propres fiches. Elles ne traduisent pas ce que voient les clients et ne renomment pas les menus de l’application.
        </Tip>
      </section>

      <DocPager href="/docs/vocabulary" language="fr" />
    </div>
  )
}
