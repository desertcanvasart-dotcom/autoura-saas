// French copy of app/(public)/docs/trip-cash/page.tsx. English as of: 088664fee2ff
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/trip-cash', 'fr')

export default function TripCashDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Caisse du voyage</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Caisse du voyage</h1>
      <p className="text-gray-600 mb-4">
        La caisse du voyage est l’argent liquide qu’un guide, un représentant à l’hôtel ou à l’aéroport, ou le chauffeur de votre propre voiture porte sur lui pour payer sur place : billets d’entrée, pourboires, eau, aide à l’arrivée à l’hôtel, carburant et péages. Vous notez ce que vous avez remis, ce qui a été dépensé et ce qui est revenu. Ce qui est dépensé devient un coût du voyage. Ouvrez une <Link href={fr('/docs/bookings')} className="text-primary-600 hover:underline">réservation</Link> et choisissez l’onglet <strong>Caisse du voyage</strong>.
      </p>
      <p className="text-gray-600 mb-4">
        Autoura tient le compte de cet argent. L’application ne fait aucun transfert et n’envoie aucun message d’elle-même.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Remettre de l’argent</h2>
        <p className="text-gray-600 mb-3">
          Chaque personne a sa propre caisse, en livres égyptiennes, en dollars ou dans les deux. Les livres et les dollars restent séparés. Ils ne sont jamais additionnés ni convertis l’un dans l’autre.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Proposé d’après ce voyage</strong> &mdash; Autoura additionne, pour chaque personne, les prestations pour lesquelles aucun fournisseur n’est réservé, dans la devise de leur prix. Les billets, les repas et les pourboires vont au guide. L’aide à l’aéroport va au représentant à l’aéroport, et l’aide à l’arrivée à l’hôtel au représentant à l’hôtel. Le carburant, les péages et le stationnement vont au chauffeur, pour une réservation avec votre propre voiture. Saisissez le nom de la personne et cliquez sur <strong>Ajouter</strong></li>
          <li><strong>+ Remettre de l’argent à quelqu’un</strong> &mdash; pour toute autre personne : choisissez qui (guide, représentant à l’hôtel, représentant à l’aéroport ou chauffeur), son nom, la devise et le montant</li>
          <li><strong>Prévu</strong> est ce que vous comptez remettre. Vous pouvez le modifier à tout moment avant la remise</li>
          <li><strong>Remettre</strong> enregistre que le montant prévu a été remis, et le jour. Si vous avez remis un autre montant, saisissez-le sous <strong>Remis</strong> et cliquez sur <strong>Enregistrer</strong></li>
          <li><strong>Copier pour WhatsApp</strong> ou <strong>Imprimer</strong> donne à la personne une feuille de caisse : ce qu’elle a reçu et à quoi cela sert, jour par jour</li>
        </ul>
        <p className="text-gray-600">
          Une prestation dont le prix n’existe que dans la devise du voyage est convertie en livres. S’il n’y a pas de taux pour elle, Autoura cite la prestation au lieu de deviner.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ajouter ses dépenses</h2>
        <p className="text-gray-600 mb-3">
          Cliquez sur <strong>+ Ajouter ses dépenses</strong> sous la caisse de la personne. Indiquez ce qui a été payé, le montant, le jour, et joignez une photo ou un PDF du reçu.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>La règle du reçu.</strong> Au-delà de 1 000 EGP ou de 20 USD, une photo du reçu est nécessaire. En dessous, elle est facultative. Chaque paiement est enregistré comme une dépense du voyage payée en espèces. Retirer un paiement retire aussi sa dépense et son reçu.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Reliez-le à une prestation chiffrée.</strong> Choisissez la prestation concernée dans <strong>Sert à payer</strong>, par exemple les billets de Karnak du jour 3. Le paiement remplace alors l’estimation de cette prestation dans le bénéfice du voyage, au lieu de s’y ajouter : rien n’est compté deux fois. Laissez <strong>une chose absente du devis</strong> pour un extra.
        </p>
        <p className="text-gray-600">
          Quand une personne a dépensé nettement plus que le montant prévu, sa caisse affiche <strong>Dépenses supérieures au montant prévu</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Son propre lien</h2>
        <p className="text-gray-600 mb-3">
          La personne peut ajouter ce qu’elle paie depuis son propre téléphone, sans se connecter. Cliquez sur <strong>Lui envoyer son lien</strong> sur sa fiche. Le lien est copié avec un court message. Quand son numéro est connu, WhatsApp s’ouvre avec ce message. Autoura ne l’envoie jamais à votre place.
        </p>
        <p className="text-gray-600 mb-3">Avec son lien, elle voit :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>sa caisse pour ce voyage, dans chaque devise : ce qui lui a été remis, ce qu’elle a dépensé et ce qu’il lui reste (ou ce qu’on lui doit) ;</li>
          <li><strong>Ajoutez ce que vous avez payé</strong> : l’objet, le montant, la devise, le jour et une photo du reçu. La même règle du reçu s’applique ;</li>
          <li>ses paiements, chacun marqué <strong>En attente du bureau</strong>, <strong>Accepté</strong> ou <strong>Non accepté</strong>. Elle peut reprendre un paiement tant qu’il est en attente.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Elle ne voit rien d’autre : ni les prix, ni le client, ni la caisse des autres.
        </p>
        <p className="text-gray-600">
          <strong>Désactiver le lien</strong> met fin au lien. Vous pouvez en créer un nouveau avec <strong>Lui renvoyer son lien</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Accepter ce qui vous est envoyé</h2>
        <p className="text-gray-600 mb-3">
          Ce que la personne envoie apparaît dans l’onglet comme <strong>pas encore pris en compte</strong>. Rien n’est compté nulle part tant que vous n’avez pas décidé :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Accepter</strong> &mdash; choisissez la prestation chiffrée que ce paiement règle, s’il y en a une. Il devient un coût payé du voyage, comme un paiement que vous ajoutez vous-même</li>
          <li><strong>Refuser</strong> &mdash; il reste dans la liste, barré, et n’est pas compté</li>
        </ul>
        <p className="text-gray-600">
          Une caisse ne peut pas être soldée tant qu’un paiement est en attente.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Photos de reçus envoyées par WhatsApp</h2>
        <p className="text-gray-600 mb-3">
          Les guides envoient souvent la photo d’un reçu à votre numéro WhatsApp. Autoura peut la lire avec l’IA et en faire un paiement. Une photo n’est lue que si toutes ces conditions sont réunies :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>elle vient du numéro WhatsApp enregistré dans la caisse de la personne. Ce numéro se remplit quand vous ajoutez sa caisse, d’après sa caisse dans une autre devise ou sa fiche dans le voyage (le téléphone d’un guide sur la ligne du fournisseur) ; sinon, cliquez sur <strong>Ajouter un numéro</strong> sous son nom sur sa fiche, ou sur <strong>modifier</strong> pour le corriger ;</li>
          <li>elle arrive entre la veille du voyage et 3 jours après sa fin ;</li>
          <li>ce numéro n’a une caisse que pour un seul voyage à ce moment-là, et pour une seule personne.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Les photos envoyées par des clients ou par toute autre personne ne sont pas lues.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Ce qui est créé.</strong> Un seul paiement pour le total du reçu, dans la bonne devise, avec la photo conservée comme reçu. Si un reçu comporte plusieurs articles, ils sont cités dans l’objet du paiement. La date du reçu est utilisée quand elle tombe pendant le voyage ; sinon, c’est le jour de l’envoi. Le paiement est marqué <strong>Lu sur sa photo WhatsApp : vérifiez le montant</strong>, et il vous attend comme un paiement envoyé depuis le lien. Vérifiez le montant avant de l’accepter.
        </p>
        <p className="text-gray-600 mb-3"><strong>Rien n’est créé quand :</strong></p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>la photo n’est pas celle d’un reçu ;</li>
          <li>le total n’est pas lisible ;</li>
          <li>le reçu est dans une devise que la personne n’a pas dans sa caisse ;</li>
          <li>aucune devise n’est indiquée, et la personne en a plusieurs.</li>
        </ul>
        <p className="text-gray-600">
          Aucune réponse ne lui est envoyée. Une photo envoyée deux fois ne crée qu’un seul paiement.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Solder la caisse après le voyage</h2>
        <p className="text-gray-600 mb-3">
          Une fois le voyage terminé, l’onglet indique <strong>Le voyage est terminé : soldez la caisse.</strong> Pour chaque personne et chaque devise, choisissez ce qui s’est passé :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Argent rendu</strong> &mdash; la personne a rendu ce qui restait</li>
          <li><strong>Gardé pour son prochain voyage</strong> &mdash; elle le garde, et c’est enregistré</li>
          <li><strong>Différence remboursée</strong> &mdash; elle a dépensé plus que ce qu’elle avait reçu, et vous l’avez remboursée</li>
          <li><strong>Solder : plus rien à rendre</strong> &mdash; le montant remis et le montant dépensé sont égaux</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Seuls les choix possibles sont affichés. Pour solder une caisse avant la fin du voyage, cliquez sur <strong>Solder maintenant (avant la fin du voyage)</strong>.
        </p>
        <p className="text-gray-600">
          Une caisse soldée est verrouillée. Cliquez sur <strong>Rouvrir</strong> pour la modifier.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Rappels et totaux</h2>
        <p className="text-gray-600 mb-3"><strong>À traiter</strong>, sur le <Link href={fr('/docs/dashboard')} className="text-primary-600 hover:underline">tableau de bord</Link>, liste :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>les réservations avec des paiements envoyés depuis un lien ou par WhatsApp qui vous attendent. Elles deviennent urgentes au bout de 2 jours ;</li>
          <li>les voyages terminés dont la caisse n’est pas soldée. Ils deviennent urgents au bout d’une semaine, ou quand on doit de l’argent à quelqu’un.</li>
        </ul>
        <p className="text-gray-600">
          <Link href={fr('/docs/analytics-reports')} className="text-primary-600 hover:underline">Rapports &rsaquo; Finances</Link> montre tout l’argent encore dehors, sous <strong>Caisse du voyage chez les guides et les représentants</strong>, avec des totaux par devise : ce qui doit revenir et ce que vous devez.
        </p>
        <Tip>
          Demandez à vos guides de garder chaque reçu et d’en envoyer une photo. La feuille de caisse le dit déjà.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qui peut faire quoi</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Les membres, les responsables et les administrateurs remettent l’argent, ajoutent et acceptent des paiements, envoient les liens et soldent les caisses</li>
          <li>Les utilisateurs en lecture seule peuvent voir la caisse d’une réservation, mais pas la modifier</li>
          <li>Rapports &rsaquo; Finances, avec tout l’argent encore dehors, est réservé aux responsables et aux administrateurs</li>
          <li>La personne qui porte l’argent ne voit que sa propre caisse, avec son lien</li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/trip-cash" language="fr" />
    </div>
  )
}
