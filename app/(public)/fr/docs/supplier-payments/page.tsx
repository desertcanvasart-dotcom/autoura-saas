// French copy of app/(public)/docs/supplier-payments/page.tsx. English as of: 6aeff61ae85d
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/supplier-payments', 'fr')

export default function SupplierPaymentsDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Paiements aux fournisseurs</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Paiements aux fournisseurs</h1>
      <p className="text-gray-600 mb-4">
        Les paiements aux fournisseurs montrent ce que vous devez à chaque fournisseur pour vos réservations, et pour quand. Vous enregistrez chaque paiement au moment où vous le faites, et Autoura vous prévient avant tout retard. Ouvrez <strong>Factures fournisseurs</strong> dans le menu latéral (Finances) et choisissez l’onglet <strong>À payer</strong>.
      </p>
      <p className="text-gray-600 mb-4">
        Autoura enregistre les paiements. Il n’envoie pas d’argent.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce que contient la liste</h2>
        <p className="text-gray-600 mb-3">
          Toutes les lignes fournisseurs d’une réservation y figurent : hôtels, croisières sur le Nil, guides, transport, restaurants, activités, billets et vols. Vous voyez une ligne par fournisseur, avec le nombre de prestations, la prochaine échéance et ce qui reste à payer. Cliquez sur un fournisseur pour voir le détail.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Le montant est le coût confirmé. Avant la confirmation, c’est le coût du devis, avec la mention <em>estimation</em></li>
          <li>Les totaux en haut montrent ce qui est <strong>En retard</strong>, à payer dans les <strong>7 prochains jours</strong>, dans les <strong>30 prochains jours</strong> et <strong>Plus tard</strong></li>
          <li>Recherchez par fournisseur, numéro de réservation ou prestation. Les filtres affichent <strong>Tous</strong>, <strong>En retard</strong>, <strong>Cette semaine</strong> ou <strong>Ce mois-ci</strong></li>
          <li>Les lignes encore sans fournisseur sont regroupées par type, par exemple « Transport : aucun fournisseur choisi »</li>
          <li>Une ligne qui n’a pas encore de prix affiche <strong>Pas encore de prix</strong></li>
        </ul>
        <p className="text-gray-600 mb-3">Certaines lignes n’y figurent pas :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>vos propres voitures et votre propre personnel ;</li>
          <li>les lignes refusées ou annulées avant tout paiement ;</li>
          <li>ce qu’un guide ou un représentant paie avec la <Link href={fr('/docs/trip-cash')} className="text-primary-600 hover:underline">caisse du voyage</Link>.</li>
        </ul>
        <p className="text-gray-600">
          L’onglet <strong>Fournisseurs</strong> de la réservation donne la même information sous chaque ligne : combien payer et pour quand (« Payer EGP 2,400 avant le 5 janv. »), ou <strong>Payé</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">À payer, Factures et Dépenses à payer</h2>
        <p className="text-gray-600 mb-3">Factures fournisseurs a trois onglets. Ils répondent à des questions différentes :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>À payer</strong> &mdash; ce que vous devez pour les lignes fournisseurs de chaque réservation, et le jour où chaque paiement est dû. C’est ici que vous enregistrez ce que vous avez payé</li>
          <li><strong>Factures</strong> &mdash; les factures que les fournisseurs vous ont envoyées, rapprochées de vos coûts</li>
          <li><strong>Dépenses à payer</strong> &mdash; les <Link href={fr('/docs/expenses-commissions')} className="text-primary-600 hover:underline">dépenses</Link> que vous avez enregistrées et qui ne sont pas encore payées, par fournisseur et par ancienneté, qu’une facture soit arrivée ou non</li>
        </ul>
        <p className="text-gray-600">
          À payer part de la réservation : vous n’avez besoin ni d’une facture ni d’une dépense pour voir ce que vous devez. Pour en savoir plus sur Factures et Dépenses à payer, voir <Link href={fr('/docs/invoices-payments')} className="text-primary-600 hover:underline">Factures et paiements</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quand un paiement est dû</h2>
        <p className="text-gray-600 mb-3">
          L’échéance vient d’un délai de paiement. Autoura utilise celui du fournisseur s’il en a un. Sinon, il utilise le délai de votre entreprise pour ce type de prestation.
        </p>
        <p className="text-gray-600 mb-3">Les délais de départ :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Hôtels</strong> &mdash; 14 jours avant la prestation</li>
          <li><strong>Croisières sur le Nil</strong> &mdash; 25 % à la confirmation, le reste 30 jours avant la prestation</li>
          <li><strong>Guides</strong> &mdash; au plus tard le 5 du mois suivant</li>
          <li><strong>Transport</strong> &mdash; 7 jours après la prestation</li>
          <li><strong>Restaurants, activités et billets d’entrée</strong> &mdash; le jour même</li>
          <li><strong>Vols</strong> &mdash; à la confirmation</li>
        </ul>
        <p className="text-gray-600 mb-3">Il y a trois façons de changer une échéance :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Les délais de votre entreprise</strong> &mdash; ouvrez <strong>Délais de paiement par type de prestation</strong> en bas d’À payer. Un délai peut être un nombre de jours avant la prestation, le jour même, un nombre de jours après, chaque mois au jour de votre choix, ou à la confirmation, avec un pourcentage d’acompte si vous le souhaitez. Seuls les administrateurs peuvent les changer</li>
          <li><strong>Le délai d’un fournisseur</strong> &mdash; ouvrez le fournisseur et cliquez sur <strong>modifier</strong> à côté de son délai. <strong>Utiliser le délai de l’entreprise</strong> annule ce changement</li>
          <li><strong>Une seule ligne</strong> &mdash; cliquez sur le crayon à côté de l’échéance de la ligne et choisissez un jour. <strong>Utiliser le délai prévu</strong> annule ce changement</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Enregistrer un paiement</h2>
        <p className="text-gray-600 mb-3">
          Ouvrez le fournisseur, cochez les lignes que couvre le paiement et cliquez sur <strong>Marquer comme payée</strong>. Un paiement se fait dans une seule devise : cochez donc des lignes de la même devise. La fenêtre vous demande :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>le montant et le jour du paiement ;</li>
          <li>le moyen : virement bancaire, espèces, carte, InstaPay ou autre ;</li>
          <li>une référence et une note, si vous le souhaitez ;</li>
          <li>un justificatif, si vous le souhaitez : une photo ou un PDF du virement. Il reste privé.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          <strong>Paiements partiels.</strong> Vous pouvez payer moins que ce qui est dû. Le reste demeure dû. Un paiement qui couvre plusieurs lignes va d’abord à celle dont l’échéance est la plus proche. Pour une croisière, il règle d’abord l’acompte. Si le fournisseur vous a accordé une remise, cochez <strong>Plus rien à payer</strong>, et la ligne est soldée.
        </p>
        <p className="text-gray-600 mb-3">
          Quand une ligne est entièrement payée, sa dépense devient payée, pour le montant que vous avez réellement payé.
        </p>
        <p className="text-gray-600">
          <strong>Une erreur ?</strong> Ouvrez <strong>Paiements des 90 derniers jours</strong>, sous la liste, et cliquez sur Annuler à côté du paiement. Ses lignes sont de nouveau dues. Chaque paiement y a aussi un lien vers son justificatif.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les anciens voyages déjà payés</h2>
        <p className="text-gray-600 mb-3">
          Les voyages antérieurs au suivi de vos paiements dans Autoura apparaissent en retard. Pour les retirer, cliquez sur <strong>Les marquer comme déjà payées</strong> sous la liste et choisissez un jour (par défaut, il y a 60 jours). Autoura indique le nombre de lignes et le montant, puis retire de la liste toutes les lignes encore dues pour une prestation antérieure à ce jour.
        </p>
        <p className="text-gray-600">
          Aucun paiement n’est enregistré, et les coûts des voyages ne changent pas. Ces lignes ne comptent plus non plus parmi les sommes dues dans Rapports &rsaquo; Finances. Cliquez sur <strong>Annuler</strong> dans le message qui suit pour les rétablir.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Rappels</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>À traiter</strong>, sur le <Link href={fr('/docs/dashboard')} className="text-primary-600 hover:underline">tableau de bord</Link>, montre chaque réservation dont un paiement fournisseur est en retard ou dû dans les 3 prochains jours, par exemple « Demo Guide, EGP 2,400 depuis le 5 déc. ». Les lignes en retard sont urgentes. Une ligne ouvre l’onglet Fournisseurs de la réservation</li>
          <li><strong>La cloche</strong> sonne le matin. Le lundi, elle indique ce qui est dû dans la semaine et ce qui est en retard, avec 5 lignes au maximum. Les autres jours, elle ne sonne que si un paiement est passé en retard la veille. S’il n’y a rien à signaler, elle ne dit rien</li>
        </ul>
        <p className="text-gray-600">
          Les responsables et les administrateurs voient toutes les réservations et reçoivent les alertes de chacune. Le reste du personnel voit les réservations qui lui sont attribuées.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La page Finances selon les échéances</h2>
        <p className="text-gray-600">
          Dans <Link href={fr('/docs/analytics-reports')} className="text-primary-600 hover:underline">Rapports &rsaquo; Finances</Link>, <strong>À payer</strong> et <strong>Dû aux fournisseurs</strong> suivent les mêmes échéances, moins les paiements partiels : en retard, dû dans les 30 prochains jours, dû dans 31 à 90 jours, et plus tard. Un paiement partiel compte comme de l’argent sorti le mois où vous l’avez versé.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Le relevé mensuel d’un fournisseur</h2>
        <p className="text-gray-600 mb-3">
          Un relevé montre tout ce qu’un guide, un chauffeur ou tout autre fournisseur a fait pour vous en un mois. Cliquez sur <strong>Relevé</strong> à côté de la recherche et choisissez le fournisseur, ou cliquez sur <strong>Relevé</strong> dans la ligne d’un fournisseur. Ceux que vous avez entièrement payés sont aussi dans la liste.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>chaque prestation, avec sa date, sa réservation, son montant (les estimations sont signalées), ce qui est payé et ce qui reste ;</li>
          <li>les totaux par devise ;</li>
          <li>les paiements que vous lui avez faits ce mois-là, avec le moyen et la référence.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Il s’ouvre sur le mois dernier. Les flèches permettent de changer de mois.
        </p>
        <p className="text-gray-600">
          Pour l’envoyer, cliquez sur <strong>Copier pour WhatsApp</strong> et collez-le dans votre conversation avec le fournisseur. Il est signé du nom de votre entreprise. Vous pouvez aussi cliquer sur <strong>Imprimer</strong> pour obtenir une page nette.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Devises</h2>
        <p className="text-gray-600">
          Chaque ligne reste dans sa propre devise, celle dans laquelle le fournisseur est payé. Les montants ne sont jamais convertis. Les totaux sont affichés séparément pour chaque devise, par exemple « EGP 12,000 + USD 300 ».
        </p>
        <Tip>
          Enregistrez chaque paiement le jour où vous le faites, avec une photo du virement. La liste, les rappels et le relevé du fournisseur restent ainsi exacts.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qui peut faire quoi</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Les responsables et les administrateurs voient À payer. Ils enregistrent et annulent des paiements, changent des échéances, donnent son propre délai à un fournisseur, marquent d’anciens voyages comme payés et préparent des relevés</li>
          <li>Seuls les administrateurs changent les délais de paiement de l’entreprise</li>
          <li>Le reste du personnel voit les rappels des réservations qui lui sont attribuées, et ce qu’il faut payer dans l’onglet Fournisseurs d’une réservation</li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/supplier-payments" language="fr" />
    </div>
  )
}
