// French copy of app/(public)/docs/bookings/page.tsx. English as of: 0a354612a4d3
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/bookings', 'fr')

export default function BookingsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Réservations</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Réservations</h1>
      <p className="text-gray-600 mb-8">
        Une réservation est un voyage vendu : ses voyageurs, ses paiements, ses fournisseurs et ses extras sont réunis au même endroit. Un voyage a une seule réservation.
      </p>

      {/* Creating */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Créer une réservation</h2>
        <p className="text-gray-600 mb-3">Une réservation se crée de l’une de ces façons :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Automatiquement</strong> &mdash; quand un client accepte un devis sur sa page. Son statut est <strong>En attente de l’acompte</strong>, ou <strong>Confirmée</strong> si vous ne demandez pas d’acompte. Si elle ne peut pas être créée, vous recevez une alerte avec la raison, et le client lit que vous êtes en train de confirmer sa réservation. Vérifiez que les hôtels et les guides sont disponibles, puis envoyez les demandes aux fournisseurs. Nous pouvons désactiver cette fonction pour votre entreprise.</li>
          <li><strong>Depuis une conversation</strong> &mdash; quand le client dit oui dans un message, cliquez sur <strong>Le client a dit oui</strong> au-dessus des messages. Le devis est marqué comme accepté et la réservation est créée. Si plusieurs devis sont ouverts, vous choisissez lequel.</li>
          <li><strong>Depuis un devis accepté</strong> &mdash; ouvrez le devis B2C ou B2B, mettez son statut sur <strong>Accepté</strong>, puis cliquez sur <strong>Convertir en réservation</strong> et confirmez avec <strong>Créer la réservation</strong>. Le bouton reste désactivé tant que le devis n’est pas accepté.</li>
          <li><strong>Depuis un itinéraire</strong> &mdash; confirmer un itinéraire crée sa réservation. Sur la page de l’itinéraire, <strong>Convertir en réservation</strong> le confirme ; <strong>Créer la réservation</strong> réserve un itinéraire déjà confirmé ; une fois la réservation créée, <strong>Aller à la réservation BK-&hellip;</strong> l’ouvre. Ces réservations portent la mention <strong>Directe</strong>.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Une nouvelle réservation commence avec le statut <strong>En attente de l’acompte</strong>, et l’acompte est fixé par la règle de votre entreprise. Un voyage dont le premier jour est passé n’est pas réservé : corrigez d’abord ses dates. Une conversion est refusée, avec la raison, quand le devis contient des prestations sans prix, n’a pas de prix ou pas de nombre de voyageurs, quand son itinéraire n’a pas de dates ou quand le voyage est déjà réservé.
        </p>
        <Tip>
          Un devis ne se convertit qu’une fois : ensuite, le bouton devient <strong>Voir la réservation BK-&hellip;</strong> et l’ouvre. Si un devis contient des prestations sans prix, l’application vous pose d’abord la question, et le réserve en l’état si vous choisissez <strong>Réserver tel quel</strong>.
        </Tip>
      </section>

      {/* List */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La liste des réservations</h2>
        <p className="text-gray-600 mb-3">
          Ouvrez <strong>Réservations</strong> dans le menu latéral (section Ventes) :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Toutes les réservations</strong>, <strong>B2C (clients directs)</strong> ou <strong>B2B (partenaires)</strong>, en haut à droite. Les réservations créées depuis un itinéraire apparaissent sous Toutes les réservations.</li>
          <li><strong>Statuts</strong>, chacun avec son nombre : cliquez sur l’un d’eux pour ne voir que ces réservations</li>
          <li><strong>Rechercher</strong> par numéro de réservation, nom du client ou voyage</li>
          <li><strong>Tableau</strong>, <strong>Cartes</strong> ou <strong>Compact</strong> : trois façons d’afficher la liste. Votre choix est gardé dans ce navigateur</li>
        </ul>
        <DocScreenshot src="/docs/bookings/bookings-list.webp" alt="La liste des réservations en tableau, avec les boutons de statut, la recherche et le choix de l’affichage" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Statuts</h3>
        <p className="text-gray-600 mb-3">Trois d’entre eux suivent automatiquement les paiements :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>En attente de l’acompte</strong> &mdash; le montant payé est inférieur à l’acompte. Quand une partie est arrivée, la réservation affiche <strong>Acompte payé en partie</strong> et ce qui manque. Si vous avez accepté un acompte plus petit, un propriétaire, un administrateur ou un responsable clique sur <strong>Accepter comme acompte</strong> dans la réservation : elle est confirmée et le reste s’ajoute au solde</li>
          <li><strong>Confirmée</strong> &mdash; l’acompte est payé (ou un paiement quelconque, s’il n’y a pas d’acompte). Un remboursement sur une réservation entièrement payée la ramène à ce statut.</li>
          <li><strong>Payée intégralement</strong> &mdash; tout est payé</li>
        </ul>
        <p className="text-gray-600 mt-3 mb-3">
          Les responsables et les administrateurs choisissent les trois autres dans le menu de statut, en haut de la réservation :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>En cours</strong> et <strong>Terminée</strong> &mdash; l’application vérifie d’abord que tous les fournisseurs sont confirmés ; <strong>Continuer quand même</strong> passe à la suite et note combien l’étaient</li>
          <li><strong>Annulée</strong> &mdash; après votre confirmation avec <strong>Annuler la réservation</strong>. Une réservation annulée et sans paiement peut ensuite être effacée avec <strong>Supprimer la réservation</strong> (responsables et administrateurs), ce qui vous ramène à son itinéraire. Un itinéraire ne peut pas être supprimé tant qu’une réservation y est liée.</li>
          <li><strong>Active (suit les paiements)</strong> &mdash; rouvre la réservation et laisse de nouveau les paiements fixer le statut</li>
        </ul>
      </section>

      {/* Detail */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La page de la réservation</h2>
        <p className="text-gray-600 mb-3">Une réservation a six onglets.</p>

        <h3 className="text-lg font-medium text-gray-900 mt-4 mb-3">Vue d’ensemble</h3>
        <p className="text-gray-600">
          <strong>Informations sur la réservation</strong> (client, voyage, dates, type de devis) et <strong>Récapitulatif des paiements</strong> : total, montant payé, solde à régler et une barre avec la part payée. Choisissez qui, dans l’équipe, s’occupe de la réservation, et vendez des ajouts et des surclassements dans <strong>Extras et surclassements</strong> (voir <Link href={fr('/docs/extras')} className="text-primary-600 hover:underline">Extras et surclassements</Link>).
        </p>
        <p className="text-gray-600 mt-3 mb-3">
          <strong>Vérification du voyage</strong>, en haut, liste ce qui reste à faire avant le voyage : paiements, voyageurs, vols et
          fournisseurs. Chaque ligne est marquée <strong>À faire</strong> ou <strong>Retard</strong>, avec <strong>Ouvrir</strong> pour la régler et <strong>Pas nécessaire</strong> pour
          la mettre de côté. <strong>Vols</strong> contient l’arrivée et le départ du groupe, que le voyageur peut aussi remplir. Voir{' '}
          <Link href={fr('/docs/trip-check')} className="text-primary-600 hover:underline">Vérification du voyage</Link> pour toutes les règles et l’alerte du matin.
        </p>
        <ScreenshotPlaceholder caption="Booking Overview: Booking Information, the Payment Summary bar, and Extras and upgrades" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Fournisseurs</h3>
        <p className="text-gray-600">
          Toutes les prestations du voyage qui ont besoin d’un fournisseur, par date : <strong>Synchroniser avec l’itinéraire</strong> remplit la liste. Pour chacune, suivez le statut (À organiser, Demandé, Accepté, Attribué, Fait, Refusé, Sans réponse, Pas nécessaire) et le numéro de confirmation. Quand un fournisseur accepte, son coût devient une dépense en attente. Chaque coût s’affiche avec sa devise : celle du fournisseur (EGP pour un guide, USD pour une croisière sur le Nil) si la ligne de l’itinéraire a été chiffrée dans cette devise, sinon celle du voyage. La dépense est enregistrée dans cette même devise, celle dans laquelle le fournisseur est payé.
        </p>
        <p className="text-gray-600 mt-3">
          Pour demander à un fournisseur de confirmer grâce à un lien, et pour voir qui n’a pas répondu, voir <Link href={fr('/docs/supplier-answers')} className="text-primary-600 hover:underline">Réponses des fournisseurs</Link>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Voyageurs</h3>
        <p className="text-gray-600 mb-3">
          Les voyageurs de la réservation. <strong>Ajouter un voyageur</strong> demande le prénom et le nom, le numéro de passeport, le type (Adulte, Enfant ou Bébé) et s’il s’agit du <strong>Voyageur principal</strong>. Le reste (date de naissance, nationalité, informations du passeport), les voyageurs le remplissent eux-mêmes dans le portail.
        </p>
        <p className="text-gray-600">
          <strong>Lien du portail</strong> crée le lien du portail du voyageur pour cette réservation (ou reprend celui qui existe) et le copie, pour que vous l’envoyiez au voyageur principal.
        </p>
        <ScreenshotPlaceholder caption="Passengers tab with the passenger list, Add Passenger and Portal link" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Chambres et listes des chambres</h3>
        <p className="text-gray-600 mb-3">
          Sous les voyageurs, <strong>Chambres</strong> indique qui partage sa chambre avec qui, pour tout le voyage.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Proposer une répartition</strong> prépare un premier plan : les couples qui portent le même nom ensemble, les autres par deux, une chambre individuelle si le nombre est impair, et les enfants avec un parent. Modifiez la chambre ou le type de votre choix (double, lits jumeaux, individuelle, triple, familiale), puis cliquez sur <strong>Enregistrer les chambres</strong>. Les voyageurs ajoutés plus tard apparaissent sous <strong>Pas encore de chambre</strong>.</li>
          <li><strong>Listes des chambres</strong> (ici et dans l’onglet Fournisseurs) contient une liste pour chaque hôtel et chaque croisière sur le Nil, avec ses dates d’arrivée et de départ, les chambres, les voyageurs et leurs demandes (repas, mobilité, tout ce qui a été demandé). Les informations médicales n’y figurent jamais.</li>
          <li>Les numéros de passeport, la nationalité et les dates de naissance n’y figurent que si vous cochez <strong>Inclure les passeports</strong>.</li>
          <li><strong>Imprimer</strong>, <strong>Copier pour WhatsApp</strong> ou <strong>Envoyer par e-mail</strong> à l’adresse de l’hôtel dans votre fichier, après avoir vu l’e-mail. La liste garde la date de l’envoi. Si un nom, une chambre ou une date change ensuite, elle affiche <strong>Modifiée depuis l’envoi</strong> et propose <strong>Renvoyer</strong>.</li>
          <li>Un voyageur dont le nom manque encore apparaît comme « Personne 3 (nom à venir) » : une liste peut donc partir tôt. Vous êtes averti, mais vous pouvez quand même l’envoyer.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Paiements</h3>
        <p className="text-gray-600">
          Tous les paiements avec leur numéro, type, statut, montant, mode, date, référence et notes. <strong>Enregistrer un paiement</strong> (responsables et administrateurs) demande le montant, le type (Acompte, Versement, Solde, Paiement intégral), le mode (Virement bancaire, Carte bancaire, Espèces, PayPal), une référence et des notes. Le statut de la réservation est mis à jour à chaque paiement.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Caisse du voyage</h3>
        <p className="text-gray-600 mb-3">
          L’onglet <strong>Caisse du voyage</strong> suit l’argent liquide qu’un guide, un représentant ou votre propre chauffeur emporte pendant le voyage : ce que vous
          avez remis, ce qu’il a dépensé (saisi par vous, depuis son propre lien ou lu sur la photo d’un reçu envoyée par WhatsApp) et ce qui
          a été rendu. Voir{' '}
          <Link href={fr('/docs/trip-cash')} className="text-primary-600 hover:underline">Caisse du voyage</Link>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Documents</h3>
        <p className="text-gray-600">
          <strong>Documents des voyageurs</strong> : les copies de passeport et les documents envoyés par les voyageurs dans le portail. Ouvrez chacun avec <strong>Voir</strong> ; les liens ne durent pas longtemps, et les fichiers sont supprimés automatiquement après le voyage. Les numéros de passeport et leurs dates d’expiration sont supprimés 30 jours après la fin du voyage ; les noms restent.
        </p>
      </section>

      {/* Portal */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Le portail du voyageur</h2>
        <p className="text-gray-600 mb-3">
          Le lien du portail ouvre la page du voyage du client. <Link href={fr('/docs/quote-trip-page')} className="text-primary-600 hover:underline">Page du devis et du voyage</Link> décrit tout ce qu’elle contient ; voici la partie administrative. Après avoir confirmé leur identité, les voyageurs peuvent :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Remplir les informations de chaque voyageur et envoyer les passeports et d’autres documents</li>
          <li>(Le voyageur principal) utiliser <strong>Invitez vos compagnons de voyage</strong> pour envoyer à chacun son propre lien privé</li>
          <li>Demander à venir plus nombreux, ce qui vous parvient comme une demande de modification</li>
          <li>Répondre aux options et aux surclassements que vous proposez, et en demander d’autres</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Une demande d’ajout de voyageurs apparaît dans l’onglet <strong>Voyageurs</strong> : <strong>Approuver</strong> recalcule le prix par personne et ajoute des lignes vides pour les nouveaux voyageurs. Si le véhicule d’un jour n’a pas assez de places pour tous, l’application vous montre celui qui convient et son coût, et vous choisissez s’il faut en changer ; <strong>Refuser</strong> rejette la demande.
        </p>
        <p className="text-gray-600 mt-3">
          Une fois les informations définitives, <strong>Verrouiller les informations</strong> (à côté de <strong>Lien du portail</strong>) bloque les changements : les voyageurs voient toujours le portail, mais ne peuvent plus modifier leurs informations, envoyer de documents ni demander d’extras. <strong>Déverrouiller les informations</strong> l’ouvre de nouveau.
        </p>
      </section>

      {/* Confirmations */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Envoyer la confirmation</h2>
        <p className="text-gray-600">
          Dans une réservation B2C ou directe, les boutons <strong>Envoyer l’e-mail</strong> et <strong>WhatsApp</strong>, en haut de la page, envoient au client la confirmation de sa réservation (responsables et administrateurs) ; l’e-mail s’ouvre d’abord en aperçu. Chaque bouton apparaît quand il y a où l’envoyer : l’adresse e-mail du client, ou son numéro WhatsApp ou de téléphone, pris dans la fiche du client ou dans l’itinéraire. Une réservation B2B est confirmée au partenaire.
        </p>
      </section>

      {/* Calendar */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Calendrier des réservations</h2>
        <p className="text-gray-600">
          <strong>Calendrier</strong>, dans le menu latéral (section Ventes ; tous les rôles, y compris Lecture seule), est le Calendrier des réservations. Il montre vos voyages par mois, par semaine ou en chronologie, avec des filtres, des chiffres et un export. Faites glisser un voyage pour changer ses dates, et affectez des guides et des véhicules : le calendrier signale les chevauchements.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/bookings" language="fr" />
    </div>
  )
}
