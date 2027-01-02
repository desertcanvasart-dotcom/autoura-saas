// French copy of app/(public)/docs/quote-trip-page/page.tsx. English as of: 19c12ad786bc
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/quote-trip-page', 'fr')

export default function QuoteTripPageDoc() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Page du devis et du voyage</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Page du devis et du voyage</h1>
      <p className="text-gray-600 mb-3">
        Chaque devis client a sa propre page web, à vos couleurs et avec votre logo. Le client lit le voyage jour par jour et peut l’accepter d’un clic. Après la réservation, le même lien devient la page de son voyage, avec les paiements, le guide et le chauffeur, les documents et le chat.
      </p>
      <DocScreenshot src="/screens/quote-page.webp" alt="Une page de devis aux couleurs de l’agence, telle que le client la voit sur un ordinateur" />

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Envoyer le devis</h2>
        <p className="text-gray-600 mb-3">
          Pour l’envoyer dans la langue du client (le PDF, cette page, la page du voyage et le message), consultez{' '}
          <Link href={fr('/docs/customer-language')} className="text-primary-600 hover:underline">Langue du client</Link>.
        </p>
        <p className="text-gray-600 mb-3">
          Ouvrez le devis dans <strong>Devis</strong> et cliquez sur <strong>Envoyer l’e-mail</strong> ou sur <strong>WhatsApp</strong>. Le client doit avoir une adresse e-mail ou un numéro de téléphone. S’il vous a écrit par e-mail au cours des 60 derniers jours et que votre messagerie est connectée, le devis part en réponse dans cette conversation. Répondez ensuite à <strong>Que faut-il envoyer ?</strong>
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Page web</strong> &mdash; le lien seulement</li>
          <li><strong>PDF</strong> &mdash; le document seulement</li>
          <li><strong>Les deux</strong></li>
        </ul>
        <p className="text-gray-600 mb-3">
          Pour un e-mail, <strong>Aperçu de l’e-mail</strong> montre l’e-mail entier tel que le client le recevra, avec votre propre texte. Rien ne part tant que vous n’avez pas cliqué sur <strong>Envoyer</strong>.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Aperçu de la page</strong> montre ce que verra le client. Si une prestation n’a pas de prix, Autoura vous prévient et vous demande confirmation avant l’envoi.
        </p>
        <p className="text-gray-600 mb-3">
          Dans le même devis, la fiche <strong>Page web du devis</strong> propose <strong>Copier le lien</strong> et <strong>Ouvrir</strong>, si vous préférez envoyer le lien vous-même. Copier le lien n’envoie rien et ne vérifie pas les prix : relisez d’abord la page.
        </p>
        <p className="text-gray-600 mb-3">
          Depuis un itinéraire, <strong>Envoyer &rsaquo; Créer un lien de partage</strong> donne la même page de devis quand le voyage a un devis client. Les devis pour les partenaires (B2B) n’ont pas de page web.
        </p>
        <Tip>
          Envoyer de nouveau la page web depuis le devis crée un nouveau lien et ferme l’ancien, y compris un lien que vous aviez copié. Dans l’itinéraire, <strong>Envoyer par e-mail</strong> utilise le lien que copie <strong>Partager</strong> tant qu’il est valable : un lien déjà envoyé continue donc de fonctionner. Une fois le voyage réservé, le lien ne change plus.
        </Tip>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">Pour un partenaire : le lien sans prix</h3>
        <p className="text-gray-600 mb-3">
          <strong>Lien sans prix</strong>, dans la même fiche, crée une page qu’un partenaire peut montrer à son propre client. Elle n’a ni prix, ni bouton pour accepter, ni PDF, ni chat, et elle ne devient pas la page du voyage.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Plusieurs prix pour un même voyage</h2>
        <p className="text-gray-600 mb-3">
          Un devis client peut avoir jusqu’à trois autres versions, chacune avec son prix : des hôtels d’une autre catégorie, sans hôtels, sans restaurants, avec un guide dans une autre langue, ou plusieurs de ces changements à la fois. Dans le devis, la fiche <strong>Versions de ce voyage</strong> contient <strong>Créer une autre version</strong>.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li>Choisissez ce qui change et cliquez sur <strong>Continuer</strong>. Créer un devis s’ouvre avec les modifications déjà faites et en donne la liste. Rien n’est enregistré tant que vous n’enregistrez pas</li>
          <li>Une autre catégorie d’hôtel place chaque nuit dans un hôtel de cette catégorie, dans la même ville : le seul présent dans vos tarifs, ou celui marqué comme préféré. S’il y en a plusieurs et qu’aucun n’est préféré, c’est vous qui choisissez. S’il n’y en a aucun, la nuit garde son hôtel, et le devis l’indique au client</li>
          <li>Le bateau reste le même, sauf si vous cochez <strong>Changer aussi le bateau</strong></li>
          <li><strong>Sans restaurants</strong> retire les déjeuners et les dîners. Le petit-déjeuner et les repas à bord d’un bateau restent</li>
          <li>Un jour sans guide disponible dans la nouvelle langue garde son guide. Vous en choisissez un autre ou vous le gardez, et le devis indique au client les jours concernés</li>
          <li>Pour envoyer plusieurs prix ensemble, partez du devis principal et cochez les autres. Le client reçoit un seul lien et passe d’une version à l’autre sur la page : chacune a ses jours, son prix et son bouton pour accepter</li>
          <li>Seules les versions que vous avez envoyées figurent sur la page. La fiche indique <strong>Sur la page du client</strong> à côté de chacune. Un brouillon n’apparaît jamais</li>
          <li>Les messages du client le suivent d’une version à l’autre</li>
          <li>Quand le client en accepte une, les autres se ferment et leurs pages expliquent pourquoi</li>
          <li>Si vous modifiez ensuite le devis principal, ses versions indiquent <strong>Plus à jour</strong>. Cliquez sur <strong>La créer à nouveau</strong></li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce que le client peut faire</h2>
        <div className="max-w-[300px] mx-auto"><DocScreenshot src="/screens/quote-page-price.webp" alt="Le prix et le bouton pour accepter, sur un téléphone" /></div>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Accepter ce devis</strong> &mdash; il donne son nom et confirme. Le devis passe à Accepté et votre équipe reçoit une alerte. Aucun paiement n’est prélevé et aucune réservation n’est créée : c’est à vous de le faire ensuite</li>
          <li><strong>Poser une question</strong> &mdash; ouvre WhatsApp ou un e-mail qui vous est adressé</li>
          <li><strong>Télécharger le PDF</strong></li>
          <li><strong>Pas pour moi</strong> &mdash; il peut vous dire pourquoi</li>
          <li><strong>Écrivez-nous</strong> &mdash; un chat avec votre équipe, sur la page elle-même</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Vous recevez une alerte quand le client ouvre la page, accepte le devis ou le refuse. Le devis indique combien de fois il a été vu, et le <Link href={fr('/docs/sales-board')} className="text-primary-600 hover:underline">Suivi des ventes</Link> le signale sur la carte. Vos propres visites, lorsque vous êtes connecté, ne sont pas comptées.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">Quand le devis change ou expire</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li>Après la date <strong>Valable jusqu’au</strong>, le prix, le bouton pour accepter et le PDF disparaissent. Le voyage reste lisible 30 jours de plus</li>
          <li>Si vous modifiez le prix, les voyageurs, la catégorie ou la date de validité, l’ancien lien indique que le devis a été mis à jour. Envoyez-le de nouveau</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La page du voyage</h2>
        <p className="text-gray-600 mb-3">
          Quand le client accepte, le voyage est réservé et son lien devient tout seul la page du voyage. Si la réservation n’a pas pu être créée, vous recevez une alerte : ouvrez le devis et cliquez sur <strong>Convertir en réservation</strong>. Pour envoyer de nouveau le lien, utilisez <strong>Lien du portail</strong> dans l’onglet <strong>Voyageurs</strong> de la réservation.
        </p>
        <div className="max-w-[300px] mx-auto"><DocScreenshot src="/screens/trip-page-phone.webp" alt="La page du voyage sur un téléphone, avec la réservation et ses paiements" /></div>
        <p className="text-gray-600 mb-3">
          Toute personne qui a le lien peut lire le programme. Pour voir le reste, le client saisit le numéro de réservation ou son nom de famille :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Réservation et paiements</strong> &mdash; le total, ce qui est payé et ce qui reste à régler. Le client ne peut pas payer sur la page</li>
          <li><strong>Qui vous accompagne</strong> &mdash; le guide, le chauffeur et les autres personnes que vous avez affectées, avec des boutons pour appeler et pour WhatsApp</li>
          <li><strong>Nouvelles en direct</strong> &mdash; par exemple « Prise en charge » ou « En retard »</li>
          <li><strong>Vos documents</strong> &mdash; les factures et les reçus</li>
          <li><strong>Vols</strong> &mdash; le client indique les vols d’arrivée et de départ du groupe, et vous êtes averti</li>
          <li><strong>Voyageurs</strong> &mdash; il remplit ses informations et peut importer un passeport, ou inviter les autres à remplir les leurs</li>
          <li><strong>Options et améliorations</strong> &mdash; les extras que vous proposez, et qu’il accepte ou refuse</li>
          <li><strong>Signaler un problème</strong> &mdash; crée une tâche urgente pour votre équipe</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Après le voyage, la page remercie le client et, si vous avez indiqué un lien pour les avis, lui demande un avis. Elle se ferme 30 jours après le dernier jour.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">Mes voyages</h3>
        <p className="text-gray-600 mb-3">
          Une fois <strong>Paramètres &rsaquo; Pages clients &rsaquo; Mes voyages</strong> activé (c’est désactivé au départ), vos voyageurs peuvent se connecter pour voir au même endroit tous leurs voyages avec vous. Ils saisissent leur e-mail et reçoivent un code à 6 chiffres ; il n’y a pas de mot de passe. La page des paramètres affiche l’adresse de connexion, sur votre adresse des voyages (<strong>/my-trips</strong>). La liste montre le voyage en cours, les voyages à venir (le voyageur principal voit aussi ce qui reste à régler), les devis envoyés qui ne sont pas encore réservés et les voyages passés. Un voyageur inscrit sur la réservation de quelqu’un d’autre voit ses propres informations, pas les paiements.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">Ce que fait votre équipe</h3>
        <p className="text-gray-600 mb-3">Pour savoir comment le bureau, l’équipe sur place et le voyageur partagent le voyage pendant qu’il se déroule : <Link href={fr('/docs/on-the-ground')} className="text-primary-600 hover:underline">Sur le terrain</Link>.</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Guide et chauffeur</strong> &mdash; affectez-les dans l’itinéraire, sous <strong>Opérations</strong>. Ils apparaissent dès que l’affectation est confirmée</li>
          <li><strong>Nouvelles en direct</strong> &mdash; le <strong>Suivi en direct</strong>, lui aussi sous <strong>Opérations</strong>. Les notes que vous y ajoutez restent dans votre équipe</li>
          <li><strong>Chat</strong> &mdash; répondez dans la boîte de réception, sous <strong>Chat du voyage</strong>, ou dans l’itinéraire, sous <strong>Messages</strong></li>
          <li><strong>Informations des voyageurs</strong> &mdash; dans l’onglet <strong>Voyageurs</strong> de la réservation, <strong>Verrouiller les informations</strong> empêche toute nouvelle modification</li>
          <li><strong>Avis</strong> &mdash; après le voyage, <strong>Demander un avis</strong>, dans la réservation, ouvre un message prêt à envoyer</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Le récit</h2>
        <p className="text-gray-600 mb-3">
          Une page de devis est plus agréable à lire avec un récit qu’avec une liste. Dans le devis, la fiche <strong>Récit de la page du voyage</strong> contient <strong>Rédiger le récit</strong> : l’IA écrit une introduction et un texte pour chaque jour, en anglais, à partir des données du voyage.
        </p>
        <p className="text-gray-600 mb-3">
          Relisez-le, modifiez ce que vous voulez et cliquez sur <strong>Approuver pour la page</strong>. Rien n’apparaît tant que personne ne l’a approuvé. Le texte ne peut contenir ni prix, ni dates, ni promesses, car ces éléments viennent du devis lui-même.
        </p>
        <p className="text-gray-600 mb-3">
          Si le voyage change ensuite, les parties qui ne correspondent plus sont masquées jusqu’à ce que vous cliquiez sur <strong>Nouveau brouillon</strong> et approuviez de nouveau.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Votre image, votre adresse</h2>
        <p className="text-gray-600 mb-3">
          Un administrateur règle tout cela une seule fois, dans <strong>Paramètres &rsaquo; Entreprise et marque &rsaquo; Pages clients</strong> :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Couleurs</strong>, <strong>Polices et formes</strong> &mdash; avec un aperçu à côté</li>
          <li><strong>Logo, site web et contact</strong> &mdash; le logo et l’image principale (sous forme d’adresses web), votre numéro WhatsApp, la ligne de pied de page et votre <strong>Lien pour les avis</strong></li>
          <li><strong>Liens de l’en-tête</strong> &mdash; jusqu’à cinq liens vers votre propre site web</li>
          <li><strong>Adresse des voyages</strong> &mdash; votre propre adresse web, comme trips.youragency.com. Contactez-nous d’abord : nous l’ajoutons et nous vous donnons un enregistrement à transmettre à votre fournisseur de nom de domaine. Cliquez ensuite sur <strong>Enregistrer l’adresse</strong></li>
          <li><strong>Inclus et non inclus</strong> : les lignes que vous voulez voir sur chaque voyage, comme le stationnement ou une bouteille d’eau par jour. Elles s’ajoutent à ce que comprennent les prestations de chaque voyage, sur la page du devis, sur la page du voyage et dans les deux PDF</li>
        </ul>
        <DocScreenshot src="/docs/quote-trip-page/customer-pages.webp" alt="Pages clients dans les paramètres : couleurs, polices et aperçu de la page du devis" />
        <p className="text-gray-600 mb-3">
          <strong>Les photos des sites</strong> viennent de <strong>Sites et monuments</strong>, dans vos tarifs : cliquez sur <strong>Ajouter une photo</strong> à côté d’un site, et elle apparaît les jours où il est visité.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>L’acompte</strong> affiché sur la page vient de <strong>Paramètres &rsaquo; Entreprise et marque &rsaquo; Entreprise</strong> : <strong>Acompte (%)</strong>, et <strong>Acompte des excursions d’une journée (%)</strong> pour les voyages d’une journée.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les noms des hôtels après l’acompte</h2>
        <p className="text-gray-600 mb-3">
          Un administrateur peut cocher <strong>N’afficher les noms des hôtels et des croisières sur le Nil qu’une fois l’acompte payé</strong>, sous <strong>Noms des hôtels</strong>, dans <strong>Paramètres &rsaquo; Entreprise et marque &rsaquo; Pages clients</strong>. L’option est désactivée tant que vous ne la cochez pas.
        </p>
        <p className="text-gray-600 mb-3">
          Tant que l’acompte n’est pas payé, le client voit la catégorie à la place du nom : « hôtel 4 étoiles au Caire », « votre croisière 5 étoiles sur le Nil ». Les étoiles viennent de la catégorie de chaque tarif :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Économique</strong> &mdash; 3 étoiles</li>
          <li><strong>Standard</strong> &mdash; 4 étoiles</li>
          <li><strong>Supérieure</strong> &mdash; 5 étoiles</li>
          <li><strong>Luxe</strong> &mdash; 5 étoiles luxe</li>
        </ul>
        <p className="text-gray-600 mb-3">
          La catégorie est utilisée sur la page du devis, sur la page partagée, dans le PDF du devis, dans le PDF de l’itinéraire et dans les brouillons de réponse de Copilot. Cela concerne le texte des jours, le nom du voyage et le récit ; les repères des hôtels ne figurent pas sur la carte. Les écrans de votre équipe affichent toujours les noms. Les factures et vos documents destinés aux fournisseurs ne changent pas.
        </p>
        <p className="text-gray-600 mb-3">
          Pour afficher les noms sur un voyage précis, cochez <strong>Afficher les noms des hôtels pour ce voyage</strong> au moment de l’envoi. Si le texte d’un jour cite un hôtel ou un bateau absent de vos tarifs, vous êtes averti : il ne peut pas être remplacé par une catégorie, vérifiez donc le texte.
        </p>
        <p className="text-gray-600">
          Une fois l’acompte payé, le client voit les noms partout, sans que vous ayez rien à faire.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qui peut faire quoi</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li>Toute l’équipe peut envoyer des devis, rédiger et approuver le récit, et répondre au chat. Les utilisateurs en lecture seule ne peuvent pas ouvrir les devis</li>
          <li>Les responsables et les administrateurs ajoutent les photos des sites</li>
          <li>Les administrateurs modifient l’apparence, l’adresse et l’acompte</li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/quote-trip-page" language="fr" />
    </div>
  )
}
