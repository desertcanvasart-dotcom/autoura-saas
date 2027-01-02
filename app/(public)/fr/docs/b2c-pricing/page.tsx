// French copy of app/(public)/docs/b2c-pricing/page.tsx. English as of: f846f0ade0a6
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/b2c-pricing', 'fr')

export default function B2CPricingPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Prix B2C</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Prix B2C</h1>
      <p className="text-gray-600 mb-8">
        Les voyages de vos clients directs se chiffrent dans <strong>Créer un devis</strong> (Ventes &rarr; Créer un devis) : chaque prestation est cherchée dans vos tarifs, votre marge est ajoutée, et le prix se met à jour quand vous modifiez le voyage. La construction du voyage elle-même est expliquée dans <Link href={fr('/docs/itinerary-creation')} className="text-primary-600 hover:underline">Création d’itinéraires</Link>.
      </p>

      {/* How */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Comment le prix est calculé</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li><strong>Les prestations de groupe</strong> (transport, guide, pourboires, promenades en bateau et autres coûts de groupe) sont réparties entre les voyageurs</li>
          <li><strong>Les prestations par personne</strong> (hébergement, billets d’entrée, vols, activités, repas, eau, croisière) sont comptées pour chaque voyageur</li>
          <li>Les services d’aéroport, les services hôteliers et les activités suivent le mode de calcul de leur tarif : par groupe, par personne ou par unité (par voiture, par exemple)</li>
          <li>Votre <strong>Marge ajoutée %</strong> s’ajoute au coût par personne : prix de vente par pers. = coût par pers. &times; (1 + marge ajoutée)</li>
        </ol>
        <p className="text-gray-600 mt-3">
          Le prix se met à jour à chaque changement. Quand vous <strong>enregistrez</strong>, chaque prestation est chiffrée à nouveau selon vos tarifs du moment, et ceux qui ont changé vous sont signalés.
        </p>
      </section>

      {/* Sources */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">D’où viennent les tarifs</h2>
        <p className="text-gray-600 mb-3">
          De vos tarifs, dans <strong>Paramètres &rsaquo; Tarifs</strong> (responsables et administrateurs), filtrés sur la ville de chaque jour :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Hôtels</strong> &mdash; Dans la catégorie du voyage, chiffrés selon la période de tarif qui couvre la date de début</li>
          <li><strong>Croisières sur le Nil</strong> &mdash; Dans la catégorie du voyage, par personne et par nuit, selon la cabine. Un bateau marqué <strong>Visites comprises</strong> (Tarifs &rarr; Croisières) couvre les billets, le guide et le transport des visites pendant ses jours : ils sont donc retirés quand vous le choisissez. Les transferts aéroport restent, et vous pouvez toujours ajouter un extra</li>
          <li><strong>Transport</strong> &mdash; Selon le trajet, le véhicule et la zone de prise en charge ; en croisière, les jours à Louxor et à Assouan prennent une excursion d’une journée, tandis qu’Edfou, Kôm Ombo et Esna n’ont besoin d’aucun véhicule (le bateau accoste près du temple)</li>
          <li><strong>Guides touristiques</strong> &mdash; Selon la langue et le type de guide</li>
          <li><strong>Sites et monuments</strong> &mdash; un seul prix d’entrée par site, quel que soit le passeport</li>
          <li><strong>Repas</strong>, <strong>Activités</strong>, <strong>Vols</strong>, <strong>Aéroport</strong> et <strong>Services hôteliers</strong>, et <strong>Pourboires</strong> (selon la personne à qui va le pourboire)</li>
          <li><strong>Eau</strong> &mdash; D’après le coût fixe de la bouteille d’eau</li>
        </ul>
      </section>

      {/* Accommodation */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Hébergement</h2>
        <p className="text-gray-600">
          Les hôtels et les croisières sont chiffrés par personne en chambre double (PPD), pour chaque jour où vous en choisissez un. Le <strong>Supplément chambre individuelle</strong> d’un hôtel est compté quand le voyage est pour un seul voyageur.
        </p>
      </section>

      {/* Children */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Enfants</h2>
        <p className="text-gray-600 mb-3">
          Indiquez le nombre d’<strong>Enfants</strong> dans l’en-tête et choisissez l’âge de chacun. Le prix s’affiche alors par adulte, par enfant et au total, ici comme sur le devis du client :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Pour les hôtels, les croisières, les repas, les billets et les autres prestations par personne, un enfant paie une part du prix adulte, selon son âge. Au départ, les hôtels, les croisières, les repas et les billets sont gratuits avant 6 ans ; de 6 à 11 ans, les hôtels, les croisières et les repas sont à moitié prix et chaque billet applique sa propre remise enfant ; à partir de 12 ans, un enfant paie le prix adulte. Les administrateurs modifient ces règles dans <strong>Paramètres &rarr; Prix par défaut &rarr; Enfants</strong></li>
          <li>La voiture, le guide et les autres prestations de groupe sont répartis à parts égales entre tous, et chaque enfant a sa place</li>
          <li>Avec un seul adulte, l’enfant le plus âgé paie le prix adulte pour la chambre</li>
          <li>Pour appliquer un autre coût à un enfant, ouvrez les prix enfant sous une prestation et saisissez-le. C’est le coût avant votre marge ajoutée, pour ce devis uniquement</li>
          <li>Un enfant dont l’âge n’est pas indiqué paie le prix adulte, et la barre du bas le signale. Elle vous demande aussi de vérifier les chambres quand il y a plus d’un enfant au prix enfant pour deux adultes</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Un voyage enregistré avec des enfants garde les règles avec lesquelles il a été chiffré. Les devis B2B appliquent le prix adulte aux enfants.
        </p>
      </section>

      {/* Margin */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Votre marge ajoutée</h2>
        <p className="text-gray-600">
          <strong>Marge ajoutée %</strong>, dans l’en-tête, part de la marge de votre entreprise en B2C et de 10 % en B2B (changer de mode la réinitialise ; en B2B, la marge ajoutée par défaut du partenaire s’applique). Les administrateurs fixent celle de l’entreprise dans <strong>Paramètres &rarr; Prix par défaut</strong>, sous <strong>Marge ajoutée au coût fournisseur</strong> ; tant qu’ils ne l’ont pas fait, elle est de 25 %. <strong>Par type</strong>, à côté du champ, donne aux hôtels, aux voitures, aux guides et aux autres types de prestation leur propre marge ajoutée pour ce devis ; le champ affiche alors la marge ajoutée globale.
        </p>
      </section>

      {/* Results */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Lire les résultats</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>La barre du bas</strong> &mdash; Toujours visible : le prix de vente, le prix par personne, le coût et la marge ajoutée, à côté du bouton d’enregistrement</li>
          <li><strong>Chaque jour</strong> &mdash; Son propre coût par personne, repris dans la barre des jours ; au bas d’un jour ouvert, le détail de ce coût</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Le réglage <strong>Devise</strong> affiche les prix dans l’une des 12 devises. L’itinéraire et son devis sont enregistrés dans la devise de vos tarifs.
        </p>
        <p className="text-gray-600 mt-3">
          <strong>Télécharger les coûts (Excel)</strong>, sous <strong>Plus</strong>, à côté du bouton d’enregistrement, vous donne le voyage dans un tableur, pour votre usage interne : une ligne par prestation, avec son jour, sa ville, son type, son mode de facturation, son coût unitaire, sa quantité, son coût net et la marge ajoutée à laquelle elle est vendue. Le prix de vente, le bénéfice et les totaux sont des formules : changer la marge ajoutée d’une ligne dans Excel met à jour tout le voyage. Une deuxième feuille totalise le voyage par type de prestation, et un devis B2B en reçoit une troisième avec chaque taille de groupe. Les montants sont dans la devise affichée dans « Créer un devis ». Les changements faits dans le fichier ne reviennent pas dans Autoura, et les utilisateurs en lecture seule n’ont pas ce bouton.
        </p>
        <p className="text-gray-600 mt-3">
          <strong>Enregistrer dans Google Drive</strong>, dans le même menu, conserve la même feuille dans le Google Drive de votre entreprise, au format Google Sheets, dans un dossier propre au voyage. Un administrateur connecte le Drive une seule fois dans Paramètres → Google Drive. Chaque enregistrement ajoute une nouvelle feuille datée et ne remplace jamais une plus ancienne. Si vous modifiez ensuite le devis, « Créer un devis » vous signale que la feuille n’est plus à jour : enregistrez de nouveau pour en obtenir une nouvelle. Autoura ne peut voir que les fichiers qu’il y crée. Ces feuilles montrent vos coûts nets : partagez ce dossier avec prudence.
        </p>
        <DocScreenshot src="/docs/b2c-pricing/pricing-grid.webp" alt="« Créer un devis » : les jours sous forme d’onglets, un jour ouvert avec ses prestations et ses coûts, et la barre de prix en bas" />
      </section>

      {/* B2C quotes */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Devis B2C</h2>
        <p className="text-gray-600 mb-3">
          Enregistrer un voyage B2C crée son devis, ou recalcule son brouillon. Si le devis a déjà été envoyé, une question vous est d’abord posée : créer un nouveau devis et laisser celui du client tel quel, ou modifier le sien. Un voyage réservé n’est jamais écrasé, pour que la réservation garde ses coûts ; enregistrez vos changements comme un nouveau voyage. Les devis se trouvent dans l’onglet <strong>Devis B2C</strong> de <strong>Ventes &rarr; Devis</strong> (l’onglet sur lequel s’ouvre Devis ; les devis B2B sont dans l’autre onglet, pour les responsables et les administrateurs) :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Tous</strong>, <strong>Brouillon</strong>, <strong>Envoyé</strong>, <strong>Vu</strong>, <strong>Accepté</strong>, <strong>Refusé</strong> et <strong>Expiré</strong>, chacun avec son nombre ; cliquez sur un statut pour ne voir que ces devis</li>
          <li><strong>Tableau</strong>, <strong>Cartes</strong> ou <strong>Compact</strong> : trois façons d’afficher la liste. Votre choix est retenu dans ce navigateur</li>
          <li><strong>Rechercher</strong> par numéro de devis, nom du client ou voyage, et <strong>Filtres</strong> par catégorie, devise, date de création et validité</li>
          <li>Cochez des devis pour changer leur statut, les exporter en CSV ou les supprimer</li>
          <li><strong>Nouveau devis</strong> ouvre « Créer un devis »</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Un devis propose <strong>PDF du devis</strong>, <strong>Envoyer l’e-mail</strong>, <strong>WhatsApp</strong>, son statut et, une fois accepté, <strong>Convertir en réservation</strong>. <strong>Modifier</strong> permet de changer le coût de base et la marge ; le prix de vente et le prix par personne sont calculés pour vous. Le devis a aussi une page web où le client peut l’accepter : voir <Link href={fr('/docs/quote-trip-page')} className="text-primary-600 hover:underline">Page du devis et du voyage</Link>.
        </p>
        <p className="text-gray-600 mt-3">
          La carte <strong>Promotion</strong> d’un devis y applique une promotion ou le code promo d’un client, jamais en dessous de votre coût : voir <Link href={fr('/docs/sales-coupons')} className="text-primary-600 hover:underline">Promotions et codes promo</Link>.
        </p>
        <DocScreenshot src="/docs/b2c-pricing/b2c-quotes.webp" alt="L’onglet Devis B2C de Devis, en tableau, avec les boutons de statut, la recherche, les filtres et le choix de l’affichage" />
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/b2c-pricing" language="fr" />
    </div>
  )
}
