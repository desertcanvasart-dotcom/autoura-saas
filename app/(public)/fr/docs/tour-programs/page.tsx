// French copy of app/(public)/docs/tour-programs/page.tsx. English as of: 304ad6400030
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/tour-programs', 'fr')

export default function TourProgramsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Gestion des circuits</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Gestion des circuits</h1>
      <p className="text-gray-600 mb-8">
        La page <strong>Gestion des circuits</strong> contient votre
        catalogue : des circuits réutilisables avec leur programme jour par jour, et les variantes qui permettent de les chiffrer
        pour vos partenaires. Vous la trouverez sous <strong>Produits &rarr; Circuits</strong> dans le menu latéral (administrateurs et responsables).
      </p>

      {/* Concepts */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Notions clés</h2>
        <div className="space-y-4">
          <div className="border border-gray-200 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-1">Circuit (modèle)</h3>
            <p className="text-sm text-gray-600">
              Le programme lui-même : un nom, un code, un type, un thème, une durée, des villes et l’itinéraire
              jour par jour que lit le calcul des prix &mdash; la ville, la nuit, les repas, les visites et les
              déplacements de chaque jour. Exemple : « Le Caire et Alexandrie en 4 jours ».
            </p>
          </div>
          <div className="border border-gray-200 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-1">Variante</h3>
            <p className="text-sm text-gray-600">
              Une façon de vendre le circuit : l’une de vos catégories de service (de votre vocabulaire), en privé ou
              en partagé, avec un nombre minimum et maximum de voyageurs. Un circuit a au plus une variante par catégorie.
            </p>
          </div>
        </div>
        <Tip>
          <strong>Étapes :</strong> Circuit &rarr; Variante &rarr; Calculateur B2B &rarr; devis partenaire. Le circuit
          contient les jours ; la variante indique dans quelle catégorie et pour combien de personnes il est chiffré.
        </Tip>
      </section>

      {/* Viewing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La liste</h2>
        <ul className="list-disc list-inside space-y-1 text-gray-700 mb-3">
          <li><strong>Chiffres clés</strong> &mdash; total des circuits, variantes, circuits actifs et mis en avant (sur tous les circuits, pas seulement ceux du filtre)</li>
          <li><strong>Recherche</strong> &mdash; par nom, code ou ville du circuit</li>
          <li><strong>Filtres</strong> &mdash; <strong>Thème</strong> et <strong>Type</strong> (votre vocabulaire), et un bouton <strong>Actifs uniquement / Tout afficher</strong></li>
          <li><strong>Affichages</strong> &mdash; tableau, cartes ou liste compacte</li>
          <li><strong>En-tête</strong> &mdash; <strong>Ajouter un circuit</strong>, le menu <strong>Importer / Exporter</strong>, <strong>Parcourir les circuits</strong> (ouvre l’Inventaire des circuits) et <strong>&larr; Tarifs</strong> (ouvre la Vue d’ensemble des tarifs)</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Le tableau comporte les colonnes <strong>Circuit, Type, Durée, Villes, Variantes, Statut,
          Actions</strong>. Les actions de chaque circuit sont <strong>Modifier les jours</strong> (l’icône de calendrier),{' '}
          <strong>Modifier</strong>, <strong>Dupliquer</strong> et <strong>Supprimer</strong> ; les affichages en cartes et
          en liste compacte proposent les mêmes.
        </p>
        <ScreenshotPlaceholder caption="Tour Programs Manager: stat cards, search, Theme/Type filters, and the tour table" />
      </section>

      {/* Creating */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Créer un circuit</h2>
        <h3 className="text-lg font-medium text-gray-900 mb-2">1. Ajouter un circuit</h3>
        <p className="text-gray-600 mb-3">
          <strong>Ajouter un circuit</strong> ouvre un formulaire en trois étapes :
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Infos de base</strong> &mdash; nom, code (créé pour vous si vous le laissez vide), type, thème, durée, villes, niveau physique, descriptions courte et longue, Mis en avant et Actif.</li>
          <li><strong>Détails</strong> &mdash; points forts, principaux sites (avec recherche), l’<strong>Itinéraire jour par jour</strong>, ce qui est compris et non compris, et pour qui le circuit est idéal.</li>
          <li><strong>Variantes</strong> &mdash; cochez les catégories de départ, en privé ou en partagé pour chacune.</li>
        </ol>
        <p className="text-gray-600 mb-4">
          <strong>Créer le circuit et les variantes</strong> enregistre ensemble le circuit et ses premières
          variantes. Un circuit n’a pas de champ pour les images : elles arrivent par la feuille des circuits (Image URL,
          Gallery URLs).
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-2">2. Dupliquer un circuit existant</h3>
        <p className="text-gray-600 mb-4">
          <strong>Dupliquer</strong> copie les détails et les jours d’un circuit sous un nouveau code, avec le nom
          « &hellip; (Copy) ». Ses variantes ne sont pas copiées : ajoutez-les à la copie.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-2">3. À partir d’un devis B2B dans Créer un devis</h3>
        <p className="text-gray-600 mb-3">
          Quand vous enregistrez un voyage dans <strong>Créer un devis</strong> en mode <strong>B2B</strong>, un circuit est créé
          à partir de ce voyage une fois le devis B2B enregistré, avec une variante dans la catégorie du voyage, et le
          Calculateur B2B s’ouvre sur cette variante (voir{' '}
          <Link href={fr('/docs/b2b-import')} className="text-primary-600 hover:underline">Convertir des itinéraires en B2B</Link>).
          Il y a un seul circuit de ce type par itinéraire, avec le code <code>TPL-&lt;itinerary code&gt;</code>.
        </p>
        <Tip>
          <strong>Remarque :</strong> le circuit contient la structure des jours du voyage &mdash; villes, repas,
          jours et nuits de croisière &mdash; et non ses hôtels ni ses prix. Si vous enregistrez de nouveau le voyage en mode B2B,
          les jours, la durée et les villes du circuit sont actualisés d’après le voyage (ils servent à chiffrer le devis
          B2B) ; son nom, son type, sa description et Actif / Mis en avant restent tels que vous les avez réglés ici. Un enregistrement
          dans une autre catégorie ajoute une variante pour celle-ci.
        </Tip>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-2">4. À partir d’une feuille de calcul</h3>
        <p className="text-gray-600 mb-3">
          Le menu <strong>Importer / Exporter</strong> permet d’ajouter beaucoup de circuits à la fois : une feuille de circuits
          (une ligne par circuit) et une feuille de jours (une ligne par jour), reliées par le code du circuit. Importez
          d’abord les circuits, puis leurs jours.
        </p>
        <Tip>
          La méthode, les colonnes et les règles que l’import applique se trouvent dans{' '}
          <Link href={fr('/docs/importing-tours')} className="text-primary-600 hover:underline">Importer des circuits</Link>.
          Le fonctionnement commun avec les fournisseurs et les tarifs est expliqué dans{' '}
          <Link href={fr('/docs/bulk-csv')} className="text-primary-600 hover:underline">Import en masse (CSV)</Link>.
        </Tip>
        <ScreenshotPlaceholder caption="The tour form's Details step with the Day-by-Day Itinerary" />
      </section>

      {/* Days */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Modifier les jours</h2>
        <p className="text-gray-600 mb-3">
          <strong>Modifier les jours</strong> (l’icône de calendrier) ouvre le circuit à l’étape <strong>Détails</strong>,{' '}
          sur l’<strong>Itinéraire jour par jour</strong>. Vous pouvez y ajouter, modifier ou retirer un jour ; pour
          chacun, vous indiquez :
        </p>
        <ul className="list-disc list-inside space-y-1 text-gray-700 mb-3">
          <li>la <strong>ville</strong> et la <strong>nuit</strong> &mdash; hôtel, croisière, aucune ou en transport</li>
          <li>les trois <strong>repas</strong> &mdash; compris, au restaurant ou non fourni</li>
          <li>les <strong>sites</strong>, choisis parmi vos billets d’entrée, et les <strong>activités</strong></li>
          <li>les <strong>déplacements</strong> &mdash; un vol, un train ou un train-couchettes et son trajet, une excursion d’une journée depuis une autre ville, la durée des visites et le transport du jour</li>
          <li>un <strong>hôtel par catégorie</strong> quand le circuit nomme ses hôtels</li>
        </ul>
        <p className="text-gray-600 mb-3">
          <strong>Remplir depuis une journée type</strong> commence un jour à partir de l’une de vos{' '}
          <strong>Journées types</strong> (Paramètres &rsaquo; Création de voyages &rsaquo; Journées types). Un aperçu montre ce que coûtera
          le transport du jour. Cliquez sur <strong>Enregistrer les modifications</strong> pour enregistrer.
        </p>
      </section>

      {/* Variations */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Gérer les variantes</h2>
        <p className="text-gray-600 mb-3">
          Dans l’affichage en tableau, dépliez un circuit pour voir ses variantes. Chacune montre :
        </p>
        <ul className="list-disc list-inside space-y-1 text-gray-700 mb-3">
          <li>le <strong>nom de la variante</strong>, dans la couleur de sa catégorie</li>
          <li><strong>privé ou partagé</strong>, et le <strong>nombre de voyageurs</strong></li>
          <li>une icône <strong>modifier</strong> &mdash; pour modifier ou supprimer la variante</li>
          <li>une icône de <strong>calculatrice</strong> &mdash; ouvre le Calculateur B2B sur cette variante</li>
          <li><strong>Options</strong> &mdash; les prestations en option et les surclassements que vend cette variante</li>
        </ul>
        <p className="text-gray-600 mb-3">
          <strong>Ajouter une variante</strong> (ou <strong>Ajouter des variantes</strong> pour un circuit qui n’en a pas) ouvre
          la liste de vos catégories : cochez-en une ou plusieurs, choisissez privé ou partagé pour chacune, et créez-les.
          Le nombre de voyageurs, le véhicule, l’hébergement et le niveau des repas viennent des valeurs par défaut de chaque catégorie. Une
          catégorie que le circuit a déjà est ignorée, et le message le dit.
        </p>
        <p className="text-gray-600">
          L’icône <strong>modifier</strong> d’une variante change son nom, privé ou partagé, son nombre de
          voyageurs et Actif, ou la supprime (ses options et ses prix disparaissent avec elle). Si des devis B2B ou des
          départs ont été créés à partir d’elle, l’application vous dit combien et vous redemande : ils gardent leurs propres
          prix, mais ne sont plus reliés à elle. La catégorie ne peut pas être changée &mdash; ajoutez plutôt une variante dans
          l’autre catégorie.
        </p>
      </section>

      {/* Status */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Actif et Mis en avant</h2>
        <ul className="list-disc list-inside space-y-1 text-gray-700">
          <li><strong>Actif</strong> &mdash; figure dans l’Inventaire des circuits et est proposé quand vous créez un départ.</li>
          <li><strong>Inactif</strong> &mdash; absent des deux, et masqué ici tant que vous ne passez pas de <strong>Actifs uniquement</strong> à <strong>Tout afficher</strong>. Ses variantes peuvent toujours être chiffrées dans le Calculateur B2B.</li>
          <li><strong>Mis en avant</strong> &mdash; un badge étoile, compté dans le chiffre Mis en avant, et affiché en premier dans l’Inventaire des circuits.</li>
        </ul>
      </section>

      {/* Tour Inventory */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Inventaire des circuits</h2>
        <p className="text-gray-600 mb-3">
          <strong>Produits &rarr; Inventaire</strong> (ou <strong>Parcourir les circuits</strong>) est le
          catalogue tel que l’équipe le consulte &mdash; dans l’application, ce n’est pas une page publique. Il liste vos
          circuits actifs, les circuits mis en avant d’abord, avec le nombre de circuits, combien ont un prix,
          les thèmes et le prix de départ le plus bas.
        </p>
        <ul className="list-disc list-inside space-y-1 text-gray-700 mb-3">
          <li>Recherchez par nom, description ou ville ; filtrez par catégorie (les vôtres) et par thème.</li>
          <li>Chaque carte montre les villes, les catégories, le nombre de voyageurs et la durée ; son prix s’affiche un instant plus tard, dans votre devise.</li>
          <li><strong>Voir le détail</strong> ouvre le circuit : la description, les points forts, l’itinéraire jour par jour, ce qui est compris et ce qui ne l’est pas, et un prix pour le nombre de voyageurs, la date de voyage et le type de passeport que vous choisissez (calculé par le Calculateur B2B).</li>
        </ul>
      </section>

      {/* Departures */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Programmer des départs</h2>
        <p className="text-gray-600">
          Un circuit, c’est le <em>quoi</em> ; <strong>Départs</strong> (Opérations &rarr; Départs),
          c’est le <em>quand</em>. Un départ se crée sur l’un de vos circuits actifs (ou sous un nom qui
          lui est propre). Voir <Link href={fr('/docs/tasks-departures')} className="text-primary-600 hover:underline">Tâches, départs et capacité</Link>.
        </p>
      </section>

      <p className="text-gray-600 mb-10">
        Pour montrer ces circuits au public, voir <Link href={fr('/docs/website')} className="text-primary-600 hover:underline">Votre site web</Link>.
      </p>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/tour-programs" language="fr" />
    </div>
  )
}
