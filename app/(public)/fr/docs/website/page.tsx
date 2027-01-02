// French copy of app/(public)/docs/website/page.tsx. English as of: 5d051119aa14
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/website', 'fr')

export default function WebsiteDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Votre site web</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Votre site web</h1>
      <p className="text-gray-600 mb-3">
        Affichez vos circuits sur le site web que vous avez déjà, ou utilisez un site web complet créé à partir d’eux. Les jours, ce qui est inclus et les prix viennent d’Autoura : vous ne les saisissez donc pas deux fois. Ouvrez la page avec <strong>Paramètres › Publication</strong> (dans le groupe Entreprise et marque).
      </p>
      <DocScreenshot src="/docs/website/overview.webp" alt="La page du site web : le site, son adresse et les pages de circuits dans chaque langue" />

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Avant de commencer</h2>
        <p className="text-gray-600 mb-3">
          Nous préparons le site web avec vous. En attendant, la page indique qu’il n’est pas activé pour votre entreprise : <Link href={fr('/contact')} className="text-primary-600 hover:underline">contactez-nous</Link> et nous le créerons. Il faudra peut-être aussi activer votre propre domaine et les avis Google.
        </p>
        <p className="text-gray-600 mb-3">
          Vous pouvez ensuite l’utiliser de deux façons, ou des deux à la fois :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Sur votre propre site web</strong> &mdash; vous collez un petit code, et vos circuits et un formulaire de demande s’y affichent</li>
          <li><strong>Comme site web complet</strong> &mdash; avec une page d’accueil, des circuits, des destinations, une page À propos et une page Contact, sur votre propre domaine</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ajouter un circuit</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-4">
          <li>Sous <strong>Pages de circuits</strong>, choisissez <strong>Ajouter une page pour un circuit…</strong> et cliquez sur <strong>Ajouter</strong></li>
          <li>Ouvrez le circuit et choisissez une langue</li>
          <li>Vérifiez le <strong>Prix public</strong> et publiez-le</li>
          <li>Ajoutez les détails que vous voulez : point de rendez-vous, langues du guide et questions avec leurs réponses. Pour une excursion d’une journée, également sa durée et ses étapes</li>
          <li>Cliquez sur <strong>Publier cette page</strong></li>
        </ol>
        <p className="text-gray-600 mb-3">
          Une page a besoin des jours du circuit, d’au moins un élément inclus et d’un prix approuvé. Tout le reste est facultatif, mais une page est bien meilleure avec du texte.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">Le prix</h3>
        <p className="text-gray-600 mb-3">
          Le prix est par personne, pour chaque taille de groupe, et il est le même pour toutes les nationalités. Autoura le calcule à partir de vos tarifs et de votre marge. Il lui faut le plus petit et le plus grand groupe que le circuit accepte ; vous les indiquez dans ses variantes, dans <Link href={fr('/docs/tour-programs')} className="text-primary-600 hover:underline">Gestion des circuits</Link>. Chaque langue de guide a son propre prix : un guide hispanophone peut donc coûter plus cher.
        </p>
        <p className="text-gray-600 mb-3">
          Quand vos tarifs changent, le site web <strong>garde le prix que vous avez approuvé</strong> et vous signale qu’il y en a un nouveau. Le prix ne change que lorsque vous le publiez. Les majorations de saison ne sont pas ajoutées à ces prix.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">Le texte</h3>
        <p className="text-gray-600 mb-3">
          Pour la présentation, les points forts, chaque jour et le titre pour les moteurs de recherche, cliquez sur <strong>Rédiger avec l’IA</strong>, ou écrivez votre propre texte. Puis <strong>Enregistrer et vérifier</strong>, et <strong>Approuver et publier ce texte</strong>.
        </p>
        <p className="text-gray-600 mb-3">
          La vérification bloque les textes qui annoncent des chiffres, des prix, des dates ou des promesses. Ces informations viennent toujours de vos données : le texte ne peut donc pas les contredire. Les affirmations comme « le meilleur » vous sont signalées, et c’est vous qui décidez.
        </p>
        <p className="text-gray-600 mb-3">
          Si vous modifiez plus tard les jours ou les visites d’un circuit, le texte qui ne correspond plus est masqué jusqu’à ce que vous en approuviez un nouveau. Les responsables reçoivent une alerte.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">Les photos</h3>
        <p className="text-gray-600 mb-3">
          Les photos d’un circuit sont des adresses web dans la feuille de calcul des circuits (<strong>image_url</strong> et <strong>gallery_urls</strong>). <Link href={fr('/docs/importing-tours')} className="text-primary-600 hover:underline">Importer des circuits</Link> explique le fonctionnement de cette feuille. Sans photo, la page affiche un dessin ou une couleur.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Sur le site web que vous avez déjà</h2>
        <p className="text-gray-600 mb-3">
          Cliquez sur <strong>Sur votre propre site web</strong> :
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-4">
          <li>Indiquez les adresses de vos sites web et cliquez sur <strong>Enregistrer et créer mon code</strong></li>
          <li>Collez <strong>le script de chargement</strong> une fois sur chaque page</li>
          <li>Collez <strong>Vos circuits</strong>, <strong>Formulaire de demande</strong> ou le bloc d’un seul circuit à l’endroit voulu</li>
        </ol>
        <p className="text-gray-600 mb-3">
          Seuls les circuits publiés s’affichent. Avec <strong>Nouvelle clé</strong>, l’ancien code cesse de fonctionner : ne l’utilisez qu’en cas de besoin.
        </p>
        <p className="text-gray-600 mb-3">
          Pour votre développeur web, il y a aussi un <strong>flux de données</strong> avec vos circuits publiés, vos dates de très haute saison, les circuits actuellement <Link href={fr('/docs/sales-coupons')} className="text-primary-600 hover:underline">en promotion</Link> et la vérification du code promo d’un client. Les exemples pour les développeurs sont sur la même page. Si vous voulez garder votre propre formulaire de demande, nous pouvons le relier à Autoura pour vous.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Comme site web complet</h2>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">Le style</h3>
        <p className="text-gray-600 mb-3">
          <strong>Apparence</strong> propose trois thèmes :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Moderne</strong> &mdash; les photos d’abord, avec les informations clés et un prix pour chaque taille de groupe. C’est le seul thème qui montre votre équipe, les questions et réponses, les horaires d’ouverture et la carte de l’itinéraire</li>
          <li><strong>Voyages privés</strong> &mdash; sobre et éditorial, pour les voyages sur mesure</li>
          <li><strong>Prix transparents</strong> &mdash; des prix clairs avant tout</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Choisissez l’un des jeux de couleurs ou vos propres couleurs, et une paire de polices. Autoura refuse les couleurs difficiles à lire.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">Les langues</h3>
        <p className="text-gray-600 mb-3">
          <strong>Langues</strong> permet d’en ajouter jusqu’à sept en plus de l’anglais. L’IA écrit et traduit en anglais, en français et en espagnol. Dans les autres langues, la page affiche les informations et les prix, et vous ajoutez le texte. Chaque langue est publiée séparément. L’arabe et les autres langues qui s’écrivent de droite à gauche ne sont pas disponibles.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-5">L’adresse et la mise en ligne</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-4">
          <li>Cliquez sur <strong>L’adresse de votre site web</strong></li>
          <li>Choisissez <strong>Connecter votre propre domaine</strong> et ajoutez chez votre fournisseur de domaine les enregistrements affichés, puis cliquez sur <strong>Vérifier maintenant</strong>. Si une adresse gratuite est proposée, vous pouvez la prendre à la place</li>
          <li>Cliquez sur <strong>Mettre le site web en ligne</strong></li>
        </ol>
        <p className="text-gray-600 mb-3">
          Avant sa mise en ligne, le site web a besoin de la raison sociale de votre entreprise, de vos conditions de réservation, d’une page de confidentialité, de votre numéro de licence, de votre adresse et de votre numéro WhatsApp. La page vous indique ce qui manque.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Que devient une demande</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li>La personne apparaît dans <Link href={fr('/docs/concierge-leads')} className="text-primary-600 hover:underline">Demandes</Link>, et une carte est créée dans le <Link href={fr('/docs/sales-board')} className="text-primary-600 hover:underline">Suivi des ventes</Link></li>
          <li>Toute votre équipe reçoit une alerte, également sur le téléphone de ceux qui l’ont activée</li>
          <li><strong>Établir un devis pour ce circuit</strong>, sur la carte, ouvre Créer un devis avec le client, les dates, les voyageurs (les enfants avec leur âge, s’il est indiqué) et les jours du circuit déjà remplis</li>
        </ul>
        <Tip>
          Une demande envoyée par le formulaire n’arrive pas par e-mail. Surveillez les alertes et le Suivi des ventes, et répondez à partir de là.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Bon à savoir</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li>Les visiteurs envoient une demande. Ils ne peuvent ni réserver, ni payer, ni voir les disponibilités en temps réel</li>
          <li>Il n’y a pas de blog. Un site web créé par Autoura n’affiche pas encore les prix en promotion : les <Link href={fr('/docs/sales-coupons')} className="text-primary-600 hover:underline">promotions et codes promo</Link> s’appliquent au devis du client</li>
          <li><strong>Avis Google</strong> affiche votre note et jusqu’à cinq avis, choisis par Google et non modifiés</li>
          <li><strong>Télécharger le site web complet</strong> vous donne une copie dans un fichier zip</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qui peut faire quoi</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li>Les membres peuvent rédiger et modifier les textes</li>
          <li>Les responsables et les administrateurs approuvent les textes et les prix, publient les pages et changent l’apparence et l’adresse</li>
          <li>Les utilisateurs en lecture seule n’ont pas cette page</li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/website" language="fr" />
    </div>
  )
}
