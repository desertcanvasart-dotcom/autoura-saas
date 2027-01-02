// French copy of app/(public)/docs/content-library/page.tsx. English as of: 44432f426813
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/content-library', 'fr')

export default function ContentLibraryPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Bibliothèque de contenus et documents</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Bibliothèque de contenus et documents</h1>
      <p className="text-gray-600 mb-8">
        <strong>Bibliothèque de contenus</strong>, <strong>Règles de rédaction</strong> et <strong>Instructions IA</strong> se trouvent dans <strong>Paramètres &rsaquo; IA et contenus</strong>, pour les administrateurs et les responsables (ouvrez Paramètres en bas du menu latéral ou depuis le menu de votre compte, ou appuyez sur &#8984;K et tapez le nom de la page). C’est à partir de la bibliothèque de contenus et des règles de rédaction que <strong>Rédiger les descriptions</strong>, dans Créer un devis, écrit vos journées. La page <strong>Documents</strong>, pour les documents des clients et des fournisseurs, est dans la section Opérations du menu latéral.
      </p>

      {/* Content Library */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Bibliothèque de contenus</h2>
        <p className="text-gray-600 mb-3">
          La <strong>Bibliothèque de contenus</strong> conserve vos propres descriptions de sites, d’hôtels, d’expériences, de restaurants, de croisières, de transferts, de structures de journée et de phrases, écrites une seule fois, pour chaque niveau de confort :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Boutons de catégorie de contenu</strong> &mdash; <strong>Tous</strong>, puis un bouton par catégorie de contenu, chacun avec son nombre de contenus</li>
          <li><strong>Recherche</strong> &mdash; Trouvez un contenu par nom, description ou lieu</li>
          <li><strong>Cartes</strong> &mdash; La catégorie de contenu, le nom, le lieu, la description courte et les étiquettes, avec <strong>Toutes les catégories</strong> ou <strong>2/4 catégories</strong> et une pastille par catégorie de service (grise quand le texte de cette catégorie de service manque encore)</li>
          <li><strong>Ajouter un contenu</strong> &mdash; Ouvre l’éditeur ; cliquez sur le nom d’un contenu ou sur le crayon pour le modifier, ou sur la corbeille pour le supprimer avec tous ses textes, toutes catégories de service comprises</li>
          <li><strong>Ajouter des catégories</strong> &mdash; Crée les catégories de contenu standard que vous n’avez pas encore, chacune avec ses propres champs dans l’éditeur. Une nouvelle bibliothèque commence ici : tout contenu doit avoir une catégorie.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">L’éditeur</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Informations de base</strong> &mdash; Catégorie, Nom, Description courte, Lieu et Étiquettes</li>
          <li><strong>Détails de la catégorie</strong> &mdash; Des champs adaptés à la catégorie de contenu, comme le nombre d’étoiles et les types de chambre d’un hôtel, ou la cuisine et le code vestimentaire d’un restaurant</li>
          <li><strong>Un onglet par catégorie de service</strong> (avec vos propres noms, définis dans Votre vocabulaire) &mdash; Titre, Description, Points forts, Inclus (pour certaines catégories de contenu) et Notes internes, qui n’apparaissent jamais dans les itinéraires. Seules les catégories de service qui ont une description sont enregistrées.</li>
        </ul>
        <ScreenshotPlaceholder caption="Content Library with category pills and counts, the search bar, and content cards with their tier badges" />
        <Tip>
          <strong>Les catégories de service comptent :</strong> <strong>Rédiger les descriptions</strong> utilise les contenus qui correspondent à ce que comprend chaque journée (ses sites, son hôtel, sa croisière et ses expériences), dans la version prévue pour la catégorie du voyage. Quand cette version manque, le texte d’une autre catégorie est utilisé et vous en êtes averti ; les cartes montrent les catégories qui manquent. Le programme jour par jour d’une croisière sert pour chaque jour de navigation, une structure de journée enregistrée pour la ville montre comment présenter une telle journée, et les phrases prévues pour les itinéraires sont utilisées là où elles conviennent.
        </Tip>
      </section>

      {/* AI Prompts */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Instructions IA</h2>
        <p className="text-gray-600 mb-3">
          <strong>Instructions IA</strong> (<strong>Modèles d’instructions IA</strong>) rassemble vos propres instructions pour la rédaction par l’IA, classées par usage : Itinéraire complet, Description de la journée, Description du site, E-mail, WhatsApp, Résumé et Transfert. <strong>Nouveau modèle</strong> vous demande :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Un <strong>Nom</strong>, un <strong>Usage</strong> et une <strong>Description</strong></li>
          <li>Une <strong>Instruction système</strong> et un <strong>Modèle de l’instruction utilisateur</strong>, avec des champs <code>{'{{variable}}'}</code></li>
          <li>Le <strong>Modèle</strong> d’IA, la <strong>Température</strong> (0&ndash;2) et le <strong>Nombre maximal de tokens</strong></li>
          <li><strong>Utiliser par défaut pour cet usage</strong> &mdash; le modèle par défaut est marqué d’une étoile ; il y en a un par usage, et il ne peut pas être supprimé</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Chaque modèle peut être consulté (l’icône en forme d’œil), modifié ou supprimé, et l’icône de copie copie le texte de son instruction. Ces modèles servent de référence à votre équipe : les fonctions d’IA ne les lisent pas encore.
        </p>
        <ScreenshotPlaceholder caption="AI Prompt Templates grouped by purpose, with the default marked by a star" />
      </section>

      {/* Writing Rules */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Règles de rédaction</h2>
        <p className="text-gray-600 mb-3">
          Les <strong>Règles de rédaction</strong> définissent le style de votre maison. <strong>Ajouter une règle</strong> vous demande :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Nom de la règle</strong> et <strong>Description</strong> &mdash; ce que lit l’IA (les règles pour <strong>Itinéraires</strong> servent à <strong>Rédiger les descriptions</strong> ; celles pour <strong>E-mails</strong> et <strong>WhatsApp</strong>, à l’IA qui écrit vos réponses ; celles pour <strong>Tous</strong>, aux deux)</li>
          <li><strong>Catégorie</strong> &mdash; Ton, Vocabulaire, Structure, Mise en forme ou Marque (ce sont aussi les boutons de filtre en haut)</li>
          <li><strong>Type de règle</strong> &mdash; Obligatoire, De préférence ou À éviter</li>
          <li><strong>Priorité</strong>, de 1 (basse) à 10 (haute), et <strong>S’applique à</strong> : Tous, Itinéraires, E-mails, WhatsApp</li>
          <li><strong>Mauvais exemples</strong> et <strong>Bons exemples</strong> &mdash; affichés sous « À éviter » et « Mieux » quand vous dépliez une règle</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Les règles sont classées par type et par priorité. Une règle dont vous ne voulez plus se supprime ; il n’y a pas de bouton pour l’activer ou la désactiver.
        </p>
        <Tip>
          L’IA suit vos règles quand elle écrit, les plus importantes d’abord : jusqu’à 12 Obligatoire, 12 De préférence et 12 À éviter. Elle lit le nom et la description de chaque règle, ainsi que deux bons et deux mauvais exemples au maximum. <strong>Rédiger les descriptions</strong>, dans Créer un devis, utilise les règles Itinéraires et Tous. <strong>Suggérer une réponse</strong>, les réponses préparées d’avance dans votre boîte de réception et <strong>Améliorer</strong> utilisent les règles E-mails ou WhatsApp et les règles Tous ; ces règles n’agissent que sur la formulation : une réponse n’invente toujours ni prix, ni date, ni disponibilité. L’instruction Copilot de votre entreprise, si vous en avez une, continue de s’appliquer.
        </Tip>
        <ScreenshotPlaceholder caption="Writing Rules with the category pills, rules grouped by Must Follow / Preferred / Avoid, and one rule expanded with its Avoid / Better examples" />
      </section>

      {/* Documents */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Documents</h2>
        <p className="text-gray-600 mb-3">
          <strong>Documents</strong> (section Opérations) vous indique où se crée chaque type de document :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Contrats clients</strong> &mdash; Ils se créent à partir d’un itinéraire : son menu <strong>Documents</strong> contient le PDF de l’itinéraire, le contrat et la facture (voir <Link href={fr('/docs/itineraries')} className="text-primary-600 hover:underline">Itinéraires</Link>)</li>
          <li><strong>Documents fournisseurs</strong> &mdash; De cinq types : Bons d’échange hôtel, Bons d’échange transport, Bons d’échange croisière, Missions des guides et Ordres de service (repas et billets d’entrée)</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Pour créer des documents fournisseurs, ouvrez un itinéraire et cliquez sur <strong>Documents fournisseurs</strong> : ses prestations y sont déjà regroupées par fournisseur. <strong>Tous les documents fournisseurs</strong> les présente par statut (Brouillon, Envoyé, Confirmé, Terminé, Annulé) ; depuis un document, envoyez-le par <strong>E-mail</strong> ou par <strong>WhatsApp</strong>, puis cliquez sur <strong>Marquer comme confirmé</strong> quand le fournisseur confirme.
        </p>
        <ScreenshotPlaceholder caption="Documents hub with Customer Contracts and the five supplier document types" />
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/content-library" language="fr" />
    </div>
  )
}
