// French copy of app/(public)/docs/tasks-departures/page.tsx. English as of: 99cff04fb170
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/tasks-departures', 'fr')

export default function TasksDeparturesPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Tâches, départs et capacité</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Tâches, départs et capacité</h1>
      <p className="text-gray-600 mb-8">
        Deux liens de la section <strong>Opérations</strong> du menu latéral : <strong>Tâches</strong>, pour tous ceux qui travaillent dans l’application, et <strong>Départs</strong>, pour les responsables et les administrateurs. Départs a deux vues : la <strong>Liste</strong> des départs de circuits et le calendrier <strong>Capacité</strong> (administrateurs uniquement).
      </p>

      {/* Tasks */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Tâches</h2>
        <p className="text-gray-600 mb-3">
          <strong>Tâches</strong> ouvre une page à deux onglets : <strong>Tâches</strong>, le tableau des choses à faire de l’équipe, et <strong>Relances</strong>, les rappels programmés pour les clients (voir <Link href={fr('/docs/followups-reminders')} className="text-primary-600 hover:underline">Relances et rappels</Link>). Chaque onglet a sa propre adresse, et les anciens liens vers la page Relances ouvrent l’onglet Relances.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Qui voit quelles tâches</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Les responsables et les administrateurs</strong> voient toutes les tâches et toutes les relances, et peuvent les réattribuer</li>
          <li><strong>Les membres</strong> (le personnel) voient aussi l’onglet Tâches, mais seulement les tâches qui leur sont attribuées, celles que personne n’a encore et celles d’un poste qu’ils occupent. Dans l’onglet Relances, ils voient les relances qui leur sont attribuées, celles qu’ils ont créées et celles qui ne sont attribuées à personne.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          L’onglet s’ouvre sur <strong>Mes tâches</strong> : les tâches qui vous sont attribuées et toutes celles que personne n’a encore (ni une personne ni un agent IA), pour que rien n’échappe au regard. <strong>Toutes les tâches</strong>, juste à côté, montre tout ce que vous pouvez voir ; les cartes comptent les tâches du choix en cours. Si votre compte n’a pas de fiche dans l’Annuaire du personnel, l’onglet s’ouvre sur Toutes les tâches.
        </p>
        <p className="text-gray-600 mb-3">
          Si votre entreprise utilise des postes (<strong>Paramètres &rsaquo; Postes</strong>), chaque tâche indique le sien. Une tâche dont s’occupe un agent IA porte le badge violet de l’agent, et ce que l’agent a produit (un devis, une réservation, une proposition en attente dans Approbations) y figure sous forme de liens. Une tâche terminée par un agent le signale. Si Autoura fait travailler l’agent, <strong>Lancer maintenant</strong>, sur la tâche, le démarre aussitôt et montre comment l’exécution s’est terminée ; une tâche que l’agent a rendue affiche <strong>A besoin d’une personne</strong>. Voir <Link href={fr('/docs/ai-agents')} className="text-primary-600 hover:underline">Agents IA</Link>.
        </p>
        <p className="text-gray-600 mb-3">
          L’onglet Tâches est le tableau des choses à faire. Il a trois vues, par les icônes en haut à droite : <strong>Kanban</strong> (la vue par défaut, avec les colonnes À faire, En cours et Fait), <strong>Tableau</strong> et <strong>Liste</strong>.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Cartes</strong> &mdash; Total, À faire, En cours, Fait, En retard, À échéance aujourd’hui, Priorité haute (haute et urgente) et Archivées, pour l’ensemble des tâches</li>
          <li><strong>Rechercher une tâche&hellip;</strong>, les filtres rapides <strong>En retard</strong>, <strong>À échéance aujourd’hui</strong> et <strong>Cette semaine</strong> (les sept prochains jours), et <strong>Filtres</strong> pour le statut, la priorité, la personne chargée de la tâche et l’échéance</li>
          <li><strong>Tableau</strong> trie par titre, statut, priorité, échéance ou personne chargée de la tâche ; Tableau et Liste affichent de 10 à 100 tâches par page</li>
          <li>Les tâches en retard sont teintées de rouge ; une tâche à échéance aujourd’hui a sa date en orange</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Ajouter une tâche</h3>
        <p className="text-gray-600 mb-3">
          <strong>+ Ajouter une tâche</strong> demande un <strong>Titre</strong>, une <strong>Description</strong>, une <strong>Échéance</strong>, une <strong>Priorité</strong> (Basse, Moyenne, Haute, Urgente), <strong>Attribuer à</strong>, <strong>Associer à</strong> (un client ou un itinéraire à choisir dans une liste ; une facture ou une dépense par son identifiant) et des <strong>Notes</strong>. Une nouvelle tâche commence dans À faire. La personne à qui elle est attribuée est avertie dans l’application et par e-mail, avec l’échéance, et une nouvelle personne l’est à son tour si la tâche est réattribuée.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Faire avancer les tâches</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Commencer</strong>, <strong>Terminer</strong> et <strong>Rouvrir</strong> sur une carte ; <strong>Marquer comme faite</strong> dans le tableau ; dans Liste, cliquez sur l’icône de statut</li>
          <li><strong>Archiver</strong> range n’importe quelle tâche ; <strong>Archiver les terminées</strong> archive d’un coup toutes celles qui sont faites. <strong>Afficher les archives</strong> les montre, et <strong>Désarchiver</strong> en fait revenir une.</li>
          <li><strong>Supprimer</strong> efface définitivement une tâche, après confirmation</li>
          <li>La personne qui reprend un poste est avertie une seule fois des tâches ouvertes qui vont avec</li>
          <li>La personne chargée de la tâche reçoit un rappel la veille de l’échéance, puis de nouveau tant que la tâche est en retard (tous les trois jours), selon vos paramètres de notification</li>
          <li>Quand une tâche créée par quelqu’un d’autre est terminée, cette personne est avertie (son réglage <strong>Tâche terminée</strong> décide comment)</li>
        </ul>
        <DocScreenshot src="/docs/tasks-departures/tasks.webp" alt="Page Tâches en vue Kanban, avec les cartes de chiffres en haut, la barre de filtres et les colonnes À faire, En cours et Fait" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Les tâches d’opérations créées à partir d’un voyage</h3>
        <p className="text-gray-600 mb-3">
          Dans un itinéraire, la carte <strong>Tâches</strong> (<strong>Générer les tâches</strong> / <strong>Mettre à jour les tâches</strong>) ou <strong>&#8943; &rarr; Générer les tâches</strong> transforme les prestations du voyage en une tâche par type (Hébergement, Vols, Transport, Guides, Services d’aéroport, Services hôteliers, Repas, Billets d’entrée, Autres prestations), chacune pour le service interne qui s’en occupe :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Chacune a son échéance un nombre fixe de jours avant le voyage (deux semaines pour les hôtels et les vols, une semaine pour le transport et les guides, moins pour le reste) et va à la personne que vous choisissez pour chaque service interne. Si un service interne a un poste qui reçoit ses tâches générées, la fenêtre affiche ce poste et lui laisse le choix : son titulaire, une personne ou un agent IA, reçoit les tâches, sauf si vous choisissez quelqu’un d’autre.</li>
          <li>La tâche contient une <strong>Liste de contrôle</strong> : jour, date, ville, prestation et fournisseur de chaque ligne, avec une case à cocher et le numéro de confirmation du fournisseur. Son statut suit les cases cochées.</li>
          <li><strong>Mettre à jour les tâches</strong> après une modification du voyage : les nouvelles lignes sont ajoutées, les cases cochées et les numéros de confirmation sont conservés, et une ligne qui a quitté le voyage porte la mention <em>« Ne figure plus dans l’itinéraire : annulez cette réservation »</em> jusqu’à ce que vous la marquiez <strong>Annulée</strong></li>
          <li>Les types sans service interne défini sont ignorés, et l’application vous le dit</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Demander des tarifs aux fournisseurs</h3>
        <p className="text-gray-600 mb-3">
          Les tâches <strong>Hébergement</strong>, <strong>Transport</strong> et <strong>Guides</strong> ont un bouton <strong>Demander des tarifs</strong>,
          pour demander par e-mail ou WhatsApp à leurs hôtels, croisières, transporteurs et guides leur prix et leurs disponibilités avant que le voyage ne soit
          réservé. Voir{' '}
          <Link href={fr('/docs/supplier-rates')} className="text-primary-600 hover:underline">Demander des tarifs aux fournisseurs</Link>.
        </p>
      </section>

      {/* Departures */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Départs : Liste</h2>
        <p className="text-gray-600 mb-3">
          Les départs de groupe programmés : un circuit à une date, que des voyageurs rejoignent. Ouvrez <strong>Départs</strong> dans le menu latéral ; la vue <strong>Liste</strong> s’affiche (le sélecteur <strong>Liste</strong> / <strong>Capacité</strong>, en haut, permet d’en changer). La liste s’ouvre sur <strong>À venir</strong> ; le filtre propose aussi Tous, Ouvert, Dernières places, Complet, Garanti et Annulé, et <strong>Rechercher un circuit&hellip;</strong> retrouve un circuit par son nom ou son code. Chaque ligne indique le circuit, sa date et sa durée, <strong>les places réservées sur le maximum (et les places restantes)</strong> avec une barre (jaune à partir de 80 %, rouge quand le départ est complet), le prix par personne et le statut.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Statut</strong> &mdash; modifiez-le depuis la ligne. Au fil des réservations, il passe de lui-même à <strong>Dernières places</strong> à 80 % et à <strong>Complet</strong> à 100 %, et à <strong>Garanti</strong> quand un départ garanti atteint son minimum.</li>
          <li><strong>Dupliquer</strong> &mdash; le même circuit à une autre date</li>
          <li><strong>Supprimer</strong> &mdash; seulement si le départ n’a aucune réservation en attente ou confirmée</li>
        </ul>
        <DocScreenshot src="/docs/tasks-departures/departures.webp" alt="Liste des départs, avec sur chaque ligne le badge de statut, les places réservées sur le maximum et celles qui restent, la barre de remplissage et le prix par personne" />
        <p className="text-gray-600 mt-3">
          <strong>Nouveau départ</strong> demande le <strong>Modèle de circuit</strong> (ou, sans modèle, un <strong>Nom du circuit</strong> et une <strong>Durée</strong>), la <strong>Date de début</strong>, <strong>Voyageurs max.</strong> et <strong>Voyageurs min.</strong>, le <strong>Prix par personne</strong> et le <strong>Statut</strong> : <em>Brouillon (non visible)</em> ou <em>Ouvert (accepte les réservations)</em>. Un seul départ par circuit et par date.
        </p>
        <DocScreenshot src="/docs/tasks-departures/new-departure-modal.webp" alt="Fenêtre Nouveau départ, avec les champs modèle, nom, date de début, durée, nombre maximal et minimal de voyageurs, prix par personne et statut" />
        <Tip>
          L’IA de WhatsApp propose des circuits en groupe à partir de vos départs au statut Ouvert, Dernières places ou Garanti, qui ont assez de places pour le groupe et commencent après la date limite de réservation.
        </Tip>
      </section>

      {/* Capacity */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Départs : Capacité</h2>
        <p className="text-gray-600 mb-3">
          La vue <strong>Capacité</strong> de Départs (administrateurs uniquement ; anciennement Calendrier de capacité) est un calendrier mensuel de ce que vous pouvez prendre en charge chaque jour, que lit l’IA de WhatsApp. Les anciens liens vers le Calendrier de capacité l’ouvrent. Elle a elle-même deux vues : <strong>Capacité générale</strong> et <strong>Départs des circuits</strong>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Capacité générale</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Cliquez sur une date (aujourd’hui ou plus tard). <strong>Statut rapide</strong> la définit comme <strong>Disponible</strong>, <strong>Limité</strong>, <strong>Chargé</strong> ou <strong>Fermé</strong>.</li>
          <li><strong>Modifier la capacité</strong> fixe ses <strong>Groupes max.</strong>, les groupes <strong>Réservés hors d’Autoura</strong> (vos réservations dans l’application se comptent toutes seules : chaque réservation active compte pour chaque jour, du début à la fin), un <strong>Motif</strong> pour un jour fermé et des <strong>Notes</strong></li>
          <li><strong>Paramètres par défaut</strong> &mdash; la limite des jours qui n’ont pas de réglage propre ; <strong>Enregistrer</strong> la conserve. Un champ vide signifie aucune limite.</li>
          <li>Une réservation qui dépasserait la limite d’un jour, ou qui tomberait sur un jour Fermé, est refusée avec les jours en cause, qu’elle vienne d’un devis ou de la confirmation d’un itinéraire (l’itinéraire est tout de même confirmé). Un responsable ou un administrateur peut <strong>Réserver quand même</strong>.</li>
          <li>Les dates modifiées sont signalées ; <strong>Enregistrer N modifications</strong> les enregistre toutes. Si vous quittez la page avant, elles sont perdues.</li>
        </ul>
        <DocScreenshot src="/docs/tasks-departures/capacity.webp" alt="Départs, vue Capacité : un mois avec le statut de chaque date (disponible, limité, chargé ou fermé) et la limite par défaut par jour" />
        <Tip>
          <strong>Ce qu’en fait l’IA de WhatsApp :</strong> pour une date <strong>Fermé</strong>, elle dit au client que vous ne travaillez pas ce jour-là, avec votre motif ; quand une date est pleine (la limite de groupes est atteinte), elle répond que ces dates sont chargées et en propose d’autres ; sinon, elle confirme que les dates conviennent. Pour un voyage qui commence dans moins de trois jours, elle ne consulte pas le calendrier et répond que le délai est court.
        </Tip>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Départs des circuits</h3>
        <p className="text-gray-600">
          Choisissez un circuit ou un itinéraire dans le menu déroulant <strong>Tous les départs</strong>. Pour un circuit, le calendrier montre ses départs du mois, avec les jours que couvre chacun ; cliquez sur une date pour voir <strong>Départs du &hellip;</strong>, avec les places réservées et restantes. Pour un itinéraire, il marque le début du voyage et chacun de ses jours.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/tasks-departures" language="fr" />
    </div>
  )
}
