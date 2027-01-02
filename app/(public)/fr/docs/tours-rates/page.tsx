// French copy of app/(public)/docs/tours-rates/page.tsx. English as of: ec2034322961
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/tours-rates', 'fr')

const CATEGORIES: Array<{ group: string; name: string; what: string }> = [
  { group: 'Hébergement', name: 'Hôtels', what: 'Par ville, zone dans la ville (quand la ville a des zones), catégorie et pension. Les prix sont des périodes de tarif datées (jusqu’à 24) : par personne en double, supplément chambre individuelle, réduction triple, chacun pour les passeports de l’UE et hors UE. S’y ajoutent des suppléments de chambre facultatifs (une vue, une pension) avec des prix de basse, haute et très haute saison, proposés dans Créer un devis, sous Services hôteliers, pour les nuits dans cet hôtel. Un hôtel par ville et par catégorie peut porter l’étoile Préféré.' },
  { group: 'Hébergement', name: 'Croisières sur le Nil', what: 'Par bateau et cabine, avec les durées de croisière et les jours de départ, les villes d’embarquement et de débarquement, les repas et les visites, en périodes datées. Un bateau préféré par catégorie, trajet et durée de croisière.' },
  { group: 'Hébergement', name: 'Trains-couchettes', what: 'Par trajet et cabine : tarifs aller simple et aller-retour, billet du guide, horaires et saison.' },
  { group: 'Hébergement', name: 'Services hôteliers', what: 'Bagagiste, aide à l’arrivée et au départ et services du même genre, par catégorie d’hôtel ; prix par groupe, par personne ou par unité.' },
  { group: 'Transport et billets', name: 'Transport', what: 'Un trajet (excursion d’une journée, demi-journée, transfert d’aéroport ou entre villes) avec un tarif et un nombre de passagers par véhicule (vos types de véhicule), sa zone de prise en charge (quand la ville a des zones) et, pour une journée ou une demi-journée, les sites qu’il couvre. Plusieurs fiches ou sociétés peuvent convenir pour le même trajet ; marquez d’une étoile celle que les devis doivent utiliser.' },
  { group: 'Transport et billets', name: 'Vols', what: 'Tarifs intérieurs et internationaux par trajet, compagnie aérienne et classe de cabine : tarif de base et taxe, bagages, numéro de vol et horaires, billet du guide.' },
  { group: 'Transport et billets', name: 'Trains', what: 'Trains de jour par trajet et classe, avec un billet du guide.' },
  { group: 'Transport et billets', name: 'Services d’aéroport', what: 'Accueil et autres formes d’assistance, par aéroport (n’importe quel code IATA) et par sens ; par groupe, par personne ou par unité.' },
  { group: 'Guides et prestations', name: 'Guides touristiques', what: 'Par langue, niveau (vos propres niveaux : le premier est celui qu’un devis demande par défaut), ville et type de journée (journée complète, demi-journée, accueil), pour un guide par ville ou un guide pour tout le voyage. Un même prix peut valoir pour plusieurs villes et plusieurs langues. Un tarif sans ville (Toutes les villes) s’applique à chaque jour dont la ville n’a pas le sien : un seul prix de guide pour tout le voyage.' },
  { group: 'Guides et prestations', name: 'Repas', what: 'Par restaurant, ville et catégorie, avec les repas concernés par le prix : une même ligne peut servir pour le déjeuner et le dîner. Un restaurant préféré par catégorie et par repas.' },
  { group: 'Guides et prestations', name: 'Sites et monuments', what: 'Les billets d’entrée : un prix, des réductions enfant et étudiant, liés à un fournisseur de type Sites et monuments (comme le Conseil suprême des antiquités). Une option reste en dehors du prix automatique ; Vendre comme extra permet aux voyageurs de l’ajouter après la réservation.' },
  { group: 'Guides et prestations', name: 'Activités', what: 'Le catalogue Activités et options : par personne, par unité (un bateau pour six), à tarif fixe ou par tranches selon la taille du groupe.' },
  { group: 'Guides et prestations', name: 'Forfaits terrestres', what: 'Un voyage de plusieurs jours acheté à un seul prestataire à un seul prix par personne, comme le safari dans le désert de Bahariya : ses jours, le lieu de chaque nuit (campement dans le désert ou hôtel), les repas de chaque jour, et s’il comprend la voiture depuis la ville de départ et jusqu’à elle au retour, un 4x4, le guide et les billets d’entrée (et pour quels sites). Il est compté une seule fois dans un devis ; pendant ses jours, ce qu’il comprend n’est pas compté de nouveau.' },
  { group: 'Coûts', name: 'Pourboires', what: 'Par rôle, contexte (excursion d’une journée, croisière…), ville facultative et unité (par jour, prestation, nuit, croisière ou personne). Un pourboire de guide peut ne valoir que pour les guides d’une langue. Une ligne avec ville l’emporte sur la ligne valable pour toutes les villes.' },
  { group: 'Coûts', name: 'Coûts fixes', what: 'Les coûts par personne et par jour de visite. Le calcul des prix lit le coût de l’eau ; votre propre ligne remplace la valeur commune par défaut.' },
]

