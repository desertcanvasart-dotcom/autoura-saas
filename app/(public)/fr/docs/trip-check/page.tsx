// French copy of app/(public)/docs/trip-check/page.tsx. English as of: 20fa7077e9ac
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/trip-check', 'fr')

export default function TripCheckDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Vérification du voyage</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Vérification du voyage</h1>
      <p className="text-gray-600 mb-4">
        Chaque voyage réservé a une seule liste de ce qui reste à faire avant le départ : paiements, voyageurs, vols et fournisseurs. Vous la trouvez en haut de l’onglet <strong>Vue d’ensemble</strong> de la réservation, sous <strong>Vérification du voyage</strong>. La même liste, pour tous vos voyages à venir, se trouve sur le tableau de bord, sous <strong>À traiter</strong>.
      </p>
      <p className="text-gray-600 mb-4">
        Les règles sont fixes, ce n’est pas de l’IA. La réservation et le tableau de bord appliquent les mêmes règles : ils disent donc toujours la même chose.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Lire une vérification</h2>
        <p className="text-gray-600 mb-3">Chaque vérification est dans l’un de ces quatre états :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>En ordre</strong> &mdash; rien à faire</li>
          <li><strong>Pour plus tard</strong> &mdash; quelque chose manque, mais il est trop tôt pour s’en occuper. La liste indique à partir de quel jour cela compte</li>
          <li><strong>À faire</strong> &mdash; il faut s’en occuper maintenant</li>
          <li><strong>Retard</strong> &mdash; cela devrait déjà être fait</li>
        </ul>
        <p className="text-gray-600 mb-3">
          La carte liste les lignes <strong>À faire</strong> et <strong>Retard</strong>, les retards d’abord. <strong>Ouvrir</strong> vous amène là où la ligne se règle : l’onglet Paiements, Voyageurs ou Fournisseurs, souvent directement sur la bonne prestation. Une ligne comme « 3 pour plus tard, 9 en ordre » affiche le reste.
        </p>
        <p className="text-gray-600">
          Un voyage est vérifié du jour de sa réservation jusqu’à sa fin : pendant qu’il attend son acompte, une fois confirmé ou entièrement payé, et pendant qu’il se déroule. Les voyages terminés et annulés ne sont pas vérifiés. Si une information n’a pas pu être lue, la carte le dit, au lieu de l’afficher en ordre.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce qui est vérifié</h2>
        <p className="text-gray-600 mb-3">
          Les jours se comptent avant le début du voyage. « 30 / 7 » veut dire : à faire à partir de 30 jours avant, en retard à partir de 7 jours avant.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-4 mb-3">Paiements</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Acompte</strong> &mdash; tant que le voyage attend son acompte, c’est la seule ligne de la liste. Rien d’autre n’est demandé avant l’arrivée de l’acompte</li>
          <li><strong>Solde</strong> &mdash; à faire à partir de 14 jours avant l’échéance du paiement (ou avant le voyage, s’il n’y a pas d’échéance). En retard une fois l’échéance passée, ou à partir de 7 jours avant le voyage</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-4 mb-3">Voyageurs</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Voyageurs saisis</strong> &mdash; la réservation contient moins de voyageurs que le nombre prévu : 60 / 30</li>
          <li><strong>Informations des voyageurs</strong> &mdash; il manque un numéro de passeport ou une date de naissance : 60 / 21</li>
          <li><strong>Passeports</strong> &mdash; un passeport qui expire moins de 6 mois après la fin du voyage. En retard tout de suite</li>
          <li><strong>Besoins</strong> &mdash; des besoins alimentaires, médicaux ou de mobilité à transmettre aux fournisseurs : 30 / 7. Ici, le bouton s’appelle <strong>Fait</strong> : cliquez dessus quand vous les avez prévenus</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Une fois le voyage commencé, les vérifications des voyageurs s’arrêtent : il est trop tard pour demander. Seul le nombre de voyageurs concernés s’affiche ici, jamais les informations de leur passeport ni de leur santé.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-4 mb-3">Vols</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Vols d’arrivée et de départ</strong> &mdash; absents, ou sans numéro, date et heure : 30 / 7. Une fois le voyage commencé, seul le vol de départ est demandé</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-4 mb-3">Fournisseurs</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Hôtels et croisières sans demande</strong> &mdash; à faire dès que le voyage est réservé, en retard à partir de 60 jours avant</li>
          <li><strong>Hôtels et croisières non confirmés</strong> &mdash; demande envoyée, mais pas encore de confirmation : 60 / 30</li>
          <li><strong>Guides sans demande</strong> : 30 / 14. <strong>Guides non confirmés</strong> : 14 / 5</li>
          <li><strong>Voitures sans demande</strong> : 30 / 14. <strong>Voitures non confirmées</strong> : 14 / 5</li>
          <li><strong>Refus ou absence de réponse</strong> &mdash; un fournisseur a dit non, ou n’a jamais répondu. En retard tout de suite</li>
          <li><strong>Informations de la voiture</strong> &mdash; une voiture sans heure ou sans lieu de prise en charge : 7 / 3</li>
          <li><strong>Sans guide</strong> &mdash; quand la réservation n’a pas encore de prestations, le guide est lu dans l’itinéraire : 30 / 14</li>
          <li><strong>Réservé deux fois</strong> &mdash; un guide, un chauffeur ou une voiture sur deux voyages le même jour. À faire tout de suite, en retard à partir de 14 jours avant</li>
        </ul>
        <p className="text-gray-600">
          Un guide, un chauffeur ou une voiture affectés dans les Opérations du voyage comptent comme couverts, tout comme une prestation confirmée dans l’onglet <strong>Fournisseurs</strong>. Les prestations dont la date est passée sont laissées de côté. Pour demander à un fournisseur de confirmer, voir <Link href={fr('/docs/supplier-answers')} className="text-primary-600 hover:underline">Réponses des fournisseurs</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Pas nécessaire</h2>
        <p className="text-gray-600 mb-3">
          Si une ligne ne s’applique pas, par exemple parce que le client réserve lui-même ses vols, cliquez sur <strong>Pas nécessaire</strong>. Elle passe dans la partie repliée de la carte, avec votre nom et la date. <strong>Annuler</strong> la remet dans la liste.
        </p>
        <p className="text-gray-600">
          Une ligne mise de côté revient toute seule si la situation change : une prestation s’ajoute, un autre passeport expire trop tôt. Mettre une ligne de côté dans la réservation la masque aussi sur le tableau de bord, et inversement.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Vols</h2>
        <p className="text-gray-600 mb-3">
          <strong>Vols</strong>, dans la Vue d’ensemble de la réservation, contient l’arrivée et le départ du groupe : numéro de vol, aéroport, date, heure locale et une note. Si quelqu’un voyage séparément, indiquez-le dans la note.
        </p>
        <p className="text-gray-600">
          Remplissez-les vous-même, ou laissez les voyageurs le faire. Ils voient le même formulaire, dans leur langue, sur le lien du voyageur où ils saisissent les informations de leur passeport. Quand un voyageur ajoute ou modifie un vol, la personne qui s’occupe du voyage est prévenue, avec les anciens et les nouveaux horaires. Dès que vous cliquez sur <strong>Verrouiller les informations</strong> dans la réservation, les voyageurs ne peuvent plus les modifier.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">L’alerte du matin</h2>
        <p className="text-gray-600 mb-3">
          Tôt chaque matin, Autoura vérifie tous les voyages. La personne qui s’occupe d’un voyage reçoit une seule notification sur ce qui est nouveau dans ses voyages : une ligne qui n’y était pas la veille, une ligne passée en retard ou une ligne qui s’est alourdie (deux hôtels non confirmés au lieu d’un). Quand personne ne s’occupe d’un voyage, ce sont les responsables qui la reçoivent.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Une notification par jour au maximum, jamais une par problème. Si rien n’a changé, il n’y en a pas</li>
          <li>Les lignes marquées <strong>Pas nécessaire</strong> sont laissées de côté</li>
          <li>Rien n’est envoyé aux voyageurs ni aux fournisseurs. Seule votre équipe est prévenue</li>
        </ul>
        <p className="text-gray-600">
          Choisissez qui s’occupe d’une réservation dans son onglet Vue d’ensemble (voir <Link href={fr('/docs/bookings')} className="text-primary-600 hover:underline">Réservations</Link>).
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">« À traiter » sur le tableau de bord</h2>
        <p className="text-gray-600 mb-3">
          <strong>À traiter</strong> montre les lignes À faire et Retard de tous les voyages à venir, et des voyages déjà en cours. Elles sont regroupées par voyage : vous voyez ensemble tout ce qui concerne un même voyage, et le plus urgent vient en premier. Chaque ligne mène à l’écran où elle se règle.
        </p>
        <p className="text-gray-600 mb-3">
          D’autres lignes s’y ajoutent : les messages de clients qui attendent une réponse, les modifications et les extras demandés depuis le portail du voyageur, et l’argent à payer ou à régler (voir <Link href={fr('/docs/dashboard')} className="text-primary-600 hover:underline">Tableau de bord</Link>).
        </p>
        <p className="text-gray-600">
          <strong>Ignorer</strong> masque une ligne pour toute l’équipe jusqu’à ce que quelque chose y change. <strong>Annuler</strong> apparaît ensuite pendant quelques secondes, au cas où vous auriez cliqué par erreur.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quelqu’un pour faire les relances</h2>
        <p className="text-gray-600 mb-3">
          La vérification du voyage trouve ce qui manque. Vous pouvez confier les relances à une personne, ou à un <Link href={fr('/docs/ai-agents')} className="text-primary-600 hover:underline">agent IA</Link>. Dans <strong>Paramètres &rsaquo; Postes</strong> (administrateurs, avec « Mon entreprise » activé), cochez <strong>Suit les vérifications des voyages</strong> pour un poste. Il n’y a qu’un poste de ce type pour toute l’entreprise. La fonction est désactivée tant que personne ne coche la case.
        </p>
        <p className="text-gray-600 mb-3">Ensuite, chaque matin :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Chaque voyage confirmé pour lequel il faut écrire à un fournisseur ou à un voyageur reçoit <strong>une seule tâche</strong>, confiée au titulaire du poste. Elle liste ce qu’il faut relancer et reste à jour</li>
          <li>La tâche se ferme toute seule quand tout ce qu’elle contient est réglé, ou quand le voyage est terminé ou annulé</li>
          <li>Si vous fermez la tâche vous-même, elle reste fermée jusqu’à ce qu’il y ait du nouveau</li>
        </ul>
        <p className="text-gray-600 mb-3">
          La tâche ne contient que ce qui peut se régler en écrivant à quelqu’un : le solde, les voyageurs, les informations et les vols manquants, et les fournisseurs sans demande ou non confirmés. Un acompte n’est pas relancé. Un fournisseur qui a refusé, une double réservation, un passeport qui expire et les besoins médicaux ou alimentaires restent du ressort de votre équipe, dans l’alerte du matin.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Quand un agent occupe le poste</h3>
        <p className="text-gray-600 mb-3">
          Donnez à l’agent les autorisations <strong>Lire les réservations</strong>, <strong>Traiter ses tâches</strong>, <strong>Proposer des e-mails aux fournisseurs</strong>, <strong>Lire les messages</strong> et <strong>Préparer des réponses</strong>. Ensuite :
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Pour un hôtel, une croisière, un guide ou une voiture sans demande ou non confirmés, il propose le message qui demande de confirmer, ou un rappel. Vous le voyez dans <strong>Approbations</strong>, exactement tel qu’il partira</li>
          <li>Pour des voyageurs, des informations ou des vols manquants, ou un solde à régler, il prépare un seul message au client dans <strong>Copilot</strong>, dans sa langue, avec le lien de sa page du voyage s’il y en a une</li>
          <li>Rien n’est envoyé tant qu’une personne n’a pas approuvé la proposition ou envoyé le brouillon</li>
          <li>Il vérifie de nouveau tous les trois jours, et plus tôt quand il y a du nouveau ou que vous décidez de l’une de ses propositions</li>
        </ol>
        <p className="text-gray-600 mb-3">
          L’agent voit à combien de voyageurs il manque quelque chose, jamais les numéros de passeport ni les informations de santé. Les lignes marquées <strong>Pas nécessaire</strong> ne sont pas relancées.
        </p>
        <p className="text-gray-600">
          Une personne peut aussi occuper ce poste. Elle reçoit les mêmes tâches et écrit elle-même les messages.
        </p>
        <Tip>
          Si personne n’occupe le poste, aucune tâche n’est créée. L’alerte du matin continue de prévenir la personne qui s’occupe de chaque voyage.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/trip-check" language="fr" />
    </div>
  )
}
