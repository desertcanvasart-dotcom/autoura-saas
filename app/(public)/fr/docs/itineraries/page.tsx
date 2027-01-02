// French copy of app/(public)/docs/itineraries/page.tsx. English as of: 8c62da245e47
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/itineraries', 'fr')

export default function ItinerariesPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Itinéraires</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Itinéraires</h1>
      <p className="text-gray-600 mb-8">
        Un itinéraire est un voyage : ses journées, ses prestations et son prix, et tout ce qui suit, de l’envoi à la réservation, à la facturation et au déroulement du voyage. La plupart commencent dans <Link href={fr('/docs/itinerary-creation')} className="text-primary-600 hover:underline">Créer un devis</Link>.
      </p>

      {/* List */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La liste des itinéraires</h2>
        <p className="text-gray-600 mb-3">
          Ouvrez <strong>Itinéraires</strong> (section Ventes, responsables et administrateurs) :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Cartes de statut</strong> &mdash; Total, Brouillon, Envoyé, Confirmé, Terminé et Annulé ; cliquez sur l’une d’elles pour filtrer</li>
          <li><strong>N à traiter</strong> &mdash; N’affiche que les voyages qui demandent une action</li>
          <li><strong>Recherchez</strong> par nom du client, nom du voyage ou code</li>
          <li>Chaque ligne a un <strong>menu de statut</strong> et les actions Voir, Modifier et Supprimer. Passer un voyage à <strong>Confirmé</strong> crée sa réservation. Un voyage qui a des réservations, des factures, des paiements, des commissions ou des coûts ne peut pas être supprimé. C’est aussi le cas d’un voyage dont le devis est encore en cours (envoyé, consulté ou accepté) : si ce devis était erroné, passez-le à <strong>Expiré</strong> ou <strong>Refusé</strong> dans Devis, et le voyage pourra alors être supprimé avec lui. Le lien envoyé au client cesse de fonctionner.</li>
        </ul>
        <DocScreenshot src="/docs/itineraries/itinerary-list.webp" alt="Liste des itinéraires avec les cartes de statut, la recherche et une ligne par itinéraire" />
      </section>

      {/* Create */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Créer un itinéraire à la main</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Cliquez sur <strong>Nouvel itinéraire</strong></li>
          <li>Saisissez le <strong>Nom du voyage</strong>, le <strong>Nom du client</strong>, la <strong>Date de début</strong> et la <strong>Date de fin</strong> (le nombre de jours est calculé pour vous)</li>
          <li>Ajoutez l’<strong>Adresse e-mail</strong> et le <strong>Numéro de téléphone</strong> ; ils serviront plus tard à envoyer le devis</li>
          <li>Indiquez le <strong>Nombre d’adultes</strong> et d’<strong>Enfants</strong>, la <strong>Devise</strong> (EUR, USD ou GBP) et vos notes éventuelles</li>
          <li>Cliquez sur <strong>Créer l’itinéraire</strong>, puis ajoutez les journées dans l’éditeur</li>
        </ol>
        <DocScreenshot src="/docs/itineraries/new-itinerary.webp" alt="Formulaire de nouvel itinéraire avec les champs du client, du voyage, des dates, des voyageurs et de la devise" />
      </section>

      {/* Edit */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Modifier un itinéraire</h2>
        <p className="text-gray-600 mb-3">
          Ouvrez l’éditeur depuis le menu <strong>&#8943;</strong> de l’itinéraire &rarr; <strong>Modifier l’itinéraire</strong>, ou avec le crayon de la liste.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Jours</strong> &mdash; Chacun a un titre ; cliquez sur <strong>Modifier</strong> sur une journée pour indiquer sa ville, sa description et le lieu où l’on passe la nuit (<strong>Nuit à</strong>, ou <strong>Pas de nuit</strong>). Une nuit avec un hôtel réservé prend la ville de l’hôtel.</li>
          <li><strong>Réorganiser</strong> &mdash; Faites glisser la carte d’une journée par sa poignée ; les dates suivent le nouvel ordre quand vous enregistrez</li>
          <li><strong>Ajouter une journée</strong> et <strong>Retirer cette journée</strong></li>
          <li><strong>Prestations et prix</strong> &mdash; <strong>Ajouter une prestation</strong> à une journée : Transport, Guide, Billet d’entrée, Repas, Hébergement, Activité, Pourboires, Fournitures ou Frais de service, avec son fournisseur, sa quantité et son tarif</li>
          <li><strong>Chiffrer dans la grille</strong> &mdash; Enregistre le voyage et l’ouvre dans Créer un devis, qui calcule le prix de chaque prestation à partir de vos tarifs</li>
          <li><strong>Enregistrer les modifications</strong></li>
        </ul>
        <p className="text-gray-600 mt-3">
          Les informations du client, les dates, les voyageurs et la devise se modifient dans Créer un devis.
        </p>
        <ScreenshotPlaceholder caption="The itinerary editor with its day cards and the Price in Grid button" />
      </section>

      {/* Detail */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La page de l’itinéraire</h2>
        <p className="text-gray-600 mb-3">
          En haut, l’<strong>étape</strong> du voyage (Devis établi, Confirmé, Réservé, Facturé, Payé, Réalisé, Clôturé) et la liste de ce qui est à traiter. À côté :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Client</strong> &mdash; Avec E-mail, WhatsApp et Messages</li>
          <li><strong>Prix</strong> &mdash; Le total, les jours et les voyageurs, ce qui est payé et ce qui reste dû, les coûts enregistrés et le bénéfice à ce jour</li>
          <li><strong>Attribué à</strong> et les <strong>Tâches</strong> du voyage</li>
        </ul>
        <p className="text-gray-600 mt-3 mb-3">Quatre onglets ; la page s’ouvre sur celui qui correspond à l’étape du voyage :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Itinéraire</strong> &mdash; Les journées et leurs prestations (<strong>Tout ouvrir</strong> / <strong>Tout réduire</strong>), avec le total et la nuit de chaque journée. Les coûts suivent automatiquement vos tarifs ; <strong>passer en manuel</strong> vous permet de cliquer sur un coût pour le modifier.</li>
          <li><strong>Opérations</strong> &mdash; Qui assure chaque journée, l’affectation des ressources et la chronologie du voyage</li>
          <li><strong>Finances</strong> &mdash; Les factures et les paiements, les dépenses supplémentaires, les commissions et le compte de résultat</li>
          <li><strong>Messages</strong> &mdash; Les messages WhatsApp au client, les détails de la prise en charge et le chat avec le voyageur</li>
        </ul>
        <ScreenshotPlaceholder caption="An itinerary page: the stage strip, the Client and Price panels, and the four tabs" />
      </section>

      {/* Actions */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce que vous pouvez faire</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Menu</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Ce qu’il contient</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium">Envoyer</td>
                <td className="px-4 py-2.5"><strong>Envoyer le devis</strong> par WhatsApp ou par e-mail (le téléphone ou l’e-mail du client est nécessaire ; un brouillon passe à Envoyé), et <strong>Créer un lien de partage</strong>, <strong>Copier</strong> ou <strong>Révoquer le lien de partage</strong></td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium">Documents</td>
                <td className="px-4 py-2.5"><strong>PDF de l’itinéraire</strong> (un aperçu à télécharger, imprimer ou envoyer par e-mail ; il s’ouvre sur <strong>Total seul</strong>, et <strong>Détaillé</strong> montre le détail du prix. Si le voyage a un devis client, l’envoi par e-mail utilise l’e-mail du devis, avec son bouton <strong>Voir votre devis</strong>), <strong>Contrat</strong>, et <strong>Créer une facture</strong>, remplacé ensuite par la facture elle-même</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium">Documents fournisseurs</td>
                <td className="px-4 py-2.5">Les bons d’échange hôtel, transport et croisière, les missions des guides et les ordres de service, regroupés par fournisseur</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium">&#8943;</td>
                <td className="px-4 py-2.5">Modifier l’itinéraire, Ajouter une dépense, Générer les tâches, Générer les commissions, Dupliquer, Annuler le voyage / Rouvrir le voyage. Annuler le voyage règle aussi le sort de ses factures ouvertes (<Link href={fr('/docs/invoices-payments')} className="text-primary-600 hover:underline">comment</Link>).</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">Bouton principal</td>
                <td className="px-4 py-2.5">L’action suivante selon l’étape du voyage : Envoyer le devis, Convertir en réservation, Créer une facture, Enregistrer un paiement, Affecter des ressources, Clôturer le voyage&hellip;</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Share */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Partager avec le client</h2>
        <p className="text-gray-600 mb-3">
          Quand le voyage a un devis client, le lien de partage ouvre la page de ce devis, où le client peut l’accepter : voir <Link href={fr('/docs/quote-trip-page')} className="text-primary-600 hover:underline">Page du devis et du voyage</Link>. Sinon, il ouvre une page destinée au client, à votre marque, avec le voyage jour par jour et le total pour les voyageurs, jamais vos coûts. Elle montre toujours la dernière version. Un voyage sans prix total ne peut pas être partagé. Si certaines prestations n’ont pas de prix, l’application les cite et vous demande confirmation avant le partage.
        </p>
        <p className="text-gray-600 mb-3">
          La page du client donne aussi des nouvelles en direct pendant le voyage, les coordonnées de son guide et de son chauffeur, un chat du voyage et <strong>Signaler un problème</strong>. Quand il l’ouvre, le tableau de bord l’affiche dans <strong>Clients qui consultent leur proposition</strong>.
        </p>
        <ScreenshotPlaceholder caption="The client's shared itinerary page with your branding and the trip day by day" />
      </section>

      {/* Resources */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Affecter des ressources</h2>
        <p className="text-gray-600">
          Dans l’onglet <strong>Opérations</strong>, affectez des guides (avec leurs langues), des chauffeurs, des véhicules, des hôtels, des restaurants, des croisières sur le Nil et du personnel d’aéroport et d’hôtel. Le tableau de couverture montre les jours où il manque encore quelqu’un. Si un guide ou un véhicule est aussi confirmé sur un autre voyage au même moment, un avertissement de conflit le nomme. Les heures et les lieux de prise en charge s’envoient depuis l’onglet <strong>Messages</strong> (<strong>Détails de la prise en charge</strong>).
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/itineraries" language="fr" />
    </div>
  )
}
