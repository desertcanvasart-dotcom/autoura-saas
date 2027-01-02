// French copy of app/(public)/docs/b2b-import/page.tsx. English as of: 324465d393af
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/b2b-import', 'fr')

export default function B2BImportPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Convertir des itinéraires en B2B</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Convertir des itinéraires en B2B</h1>
      <p className="text-gray-600 mb-8">
        Tout voyage créé dans <strong>Créer un devis</strong> (la grille de prix), y compris un voyage qui était au départ un itinéraire B2C, peut devenir une offre B2B pour vos partenaires : un devis B2B avec un prix pour chaque taille de groupe, et un modèle de circuit que vous pouvez chiffrer de nouveau dans le calculateur B2B. Il n’y a pas d’import à part : tout se fait quand vous enregistrez la grille en mode B2B.
      </p>

      {/* Flow */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Depuis Créer un devis</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Ouvrez <strong>Créer un devis</strong> (section Ventes), ou <strong>Nouveau devis</strong> dans l’onglet Devis B2B de Devis, qui l’ouvre en mode B2B</li>
          <li>Dans le groupe <strong>Prix</strong> de l’en-tête, passez de <strong>B2C</strong> à <strong>B2B</strong>. La marge ajoutée revient à 10 %. Si vous le souhaitez, utilisez <strong>Choisir un partenaire&hellip;</strong> : le devis prend alors la marge par défaut du partenaire.</li>
          <li>Créez le voyage, ou chargez un itinéraire existant</li>
          <li>Cliquez sur <strong>Enregistrer comme devis B2B</strong> (<strong>Mettre à jour le devis B2B</strong> une fois l’itinéraire enregistré)</li>
        </ol>
        <ScreenshotPlaceholder caption="Quote Builder in B2B mode with a partner selected, the Margin figure, and the Save as B2B Quote button" />
      </section>

      {/* What happens */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce que fait l’enregistrement</h2>
        <ol className="list-decimal list-inside space-y-3 text-gray-700">
          <li>
            <strong>Il enregistre l’itinéraire</strong> et chiffre chaque ligne avec vos tarifs du moment.
          </li>
          <li>
            <strong>Il crée le devis B2B</strong> ou, si le voyage en a déjà un en Brouillon ou Envoyé, il recalcule celui-ci (l’historique du devis garde la version précédente). Les lignes chiffrées par la grille gardent leur coût ; pour celles qui n’en ont pas, le coût est recherché dans vos tarifs. La liste de prix du partenaire couvre 2, 4, 6, 8, 10, 12, 15, 20, 25 et 30 voyageurs, plus la taille du groupe du voyage, chaque prix étant calculé avec vos tarifs et la marge du devis. La saison dépend de la date de début : haute de décembre à avril, très haute en juillet et août, basse le reste de l’année.
          </li>
          <li>
            <strong>Il crée un modèle de circuit et une variante</strong> (une seule fois par voyage ; un nouvel enregistrement met à jour le même modèle) dans la catégorie du voyage, dans <strong>Produits &rarr; Circuits</strong> (Gestion des circuits) : la structure des jours, c’est-à-dire les villes, les repas (petit-déjeuner inclus ; déjeuner et dîner selon les prestations de repas), les jours de croisière, et l’hôtel ou la croisière de chaque nuit. Les hôtels précis et les prix ne sont pas copiés.
          </li>
          <li>
            <strong>Il ouvre le calculateur B2B</strong> sur la variante et sur ce devis (son bouton indique <strong>Mettre à jour le devis</strong>, et enregistrer à cet endroit recalcule le même devis), une seconde plus tard, avec le message <em>« Enregistré : &hellip; + devis B2B &hellip;. Ouverture du calculateur B2B&hellip; »</em>. Voir <Link href={fr('/docs/b2b-pricing')} className="text-primary-600 hover:underline">Prix B2B</Link>.
          </li>
        </ol>
        <ScreenshotPlaceholder caption="The save message: Saved as … + B2B Quote … — Redirecting to B2B Calculator, with the View B2B Quote link" />
      </section>

      {/* Failures */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quand l’opération s’arrête en route</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Une ligne n’a pas de tarif</strong> &mdash; L’itinéraire est enregistré, mais aucun devis n’est créé : <em>« Devis B2B non créé : Prix incomplet : N élément(s) sans tarif utilisable »</em>, avec la liste des lignes. Ajoutez les tarifs manquants et enregistrez de nouveau.</li>
          <li><strong>Le modèle n’a pas pu être créé</strong> &mdash; L’itinéraire et le devis sont enregistrés ; le message se termine par <em>« (création du modèle : &hellip;) »</em> et le calculateur ne s’ouvre pas.</li>
        </ul>
      </section>

      {/* From B2C */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Convertir un itinéraire existant</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Dans l’éditeur de l’itinéraire, cliquez sur <strong>Chiffrer dans la grille</strong>. L’itinéraire est enregistré et s’ouvre dans Créer un devis.</li>
          <li>Passez à <strong>B2B</strong>, choisissez un partenaire si vous le souhaitez, et cliquez sur <strong>Mettre à jour le devis B2B</strong></li>
        </ol>
        <p className="text-gray-600 mt-3">L’itinéraire lui-même est mis à jour ; son devis B2C reste tel qu’il était.</p>
        <ScreenshotPlaceholder caption="Itinerary editor showing the Price in Grid button" />
      </section>

      {/* Where */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Où le retrouver</h2>
        <p className="text-gray-600">
          Le devis se trouve dans l’onglet <strong>Devis B2B</strong> de <strong>Ventes &rarr; Devis</strong>, avec les devis enregistrés depuis le calculateur ; le modèle se trouve dans <strong>Produits &rarr; Circuits</strong> (Gestion des circuits). Les deux, comme le calculateur B2B, sont réservés aux responsables et aux administrateurs.
        </p>
        <Tip>
          Un voyage a un seul devis B2B et un seul modèle : un nouvel enregistrement les met à jour tant que le devis est en Brouillon. S’il est déjà Envoyé, Autoura vous demande d’abord votre choix : le modifier, ou créer un nouveau devis et laisser celui du partenaire tel quel. Un voyage réservé n’est jamais remplacé. Une fois le devis Accepté, Refusé ou Expiré, l’enregistrement suivant crée un nouveau devis.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/b2b-import" language="fr" />
    </div>
  )
}