export default function ToursRatesPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Circuits et tarifs</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-6">Circuits et tarifs</h1>

      {/* Tour Inventory */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Inventaire des circuits</h2>
        <p className="text-gray-600">
          Les circuits prêts à vendre se consultent dans <strong>Produits &rarr; Inventaire</strong> (Inventaire des circuits). Vous les créez et
          les modifiez dans <strong>Gestion des circuits</strong> (<strong>Produits &rarr; Circuits</strong>). Les deux sont décrits dans{' '}
          <Link href={fr('/docs/tour-programs')} className="text-primary-600 hover:underline">Gestion des circuits</Link>.
          Pour programmer des départs à dates fixes sur un circuit, utilisez <strong>Opérations &rarr; Départs</strong>.
        </p>
        <DocScreenshot src="/docs/tours-rates/tours-list.webp" alt="La page Inventaire des circuits, avec ses filtres par catégorie de service et par type, et les fiches des circuits" />
      </section>

      {/* Rates */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Tarifs</h2>
        <p className="text-gray-600 mb-4">
          Vos tarifs d’achat se trouvent dans <strong>Paramètres &rsaquo; Tarifs</strong> (administrateurs et responsables) :
          quinze grilles de tarifs en quatre groupes, Hébergement, Transport et billets, Guides et prestations, Coûts.
          Vos coûts fournisseurs restent entre administrateurs et responsables : les membres chiffrent des devis dans Créer un devis sans
          pouvoir ouvrir ni exporter les grilles de tarifs, et les personnes en lecture seule ne voient aucun coût.
          Il y a trois façons d’accéder à une grille :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Le menu Paramètres</strong> &mdash; chaque groupe est un titre dépliable, sous <strong>Vue d’ensemble des tarifs</strong> et <strong>Vérification des tarifs</strong> ; ouvrez-le pour voir ses grilles. Un groupe que vous ouvrez reste ouvert.</li>
          <li><strong>Vue d’ensemble des tarifs</strong> &mdash; toutes les grilles par groupe, avec leur nombre de tarifs et la date de leur dernière modification.</li>
          <li><strong>&#8984;K</strong> &mdash; tapez le nom de la grille (« hôtels », « pourboires ») et appuyez sur Entrée.</li>
        </ul>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Page</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Ce que contient un tarif</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              {CATEGORIES.map((c, i) => (
                <tr key={c.name} className={`border-b border-gray-100 ${i % 2 ? 'bg-gray-50/50' : ''}`}>
                  <td className="px-4 py-2.5 font-medium align-top whitespace-nowrap">{c.name}<div className="text-xs font-normal text-gray-400">{c.group}</div></td>
                  <td className="px-4 py-2.5">{c.what}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Ajouter et modifier</h3>
        <p className="text-gray-600 mb-3">
          Les tarifs s’ajoutent et se modifient sur leur propre page : <strong>Ajouter</strong> ouvre le formulaire, le crayon
          modifie un tarif, <strong>Dupliquer</strong> en crée un nouveau à partir de lui. Un tarif peut être désactivé
          (Actif) plutôt que supprimé ; les pages ont une recherche, des filtres et un bouton pour afficher aussi
          les tarifs inactifs. La plupart des pages lient un tarif à son <Link href={fr('/docs/suppliers')} className="text-primary-600 hover:underline">fournisseur</Link>{' '}
          et, pour les hôtels, les bateaux et les trains, à l’établissement du fournisseur.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Plusieurs fournisseurs pour la même chose.</strong> Deux sociétés de transport peuvent avoir chacune un prix pour
          Alexandrie &rarr; Le Caire en berline, chacune sur sa propre ligne. Quand plusieurs sociétés ont un prix pour un trajet,
          la ligne affiche une étoile : marquez celle que les devis doivent utiliser. Si une seule porte l’étoile, les prix l’utilisent ; si
          aucune ou plusieurs la portent, le devis signale un prix manquant et nomme les sociétés au lieu de deviner. C’est la même règle que
          pour un hôtel préféré. Vous pouvez toujours choisir une autre société pour un seul voyage dans la grille de prix.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Plusieurs fiches pour le même trajet.</strong> Une même société a souvent plusieurs fiches qui conviennent pour le
          même trajet, par exemple une douzaine de transferts locaux à Louxor. Si l’une d’elles porte l’étoile, les devis l’utilisent. Si aucune
          ne la porte, le devis prend la <strong>moins chère</strong> et affiche un avertissement qui nomme les autres : vous savez ainsi
          quel trajet attend encore une étoile. Le calcul ne s’arrête jamais pour cela, mais la moins chère peut donner un prix trop bas tant que vous
          n’avez pas marqué votre fiche habituelle.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Le transport selon la zone de l’hôtel.</strong> Quand une ville a des zones (Paramètres &rsaquo; Création de voyages &rsaquo;{' '}
          <strong>Zones</strong>, comme Louxor : rive est et rive ouest), chacun de ses hôtels a une <strong>Zone</strong>,
          et elle est obligatoire. Les hôtels qui n’en ont pas affichent <strong>Sans zone pour le moment</strong>, et un filtre les regroupe.
          Chaque fiche de transport a une <strong>Zone de prise en charge</strong> ; si vous la laissez vide, c’est la zone par défaut de la ville.
          Les transferts, les excursions d’une journée et les transferts locaux ou pour le dîner sont alors chiffrés selon la zone de l’hôtel des voyageurs dans
          cette ville : l’hôtel du soir à l’arrivée, celui de la veille au départ. Un jour sans nuit d’hôtel sur place (un
          jour de croisière) peut indiquer sa propre <strong>Zone de prise en charge</strong> ; sinon, c’est la zone par défaut de la ville qui sert. S’il
          n’existe aucune fiche pour la zone de l’hôtel, le devis signale un prix manquant et nomme la zone (« &hellip; à Louxor pour les hôtels de la
          rive ouest »). Il ne se rabat jamais sur le prix de la ville. Une ville sans zones est chiffrée exactement comme avant.
          Quand un trajet coûte la même chose quel que soit l’hôtel des voyageurs, choisissez{' '}
          <strong>Toutes les zones</strong> comme zone de prise en charge : une seule fiche sert alors pour les hôtels de toutes les zones de la ville, et pour les excursions d’une journée sans hôtel.
          Une fiche propre à une zone l’emporte toujours pour les hôtels de cette zone.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Les sites couverts par une fiche.</strong> Une fiche de journée ou de demi-journée peut indiquer ses <strong>Sites couverts</strong>,
          choisis dans votre grille de billets d’entrée. Une même fiche couvre plusieurs sites : Karnak et le temple de Louxor
          sur une seule fiche « rive est », plutôt qu’une fiche par site (une deuxième fiche avec le même nom, la même zone et le même
          véhicule est refusée, et le message vous dit d’ajouter le site à la fiche existante). Une journée est
          chiffrée avec la <strong>plus petite fiche qui couvre tous les sites du jour</strong> : Karnak seul prend la fiche de la rive
          est, Karnak et la vallée des Rois prennent celle des deux rives. À égalité, c’est la fiche avec l’étoile qui l’emporte,
          sinon la moins chère, avec un avertissement. Si aucune fiche ne couvre la journée, une fiche sans sites indiqués est utilisée ;
          s’il n’y en a pas non plus, le prix manquant nomme les sites.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Jeeps (4x4).</strong> Sur une fiche de transport, la ligne 4x4 a un prix pour chaque nombre de personnes : 1, 2, 3 et
          4, ou jusqu’à son nombre maximum de voyageurs. Chacun est le prix de la <strong>voiture entière</strong>. Un groupe plus grand prend plusieurs voitures, et
          chacune est remplie avant la suivante : 5 personnes coûtent donc le prix pour 4 plus le prix pour 1. Un 4x4 n’est jamais choisi
          d’après la taille du groupe : choisissez-le sur la ligne de transport du jour dans le circuit, ou sous Transport dans
          Créer un devis, seul ou en plus de la voiture du jour. Dans Paramètres &rarr; Vocabulaire &rarr; Types de véhicule,{' '}
          <strong>seulement si une journée le demande</strong> donne la même règle à n’importe quel autre véhicule.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Croisière sur le Nil préférée.</strong> L’étoile désigne un bateau par <strong>catégorie, trajet (embarquement &rarr; débarquement)
          et durée de croisière</strong>. Marquer un bateau pour la croisière Louxor &rarr; Assouan de 4 nuits ne touche pas à votre étoile pour
          Assouan &rarr; Louxor en 3 nuits, et le même bateau peut porter l’étoile sur plusieurs trajets. Le jour de la semaine
          ne compte pas pour l’étoile. Un devis choisit d’abord parmi les bateaux qui ont la durée de croisière du voyage.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Un seul prix pour plusieurs repas.</strong> Dans le formulaire de repas, cochez chaque repas sous{' '}
          <strong>Repas concernés par ce prix</strong>. Le même menu au déjeuner et au dîner tient alors sur une seule ligne, et une journée
          peut y prendre l’un ou l’autre. Si vous marquez cette ligne comme préférée, les autres étoiles de la catégorie qui ont un repas en commun avec elle sont retirées.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Forfaits terrestres.</strong> Quand un prestataire vous vend un voyage entier à un seul prix par personne, comme
          le safari dans le désert de Bahariya avec la voiture depuis Le Caire, le 4x4, une nuit en campement ou à l’hôtel, le guide,
          les repas et le billet de la zone protégée, ajoutez-le sous <strong>Forfaits terrestres</strong>, un par version
          (campement, hôtel, trois jours&hellip;). Placez-le ensuite sur son premier jour : dans l’éditeur de journée de Gestion des circuits
          (<strong>Forfait terrestre commençant ce jour</strong>), ou liez-lui vos journées habituelles dans Paramètres &rsaquo; Journées
          types (<strong>Fait partie d’un forfait terrestre</strong>, jour 1, jour 2&hellip;) pour que Créer un devis le place quand vous
          ajoutez ces journées. Il est compté une seule fois, prix par personne &times; voyageurs ; pendant les jours qu’il couvre, la voiture,
          le guide, les repas, les nuits et les billets qu’il comprend ne sont pas comptés de nouveau, et tout ce qu’il ne comprend pas est chiffré
          comme d’habitude. Le dernier jour d’un forfait, le groupe est de retour dans sa ville de départ : l’hôtel de cette nuit-là s’y trouve donc.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Un seul prix de guide pour plusieurs villes ou langues.</strong> Choisissez d’abord le guide : ses villes et ses
          langues se remplissent, et vous pouvez les modifier. Cochez chaque <strong>Langue</strong> et chaque
          <strong> Ville</strong> que couvre le prix : il est enregistré une seule fois, comme un seul prix. Si une ville a un prix
          différent, retirez-la de la liste et ajoutez-la avec son propre prix. Ne choisissez aucune ville pour un prix qui s’applique
          partout où une ville n’a pas son propre prix de guide.
        </p>
        <Tip>
          Tous les prix viennent des tarifs : dans <strong>Créer un devis</strong>, pour les circuits chiffrés d’après leurs jours et
          dans le <strong>calculateur B2B</strong>. Une prestation sans tarif est signalée comme un prix manquant,
          jamais remplacée par une estimation.
        </Tip>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Devise</h3>
        <p className="text-gray-600">
          Les montants sont dans la devise de vos tarifs (Paramètres &rsaquo; Entreprise et marque &rsaquo; Entreprise), sauf si un tarif indique autre chose :
          le champ <strong>Devise du tarif</strong> de chaque formulaire permet de saisir un contrat en EUR, par exemple, alors que
          les autres sont en EGP. Le montant est enregistré tel que vous l’avez saisi ; le calcul des prix le convertit avec vos
          taux de change.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Passeports de l’UE et hors UE</h3>
        <p className="text-gray-600">
          Les hôtels et les croisières sur le Nil ont des prix distincts pour les passeports de l’UE et hors UE. Tous les autres
          tarifs ont un seul prix, valable pour les deux. Un prix hors UE laissé à 0 est considéré comme non saisi : c’est alors le prix UE
          qui sert. Un voyageur hors UE n’est jamais compté à zéro.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">La vue d’ensemble des tarifs</h3>
        <p className="text-gray-600 mb-3">
          <strong>Vue d’ensemble des tarifs</strong> (la page intitulée <strong>Tarifs</strong>, autrefois « Rates Hub ») montre d’un coup d’œil ce qui est enregistré :
          <strong> Tarifs enregistrés</strong>, <strong>Expirent dans les 30 jours</strong> et <strong>Signalés par la vérification des tarifs</strong> (cliquez dessus
          pour ouvrir la vérification), puis chaque groupe avec ses grilles : leur nombre de tarifs, la date de leur dernière modification et
          combien expirent bientôt. Cliquez sur une grille pour l’ouvrir. <strong>Importer une grille</strong> et <strong>Ajouter un tarif</strong> vous demandent de quelle grille
          il s’agit, car chacune a ses propres colonnes. Si les nombres ne peuvent pas être chargés, la page le dit au lieu d’afficher des zéros.
          Les boutons <strong>&larr; Tarifs</strong> de certaines grilles et de Gestion des circuits ouvrent cette page.
        </p>
        <DocScreenshot src="/docs/tours-rates/rates-hub.webp" alt="La vue d’ensemble des tarifs : les tarifs enregistrés, ceux qui vont expirer et chaque grille de tarifs avec sa dernière mise à jour" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Importer des tarifs depuis un tableur</h3>
        <p className="text-gray-600">
          Chaque page de tarifs a un menu <strong>Importer / Exporter</strong> : <strong>Exporter</strong>,{' '}
          <strong>Fichier d’exemple</strong> et <strong>Importer</strong>. Les grilles de tarifs liées à un fournisseur ont une colonne <strong>code fournisseur</strong>{' '}
          (Pourboires et Coûts fixes n’en ont pas), pour que chaque tarif retrouve son fournisseur ; un code que votre
          agence n’a pas est signalé et sa ligne est ignorée. Consultez{' '}
          <Link href={fr('/docs/bulk-csv')} className="text-primary-600 hover:underline">Import en masse (CSV)</Link>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Lire la grille de tarifs d’un fournisseur</h3>
        <p className="text-gray-600">
          Dans <strong>Hôtels</strong> et <strong>Croisières</strong>, <strong>Lire une grille de tarifs</strong> recopie pour vous les prix d’un fournisseur. Choisissez le fournisseur,
          puis un PDF ou une image, ou collez son e-mail ou son message WhatsApp.
        </p>
        <ol className="list-decimal pl-5 mt-3 space-y-2 text-gray-600">
          <li>
            <strong>Vérifiez ce qui a été lu</strong> à côté de l’original. Vous pouvez tout corriger. Indiquez à quels passeports s’appliquent
            les prix, et liez le bateau, les croisières et les cabines aux vôtres. Un prix que la grille ne donne pas reste vide.
          </li>
          <li>
            <strong>Pour les hôtels, choisissez une chambre.</strong> Un tarif d’hôtel contient un seul prix par date : choisissez donc la chambre et la pension que vous
            vendez. Une grille peut contenir plusieurs hôtels : liez chacun au vôtre, ajoutez-le ou laissez-le de côté.
          </li>
          <li>
            <strong>Voyez les calculs.</strong> Les prix par cabine ou par chambre, ou pour toute une croisière ou tout un séjour, sont ramenés au prix par personne et par nuit. Un prix
            complet en individuelle devient le supplément individuelle, et un prix en triple devient la réduction triple.
          </li>
          <li>
            <strong>Comparez avec vos tarifs :</strong> les nouvelles dates, les nouveaux prix (ancien &rarr; nouveau) et ce qui est déjà enregistré. Quand des dates
            chevauchent une période enregistrée, choisissez le prix de la grille ou celui qui est enregistré.
          </li>
          <li>
            <strong>Enregistrez.</strong> Seuls les prix cochés sont enregistrés, et les dates que la grille ne mentionne pas gardent les leurs. L’original est conservé
            dans les Documents du fournisseur.
          </li>
        </ol>
        <p className="text-gray-600 mt-3">
          L’IA peut mal lire une grille : comparez les montants avant d’enregistrer. Les prix enfant, les suppléments et les autres conditions sont affichés
          pour que vous les lisiez, mais ils ne sont pas enregistrés. Cette fonction est ouverte aux responsables et aux rôles supérieurs.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Des libellés avec vos propres mots</h3>
        <p className="text-gray-600">
          Les choix des formulaires et les mots des tableaux (catégories, véhicules, cabines, types de repas et
          de services, saisons) viennent de votre{' '}
          <Link href={fr('/docs/vocabulary')} className="text-primary-600 hover:underline">vocabulaire</Link>.
          Renommez un mot à cet endroit et toutes les pages de tarifs le reprennent. Les titres des pages et des colonnes, eux, ne changent pas.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/tours-rates" language="fr" />
    </div>
  )
}
