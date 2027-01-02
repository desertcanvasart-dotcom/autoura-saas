// French copy of app/(public)/docs/expenses-commissions/page.tsx. English as of: de8eed9796c2
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/expenses-commissions', 'fr')

const CATEGORIES = [
  'Guide', 'Chauffeur', 'Hôtel/Hébergement', 'Croisière sur le Nil', 'Transport', 'Vols', 'Billets d’entrée', 'Repas',
  'Activités et excursions', 'Personnel d’aéroport', 'Personnel d’hôtel', 'Agent d’assistance', 'Pourboires', 'Permis et autorisations', 'Péages',
  'Stationnement', 'Carburant', 'Autre',
]

export default function ExpensesCommissionsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Dépenses et commissions</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Dépenses et commissions</h1>
      <p className="text-gray-600 mb-8">
        Ce que vous coûte un voyage, et les commissions que vous touchez ou que vous devez. Autoura ne suit que l’argent des voyages : les frais de bureau, comme le loyer, les salaires ou les logiciels, relèvent de votre comptabilité. Dépenses et commissions alimentent le{' '}
        <Link href={fr('/docs/profit-loss')} className="text-primary-600 hover:underline">compte de résultat</Link> de chaque voyage.
      </p>

      {/* Adding an expense */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ajouter une dépense</h2>
        <p className="text-gray-600 mb-3">
          Dans <strong>Dépenses</strong>, cliquez sur <strong>Ajouter une dépense</strong> &mdash; ou, dans un voyage, sur <strong>Ajouter une dépense</strong>,
          qui la rattache à ce voyage. Ensuite :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Catégorie</strong> &mdash; une parmi {CATEGORIES.length} : {CATEGORIES.join(', ')}.</li>
          <li><strong>Fournisseur</strong> &mdash; pour les catégories payées à un fournisseur, choisissez l’un des vôtres qui joue ce rôle (vos restaurants pour un repas, vos hôtels pour un hôtel) ; sinon, saisissez un nom. Le type de fournisseur est déduit de la catégorie.</li>
          <li><strong>Montant</strong> (supérieur à 0) et <strong>devise</strong> &mdash; toutes les devises prises en charge, en commençant par celle de votre agence.</li>
          <li><strong>Date de la dépense</strong>, <strong>description</strong> et <strong>notes</strong>.</li>
          <li><strong>Voyage</strong> &mdash; facultatif ; rattachez la dépense à un voyage pour qu’elle compte dans son compte de résultat.</li>
          <li><strong>Lien du reçu</strong> &mdash; un lien web (http ou https) vers le reçu, par exemple dans Google Drive. Ce formulaire accepte un lien, pas un fichier. (Les reçus de la <Link href={fr('/docs/bookings')} className="text-primary-600 hover:underline">caisse du voyage</Link> et les justificatifs des paiements aux fournisseurs s’importent dans l’application.)</li>
          <li><strong>Statut</strong> &mdash; En attente, Approuvée, Payée ou Refusée. Une fois la dépense approuvée ou payée, le mode de paiement (Espèces, Virement bancaire, Carte bancaire, PayPal, Carte de l’entreprise), la date et la référence apparaissent. Une dépense payée sans date de paiement prend la date du jour.</li>
        </ul>
        <p className="text-gray-600 mt-3">Cliquez sur <strong>Ajouter une dépense</strong> (ou sur <strong>Mettre à jour la dépense</strong> si vous la modifiez).</p>
        <DocScreenshot src="/docs/expenses-commissions/expenses-list.webp" alt="Page Dépenses avec les totaux, la recherche et la liste des dépenses avec leurs catégories, fournisseurs et statuts" />
      </section>

      {/* Managing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Gérer les dépenses</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Filtres</strong> &mdash; recherche, statut, catégorie, type de fournisseur et période.</li>
          <li><strong>Vues</strong> &mdash; une liste, une grille et un graphique des dépenses par catégorie (pour chaque devise).</li>
          <li><strong>Marquer comme payée</strong> &mdash; sur une dépense approuvée de la liste. Une dépense en attente doit d’abord être approuvée.</li>
          <li><strong>Exporter en CSV</strong> &mdash; la liste telle qu’elle est filtrée, prête pour Excel (y compris les textes en alphabet non latin).</li>
          <li><strong>La page de la dépense</strong> &mdash; cliquez sur une dépense pour voir ses détails, son voyage et le lien vers son reçu ; <strong>Modifier</strong> ouvre le formulaire.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Quand un fournisseur accepte une prestation dans l’onglet <strong>Fournisseurs</strong> d’une réservation, sa dépense est ajoutée pour vous, dans
          la devise où ce fournisseur est payé &mdash; la sienne si sa ligne de l’itinéraire a été chiffrée dans cette devise (EGP pour un guide,
          USD pour une croisière sur le Nil), sinon celle du voyage. Tant qu’elle est en attente, elle suit le coût, la devise et la date
          du fournisseur ; une fois approuvée, payée ou refusée, elle ne change plus. <strong>Marquer comme payée</strong>, dans l’onglet À payer des factures fournisseurs, la fait passer à Payée,
          et <strong>Annuler</strong>, au même endroit, revient en arrière. Ce qu’un guide ou un représentant a payé avec la <strong>caisse du voyage</strong> devient une dépense payée
          du voyage une fois accepté.
        </p>
      </section>

      {/* Roles */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qui peut faire quoi</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Les membres</strong> ajoutent et modifient des dépenses (dans leurs voyages ou dans la page Dépenses).</li>
          <li><strong>Les responsables et les administrateurs</strong> les approuvent, les paient, les refusent et les suppriment, et ont accès aux commissions.</li>
          <li><strong>Les utilisateurs en lecture seule</strong> ne voient ni les unes ni les autres.</li>
        </ul>
        <Tip>
          Rattachez chaque coût à son voyage : une dépense sans voyage ne compte dans le compte de résultat d’aucun voyage ni dans aucun chiffre de Finances.
        </Tip>
      </section>

      {/* Commissions */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Commissions</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>À encaisser</strong> &mdash; une commission qu’on vous verse, par exemple un hôtel ou une boutique pour les clients que vous amenez.</li>
          <li><strong>À payer</strong> &mdash; une commission que vous devez, par exemple à un agent ou à un partenaire qui a vendu le voyage.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Générées à partir d’un voyage</h3>
        <p className="text-gray-600">
          Dans un itinéraire, <strong>Générer les commissions</strong> les crée à partir de ses prestations et des réglages de commission
          de leurs fournisseurs : un fournisseur qui vous paie donne une commission à encaisser, calculée sur ce que coûte sa prestation ; un fournisseur
          que vous payez donne une commission à payer, calculée sur votre bénéfice sur la prestation ; et une prestation marquée comme vendue par quelqu’un verse à ce vendeur
          son pourcentage de votre bénéfice. Une prestation n’est traitée qu’une fois &mdash; relancer l’opération n’ajoute rien. Les prestations
          impossibles à calculer (sans taux, sans coût, sans bénéfice) sont listées avec le motif.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Ajoutées à la main</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Dans <strong>Commissions</strong>, cliquez sur <strong>Ajouter une commission</strong>.</li>
          <li>Choisissez <strong>À encaisser</strong> ou <strong>À payer</strong> et une catégorie : Hôtel, Achats, Restaurant, Transport, Croisière, Site, Excursion facultative, Activité, Spectacle ou événement, Spa et bien-être, Recommandation d’agent, Partenaire ou Autre.</li>
          <li>Saisissez le montant de base et le taux &mdash; le montant est calculé &mdash; ou directement le montant, et sa devise (au départ, celle de votre agence).</li>
          <li>Rattachez un fournisseur et un voyage si vous le souhaitez ; indiquez les dates, l’origine et le statut : En attente, Facturée, Reçue, Payée, Annulée ou Contestée.</li>
        </ol>
        <p className="text-gray-600 mt-3">Tous les champs peuvent être changés avec <strong>Modifier</strong>.</p>
        <DocScreenshot src="/docs/expenses-commissions/commissions-list.webp" alt="Page Suivi des commissions avec les cartes de synthèse, les filtres et la liste des commissions" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Les suivre</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Cartes : <strong>À encaisser</strong>, <strong>À payer</strong>, <strong>En attente d’encaissement</strong>, <strong>En attente de paiement</strong>, <strong>Reçu</strong>, <strong>Versé</strong> et <strong>Net</strong>, pour chaque devise. Les commissions annulées ne sont pas comptées ; tout ce qui n’est pas encore reçu ou payé est en attente.</li>
          <li>Filtrez par type, catégorie ou statut ; recherchez par origine, description, fournisseur ou voyage.</li>
          <li>La coche règle une commission en attente, facturée ou contestée : <strong>Marquer comme reçue</strong> pour une commission à encaisser, <strong>Marquer comme payée</strong> pour une commission à payer.</li>
        </ul>
      </section>

      {/* Pointer */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">À encaisser, à payer et factures fournisseurs</h2>
        <p className="text-gray-600">
          L’ancienneté de ce que doivent les clients (l’onglet Impayées des factures) et de ce que vous devez (l’onglet Dépenses à payer des factures fournisseurs), ainsi que le rapprochement des factures fournisseurs avec les dépenses, sont expliqués dans{' '}
          <Link href={fr('/docs/invoices-payments')} className="text-primary-600 underline hover:text-primary-700">Factures et paiements</Link>.
        </p>
      </section>

      {/* Reports */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Rapports</h2>
        <p className="text-gray-600 mb-3">
          L’onglet <strong>Finances</strong> de <strong>Rapports</strong> (responsables et administrateurs) ne compte une dépense que si elle appartient à un voyage : un pourboire versé le jour même s’ajoute aux coûts de ce voyage, et une dépense créée à partir de la ligne d’un fournisseur dans une réservation remplace le prix prévu au devis pour ce fournisseur. Consultez <Link href={fr('/docs/analytics-reports')} className="text-primary-600 hover:underline">Rapports</Link>.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/expenses-commissions" language="fr" />
    </div>
  )
}
