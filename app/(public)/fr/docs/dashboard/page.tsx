// French copy of app/(public)/docs/dashboard/page.tsx. English as of: a7b6f2d656b8
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/dashboard', 'fr')

export default function DashboardPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Tableau de bord</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-6">Tableau de bord</h1>
      <p className="text-gray-600 mb-8">
        Le tableau de bord est votre point de départ : ce qui part bientôt, ce que doivent les clients, ce qui attend une réponse et ce qu’il faut
        régler avant le voyage d’un groupe. Les dates sont calculées dans le fuseau horaire de votre entreprise (Paramètres &rsaquo; Entreprise et marque &rsaquo; Entreprise).
      </p>

      <DocScreenshot src="/docs/dashboard/full-dashboard.webp" alt="Tableau de bord avec le message d’accueil, quatre cartes d’action, À traiter et les contrats fournisseurs qui vont expirer" />

      {/* Action Cards */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Cartes d’action</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Départs dans les 14 jours</strong> &mdash; les réservations actives (ni terminées ni annulées) qui partent aujourd’hui ou dans les 14 prochains jours, avec la date la plus proche. Ouvre <strong>Réservations</strong>.</li>
          <li><strong>À encaisser</strong> &mdash; ce que les clients doivent encore sur les factures envoyées, consultées, payées en partie et en retard, avec un total <em>par devise</em> (une facture en EGP et une facture en USD donnent deux montants, jamais additionnés) et le nombre de factures en retard. Ouvre <strong>Factures</strong>.</li>
          <li><strong>Réponse attendue</strong> &mdash; les nouveaux messages sans réponse de la boîte de réception, par e-mail et WhatsApp.</li>
          <li><strong>Devis en attente du client</strong> &mdash; les devis B2C envoyés ou consultés et encore sans réponse, avec le nombre de ceux qui n’ont pas eu de réponse depuis 5 jours ou plus, ou qui ont expiré.</li>
        </ul>
        <Tip>
          Un chiffre qui n’a pas pu être chargé affiche un tiret (&mdash;), jamais un zéro, et un bandeau indique lequel.
        </Tip>
      </section>

      {/* Needs attention */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">À traiter</h2>
        <p className="text-gray-600 mb-3">
          Ce qu’il faut régler pour vos prochains voyages, regroupé par voyage, chaque point avec un lien vers l’écran où le régler. Ce sont les mêmes contrôles que la <strong>Vérification du voyage</strong> de la réservation (voir <Link href={fr('/docs/bookings')} className="text-primary-600 hover:underline">Réservations</Link>) :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>un solde impayé dont l’échéance est atteinte ou tombe dans les 14 jours ;</li>
          <li>des voyageurs dont les informations de passeport ou la date de naissance manquent ;</li>
          <li>un vol d’arrivée ou de départ manquant ou incomplet ;</li>
          <li>des hôtels, croisières, guides et voitures non demandés ou non confirmés, ou un fournisseur qui a refusé ;</li>
          <li>un passeport qui expire trop tôt, ou un guide ou une voiture sur deux voyages le même jour ;</li>
          <li>une demande de modification ou un extra du portail du voyageur encore en attente ;</li>
          <li>une conversation où le client attend une réponse depuis plus de 24 heures (urgent après 48).</li>
        </ul>
        <p className="text-gray-600 mt-3">Les lignes d’argent s’affichent à côté : un <strong>paiement fournisseur</strong> en retard ou à échéance dans les 3 jours (voir <Link href={fr('/docs/invoices-payments')} className="text-primary-600 hover:underline">À payer</Link>) ; une <strong>caisse du voyage</strong> non soldée après le voyage, ou dépensée au-delà de ce qui a été remis ; et les paiements qu’un guide ou un représentant a envoyés depuis son lien, <strong>en attente de votre accord</strong> (voir <Link href={fr('/docs/bookings')} className="text-primary-600 hover:underline">Réservations</Link>).</p>
        <p className="text-gray-600 mt-3">
          <strong>Ignorer</strong> masque un point pour toute l’équipe jusqu’à ce que quelque chose y change ; <strong>Annuler</strong> le fait revenir.
        </p>
      </section>

      {/* Other panels */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Panneaux</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Contrats fournisseurs</strong> (responsables et administrateurs) &mdash; les contrats fournisseurs qui expirent dans les 60 prochains jours ou qui ont expiré au cours des 30 derniers.</li>
          <li><strong>Voyages du jour</strong> &mdash; tous les voyages en cours aujourd’hui, avec les dernières nouvelles du personnel sur place ; <strong>vue Opérations</strong> ouvre la vue complète. Voir <Link href={fr('/docs/on-the-ground')} className="text-primary-600 hover:underline">Sur le terrain</Link>.</li>
          <li><strong>Prochains départs</strong> &mdash; les cinq prochains départs, avec le solde à régler s’il y en a un.</li>
          <li><strong>Clients qui consultent leur proposition</strong> &mdash; les cinq itinéraires ouverts le plus récemment depuis un lien partagé, avec le nombre d’ouvertures et le moment. Les voyages déjà confirmés, terminés ou annulés n’y figurent pas. Un bon moment pour appeler.</li>
          <li><strong>Soldes à régler les plus élevés</strong> &mdash; les cinq plus gros soldes de factures ouvertes, chacun dans sa devise, en rouge s’il est en retard.</li>
          <li><strong>En attente de votre réponse</strong> &mdash; les trois messages sans réponse les plus récents ; cliquez pour ouvrir la boîte de réception.</li>
        </ul>
      </section>

      {/* Quick Actions */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Actions rapides</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Nouveau devis</strong> &mdash; commence un nouvel itinéraire.</li>
          <li><strong>Tarifs</strong> (ouvre la Vue d’ensemble des tarifs) et <strong>Forfaits B2B</strong> &mdash; responsables et administrateurs.</li>
          <li><strong>Clients</strong> &mdash; votre liste de clients, avec le total.</li>
        </ul>
      </section>

      {/* Roles */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce que voit chaque rôle</h2>
        <p className="text-gray-600">
          Les membres voient tout, sauf Contrats fournisseurs. Les utilisateurs en lecture seule voient le nombre de départs, de réponses et de devis, et les panneaux
          sans argent &mdash; ni À encaisser, ni soldes, ni À traiter &mdash; et aucun lien ne mène à une page qu’ils ne peuvent pas ouvrir.
        </p>
      </section>

      {/* Analytics */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Rapports</h2>
        <p className="text-gray-600">
          Le tableau de bord se limite volontairement à ce qui est à traiter <em>aujourd’hui</em>. Pour les tendances et les totaux &mdash; chiffre d’affaires, réservations et résultats dans le temps &mdash; ouvrez <strong>Rapports</strong> dans le menu latéral (juste sous Tableau de bord) ; la page s’ouvre sur l’onglet <strong>Statistiques</strong>. Voir <Link href={fr('/docs/analytics-reports')} className="text-primary-600 hover:underline">Rapports</Link>.
        </p>
        <DocScreenshot src="/docs/analytics-reports/analytics-overview.webp" alt="Rapports, onglet Statistiques, avec les chiffres clés, la liste À traiter et le chemin de la demande à la réservation" />
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/dashboard" language="fr" />
    </div>
  )
}
