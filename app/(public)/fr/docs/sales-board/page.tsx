// French copy of app/(public)/docs/sales-board/page.tsx. English as of: 7eee05fe0337
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/sales-board', 'fr')

export default function SalesBoardDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Suivi des ventes</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Suivi des ventes</h1>
      <p className="text-gray-600 mb-4">
        Le suivi des ventes montre toutes les demandes de voyage, du premier message à la fin du voyage. Vous voyez tout de suite qui attend une réponse, quels devis sont envoyés et pourquoi des demandes sont perdues. Ouvrez-le avec <strong>Suivi des ventes</strong> dans le menu latéral (Ventes).
      </p>
      <DocScreenshot src="/screens/sales-board.webp" alt="Le suivi des ventes : une carte pour chaque demande de voyage, dans des colonnes qui vont de Nouvelle à Terminée" />

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les colonnes</h2>
        <p className="text-gray-600 mb-3">
          Les cartes avancent toutes seules. Vous n’avez pas à les faire glisser : la colonne vient de vos messages, de vos devis et de vos réservations, et le tableau y correspond donc toujours.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Nouvelle</strong> &mdash; personne n’a encore répondu</li>
          <li><strong>En conversation</strong> &mdash; vous avez répondu, mais aucun prix n’est parti</li>
          <li><strong>Programme envoyé</strong> &mdash; vous avez envoyé un programme de voyage (les jours, sans prix) et aucun devis n’est encore parti. La carte indique quand le client a accepté le programme ou demandé des changements</li>
          <li><strong>Devis envoyé</strong> &mdash; un devis a été envoyé, ou vous avez marqué la demande <strong>Prix donné par message</strong></li>
          <li><strong>En attente d’acompte</strong> &mdash; il y a une réservation, et son acompte n’a pas été reçu</li>
          <li><strong>Confirmée</strong> &mdash; la réservation est confirmée ou entièrement payée</li>
          <li><strong>En voyage</strong> &mdash; le voyage est en cours aujourd’hui</li>
          <li><strong>Terminée</strong> &mdash; le voyage est fini. Cliquez sur <strong>Afficher les voyages terminés</strong> pour les charger</li>
        </ul>
        <p className="text-gray-600">
          Les demandes arrivent de votre site web, de WhatsApp, des e-mails et du concierge IA, et quand vous ajoutez un client. Une personne a une seule demande à la fois jusqu’à ce qu’elle réserve ; ses messages suivants la rejoignent. Les devis pour les partenaires (B2B) ne figurent pas dans le tableau.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qui attend</h2>
        <p className="text-gray-600 mb-3">
          Une carte montre depuis combien de temps le client attend votre réponse. Elle devient <strong>orange</strong> après 2 heures de travail et <strong>rouge</strong> après 8.
        </p>
        <p className="text-gray-600 mb-3">
          Après 8 heures de travail, une personne de votre équipe reçoit aussi une tâche pour répondre. Consultez <Link href={fr('/docs/chat-to-booking')} className="text-primary-600 hover:underline">Quand une demande reste silencieuse</Link>.
        </p>
        <p className="text-gray-600 mb-3">
          Un administrateur définit les jours et les horaires avec <strong>Heures de travail</strong>, en haut du tableau. D’ici là, tous les jours de 9 h à 18 h comptent, dans le fuseau horaire de votre entreprise (<strong>Paramètres &rsaquo; Entreprise et marque &rsaquo; Entreprise</strong>).
        </p>
        <p className="text-gray-600">
          Les cartes indiquent aussi <strong>A ouvert le devis</strong>, <strong>A accepté le devis</strong> ou <strong>A répondu « Pas pour moi »</strong> quand le client a utilisé la <Link href={fr('/docs/quote-trip-page')} className="text-primary-600 hover:underline">page du devis</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">À quelle demande appartient un message</h2>
        <p className="text-gray-600 mb-3">Chaque conversation appartient à une demande de voyage. La boîte de réception l’affiche au-dessus des messages : son étape, son devis, sa réservation et qui s’en occupe.</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>La demande est ouverte</strong> &mdash; les nouveaux messages y restent</li>
          <li><strong>Le voyage est réservé</strong> &mdash; les messages restent avec ce voyage jusqu’à sa fin</li>
          <li><strong>La demande a été perdue, le voyage est annulé ou terminé, ou personne n’a écrit depuis 60 jours</strong> &mdash; le message suivant ouvre une nouvelle demande. Les anciens messages restent avec l’ancienne</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Les <strong>Informations du voyage</strong> peuvent être lues dans la conversation : dates, voyageurs, villes, budget et nationalité, que vous confirmez une par une. L’équipe d’Autoura active cette lecture pour votre entreprise. Consultez <Link href={fr('/docs/chat-to-booking')} className="text-primary-600 hover:underline">De la conversation à la réservation</Link>.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Établir un devis</strong>, au-dessus des messages, ouvre Créer un devis avec le client et les informations du voyage que vous avez confirmées. <strong>Le client a dit oui</strong> marque le devis comme accepté et crée la réservation.
        </p>
        <p className="text-gray-600 mb-3">
          Si une conversation est arrivée au mauvais endroit, choisissez la bonne demande sous <strong>Déplacer vers une autre demande</strong>, au-dessus des messages. Une demande fermée se rouvre, et une nouvelle demande restée vide est retirée.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Traiter une demande</h2>
        <p className="text-gray-600 mb-3">Cliquez sur une carte pour voir ce que le client a demandé, ses derniers messages, ses devis et ce qui a déjà été fait. À partir de là :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Répondre</strong> ouvre la conversation dans la boîte de réception</li>
          <li><strong>Établir un devis pour ce circuit</strong> (ou <strong>Établir un devis</strong>) ouvre Créer un devis pour ce client</li>
          <li><strong>Attribué à</strong> désigne la personne responsable</li>
          <li><strong>Prix donné par message</strong> &mdash; vous avez donné le prix par WhatsApp, e-mail ou téléphone. Saisissez le total, et la carte passe à Devis envoyé</li>
          <li><strong>Perdue</strong> &mdash; choisissez un motif, avec une note si vous le souhaitez. Si le client écrit de nouveau, une nouvelle demande s’ouvre et celle-ci reste fermée</li>
          <li><strong>Pas une demande</strong> &mdash; dites ce que c’était : un fournisseur ou un partenaire, une personne qui cherche un emploi, du spam ou autre chose. Elle ne compte pas dans les chiffres, et reste fermée même si cette personne écrit de nouveau</li>
        </ul>
        <DocScreenshot src="/docs/sales-board/request.webp" alt="Une demande ouverte depuis le tableau, avec Répondre, Établir un devis pour ce circuit, la personne responsable et le motif de la perte" />
        <p className="text-gray-600 mb-3">
          « Pas pour moi » ne ferme pas une demande. Vous voyez le motif du client, et vous pouvez envoyer un devis modifié ou fermer la demande comme perdue. Une demande avec une réservation ne peut pas être fermée ici : annulez la réservation, et elle passe à <strong>Réservation annulée</strong>.
        </p>
        <p className="text-gray-600">
          <strong>Nouvelle demande</strong> sert quand un client demande un autre voyage par téléphone ou en personne. Une nouvelle personne s’ajoute dans <Link href={fr('/docs/clients')} className="text-primary-600 hover:underline">Clients</Link>, et sa demande s’ouvre en même temps.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Garder un tableau propre</h2>
        <p className="text-gray-600 mb-3">Vous n’avez pas besoin d’ouvrir une carte pour la traiter. Cliquez sur <strong>&#8943;</strong> sur la carte :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Attribuer</strong> désigne la personne responsable</li>
          <li><strong>Pas une demande</strong> et <strong>Perdue</strong> la ferment</li>
          <li><strong>Bloquer</strong> &mdash; (responsables et administrateurs) bloque le numéro WhatsApp, dont les nouveaux messages n’arrivent plus dans Autoura, et ferme la carte comme spam</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Pour faire la même chose avec plusieurs cartes, cochez leurs cases ou cliquez sur <strong>Tout sélectionner</strong> au-dessus d’une colonne. Les boutons apparaissent en bas de la page. Seules les cartes affichées sont modifiées : vous pouvez donc filtrer ou rechercher d’abord.
        </p>
        <p className="text-gray-600 mb-3">
          Après une fermeture ou un blocage, <strong>Annuler</strong> reste à l’écran pendant une minute. Plus tard, ouvrez la carte dans <strong>Fermées</strong> et cliquez sur <strong>Rouvrir</strong>. Rien n’est supprimé : la conversation reste dans la boîte de réception, et la personne reste dans Clients.
        </p>
        <p className="text-gray-600">
          Le champ de recherche trouve une demande par nom, téléphone, e-mail ou voyage.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Sans nouvelles et fermées</h2>
        <p className="text-gray-600 mb-3">
          <strong>Sans nouvelles</strong> liste les demandes où rien ne s’est passé depuis 21 jours. Rien ne se ferme tout seul. Cochez-en plusieurs, cliquez sur <strong>Perdue</strong> et choisissez le motif, ou cliquez sur <strong>Pas une demande</strong>.
        </p>
        <p className="text-gray-600 mb-3">
          Les personnes <strong>en attente de notre réponse</strong> ont leur propre liste. Répondez-leur, ou fermez leur demande avec le vrai motif.
        </p>
        <DocScreenshot src="/docs/sales-board/gone-quiet.webp" alt="Sans nouvelles : des demandes sans activité depuis 21 jours, dont plusieurs cochées pour être fermées ensemble" />
        <p className="text-gray-600">
          <strong>Fermées</strong> contient les demandes perdues, celles qui n’en étaient pas et les réservations annulées. Ouvrez une carte perdue ou classée « Pas une demande » et cliquez sur <strong>Rouvrir</strong> pour la remettre dans le tableau.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce que vous en apprenez</h2>
        <p className="text-gray-600 mb-3">Dans <strong>Rapports &rsaquo; Statistiques</strong> :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>De la demande à la réservation</strong> &mdash; combien de demandes ont reçu une réponse, puis un prix, ont été réservées et ont payé l’acompte</li>
          <li><strong>Pourquoi elles ont été perdues</strong> &mdash; chaque motif, et combien avaient déjà reçu un prix</li>
          <li><strong>Quand les clients ne répondent plus</strong> &mdash; parmi les clients restés 3 jours sans répondre, combien ont répondu ou réservé quand vous leur avez réécrit, et quand personne ne l’a fait. Un <Link href={fr('/docs/ai-agents')} className="text-primary-600 hover:underline">agent IA</Link> peut se charger des relances</li>
          <li><strong>Rapidité de réponse</strong> &mdash; en combien de temps les nouvelles demandes reçoivent une réponse, par source</li>
        </ul>
        <Tip>
          Le tableau ne connaît que ce qui se passe dans Autoura. Si vous avez donné un prix ailleurs, marquez la demande <strong>Prix donné par message</strong> : cela prend quelques secondes et garde des chiffres justes.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qui peut faire quoi</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Toute l’équipe voit toutes les cartes et peut les traiter. Les personnes en lecture seule n’ont pas accès au tableau</li>
          <li>Les responsables et les administrateurs voient aussi la valeur totale de chaque colonne</li>
          <li>Les administrateurs définissent les heures de travail, et la liste des motifs dans <strong>Paramètres &rsaquo; Création de voyages &rsaquo; Vocabulaire</strong></li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/sales-board" language="fr" />
    </div>
  )
}
