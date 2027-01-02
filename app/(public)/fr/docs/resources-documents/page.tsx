// French copy of app/(public)/docs/resources-documents/page.tsx. English as of: 14540aa3c7e9
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/resources-documents', 'fr')

export default function ResourcesDocumentsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Ressources et documents</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Ressources et documents</h1>
      <p className="text-gray-600 mb-8">
        Le déroulement d’un voyage : qui y est affecté &mdash; guides, chauffeurs, véhicules, hôtels et autres &mdash; et les bons d’échange et ordres de service qui disent à chaque fournisseur ce qu’il doit fournir. Vos fournisseurs eux-mêmes sont décrits dans <Link href={fr('/docs/suppliers')} className="text-primary-600 hover:underline">Fournisseurs</Link>.
      </p>

      {/* Assigning */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Affecter des ressources à un voyage</h2>
        <p className="text-gray-600 mb-3">
          Dans un itinéraire, ouvrez l’onglet <strong>Opérations</strong>.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Couverture</strong> &mdash; ce dont chaque jour a besoin, d’après ses prestations, et qui est affecté : chaque case montre la personne, <em>Manquant</em>, ou rien de nécessaire ; l’en-tête indique combien de manques il reste, ou <em>Tout est couvert</em></li>
          <li><strong>Affectation des ressources</strong> &mdash; des onglets pour Guides, Véhicules, Chauffeurs, Hôtels, Restaurants, Croisières sur le Nil, Personnel d’aéroport et Personnel d’hôtel (<strong>Plus de types</strong> montre les autres). Ajoutez une ressource avec ses dates, une quantité (chambres ou véhicules) et des notes ; les listes peuvent être filtrées par ville, aéroport ou trajet. Un chauffeur ou un membre du personnel absent de vos listes peut être saisi pour ce voyage.</li>
          <li><strong>Conflits</strong> &mdash; quand une personne est aussi confirmée sur un autre voyage aux mêmes dates, un bandeau <em>Conflits de dates détectés</em> la nomme, avec l’autre voyage</li>
          <li>Pour chaque personne affectée : <strong>Envoyer les consignes</strong> (WhatsApp ou e-mail), un <strong>Lien du personnel</strong> à copier, et <strong>Changer les dates</strong> ou <strong>Retirer</strong></li>
        </ul>
        <p className="text-gray-600">
          La <strong>Chronologie du voyage</strong> se trouve en dessous. Seuls les responsables et les administrateurs peuvent modifier ou retirer une affectation.
        </p>
      </section>

      {/* Generating */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Documents fournisseurs</h2>
        <p className="text-gray-600 mb-3">
          Dans un itinéraire, <strong>Documents fournisseurs</strong> génère les documents de ses prestations (le menu <strong>Documents</strong>, à côté, est celui du client : PDF de l’itinéraire, contrat et facture). <strong>Tout générer</strong>, ou un seul type :
        </p>
        <div className="overflow-x-auto mb-3">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Document</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Numéro</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Pour</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100"><td className="px-4 py-2.5 font-medium">Bon d’échange hôtel</td><td className="px-4 py-2.5">HV-</td><td className="px-4 py-2.5">Chaque séjour dans un hôtel (nuits consécutives)</td></tr>
              <tr className="border-b border-gray-100 bg-gray-50/50"><td className="px-4 py-2.5 font-medium">Bon d’échange transport</td><td className="px-4 py-2.5">TV-</td><td className="px-4 py-2.5">Transferts et trajets par la route</td></tr>
              <tr className="border-b border-gray-100"><td className="px-4 py-2.5 font-medium">Mission du guide</td><td className="px-4 py-2.5">GA-</td><td className="px-4 py-2.5">Chaque guide affecté, avec ses langues</td></tr>
              <tr className="border-b border-gray-100 bg-gray-50/50"><td className="px-4 py-2.5 font-medium">Ordre de service</td><td className="px-4 py-2.5">SO-</td><td className="px-4 py-2.5">Repas, billets d’entrée et activités</td></tr>
              <tr><td className="px-4 py-2.5 font-medium">Bon d’échange croisière</td><td className="px-4 py-2.5">CV-</td><td className="px-4 py-2.5">Chaque croisière</td></tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600 mb-3">
          Les prestations sont regroupées par fournisseur ; une prestation sans fournisseur est regroupée par type et par lieu (« Cairo Transportation »). Les pourboires, l’eau, les vols et les frais de service ne figurent sur aucun document. Une nouvelle génération crée ce qui manque et met à jour les brouillons que personne n’a modifiés, et un voyage sans prix prêt à être communiqué ne peut pas générer de documents.
        </p>
      </section>

      {/* List */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La page Documents</h2>
        <p className="text-gray-600 mb-3">
          <strong>Documents</strong> (Opérations, responsables et administrateurs) ouvre les <strong>Contrats clients</strong> &mdash; créés à partir d’un itinéraire &mdash; et les documents fournisseurs par type, ou <strong>Tous les documents fournisseurs</strong> :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Regroupés par voyage, avec <strong>Afficher uniquement ceux-ci</strong> et <strong>Ouvrir l’itinéraire &rarr;</strong></li>
          <li>Des chiffres pour Total, Brouillons, Envoyés, Confirmés et Terminés ; des filtres par type ; <strong>Rechercher par n° de document, fournisseur, client&hellip;</strong> et un filtre par statut</li>
          <li>Quand un seul voyage est affiché, les documents en retard sur ses prestations sont signalés : <em>« Les documents ne sont pas à jour avec le voyage »</em> (<strong>Synchroniser les documents</strong> crée, met à jour ou annule les brouillons que personne n’a modifiés) ou <em>« N documents ne correspondent plus au voyage »</em> (ceux qui ont été modifiés ou envoyés, qui ne changent jamais tout seuls)</li>
          <li>Sur chacun : <strong>Voir</strong>, <strong>Modifier</strong> et l’étape suivante &mdash; <strong>Marquer comme envoyé</strong>, <strong>Marquer comme confirmé</strong>, <strong>Marquer comme terminé</strong> &mdash; ou <strong>Repasser en brouillon</strong>. <strong>Supprimer</strong> est réservé aux responsables et aux administrateurs.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Un document passe de Brouillon &rarr; Envoyé &rarr; Confirmé &rarr; Terminé ; <strong>Annulé</strong> se choisit sur sa page de modification.
        </p>
        <DocScreenshot src="/docs/resources-documents/documents.webp" alt="Page Documents avec des liens vers les contrats clients et vers chaque type de document fournisseur" />
      </section>

      {/* Sending */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Envoyer un document</h2>
        <p className="text-gray-600 mb-3">
          Ouvrez un document pour voir son aperçu à votre image, avec <strong>Modifier</strong>, <strong>Télécharger le PDF</strong>, <strong>Imprimer</strong>, <strong>E-mail</strong>, <strong>WhatsApp</strong> et, une fois envoyé, <strong>Marquer comme confirmé</strong> :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>E-mail</strong> envoie le PDF au fournisseur depuis votre Gmail connecté (Paramètres &rsaquo; Compte &rsaquo; E-mail et signature) et le marque comme envoyé. Un aperçu s’ouvre d’abord.</li>
          <li><strong>WhatsApp</strong> ouvre une conversation avec le fournisseur, avec les détails dans un message &mdash; joignez le PDF vous-même &mdash; puis vous demande s’il faut le marquer comme envoyé</li>
          <li>Chacun apparaît quand le document contient l’e-mail ou le téléphone du fournisseur</li>
        </ul>
        <p className="text-gray-600">
          <strong>Modifier</strong> change les informations du fournisseur et du voyageur, les dates (arrivée et départ, ou date de la prestation et heure de prise en charge), la prise en charge et la dépose pour un transport, les demandes particulières, les notes, le coût et les conditions de paiement et, sur un ordre de service, ses billets d’entrée (<strong>Ajouter un site</strong>). <strong>Enregistrer les modifications</strong> conserve le tout.
        </p>
        <Tip>
          Les bons d’échange, les contrats, les factures, les reçus et le PDF de l’itinéraire sont créés dans votre navigateur quand vous les ouvrez ; les PDF des devis sont créés sur le serveur.
        </Tip>
      </section>

      {/* Resources page */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La page Gestion des ressources</h2>
        <p className="text-gray-600">
          <strong>Gérer les ressources</strong>, sous Actions rapides dans votre profil (Paramètres &rsaquo; Compte &rsaquo; Profil), ouvre <strong>Gestion des ressources</strong> : vos guides, véhicules, hôtels, restaurants, personnel d’aéroport et personnel d’hôtel, dans des onglets, avec <strong>Filtrer par ville</strong>, <strong>Afficher les inactifs</strong> et <strong>Exporter</strong>. Pour ajouter ou modifier un fournisseur, utilisez <Link href={fr('/docs/suppliers')} className="text-primary-600 hover:underline">Fournisseurs</Link> ; les contenus que vous rédigez à leur sujet se trouvent dans la <Link href={fr('/docs/content-library')} className="text-primary-600 hover:underline">Bibliothèque de contenus</Link>.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/resources-documents" language="fr" />
    </div>
  )
}
