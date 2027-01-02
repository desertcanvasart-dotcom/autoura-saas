// French copy of app/(public)/docs/extras/page.tsx. English as of: d2a721b0565c
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/extras', 'fr')

export default function ExtrasPage() {
  return (
    <div>
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Extras et surclassements</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Extras et surclassements</h1>
      <p className="text-gray-600 mb-8">
        Ce qu’un voyageur peut ajouter à son voyage &mdash; coupe-file à l’aéroport, bagage supplémentaire, départ
        tardif de l’hôtel, vol en montgolfière. Vous les gardez dans une seule liste, <strong>Produits &rarr; Extras</strong> (administrateurs et
        responsables), et vous les ajoutez à un devis B2B ou à une réservation.
      </p>

      {/* Catalogue */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La liste des extras</h2>
        <p className="text-gray-600 mb-3">
          <strong>Ajouter un extra</strong> vous demande :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Nom</strong> et <strong>Catégorie</strong></li>
          <li><strong>Ce que cela nous coûte</strong> &mdash; votre coût fournisseur. Si vous laissez ce champ vide, l’extra est <em>sans prix</em>, pas gratuit.</li>
          <li><strong>Ce que nous facturons</strong> &mdash; facultatif. Si vous fixez un prix, c’est <em>exactement</em> ce que paie le client, sans marge ajoutée. Si vous laissez ce champ vide, le prix est le coût plus votre marge.</li>
          <li><strong>Par personne</strong> ou <strong>Par réservation</strong> &mdash; un extra par personne est facturé pour chaque voyageur</li>
          <li><strong>Proposer cet extra</strong> &mdash; désactivez cette option pour ne plus le proposer sans le supprimer</li>
        </ul>
        <p className="text-gray-600">
          Les montants sont dans la devise de vos tarifs. La liste affiche Nom, Catégorie, Coût, Prix et Facturation ; faites-y une recherche,
          dupliquez ou supprimez une ligne, ou importez et exportez-la en CSV comme vos autres tarifs.
        </p>
        <ScreenshotPlaceholder caption="The Extras list: Name, Category, Cost, Price and Charged for each extra" />
        <Tip>
          Un extra sans coût ni prix, ou avec un prix mais sans coût, rend un devis incomplet &mdash; renseignez
          le coût pour que la marge soit juste.
        </Tip>
      </section>

      {/* B2B */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Dans un devis B2B</h2>
        <p className="text-gray-600">
          Dans le <Link href={fr('/docs/b2b-pricing')} className="text-primary-600 hover:underline">calculateur B2B</Link>, cochez
          des extras dans la liste <strong>Extras</strong>. Chacun affiche son prix (« prix fixé à 30 », « coût de 20 +
          marge » ou « sans prix ») et indique s’il est par personne ou par réservation. Les extras choisis
          apparaissent sur des lignes marquées <strong>Extra</strong> (ou <strong>Extra &middot; prix fixé</strong>) et sont compris
          dans le prix du devis, pour chaque taille de groupe de la grille de tarifs.
        </p>
      </section>

      {/* Booking */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Dans une réservation</h2>
        <p className="text-gray-600 mb-3">
          Le panneau <strong>Extras et surclassements</strong> d’une réservation rassemble tout ce qui est vendu en plus du voyage.
          <strong> Ajouter</strong> propose deux onglets :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Du catalogue</strong> &mdash; vos extras, les <strong>Options de ce programme</strong> (les prestations facultatives définies pour le circuit dans Gestion des circuits) et les extras des sites. Chacun a les boutons <strong>Ajouter</strong> et <strong>En surclassement</strong>.</li>
          <li><strong>Saisir à la main</strong> &mdash; un élément ponctuel, comme <strong>Supplément</strong> ou comme <strong>Surclassement</strong></li>
        </ul>
        <p className="text-gray-600 mb-3">
          Un <strong>surclassement</strong> a pour prix la <strong>différence</strong> &mdash; ce que le voyageur paie en plus
          de ce qui est déjà compris, et non le nouveau prix. Les prix sont dans la devise de la réservation : un prix fixé est
          converti depuis la devise de vos tarifs, et un coût est augmenté de votre marge par défaut.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">De la demande à la vente</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li><strong>En attente d’un prix</strong> &mdash; un voyageur l’a demandé ; cliquez sur <strong>Fixer le prix</strong></li>
          <li><strong>Proposé au client</strong> &mdash; vous l’avez proposé à un prix donné</li>
          <li><strong>Accepté par le client</strong> &mdash; il a dit oui</li>
          <li><strong>Vendu</strong> &mdash; vous avez cliqué sur <strong>Confirmer</strong></li>
        </ol>
        <p className="text-gray-600 mt-3">
          Seul <strong>Confirmer</strong> change ce qui est dû : l’extra s’ajoute au total et au solde du voyage (l’acompte
          reste le même &mdash; les extras se règlent avec le solde) et à la liste des prestations des fournisseurs. Un extra peut
          aussi être <strong>Refusé</strong> ou <strong>Retiré</strong> ; un extra vendu est retiré, pas supprimé.
          Seuls les responsables et les administrateurs peuvent confirmer un extra ou retirer un extra vendu ; les membres fixent les prix, proposent et refusent.
        </p>
        <Tip>
          Un extra confirmé dans une autre devise que celle de la réservation ne s’ajoute pas au total du voyage &mdash; le panneau
          l’indique. Facturez-le à part.
        </Tip>
      </section>

      {/* From a chat */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Depuis une conversation ou un e-mail</h2>
        <p className="text-gray-600 mb-3">
          Quand un client qui a un voyage à venir vous écrit, sa réservation s’affiche au-dessus de la conversation dans la boîte de réception.
          Cliquez-y sur <strong>Extras</strong> pour en ajouter un sans quitter la conversation, ou sur <strong>Ajouter comme extra</strong> sous
          son message WhatsApp. Les mots du client sont conservés avec l’extra, pour votre équipe seulement.
        </p>
        <p className="text-gray-600 mb-3">
          Autoura lit aussi les nouveaux messages de ces clients. Quand l’un d’eux demande quelque chose, ou dit oui à votre offre,
          et que cela ne figure pas dans la réservation, l’élément attend sous <strong>Dans les messages du client, pas encore dans la
          réservation</strong>, dans la conversation, dans la réservation et sur votre tableau de bord. Choisissez <strong>Ajouter</strong>,
          <strong> Marquer comme accepté</strong> pour une offre déjà présente, ou <strong>Ce n’est pas un extra</strong>.
        </p>
        <p className="text-gray-600">
          <strong>Rédiger l’offre</strong> place l’extra et son prix dans la zone de message ; vous relisez et vous envoyez.
          Rien n’est envoyé, ajouté ou facturé tout seul, et c’est toujours <strong>Confirmer</strong> qui change le total.
        </p>
        <Tip>
          Pour cela, la conversation doit être liée au client de la réservation, ou les deux doivent avoir le même numéro de téléphone ou la même adresse
          e-mail. S’il y a plusieurs voyages à venir, vérifiez la réservation affichée : un nouveau message est rattaché au voyage le plus proche.
        </Tip>
      </section>

      {/* Invoices */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Dans les factures et sur la page du voyage</h2>
        <p className="text-gray-600">
          Les extras confirmés qui ne sont pas encore facturés s’ajoutent à la facture suivante, chacun sur sa ligne (avec la mention « (upgrade) »
          pour un surclassement) &mdash; jamais à une facture d’acompte, et seulement dans la devise de la facture. Une fois facturé,
          un extra ne peut plus être modifié. Le total affiché sur la page du voyage partagée avec le client comprend les extras confirmés.
        </p>
      </section>

      {/* Portal */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Dans le portail du voyageur</h2>
        <p className="text-gray-600">
          Les voyageurs voient vos offres sous <strong>Options et améliorations</strong> et répondent <strong>Oui, ajouter</strong> ou
          <strong> Non merci</strong> &mdash; un oui devient « Accepté par le client », et rien n’est facturé tant que vous
          n’avez pas confirmé. Ils peuvent aussi demander autre chose (<strong>Envoyer la demande</strong>) : la demande vous parvient avec le statut
          « En attente d’un prix » et une notification. Une fois les informations de la réservation verrouillées, les nouvelles demandes sont
          refusées, mais les voyageurs peuvent encore répondre aux offres que vous avez déjà faites.
        </p>
      </section>

      <DocPager href="/docs/extras" language="fr" />
    </div>
  )
}
