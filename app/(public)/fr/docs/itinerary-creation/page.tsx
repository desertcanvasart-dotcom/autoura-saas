// French copy of app/(public)/docs/itinerary-creation/page.tsx. English as of: c635694c38ae
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/itinerary-creation', 'fr')

export default function ItineraryCreationPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Création d’itinéraires</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Création d’itinéraires</h1>
      <p className="text-gray-600 mb-8">
        Les voyages se construisent et se chiffrent au même endroit : <strong>Créer un devis</strong> (Ventes &rarr; Créer un devis). Collez la demande d’un client, importez un fichier ou chargez un itinéraire ; l’IA répartit les jours, et chaque jour est chiffré au fur et à mesure à partir de vos tarifs.
      </p>

      {/* Entry points */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Par où commencer</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Calculer le prix depuis cette conversation</strong>, dans le menu <strong>&#8942;</strong> d’une conversation WhatsApp, ou l’icône violette aux étincelles sur un e-mail de l’onglet E-mail de la boîte de réception, puis <strong>Chiffrer maintenant</strong> &mdash; « Créer un devis » s’ouvre et lit la conversation. <strong>Le programme d’abord</strong> crée plutôt un programme de voyage (voir plus bas)</li>
          <li><strong>Chiffrer ce programme</strong>, sur un programme de voyage &mdash; l’ouvre avec les jours du programme</li>
          <li><strong>Nouveau devis</strong>, dans l’onglet Devis B2C ou Devis B2B de Devis &mdash; l’ouvre dans ce mode</li>
          <li>Depuis la page d’un client &mdash; l’ouvre pour ce client</li>
          <li><strong>Chiffrer dans la grille</strong>, dans l’éditeur d’itinéraires &mdash; ouvre cet itinéraire</li>
          <li><strong>Créer un devis</strong>, dans le menu latéral</li>
        </ul>
        <Tip>
          Votre travail dans « Créer un devis » est conservé dans ce navigateur jusqu’à l’enregistrement : fermer l’onglet ne le fait pas perdre.
        </Tip>
      </section>

      {/* Trip plans */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Programmes de voyage : les jours d’abord, le prix ensuite</h2>
        <p className="text-gray-600">
          Un <strong>programme de voyage</strong> contient seulement les jours, sans prix : vous vous mettez d’abord d’accord avec le client,
          puis vous le chiffrez une seule fois avec <strong>Chiffrer ce programme</strong>. Voir{' '}
          <Link href={fr('/docs/trip-plans')} className="text-primary-600 hover:underline">Programmes de voyage</Link>.
        </p>
      </section>

      {/* Settings */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les réglages du voyage</h2>
        <p className="text-gray-600 mb-3">L’en-tête contient les réglages qui servent à chiffrer tout le voyage :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Adultes</strong> et <strong>Enfants</strong> &mdash; Qui voyage, avec l’âge de chaque enfant au premier jour du voyage. Le prix des enfants dépend de leur âge : voir <Link href={fr('/docs/b2c-pricing')} className="text-primary-600 hover:underline">Prix B2C</Link></li>
          <li><strong>Début</strong> &mdash; La date de début : les hôtels sont chiffrés selon la période de tarif qui la couvre</li>
          <li><strong>UE</strong> / <strong>Hors UE</strong> &mdash; Le passeport, pour les tarifs des hôtels et des croisières sur le Nil (Hors UE au départ)</li>
          <li><strong>Catégorie</strong> &mdash; Vos catégories (Économique, Standard, Supérieure, Luxe, ou vos propres noms) ; ce choix détermine les hôtels et les croisières proposés</li>
          <li><strong>Guide</strong> / <strong>Sans guide</strong> &mdash; Sans guide retire le guide et ses pourboires. <strong>Par ville</strong> ou <strong>Tout le voyage +1</strong> (un seul guide pour tout le voyage, avec son lit, ses repas et ses places d’avion), et la <strong>Langue du guide</strong>, que suivent les guides de tous les jours.</li>
          <li><strong>B2C</strong> / <strong>B2B</strong> (Prix) &mdash; Changer de mode remet la marge ajoutée à celle de votre entreprise (B2C) ou à 10 % (B2B) ; en B2B, <strong>Choisir un partenaire&hellip;</strong> reprend la marge ajoutée par défaut du partenaire</li>
          <li><strong>Devise</strong> &mdash; Affiche les prix dans l’une des 12 devises ; le voyage est enregistré dans la devise de vos tarifs</li>
          <li><strong>Marge ajoutée %</strong> &mdash; S’ajoute au coût : prix de vente = coût &times; (1 + marge ajoutée)</li>
        </ul>
        <p className="text-gray-600 mt-3">
          En dessous, <strong>Informations du client et du voyage</strong> contient le nom du circuit ainsi que le nom, l’e-mail, le téléphone et la nationalité du client, avec une étiquette <strong>Client du CRM</strong> quand le voyage est lié à un client.
        </p>
      </section>

      {/* Input */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Créer les premiers jours</h2>
        <p className="text-gray-600 mb-3">
          Choisissez d’abord le <strong>Type de forfait</strong> (Excursions d’une journée, Visites uniquement, Forfait terrestre, Croisière uniquement, Croisière + séjour ou Excursions depuis le port) pour que l’IA sache ce que le client achète. Cochez <strong>Prise en charge à l’aéroport</strong> ou <strong>Dépose à l’aéroport</strong> si le voyage commence ou se termine à l’aéroport ; les deux fonctionnent avec tous les forfaits. Ensuite :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>À partir d’un texte</strong> &mdash; Cliquez sur <strong>Coller un texte</strong>, collez la demande, puis cliquez sur <strong>Lire et créer le devis</strong>. Si la demande est vague, l’IA propose un voyage, signalé comme tel, que vous devez relire.</li>
          <li><strong>À partir d’un fichier</strong> &mdash; Un PDF, une image (PNG, JPG, WebP) ou un fichier Word (.docx), jusqu’à 32 Mo ; cliquez sur <strong>Lire et créer le devis</strong></li>
          <li><strong>À partir d’un voyage, ou à la main</strong> &mdash; Ouvrez un itinéraire enregistré par son identifiant, ajoutez un jour, ou commencez <strong>À partir d’une journée type</strong>, l’une de celles que vous avez enregistrées</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Dès que le voyage a des jours, cette partie se réduit à une ligne avec <strong>Ajouter un jour</strong>, <strong>À partir d’une journée type</strong> et <strong>Nouveau devis</strong>. <strong>Changer ou importer</strong> l’ouvre à nouveau.
        </p>
        <p className="text-gray-600 mt-3">
          L’IA remplit les jours et leurs villes, les voyageurs, la date de début, la nationalité, le nom du circuit et celui du client. Elle lit les messages WhatsApp, les e-mails, les programmes jour par jour, les PDF, les photos et les abréviations courantes du métier. Elle lit le nombre de voyageurs, mais ne dit pas lesquels sont des enfants : indiquez vous-même les enfants et leur âge.
        </p>
        <p className="text-gray-600 mt-3">
          Au-dessus des jours, <strong>Ce que le client a demandé</strong> reprend la demande point par point, avec les mots du client, et montre ce qui est chiffré, inclus ou pas encore dans le devis. Si la demande mentionne l’aéroport, la case de l’aéroport est cochée pour vous. Cochez <strong>Traité</strong> sur un point que vous avez réglé autrement. Ce qui manque encore vous est signalé quand vous enregistrez le devis et quand vous l’envoyez depuis sa page. La demande d’origine est conservée avec le voyage.
        </p>
        <DocScreenshot src="/docs/itinerary-creation/parser-review.webp" alt="« Créer un devis », avec l’en-tête des réglages, le type de forfait et les façons de commencer : à partir d’un texte, d’un fichier, d’un voyage ou à la main" />
      </section>

      {/* Slots */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les jours et leurs prestations</h2>
        <p className="text-gray-600 mb-3">Chaque jour comporte quinze prestations, en deux parties de couleur : en vert, ce que le groupe partage ; en sable, ce que paie chaque personne. Chaque partie affiche son propre total :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Partagé par le groupe</strong> &mdash; Transport, Guide, Services d’aéroport, Services hôteliers, Pourboires, Promenades en bateau, Autres (groupe)</li>
          <li><strong>Par personne</strong> &mdash; Hébergement, Billets d’entrée, Vols, Activités, Repas, Eau, Croisière sur le Nil, Autres (par pers.)</li>
        </ul>
        <p className="text-gray-600 mt-3 mb-3">
          Les prestations vides sont masquées : <strong>Ajouter une prestation</strong>, au bas du jour, en fait apparaître une et ouvre sa liste ; <strong>Afficher toutes les prestations</strong>, dans le même menu, les montre toutes. Passez le pointeur sur une prestation pour voir <strong>Modifier</strong> et le &times; qui retire un choix (sur un téléphone, ils sont toujours visibles). Choisissez un tarif dans la liste : elle est filtrée sur la ville du jour ; un jour où vous changez d’hôtel, embarquez ou quittez un bateau, les services hôteliers proposent les deux villes ; s’il n’y a rien dans la ville, utilisez <strong>Choisir parmi toutes les villes</strong>. Les pourboires sont ajoutés pour vous selon l’occasion et la ville, d’après votre grille de pourboires, et vos propres changements sont conservés ; <strong>Autres (groupe)</strong> et <strong>Autres (par pers.)</strong> acceptent un montant saisi à la main. Choisir un hôtel ajoute ses repas selon sa pension. Pour un jour dans deux villes, <strong>Ajouter un second guide</strong> donne à chaque ville son propre guide.
        </p>
        <p className="text-gray-600">
          Chaque jour a un type : arrivée, visites, trajet, croisière, libre ou départ. Le menu &#8942; du jour contient <strong>Ce qui se passe ce jour-là</strong> (arrivée à l’hôtel, aéroport, visites, route ou vol), <strong>Enregistrer comme journée type</strong> pour le réutiliser, et <strong>Retirer le jour</strong>. <strong>Ouvrir tous les jours</strong> / <strong>Fermer tous les jours</strong> et la barre des jours vous permettent de circuler dans le voyage.
        </p>
      </section>

      {/* Writing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Rédiger les jours</h2>
        <p className="text-gray-600 mb-3">
          Le titre et la description de chaque jour sont ce que le client lit dans l’itinéraire, la page de partage et le PDF. <strong>Rédiger les descriptions</strong> (au-dessus des jours) les écrit à partir de ce que comprend chaque jour et de votre <Link href={fr('/docs/content-library')} className="text-primary-600 hover:underline">Bibliothèque de contenus</Link>, selon vos Règles de rédaction :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Seuls les jours sans description sont rédigés : vos propres textes restent. Un titre que vous avez choisi est conservé ; « Jour 3 » ou le seul nom de la ville est remplacé.</li>
          <li>La description d’un jour s’affiche sur une ligne : <strong>Lire et modifier</strong> l’ouvre. À cet endroit, <strong>Réécrire depuis la bibliothèque</strong> rédige à nouveau ce jour, après confirmation.</li>
          <li>Après la lecture d’une conversation ou d’un e-mail, les jours portent de brèves descriptions tirées de cette lecture, et l’application vous propose de les rédiger toutes à partir de votre bibliothèque.</li>
          <li>Sous chaque jour rédigé, <em>De votre bibliothèque</em> cite les entrées utilisées. Les choix pour lesquels votre bibliothèque n’a pas d’entrée sont listés au-dessus des jours, pour que vous les ajoutiez à la Bibliothèque de contenus.</li>
          <li>Le texte ne mentionne jamais les prix et ne décrit que ce que le jour comprend. Modifiez-le librement ; <strong>Enregistrer</strong> le conserve. Chaque rédaction compte comme une génération par l’IA.</li>
        </ul>
      </section>

      {/* Pricing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Le prix</h2>
        <p className="text-gray-600">
          Dès qu’un élément est chiffré, la barre du bas affiche en permanence le prix de vente, le prix par personne, le coût et la marge ajoutée (prix de vente moins coût), à côté du bouton d’enregistrement. Comment le prix est calculé : <Link href={fr('/docs/b2c-pricing')} className="text-primary-600 hover:underline">Prix B2C</Link>.
        </p>
      </section>

      {/* Saving */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Enregistrer</h2>
        <p className="text-gray-600 mb-3">
          <strong>Enregistrer comme itinéraire</strong> (B2C) ou <strong>Enregistrer comme devis B2B</strong> enregistre le voyage comme itinéraire (code <strong>ITN-S-2026-&hellip;</strong>), avec ses jours et ses prestations. À l’enregistrement :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Chaque prestation est chiffrée selon vos tarifs du moment. Si un tarif a changé depuis que vous l’avez choisi, le voyage est enregistré au tarif d’aujourd’hui et l’application vous dit lequel ; une ligne dont le tarif n’existe plus garde son prix, et cela vous est aussi signalé.</li>
          <li>En B2C, le client est lié ou ajouté à vos clients comme Prospect, et un <strong>devis B2C</strong> est créé, ou bien le devis ouvert de l’itinéraire est recalculé</li>
          <li>En B2B, le devis B2B et un modèle de circuit sont créés, et le calculateur B2B s’ouvre (voir <Link href={fr('/docs/b2b-import')} className="text-primary-600 hover:underline">Convertir des itinéraires en B2B</Link>)</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Ensuite, le bouton devient <strong>Mettre à jour l’itinéraire et le devis</strong> (avec l’écart de prix) ou <strong>Mettre à jour le devis B2B</strong>. <strong>Voir l’itinéraire</strong>, juste à côté, ou <strong>Voir le devis</strong>, sous <strong>Plus</strong>, vous y conduit.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/itinerary-creation" language="fr" />
    </div>
  )
}
