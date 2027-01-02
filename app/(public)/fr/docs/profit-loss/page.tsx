// French copy of app/(public)/docs/profit-loss/page.tsx. English as of: a6cb86fd0c97
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/profit-loss', 'fr')

export default function ProfitLossPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Compte de résultat</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Compte de résultat</h1>
      <p className="text-gray-600 mb-8">
        Ce que chaque voyage a réellement rapporté : ses recettes, moins ses coûts, plus ou moins ses commissions, voyage par
        voyage et pour l’ensemble. Le <strong>Compte de résultat</strong> se trouve dans Finances, pour les responsables et les administrateurs.
      </p>

      {/* What a trip earns */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce que rapporte un voyage</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Ses factures</strong>, hors taxes, dès qu’il existe une facture standard ou finale. La TVA est collectée pour l’État : ce n’est pas un revenu.</li>
          <li><strong>Son devis</strong> (plus les extras vendus sur la réservation) tant que rien n’est facturé, ou que seuls des acomptes le sont : un acompte de 20 % n’est pas le chiffre d’affaires du voyage. Si les acomptes dépassent le devis, ce sont les acomptes qui comptent. Le montant porte alors la mention <strong>devis</strong>.</li>
          <li><strong>Un voyage annulé</strong> ne rapporte que ce qui a été facturé. Si rien n’a été facturé, il ne rapporte rien, et tous ses coûts sont une perte.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Les factures annulées ne sont pas comptées. Les brouillons le sont : émettez-les ou annulez-les pour que le chiffre reste juste.
        </p>
      </section>

      {/* What it cost */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce qu’il a coûté, et ses commissions</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Les dépenses</strong> liées au voyage, payées ou non. Les dépenses refusées ne sont pas comptées.</li>
          <li><strong>Les extras vendus</strong> sur la réservation du voyage : tant que leur fournisseur n’a pas confirmé, leur coût fournisseur compte comme un coût ; une fois la confirmation reçue, la dépense du fournisseur le remplace, si bien qu’il n’est jamais compté deux fois.</li>
          <li><strong>Les commissions</strong> du voyage : celles à recevoir s’ajoutent au bénéfice, celles à verser s’en déduisent. Une commission à recevoir contestée n’est pas comptée (vous ne toucherez peut-être jamais cet argent) ; une commission à verser contestée l’est quand même (vous la paierez probablement). Les commissions annulées ne sont pas comptées.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Les factures fournisseurs ne sont pas lues : leur coût figure dans les dépenses dont elles sont rapprochées.
        </p>
      </section>

      {/* The list */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La page Compte de résultat</h2>
        <p className="text-gray-600 mb-3">Huit cartes en haut :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Total des voyages</strong>, <strong>Chiffre d’affaires total</strong>, <strong>Total des dépenses</strong> (y compris le coût fournisseur des extras que leur fournisseur n’a pas encore confirmés)</li>
          <li><strong>Commission nette</strong> &mdash; avec, en dessous, les commissions reçues et versées</li>
          <li><strong>Bénéfice brut</strong> et <strong>Marge moyenne</strong> &mdash; le bénéfice rapporté au chiffre d’affaires, pour les voyages affichés</li>
          <li><strong>Rentables</strong> et <strong>En perte</strong> &mdash; le nombre de voyages bénéficiaires et déficitaires</li>
        </ul>
        <p className="mt-3 text-gray-600 mb-3">
          En dessous, tous les voyages avec leur chiffre d’affaires, leurs coûts, leur commission, leur bénéfice et leur marge, 15 par page. Recherchez ; filtrez par statut du
          voyage et par dates (un voyage est dans la période dès que l’un de ses jours s’y trouve) ; triez par date, bénéfice ou marge.
          Le tri par bénéfice se fait dans la devise de votre agence : des voyages dans des devises différentes restent comparables.
        </p>
        <DocScreenshot src="/docs/profit-loss/pl-overview.webp" alt="Vue d’ensemble du compte de résultat, avec huit cartes de synthèse, les filtres et la liste des voyages" />
      </section>

      {/* Per-trip */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Le compte de résultat d’un voyage</h2>
        <p className="text-gray-600 mb-3">
          Cliquez sur un voyage. La page tient en une équation, <strong>Chiffre d’affaires &minus; Dépenses &plusmn; Commission = Bénéfice</strong>,{' '}
          avec la marge du voyage.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Chiffre d’affaires</strong> &mdash; comme ci-dessus, avec une mention quand il s’agit du devis ; en dessous, ce qui a été payé.</li>
          <li><strong>Dépenses</strong> &mdash; avec ce qui est encore en attente, et le coût fournisseur des extras que leur fournisseur n’a pas encore confirmés.</li>
          <li><strong>Commission</strong> &mdash; le montant net, avec les commissions reçues et versées en dessous.</li>
        </ul>
        <p className="mt-3 text-gray-600">
          Plus bas : les dépenses par catégorie, les dépenses et les factures du voyage (chacune dans sa propre devise), et les informations du voyage.
        </p>
        <DocScreenshot src="/docs/profit-loss/trip-pl.webp" alt="Compte de résultat d’un voyage, avec l’équation Chiffre d’affaires − Dépenses ± Commission, la marge et le détail par blocs" />
      </section>

      {/* Currency */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Devises</h2>
        <p className="text-gray-600 mb-3">
          Chaque voyage est calculé dans sa propre devise : une dépense, une facture ou une commission dans une autre devise est convertie
          au taux de sa date (la date de paiement si elle est payée). Les cartes convertissent tous les voyages dans{' '}
          <strong>la devise de votre agence</strong>, au taux de la date de début du voyage. Un bandeau signale quand les chiffres ne sont pas
          exacts :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Converti au taux du jour</strong> &mdash; aucun taux n’était enregistré à la date voulue</li>
          <li><strong>Non compté</strong> &mdash; aucun taux n’existe pour cette devise : la marge affichée est donc meilleure qu’en réalité ; le voyage est signalé</li>
          <li><strong>Voyages non convertis</strong> &mdash; ils ne sont pas comptés dans les cartes</li>
          <li><strong>Commissions indisponibles</strong> &mdash; elles n’ont pas pu être lues</li>
        </ul>
        <Tip>
          Si les factures ou les dépenses ne peuvent pas être lues, le rapport le dit et n’affiche rien, plutôt que de montrer des chiffres incomplets.
        </Tip>
      </section>

      {/* Reports */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Rapports</h2>
        <p className="text-gray-600">
          Tous vos voyages réunis se trouvent dans l’onglet <strong>Finances</strong> des <strong>Rapports</strong> : ce qui a été vendu et encaissé,
          ce que doivent encore les clients et ce que vous devez aux fournisseurs, le bénéfice par voyage et
          les entrées et sorties d’argent par mois, pour la période de votre choix, avec un CSV pour votre comptable. Cet onglet est décrit dans{' '}
          <Link href={fr('/docs/analytics-reports')} className="text-primary-600 hover:underline">Rapports</Link>.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/profit-loss" language="fr" />
    </div>
  )
}
