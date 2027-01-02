// French copy of app/(public)/docs/workflows/page.tsx. English as of: 226373985245
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/workflows', 'fr')

export default function WorkflowsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Méthodes de travail et conseils</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-6">Méthodes de travail et conseils</h1>

      {/* WhatsApp to Booking */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">D’une demande WhatsApp à une réservation confirmée</h2>
        <p className="text-gray-600 mb-4">
          Toutes les étapes pour traiter la demande d’un nouveau client, du début à la fin :
        </p>
        <ol className="list-decimal list-inside space-y-3 text-gray-700">
          <li><strong>Recevoir la demande</strong> &mdash; Le client écrit sur WhatsApp. La conversation apparaît dans l’onglet <strong>WhatsApp</strong> de la boîte de réception.</li>
          <li><strong>Établir le devis</strong> &mdash; Ouvrez la conversation et cliquez sur <strong>Établir un devis</strong> : <strong>Créer un devis</strong> s’ouvre avec les détails du voyage que vous avez confirmés. Si le client a lui-même écrit les jours, choisissez plutôt <strong>Calculer le prix depuis cette conversation</strong> dans le menu <strong>&#8942;</strong> : Autoura lit les jours dans la conversation et chiffre chacun avec vos tarifs. Pour vous mettre d’accord sur les jours avant de parler de prix, choisissez-y <strong>Le programme d’abord</strong> et envoyez un <Link href={fr('/docs/itinerary-creation')} className="text-primary-600 hover:underline">programme de voyage</Link>.</li>
          <li><strong>Vérifier et ajuster</strong> &mdash; Contrôlez les jours, les prestations, les hôtels et la marge dans la grille.</li>
          <li><strong>Enregistrer</strong> &mdash; <strong>Enregistrer comme itinéraire</strong> crée l’itinéraire et son devis B2C ; pour un partenaire, <strong>Enregistrer comme devis B2B</strong>.</li>
          <li><strong>Envoyer au client</strong> &mdash; Envoyez le devis par WhatsApp ou par e-mail, en page web, en PDF ou les deux. Sur la page, le client peut accepter, poser une question ou refuser.</li>
          <li><strong>Le client accepte</strong> &mdash; Quand il accepte sur la page du devis, le devis passe à <strong>Accepté</strong>, votre équipe est avertie et la réservation se crée toute seule. Si quelque chose l’empêche, comme un jour complet ou une prestation sans prix, l’alerte vous dit pourquoi et vous réservez vous-même. Quand le client dit oui dans la conversation, cliquez sur <strong>Le client a dit oui</strong> au-dessus des messages. Vous pouvez aussi passer le statut de l’itinéraire à <strong>Confirmé</strong>, ou ouvrir le devis dans <strong>Devis</strong> (l’onglet Devis B2C, ou Devis B2B pour les partenaires), passer son statut à <strong>Accepté</strong> et cliquer sur <strong>Convertir en réservation</strong>. Chaque devis n’est converti qu’une fois.</li>
          <li><strong>Confirmer les fournisseurs</strong> &mdash; Dans la réservation, suivez le statut de confirmation de chaque fournisseur.</li>
          <li><strong>Facturer et encaisser</strong> &mdash; Créez la facture, envoyez-la et enregistrez les paiements à mesure qu’ils arrivent.</li>
          <li><strong>Terminer le voyage</strong> &mdash; Après le voyage, marquez la réservation comme terminée ; les responsables et les administrateurs examinent son compte de résultat.</li>
        </ol>
      </section>

      {/* Quote pipeline */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Suivre les devis en cours</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Allez dans <strong>Devis</strong> (section Ventes), onglet <strong>Devis B2C</strong>, pour voir tous les devis et leur statut</li>
          <li>Relancez les clients qui n’ont pas répondu &mdash; la carte <strong>Devis en attente du client</strong> du tableau de bord mène à la même liste</li>
          <li>Quand un client dit oui dans une conversation, cliquez sur <strong>Le client a dit oui</strong> au-dessus des messages, ou ouvrez le devis, passez-le à <strong>Accepté</strong> et cliquez sur <strong>Convertir en réservation</strong></li>
        </ol>
        <Tip>
          Confirmer un itinéraire crée aussi sa réservation. Pour un même voyage, utilisez l’une ou l’autre méthode, pas les deux.
        </Tip>
      </section>

      {/* Follow up on opened proposals */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Relancer un client qui consulte sa proposition</h2>
        <p className="text-gray-600 mb-3">
          Quand vous partagez le lien d’un itinéraire, Autoura note quand le client l’ouvre. Le bloc <strong>Clients qui consultent leur proposition</strong> du tableau de bord montre qui l’a regardée : c’est le bon moment pour relancer.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Consultez le bloc <strong>Clients qui consultent leur proposition</strong> du tableau de bord</li>
          <li>Si un client a ouvert la proposition récemment, écrivez-lui ou appelez-le tant qu’il a le voyage en tête</li>
          <li>Notez l’échange dans la fiche du client</li>
        </ol>
      </section>

      {/* Concierge Leads */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Trier les demandes du concierge</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Allez dans <strong>Demandes</strong> (section Communication) pour voir toutes les personnes qui ont écrit, y compris les résumés du concierge IA</li>
          <li>Ouvrez un résumé pour lire la demande de voyage</li>
          <li>Répondez par WhatsApp ou par e-mail &mdash; chaque résumé a déjà son client dans <strong>Clients</strong>, créé à son arrivée</li>
        </ol>
        <p className="text-gray-600 mt-3">
          Pour voir toutes les demandes et qui attend encore une réponse, utilisez le <Link href={fr('/docs/sales-board')} className="text-primary-600 hover:underline">Suivi des ventes</Link>.
        </p>
      </section>

      {/* Copilot replies */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Répondre plus vite avec Copilot</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Ouvrez <strong>Copilot</strong> dans le menu latéral (Communication) pour voir les réponses rédigées par l’IA aux messages reçus</li>
          <li>Relisez chaque brouillon, modifiez-le si besoin, puis envoyez-le &mdash; rien ne part sans votre accord, sauf si un administrateur a activé la réponse automatique aux demandes d’excursions d’une journée en groupe</li>
          <li>Dans la boîte de réception, les suggestions de Copilot apparaissent aussi juste au-dessus de la zone de message, pour WhatsApp et pour l’e-mail</li>
          <li>Améliorez les prochains brouillons en ajoutant des informations dans <strong>Connaissances de Copilot</strong> (Paramètres &rsaquo; IA et contenus, administrateurs et responsables) ; les administrateurs règlent les <strong>Paramètres de Copilot</strong></li>
        </ol>
      </section>

      {/* Quick Quote */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Un devis rapide (en moins de 5 minutes)</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Dans le tableau de bord, cliquez sur <strong>Nouveau devis</strong> &mdash; un formulaire simple de nouvel itinéraire s’ouvre</li>
          <li>Saisissez le client, les dates et le nombre de voyageurs, puis créez l’itinéraire</li>
          <li>Ouvrez <strong>&#8943;</strong> &rarr; <strong>Modifier l’itinéraire</strong> pour ajouter des jours et des prestations, puis <strong>Chiffrer dans la grille</strong> pour calculer leur prix avec vos tarifs</li>
          <li>Ouvrez <strong>Documents</strong> &rarr; <strong>PDF de l’itinéraire</strong> pour le télécharger, ou <strong>Envoyer</strong> &rarr; <strong>Envoyer le devis</strong> pour l’envoyer au client</li>
        </ol>
        <Tip>
          Dans le tableau de bord, <strong>Nouveau devis</strong> ouvre le formulaire de nouvel itinéraire. La plupart des devis commencent dans <strong>Créer un devis</strong> (section Ventes) : ouvrez-y une conversation WhatsApp ou un e-mail, et chaque jour est chiffré avec vos tarifs ; ou choisissez <strong>Le programme d’abord</strong> pour vous mettre d’accord sur les jours avec le client avant de calculer le prix.
        </Tip>
      </section>

      {/* Recording Expense */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Enregistrer une dépense sur un voyage</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Ouvrez l’itinéraire</li>
          <li>Ouvrez <strong>&#8943;</strong> &rarr; <strong>Ajouter une dépense</strong></li>
          <li>Saisissez la catégorie, le montant et le fournisseur</li>
          <li>La dépense apparaît automatiquement dans le compte de résultat de l’itinéraire</li>
        </ol>
      </section>

      {/* Payment Reminder */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Relancer les paiements</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Allez dans <strong>À encaisser</strong> (section Finances ; responsables et administrateurs), c’est-à-dire l’onglet <strong>Impayées</strong> des factures, pour voir tout ce que les clients doivent encore</li>
          <li>Cliquez sur l’icône d’enveloppe <strong>Envoyer un rappel</strong> d’une facture en retard &mdash; un e-mail de rappel s’ouvre dans votre propre logiciel de messagerie, et c’est vous qui l’envoyez</li>
          <li>L’application envoie aussi des rappels par e-mail toute seule, chaque semaine à partir d’une semaine avant l’échéance : ouvrez la facture et cliquez sur <strong>Tout voir</strong> dans son <strong>Historique des rappels</strong> pour accéder à la page Rappels de paiement</li>
        </ol>
        <p className="text-gray-600 mt-3">
          La page de la facture propose elle-même <strong>Envoyer par WhatsApp</strong>, <strong>Télécharger le PDF</strong>, <strong>Marquer comme envoyée</strong> et <strong>Enregistrer un paiement</strong>.
        </p>
      </section>

      {/* B2B */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Travailler avec des partenaires B2B</h2>
        <p className="text-gray-600 mb-3">
          Pour vendre à des tour-opérateurs et à des agences :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Partenaires</strong> &mdash; dans <strong>Contacts &rarr; Partenaires</strong> : le contact, la devise et la marge par défaut de chaque partenaire. Consultez <Link href={fr('/docs/partners')} className="text-primary-600 hover:underline">Partenaires</Link>.</li>
          <li><strong>Calculateur B2B</strong> &mdash; une grille de tarifs pour un circuit, à la marge du partenaire. Consultez <Link href={fr('/docs/b2b-pricing')} className="text-primary-600 hover:underline">Prix B2B</Link>.</li>
          <li><strong>Devis B2B</strong> (un onglet de Devis) &mdash; les devis pour les partenaires, faits avec Créer un devis en mode B2B, et leurs PDF. Consultez <Link href={fr('/docs/b2b-quotes')} className="text-primary-600 hover:underline">Devis B2B</Link>.</li>
        </ul>
      </section>

      {/* Tasks */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Gérer les tâches</h2>
        <p className="text-gray-600 mb-3">
          Ouvrez <strong>Tâches</strong> (section Opérations). Les responsables et les administrateurs voient toutes les tâches ; les membres voient celles qui leur sont confiées et celles qui ne sont confiées à personne. Les relances de clients se trouvent dans l’onglet <strong>Relances</strong> de la page. Passez d’une vue à l’autre avec les trois icônes en haut de l’onglet Tâches :
        </p>
        <ul className="list-disc list-inside space-y-1 text-gray-700 mb-4">
          <li><strong>Kanban</strong> &mdash; les colonnes À faire, En cours et Fait ; déplacez une carte avec ses boutons <strong>Commencer</strong> et <strong>Terminer</strong></li>
          <li><strong>Vue en tableau</strong> &mdash; Une liste avec tri, comme dans un tableur</li>
          <li><strong>Vue en liste</strong> &mdash; Une liste simple avec des filtres</li>
        </ul>
        <DocScreenshot src="/docs/tasks-departures/tasks.webp" alt="Page Tâches, onglet Tâches : les colonnes À faire, En cours et Fait" />
      </section>

      {/* Tips */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Conseils et raccourcis</h2>
        <ul className="space-y-3">
          <li className="flex items-start gap-3 text-gray-700">
            <span className="mt-1.5 w-1.5 h-1.5 bg-primary-500 rounded-full flex-shrink-0" />
            <span><strong>Les cartes de statut servent de filtres</strong> &mdash; Dans les listes comme Factures et Réservations, cliquez sur une carte de statut en haut de la page pour filtrer</span>
          </li>
          <li className="flex items-start gap-3 text-gray-700">
            <span className="mt-1.5 w-1.5 h-1.5 bg-primary-500 rounded-full flex-shrink-0" />
            <span><strong>Le calcul automatique des prix fait gagner du temps</strong> &mdash; Tenez vos tarifs à jour et calculez vos prix dans Créer un devis (ou avec <strong>Chiffrer dans la grille</strong> depuis un itinéraire) : chaque jour est chiffré avec ces tarifs</span>
          </li>
          <li className="flex items-start gap-3 text-gray-700">
            <span className="mt-1.5 w-1.5 h-1.5 bg-primary-500 rounded-full flex-shrink-0" />
            <span><strong>Reliez tout</strong> &mdash; Reliez les dépenses aux itinéraires, les tâches aux clients et les commissions aux prestations pour avoir une vue complète</span>
          </li>
          <li className="flex items-start gap-3 text-gray-700">
            <span className="mt-1.5 w-1.5 h-1.5 bg-primary-500 rounded-full flex-shrink-0" />
            <span><strong>WhatsApp fonctionne dans les deux sens</strong> &mdash; Les clients peuvent répondre à vos messages WhatsApp, et leurs réponses apparaissent dans votre boîte de réception</span>
          </li>
          <li className="flex items-start gap-3 text-gray-700">
            <span className="mt-1.5 w-1.5 h-1.5 bg-primary-500 rounded-full flex-shrink-0" />
            <span><strong>Rechercher</strong> &mdash; Les listes ont une barre de recherche qui porte sur plusieurs champs, et <strong>&#8984;K</strong> (Ctrl&nbsp;K) ouvre de partout une page, une grille de tarifs, un paramètre ou un client par son nom</span>
          </li>
          <li className="flex items-start gap-3 text-gray-700">
            <span className="mt-1.5 w-1.5 h-1.5 bg-primary-500 rounded-full flex-shrink-0" />
            <span><strong>Dépliez les jours pour voir le détail</strong> &mdash; Dans un itinéraire, cliquez sur un jour pour le déplier et voir toutes ses prestations</span>
          </li>
          <li className="flex items-start gap-3 text-gray-700">
            <span className="mt-1.5 w-1.5 h-1.5 bg-primary-500 rounded-full flex-shrink-0" />
            <span><strong>Vérifiez les conflits</strong> &mdash; Quand vous affectez des guides ou des véhicules, l’application vous avertit des conflits de planning</span>
          </li>
        </ul>
      </section>

      {/* Need Help */}
      <section className="mb-10 bg-gray-50 rounded-xl p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-3">Besoin d’aide ?</h2>
        <p className="text-gray-600 mb-3">
          Si vous rencontrez un problème ou si vous avez une question :
        </p>
        <ul className="list-disc list-inside space-y-1 text-gray-700">
          <li>Écrivez à l’équipe d’Autoura avec le bouton flottant du <strong>chat d’assistance</strong>, présent sur toutes les pages &mdash; vous serez averti par e-mail de sa réponse</li>
          <li>Consultez cette aide pour des instructions étape par étape</li>
          <li>L’application affiche des messages d’erreur utiles quand quelque chose ne va pas</li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/workflows" language="fr" />
    </div>
  )
}
