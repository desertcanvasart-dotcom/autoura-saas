// French copy of app/(public)/docs/analytics-reports/page.tsx. English as of: 4bf778fd7595
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { DocScreenshot, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/analytics-reports', 'fr')

export default function AnalyticsReportsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Rapports</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Rapports</h1>
      <p className="text-gray-600 mb-8">
        Vos chiffres sont réunis sur une seule page : <strong>Rapports</strong>, en haut du menu latéral, juste sous Tableau de bord. Elle a trois onglets : <strong>Statistiques</strong> pour voir d’un coup d’œil où en est l’activité (tout le monde, lecture seule comprise), <strong>Finances</strong> pour les rapports financiers détaillés et <strong>Copilot</strong> pour les résultats de Copilot IA (ces deux derniers pour les administrateurs et les responsables). Les montants sont affichés dans la devise de votre entreprise, sauf ce que vous devez aux fournisseurs, qui reste dans la devise de chacun.
      </p>

      {/* Tabs */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les trois onglets</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Statistiques</strong> &mdash; ce qui a été réservé, ce qui est à traiter et comment les demandes deviennent des réservations. C’est l’onglet sur lequel s’ouvre Rapports.</li>
          <li><strong>Finances</strong> &mdash; l’argent de vos voyages : vendu, reçu, ce qu’on vous doit et ce que vous devez, et le bénéfice par voyage</li>
          <li><strong>Copilot</strong> &mdash; les brouillons de Copilot examinés, envoyés et modifiés (voir <Link href={fr('/docs/copilot')} className="text-primary-600 hover:underline">Copilot IA</Link>)</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Un onglet auquel vous n’avez pas accès n’est pas affiché. Chaque onglet a sa propre adresse : vous pouvez donc l’ajouter à vos favoris ; les anciens favoris vers Statistiques ou Rapports financiers ouvrent l’onglet correspondant. Vous pouvez aussi appuyer sur <strong>&#8984;K</strong> (Ctrl&nbsp;K sous Windows) et taper « rapports financiers » ou « statistiques de copilot » pour y aller directement.
        </p>
      </section>

      {/* Analytics */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Statistiques</h2>
        <p className="text-gray-600 mb-3">
          Ouvrez <strong>Rapports</strong> dans le menu latéral ; la page s’ouvre sur l’onglet <strong>Statistiques</strong>. Choisissez la période en haut à droite : les 7, 30 ou 90 derniers jours, ou la dernière année. Tous les chiffres de la page portent sur cette période.
        </p>
        <DocScreenshot src="/docs/analytics-reports/analytics-overview.webp" alt="Rapports, onglet Statistiques : la période, quatre chiffres clés, la liste À traiter, De la demande à la réservation et Réservé par semaine" />
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Réservé</strong> &mdash; les voyages confirmés et terminés, au prix affiché sur la page de chaque voyage, avec la moyenne par voyage. Un voyage compte dans la période où il a été <em>réservé</em>, et non dans celle où il a été commencé ou aura lieu. La période précédente est affichée si quelque chose y a été réservé</li>
          <li><strong>Nouvelles demandes</strong> &mdash; les personnes qui ont écrit pour la première fois pendant la période, et combien ont réservé jusqu’ici</li>
          <li><strong>Devis en attente</strong> &mdash; les voyages commencés pendant la période dont le devis est envoyé et reste sans réponse. Ce ne sont pas des réservations</li>
          <li><strong>Réponse en 2 heures</strong> &mdash; la part des nouvelles demandes qui ont reçu une première réponse dans Autoura en moins de deux heures</li>
        </ul>
      </section>

      {/* Sections */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce que contient l’onglet Statistiques</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>À traiter</strong> &mdash; les nouvelles demandes sans réponse, les clients qui ne répondent plus et que personne n’a relancés, et les devis en attente. Cliquez sur <strong>Les voir</strong> pour afficher les noms, et sur un nom pour l’ouvrir</li>
          <li><strong>De la demande à la réservation</strong> &mdash; combien de demandes ont eu une réponse, ont reçu un prix, ont abouti à une réservation et à un acompte payé, et pourquoi les autres ont été perdues</li>
          <li><strong>Réservé par semaine</strong> &mdash; les semaines commencent le lundi (UTC)</li>
          <li><strong>Rapidité de réponse</strong> &mdash; par origine ; ouvrez <strong>Semaine par semaine</strong> pour voir la tendance</li>
          <li><strong>Quand les clients ne répondent plus</strong> &mdash; ce qui s’est passé quand vous avez réécrit, et quand personne ne l’a fait</li>
          <li><strong>Anciens clients recontactés</strong> &mdash; parmi les anciens clients à qui vous avez écrit au sujet d’un nouveau voyage, combien ont répondu dans les 30 jours, demandé un voyage ou réservé, et les résultats des e-mails rédigés par un agent IA</li>
          <li><strong>Villes les plus demandées</strong> &mdash; d’après les jours des voyages commencés pendant la période, devis et brouillons compris</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Les parties sur les demandes ont besoin du <Link href={fr('/docs/sales-board')} className="text-primary-600 hover:underline">Suivi des ventes</Link>. Les montants sont affichés dans une seule devise, convertis au taux du jour où chaque voyage a été réservé ; une note orange signale quand le taux d’aujourd’hui a été utilisé ou quand un voyage n’a pas pu être compté. Si une partie ne peut pas se charger, elle l’indique au lieu d’afficher des zéros.
        </p>
      </section>

      {/* Finance */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Finances</h2>
        <p className="text-gray-600 mb-3">
          Ouvrez <strong>Rapports</strong> et choisissez l’onglet <strong>Finances</strong> (administrateurs et responsables uniquement). Il montre l’argent de vos voyages, d’après vos réservations, pour la période choisie (cette année, les 30 ou 90 derniers jours, ou les 12 derniers mois) :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Vendu</strong> &mdash; les réservations faites pendant la période, sans les annulées, comparées à la période précédente de même durée</li>
          <li><strong>Reçu</strong> &mdash; les acomptes et les paiements enregistrés sur les réservations</li>
          <li><strong>Restant dû par les clients</strong> &mdash; ce qui reste à payer sur chaque réservation ; <strong>À encaisser</strong> en donne la liste par échéance, les retards en rouge</li>
          <li><strong>Dû aux fournisseurs</strong> &mdash; les coûts fournisseurs des réservations pas encore payés, dans la devise de chaque fournisseur ; <strong>À payer</strong> les regroupe par échéance (selon les conditions de paiement de chaque fournisseur, moins les paiements partiels déjà faits : en retard, 30 prochains jours, 31 à 90 jours, plus tard) et par fournisseur</li>
          <li><strong>Bénéfice par voyage</strong> &mdash; chaque voyage réservé pendant la période : son prix de vente, son coût et ce qui reste. Le coût est ce que vous avez payé au fournisseur, sinon son prix confirmé, sinon le prix du devis (avec la mention <em>estimation</em>). Les prestations sans fournisseur dans la réservation, comme les billets d’entrée, comptent à leur prix dans le devis</li>
          <li><strong>Entrées et sorties d’argent par mois</strong> &mdash; les six derniers mois et les trois prochains ; les barres claires montrent ce qui reste dû</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Repliés en bas de la page : ce que vous devez et avez payé à vos guides, à vos chauffeurs et au transport, la <strong>caisse du voyage</strong> encore entre les mains des guides et des représentants, et la TVA des factures que vous avez envoyées. <strong>Télécharger</strong> donne à votre comptable le bénéfice par voyage et les deux listes dans un seul fichier CSV. Seul l’argent des voyages est compté : une dépense qui n’est liée à aucun voyage ne figure pas dans ces chiffres. Les totaux sont dans la devise de votre entreprise (les montants fournisseurs ci-dessus restent dans la leur) ; une note orange signale quand un montant n’avait pas de taux de change et n’a pas été compté.
        </p>
        <DocScreenshot src="/docs/analytics-reports/finance-overview.webp" alt="Rapports, onglet Finances : Vendu, Reçu, Restant dû par les clients et Dû aux fournisseurs, puis À encaisser, À payer et Bénéfice par voyage" />
        <Tip>
          <strong>Un voyage en détail ?</strong> Cliquez sur un voyage sous Bénéfice par voyage pour ouvrir son <Link href={fr('/docs/profit-loss')} className="text-primary-600 hover:underline">Compte de résultat</Link>.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/analytics-reports" language="fr" />
    </div>
  )
}
