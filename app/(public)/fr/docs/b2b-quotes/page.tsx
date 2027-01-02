// French copy of app/(public)/docs/b2b-quotes/page.tsx. English as of: 1ff45b5e4382
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/b2b-quotes', 'fr')

export default function B2BQuotesPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Devis B2B</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Devis B2B</h1>
      <p className="text-gray-600 mb-8">
        Les devis B2B sont des grilles de tarifs pour vos partenaires : ce que coûte un voyage pour chaque taille de groupe. Vous les créez dans le calculateur B2B ou à partir d’un voyage dans Créer un devis, et vous les retrouvez tous dans l’onglet <strong>Devis B2B</strong> de <strong>Ventes &rarr; Devis</strong> (responsables et administrateurs). <strong>Devis</strong> a deux onglets, <strong>Devis B2C</strong> et <strong>Devis B2B</strong> ; les membres ne voient que le premier. Les anciens liens vers la liste des devis B2B ouvrent l’onglet B2B, et chaque devis garde sa propre adresse.
      </p>

      {/* Creating */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Enregistrer un devis depuis le calculateur</h2>
        <p className="text-gray-600 mb-3">
          Le calculateur s’ouvre depuis <strong>Produits &rarr; Circuits</strong> (Gestion des circuits), avec l’icône de calculatrice d’une variante, ou après un enregistrement B2B dans Créer un devis.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Calculez le prix (voir <Link href={fr('/docs/b2b-pricing')} className="text-primary-600 hover:underline">Prix B2B</Link>), et générez la grille de tarifs si le partenaire doit voir plusieurs tailles de groupe</li>
          <li>Cliquez sur <strong>Enregistrer comme devis</strong> (<strong>Mettre à jour le devis</strong> si le calculateur a été ouvert depuis Créer un devis : il recalcule alors le prix du devis de ce voyage)</li>
          <li>Dans <strong>Enregistrer le devis</strong>, choisissez le <strong>Partenaire</strong> (ou <em>Sans partenaire / client direct</em>), et ajoutez les informations du client et des notes pour votre propre suivi</li>
          <li>Cliquez sur <strong>Enregistrer le devis</strong></li>
        </ol>
        <p className="text-gray-600 mt-3">
          Le serveur recalcule le prix du devis à partir des données que vous avez saisies ; si un tarif a changé entre-temps, le bandeau le signale et affiche le prix enregistré. Un prix dont certaines prestations n’ont pas de tarif n’est enregistré que si vous choisissez <strong>Enregistrer quand même</strong>. Le devis est d’abord un brouillon, valable 30 jours ; <strong>Voir le devis</strong> l’ouvre, avec les informations du client et les notes que vous avez saisies.
        </p>
        <ScreenshotPlaceholder caption="Save Quote dialog with the partner, client details and notes" />
      </section>

      {/* Partners */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Partenaires</h2>
        <p className="text-gray-600">
          Vos partenaires (tour-opérateurs et agences) se trouvent dans <strong>Contacts &rarr; Partenaires</strong>, à part de vos clients. Chacun a une <strong>Marge par défaut (%)</strong> (0 % compte aussi), que Créer un devis reprend dans la marge quand vous choisissez le partenaire ; si vous la modifiez ensuite, c’est votre marge que le devis utilise.
        </p>
        <DocScreenshot src="/docs/b2b-quotes/partners.webp" alt="La page des partenaires B2B : le contact, le pays et la marge par défaut de chaque partenaire" />
      </section>

      {/* List */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La liste des devis</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Tableau</strong>, <strong>Cartes</strong> ou <strong>Compact</strong> : trois façons d’afficher la liste. Votre choix est mémorisé dans ce navigateur</li>
          <li><strong>Recherchez</strong> par numéro de devis, partenaire ou voyage ; cliquez sur un statut (Brouillon, Envoyé, Accepté, Refusé, Expiré, chacun avec son nombre) pour ne voir que ces devis ; <strong>Filtres</strong> ajoute la catégorie, la devise, l’accompagnateur, la date de création et la validité</li>
          <li><strong>Chaque devis</strong> affiche son numéro, son statut, sa catégorie, son partenaire, son voyage et sa date de début, ainsi que son prix par personne le plus bas (<strong>À partir de</strong>). Cliquez dessus pour l’ouvrir.</li>
          <li><strong>Cochez des devis</strong> pour <strong>Changer le statut&hellip;</strong>, <strong>Exporter en CSV</strong> ou <strong>Supprimer</strong> plusieurs devis à la fois</li>
          <li><strong>Nouveau devis</strong> ouvre Créer un devis en mode B2B</li>
        </ul>
        <DocScreenshot src="/docs/b2b-quotes/quotes-list.webp" alt="L’onglet Devis B2B de la page Devis, en tableau, avec les boutons de statut, la recherche, les filtres et le choix de l’affichage" />
      </section>

      {/* Detail */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Un devis</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>En-tête</strong> &mdash; Le numéro du devis, son statut (cliquez dessus pour le changer : Brouillon, Envoyé, Accepté, Refusé, Expiré), le prix par personne, la date de création et la date de fin de validité</li>
          <li><strong>Prix selon la taille du groupe</strong> &mdash; Le prix partenaire, par personne et au total, pour chaque taille de groupe</li>
          <li><strong>Prestations de ce devis</strong>, jour par jour, le <strong>Détail des coûts</strong> avec le supplément chambre individuelle, et vos <strong>Conditions générales</strong></li>
          <li>À droite : le <strong>partenaire</strong>, le <strong>voyage</strong> avec sa catégorie, sa saison, son accompagnateur et son guide, le client, et vos <strong>Notes internes</strong></li>
        </ul>
        <p className="text-gray-600 mt-3">
          Un devis dont certaines prestations n’ont pas de prix affiche un avertissement ; une confirmation vous est demandée avant d’en faire un PDF, de l’envoyer ou de le réserver.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Actions</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>PDF du devis</strong> &mdash; Télécharge la <strong>grille de tarifs du partenaire</strong> : votre image de marque, les informations du partenaire, les détails du voyage, le tableau des prix par taille de groupe avec le supplément chambre individuelle, la validité et vos conditions si vous en avez défini</li>
          <li><strong>Envoyer l’e-mail</strong> &mdash; L’envoie par e-mail au partenaire, à l’image de votre entreprise, avec le PDF en pièce jointe (l’adresse e-mail du partenaire est nécessaire). Un aperçu s’ouvre d’abord.</li>
          <li><strong>WhatsApp</strong> &mdash; Envoie au partenaire un lien vers le PDF</li>
          <li><strong>Convertir en réservation</strong> &mdash; Une fois le devis <strong>Accepté</strong> ; un devis ne se convertit qu’une fois, puis le bouton devient <strong>Voir la réservation</strong></li>
          <li><strong>Modifier</strong> &mdash; La catégorie, la devise, l’accompagnateur, les éléments du coût, le statut, la validité, les notes et les conditions. Enregistrer ces valeurs ne change pas le tableau des prix du partenaire : pour modifier ses prix, chiffrez de nouveau le voyage. La devise est affichée mais ne se modifie pas ; un devis dans une autre devise se chiffre de nouveau.</li>
        </ul>
        <p className="text-gray-600 mt-3">L’envoi par e-mail ou par WhatsApp fait passer un brouillon à <strong>Envoyé</strong>.</p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/b2b-quotes" language="fr" />
    </div>
  )
}
