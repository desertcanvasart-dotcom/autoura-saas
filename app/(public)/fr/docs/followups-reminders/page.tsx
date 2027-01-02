// French copy of app/(public)/docs/followups-reminders/page.tsx. English as of: 78bb825ec90c
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/followups-reminders', 'fr')

export default function FollowupsRemindersPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Relances et rappels</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Relances et rappels</h1>
      <p className="text-gray-600 mb-8">
        Deux outils distincts vous aident à ne rien oublier : les <strong>Relances</strong> sont ce que vous vous êtes engagé à faire pour un client (un appel, un devis, une demande d’avis), et les <strong>Rappels de paiement</strong> sont les e-mails envoyés pour les factures impayées. Quand un client attend trop longtemps une réponse, ou ne répond plus avant de réserver, une tâche est créée toute seule pour votre équipe (<Link href={fr('/docs/chat-to-booking')} className="text-primary-600 hover:underline">comment ça marche</Link>). Un <Link href={fr('/docs/ai-agents')} className="text-primary-600 hover:underline">agent IA</Link> peut préparer ces messages, que vous approuvez.
      </p>

      {/* Creating */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Planifier une relance</h2>
        <p className="text-gray-600 mb-3">
          Une relance appartient à un client. Ouvrez le client et cliquez sur <strong>Ajouter une relance</strong>, dans <strong>Actions rapides</strong> de l’onglet Vue d’ensemble ou dans l’onglet <strong>Relances</strong>. Dans <strong>Ajouter une relance</strong> :
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Type de relance</strong> &mdash; Appel téléphonique, E-mail, Message WhatsApp, Rendez-vous, Envoi d’un devis, Confirmation de réservation, Rappel de paiement, Demande d’avis ou Autre. Il devient le titre de la relance, avec le nom du client.</li>
          <li><strong>Échéance</strong> &mdash; un jour, aujourd’hui ou plus tard</li>
          <li><strong>Priorité</strong> &mdash; Basse, Moyenne ou Haute</li>
          <li><strong>Attribuée à</strong> &mdash; la personne de l’équipe qui doit s’en charger (laissez-la non attribuée pour que n’importe qui puisse la prendre)</li>
          <li><strong>Notes (facultatif)</strong> &mdash; des détails ou le contexte</li>
          <li>Cliquez sur <strong>Planifier la relance</strong></li>
        </ol>
        <p className="text-gray-600">
          L’onglet <strong>Relances</strong> du client les affiche toutes, y compris celles déjà faites. Le crayon d’une relance en attente ouvre <strong>Modifier la relance</strong> (<strong>Enregistrer la relance</strong> ou <strong>Supprimer</strong>), et <strong>Marquer comme faite</strong> la clôt. Un client qui a des relances en retard affiche une alerte rouge en haut de sa fiche, et les relances figurent dans la chronologie du client.
        </p>
      </section>

      {/* Dashboard */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">L’onglet Relances</h2>
        <p className="text-gray-600 mb-3">
          Ouvrez <strong>Tâches</strong> dans le menu latéral (Opérations) et choisissez l’onglet <strong>Relances</strong> : c’est le <strong>Tableau de bord des relances</strong>, avec tout ce qui est encore en attente. Les responsables et les administrateurs voient toutes les relances et peuvent les confier à quelqu’un d’autre ; les membres voient celles qui leur sont attribuées, celles qu’ils ont créées et celles qui ne sont attribuées à personne. Il s’ouvre sur celles du jour :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Pour aujourd’hui</strong>, <strong>Cette semaine</strong> (les sept prochains jours), <strong>En retard</strong> et <strong>Toutes celles en attente</strong> &mdash; cliquez sur l’un de ces choix pour l’afficher</li>
          <li><strong>Filtres</strong> par priorité et par type (Appel téléphonique, E-mail, WhatsApp, Rendez-vous, Envoi d’un devis)</li>
          <li><strong>Chaque relance</strong> &mdash; le client (cliquez pour l’ouvrir), la priorité, le type, l’échéance (avec la mention Aujourd’hui ou En retard), la personne à qui elle est attribuée, les notes, ainsi que le téléphone et l’e-mail du client pour l’appeler ou lui écrire</li>
          <li><strong>Terminer</strong>, <strong>Reporter d’un jour</strong> ou <strong>Reporter d’une semaine</strong> (à partir d’aujourd’hui), et <strong>Supprimer</strong></li>
        </ul>
        <p className="text-gray-600">
          Les nouvelles relances se créent depuis le client, pas ici. Une relance est en retard dès que son jour est passé ; il n’y a aucun statut à changer. S’il n’y a rien à afficher : <em>« Tout est à jour ! »</em>
        </p>
        <DocScreenshot src="/docs/followups-reminders/followups.webp" alt="Page Tâches, onglet Relances : le tableau de bord des relances avec les cartes Pour aujourd’hui, Cette semaine, En retard et Toutes celles en attente, et la liste des relances en attente" />
      </section>

      {/* Payment Reminders */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Rappels de paiement</h2>
        <p className="text-gray-600 mb-3">
          Les rappels de paiement écrivent aux clients au sujet de leurs factures impayées. La page n’est pas dans le menu latéral : ouvrez une facture et cliquez sur <strong>Tout voir</strong> dans son encadré <strong>Historique des rappels</strong>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Quelles factures, et quand</h3>
        <p className="text-gray-600 mb-3">
          Une facture reçoit des rappels tant qu’elle est Envoyée, Consultée, Payée en partie ou En retard, qu’elle a une échéance et un solde, et que le client a un e-mail. Une fois par jour :
        </p>
        <ul className="list-disc list-inside space-y-1 text-gray-700 mb-3">
          <li>Le <strong>premier rappel</strong> part 7 jours avant l’échéance, ou tout de suite si l’échéance est plus proche ou déjà passée</li>
          <li>Puis <strong>un rappel tous les 7 jours</strong>, jusqu’à ce que la facture soit payée, en pause, ou n’attende plus de paiement. Un rappel dont l’envoi échoue est tenté de nouveau le lendemain.</li>
          <li>Le texte de l’e-mail dépend de la situation de la facture : à venir, à échéance, en retard et, si le retard est important, urgent</li>
        </ul>
        <p className="text-gray-600 mb-4">
          Les rappels sont des e-mails envoyés depuis l’adresse de votre entreprise ; les réponses arrivent à votre e-mail de contact. Les jours suivent le fuseau horaire de votre entreprise (<strong>Paramètres &rsaquo; Entreprise et marque &rsaquo; Entreprise</strong>).
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">L’onglet En attente</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>En attente</strong>, <strong>En retard</strong>, <strong>Échéance proche</strong> (dans les 7 jours), <strong>En pause</strong> et <strong>Sélection</strong></li>
          <li>Chaque facture : le client, le solde, l’échéance, le type du prochain rappel, le nombre de rappels envoyés, et <strong>Actif</strong> ou <strong>En pause</strong></li>
          <li><strong>Envoyer un rappel</strong> vous montre l’e-mail, puis l’envoie quand vous cliquez sur <strong>Envoyer</strong> ; le prochain rappel automatique part alors une semaine plus tard</li>
          <li><strong>Suspendre les rappels</strong> / <strong>Reprendre les rappels</strong> les arrête et les relance pour cette facture ; une facture en pause est exclue des envois groupés</li>
          <li><strong>Sélectionner tous les actifs</strong>, puis <strong>Envoyer la sélection</strong>, ou bien <strong>Envoyer tous les actifs</strong>, montre d’abord tous les e-mails : choisissez un client pour lire le sien. Le résultat indique combien de rappels ont été envoyés et combien ont échoué</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mb-3">L’onglet Historique</h3>
        <p className="text-gray-600 mb-3">
          Tous les rappels envoyés ou tentés : date et heure, facture, destinataire, type, <strong>Envoyé</strong> ou <strong>Échec</strong> (avec la raison), et objet. Affichez <strong>Tous les rappels</strong>, <strong>Envoyés uniquement</strong> ou <strong>Échecs uniquement</strong> ; <strong>Afficher plus</strong> montre les plus anciens. Les rappels d’une facture figurent aussi dans son encadré <strong>Historique des rappels</strong>.
        </p>
        <Tip>
          <strong>Envoyer un rappel</strong>, dans l’onglet <strong>Impayées</strong> de Factures, ouvre un brouillon d’e-mail dans votre propre logiciel de messagerie ; l’application ne l’envoie pas et ne l’enregistre pas. Les rappels de paiement ne concernent que les factures : pour tout le reste, planifiez une relance pour le client.
        </Tip>
        <DocScreenshot src="/docs/followups-reminders/reminders.webp" alt="Page Rappels de paiement avec les onglets En attente et Historique, les chiffres clés et la sélection pour l’envoi groupé" />
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/followups-reminders" language="fr" />
    </div>
  )
}
