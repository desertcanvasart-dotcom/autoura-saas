// French copy of app/(public)/docs/importing-tours/page.tsx. English as of: 5148ce41f2ce
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/importing-tours', 'fr')

export default function ImportingToursPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Importer des circuits</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Importer des circuits depuis un tableur</h1>
      <p className="text-gray-600 mb-8">
        Un circuit tient sur <strong>deux feuilles</strong>, et non une seule : le circuit lui-même et son itinéraire jour par jour.
        Le code du circuit les relie. Cette page décrit toute la procédure : ce que contient
        chaque fichier, l’ordre dans lequel les importer et les règles que l’import applique pour que le résultat soit
        exactement ce que vous avez écrit.
      </p>

      {/* Two sheets */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Deux feuilles, un circuit</h2>
        <p className="text-gray-600 mb-3">
          Les deux se trouvent dans le menu <strong>Importer / Exporter</strong>, en haut de Gestion des circuits
          (Produits &rarr; Circuits).
        </p>
        <div className="overflow-x-auto mb-4">
          <table className="min-w-full text-sm border border-gray-200 rounded-lg">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-left font-medium text-gray-700">Feuille</th>
                <th className="px-4 py-2 text-left font-medium text-gray-700">Options du menu</th>
                <th className="px-4 py-2 text-left font-medium text-gray-700">Ce qu’elle contient</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              <tr>
                <td className="px-4 py-3 font-medium text-gray-900">Feuille de circuits</td>
                <td className="px-4 py-3 text-gray-700">Fichier d’exemple &middot; Exporter les circuits &middot; Importer des circuits</td>
                <td className="px-4 py-3 text-gray-700">Le circuit lui-même, une ligne par circuit : code, nom, type, durées, villes, thème, points forts, prestations comprises, descriptions, images et options.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-gray-900">Feuille de jours</td>
                <td className="px-4 py-3 text-gray-700">Exemple de feuille de jours &middot; Exporter les jours &middot; Importer des jours : remplace les itinéraires</td>
                <td className="px-4 py-3 text-gray-700">L’itinéraire : <strong>une ligne par jour</strong>, avec la ville, la nuit, les trois repas, les sites, les trajets, les visites et les options de prestations.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600 mb-3">
          Pourquoi deux feuilles ? Un jour est une fiche à part entière (trois repas, une nuit, des sites, des trajets,
          plusieurs options) et un circuit en compte plusieurs. Tout cela ne tient pas sur une seule ligne de
          tableur, sauf à inventer dans une cellule un code que personne ne peut modifier sans risque d’erreur. Les fournisseurs
          ont une feuille d’hébergements séparée pour la même raison.
        </p>
        <Tip>
          Une feuille de circuits seule importe un circuit <strong>sans jours</strong>. Sans jours, il n’y a ni
          nuits, ni repas, ni rien pour calculer un prix : tant que ses jours ne sont pas importés, le circuit signale qu’il lui manque
          un « itinéraire jour par jour » au lieu d’afficher un prix.
        </Tip>
        <ScreenshotPlaceholder caption="The Tour Manager's Import / Export menu: the tours sheet items above, the days sheet items below" />
      </section>

      {/* Procedure */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La procédure</h2>
        <ol className="list-decimal list-inside space-y-3 text-gray-700 mb-4">
          <li>
            <strong>Récupérez les deux fichiers.</strong> Pour de nouveaux circuits, téléchargez <strong>Fichier d’exemple</strong> et{' '}
            <strong>Exemple de feuille de jours</strong> : chacun contient une ligne d’exemple, et les deux utilisent le même
            code fictif. Pour des circuits existants, utilisez <strong>Exporter les circuits</strong> et{' '}
            <strong>Exporter les jours</strong>.
          </li>
          <li>
            <strong>Remplissez-les.</strong> Donnez au circuit un vrai code dans la colonne <em>Code</em> de la
            feuille de circuits et indiquez le <em>même</em> code dans la colonne <em>Template Code</em> de chacune
            des lignes de ses jours. C’est ce code qui fait le lien.
          </li>
          <li>
            <strong>Importez d’abord la feuille de circuits</strong>, avec <strong>Importer des circuits</strong>.
          </li>
          <li>
            <strong>Importez ensuite les jours</strong>, avec <strong>Importer des jours</strong>. L’ordre compte : une
            feuille de jours ne crée jamais de circuit, elle ne fait que remplir un circuit existant. Avant tout
            remplacement, l’import indique combien de circuits et de jours le fichier contient, combien de lignes il va
            ignorer et pourquoi, ainsi que les colonnes qu’il ne lira pas, puis vous demande de confirmer.
          </li>
        </ol>
        <p className="text-gray-600">
          Ouvrez ensuite le circuit (le bouton calendrier sur sa ligne) et vérifiez
          l’<strong>Itinéraire jour par jour</strong> dans l’onglet <strong>Détails</strong> : le nombre de jours et
          les repas de chaque jour doivent correspondre exactement à votre feuille.
        </p>
      </section>

      {/* Tours sheet */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La feuille de circuits</h2>
        <p className="text-gray-600 mb-3">
          Les colonnes obligatoires sont <strong>Code</strong>, <strong>Name</strong>, <strong>Type</strong> et{' '}
          <strong>Duration Days</strong>. Les autres sont facultatives : Duration Nights, Duration Hours,
          Accommodation Nights, Cities, Destinations, Theme, Physical Level, Age Suitability, Best For,
          Highlights, Main Attractions, Inclusions, Exclusions, Short Description et Long Description, Image URL,
          Gallery URLs, Default Transport Service, Transport City, Pickup Required, Featured et Active.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>
            <strong>Les listes</strong> (villes, points forts, sites, prestations comprises, public conseillé, etc.)
            se séparent par un point-virgule (un <code>|</code> sépare aussi : ne l’utilisez donc pas dans
            le texte).
          </li>
          <li>
            <strong>Type, Theme, Physical Level, Best For</strong> viennent de{' '}
            <Link href={fr('/docs/vocabulary')} className="text-primary-600 hover:underline">votre vocabulaire</Link>.
            Vous pouvez saisir le mot affiché dans le formulaire (« Excursion d’une journée ») ou sa clé
            (<code>day_tour</code>). Une valeur qui ne correspond à rien est refusée et citée, avec la liste de vos
            choix valables ; elle n’est jamais enregistrée sous une forme que le formulaire ne peut pas afficher.
          </li>
          <li>
            <strong>Les nombres</strong> sont des nombres entiers ; <strong>Featured, Active, Pickup Required</strong>{' '}
            acceptent <code>true</code> ou <code>false</code> (yes / no et 1 / 0 fonctionnent aussi). Toute autre valeur
            (« two », « 2.5 », « ture ») fait refuser la ligne,
            au lieu d’être lue comme vide ou comme false.
          </li>
          <li>
            <strong>Image URL et Gallery URLs</strong> sont le seul moyen de donner des photos à un circuit : le
            formulaire de Gestion des circuits n’a pas de champ image.
          </li>
          <li>
            <strong>Meals Included</strong> est rempli à l’export et <em>ignoré à l’import</em>. Cette valeur est
            calculée à partir des jours : elle peut décrire le circuit, mais jamais le contredire. Les repas se saisissent
            dans la feuille de jours.
          </li>
          <li>
            Les en-têtes de colonnes sont lus avec souplesse (« Tour Code » et « Days » sont acceptés) et
            leur ordre n’a pas d’importance. Les colonnes que l’import ne lit pas sont <strong>citées</strong> dans le
            résultat, jamais écartées sans rien dire.
          </li>
        </ul>
      </section>

      {/* Days sheet */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La feuille de jours</h2>
        <p className="text-gray-600 mb-3">
          Les colonnes obligatoires sont <strong>Template Code</strong> et <strong>Day</strong>. Les jours d’un
          circuit doivent se suivre, <strong>1, 2, 3 &hellip;</strong>, sans trou ni répétition (l’ordre des lignes n’a pas
          d’importance, mais la série doit être complète).
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-2">Chaque repas de chaque jour est indiqué</h3>
        <p className="text-gray-600 mb-3">
          Un repas est une ligne de coût et fait partie de l’accord avec le client. Sur chaque ligne,{' '}
          <strong>Breakfast</strong>, <strong>Lunch</strong> et <strong>Dinner</strong> doivent donc contenir l’un des
          trois mots ci-dessous. Une cellule vide est refusée ; elle n’est pas lue comme « none ».
        </p>
        <div className="overflow-x-auto mb-4">
          <table className="min-w-full text-sm border border-gray-200 rounded-lg">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-left font-medium text-gray-700">Valeur</th>
                <th className="px-4 py-2 text-left font-medium text-gray-700">Signification</th>
                <th className="px-4 py-2 text-left font-medium text-gray-700">Compté dans le prix ?</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              <tr><td className="px-4 py-3 font-mono text-gray-900">included</td><td className="px-4 py-3 text-gray-700">Compris dans le tarif de l’hôtel ou de la croisière (pension)</td><td className="px-4 py-3 text-gray-700">Dans le tarif de la chambre</td></tr>
              <tr><td className="px-4 py-3 font-mono text-gray-900">external</td><td className="px-4 py-3 text-gray-700">Vous emmenez le groupe au restaurant</td><td className="px-4 py-3 text-gray-700"><strong>Oui</strong>, par personne, selon vos tarifs de repas</td></tr>
              <tr><td className="px-4 py-3 font-mono text-gray-900">none</td><td className="px-4 py-3 text-gray-700">Non fourni ; le client s’en occupe lui-même</td><td className="px-4 py-3 text-gray-700">Non</td></tr>
            </tbody>
          </table>
        </div>
        <Tip>
          <strong>external est un coût, pas un repas « à la charge du client »</strong> : dans ce cas, indiquez{' '}
          <code>none</code>. Tous les repas peuvent se prendre au restaurant, petit-déjeuner compris : des voyageurs qui atterrissent
          avant l’heure d’arrivée à l’hôtel mangent bien quelque part.
        </Tip>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-2">Chaque jour indique s’il comprend des visites</h3>
        <p className="text-gray-600 mb-3">
          Un jour liste ses <strong>Attractions</strong>, met <strong>Guide</strong> sur true ou indique{' '}
          <code>none</code> dans <strong>Sightseeing</strong>. Un jour qui ne fait rien de tout cela est refusé,
          y compris un jour de départ : indiquez-y <code>none</code>. Indiquer <code>none</code> tout en
          listant des sites ou un guide est également refusé. Un jour passé en vol est dispensé de cette règle. (Une feuille enregistrée
          avant l’existence de la colonne Sightseeing n’y est pas soumise.)
        </p>
        <p className="text-gray-600 mb-3">
          Une journée <strong>voiture et guide</strong> (voiture, guide, eau et pourboire du chauffeur, huit heures au maximum, sans
          trajet fixe) indique <code>guide_only</code> dans <strong>Sightseeing</strong>. Le guide et le véhicule sont comptés dans le prix, mais aucun
          billet d’entrée n’est vendu : le circuit n’est donc pas marqué incomplet faute de sites. <code>guide_only</code>{' '}
          à côté d’une liste de sites est refusé.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-2">Les autres colonnes</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Title</strong> et <strong>Description</strong> &mdash; le titre et le texte du jour.</li>
          <li><strong>City</strong> &mdash; une seule ville. « Cairo; Luxor » est refusé : un jour de trajet se trouve dans la ville où il se termine.</li>
          <li><strong>Accommodation</strong> &mdash; <code>hotel</code>, <code>cruise</code>, <code>none</code>, ou <code>in_the_air</code> pour un vol de nuit. Les nuits sont comptées à partir de ces valeurs, pas de Duration Nights. Un jour de départ est <code>none</code>. Une cellule vide signifie que le jour ne le précise pas ; le calcul du prix le déduit.</li>
          <li><strong>Attractions</strong> &mdash; des noms séparés par des points-virgules, rapprochés par leur nom de vos tarifs de sites et monuments.</li>
          <li><strong>Transport</strong> &mdash; <code>road</code> (valeur par défaut), <code>flight</code>, <code>train</code> ou <code>sleeping_train</code>. Un vol ou un train de jour va de la ville du jour <em>précédent</em> à celle de ce jour ; un train-couchettes quitte la ville de ce jour pour la suivante. <strong>Leg From / Leg To</strong> donnent à un billet son propre trajet et sont refusés pour un jour par la route.</li>
          <li><strong>Assist At Departure / Arrival</strong> &mdash; <code>yes</code> ou <code>no</code>, l’assistance à l’aéroport, uniquement pour un jour de vol.</li>
          <li><strong>Transport Lines, Road Transfers, Cruise Boarding Assist, Cruise Leaving Assist, Local Transfer, Day Trip From, Sightseeing Length</strong> &mdash; les mêmes réglages que l’éditeur de jours de Gestion des circuits. Une cellule vide laisse les règles habituelles s’appliquer.</li>
          <li><strong>Pickup Zone</strong> &mdash; la zone de la ville du jour où le transport prend en charge les voyageurs, pour un jour sans nuit d’hôtel dans cette ville (un jour de croisière). Une cellule vide signifie la zone de l’hôtel des voyageurs, ou la zone par défaut de la ville.</li>
          <li><strong>Airport Arrival / Departure, Hotel Check-in / Check-out, Guide</strong> &mdash; <code>true</code> ou <code>false</code> (yes / no et 1 / 0 fonctionnent aussi). Toute autre valeur fait refuser la ligne.</li>
        </ul>
      </section>

      {/* Rules */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce que l’import fait et ne fait pas</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Les lignes de circuits sont mises à jour par code.</strong> Un code existant est mis à jour ; un nouveau code est créé. Les codes sont reconnus sans tenir compte des majuscules. Un nouvel import ne touche jamais aux jours que vous avez déjà préparés.</li>
          <li><strong>Une cellule vide efface le champ ; une colonne absente n’y touche pas.</strong> Si vous videz Image URL dans une feuille exportée, le circuit perd son image ; si vous retirez la colonne de la feuille, l’image reste. (Une cellule Duration Nights vide est lue comme 0 ; une colonne oui/non vide garde sa valeur.)</li>
          <li><strong>Une feuille de jours remplace tout l’itinéraire</strong> de chaque circuit qu’elle cite et ne touche à aucun autre. Refaites un export avant de modifier, plutôt que de reprendre un ancien fichier.</li>
          <li><strong>Un jour refusé fait refuser tout son circuit.</strong> Écrire les autres jours supprimerait celui qui est refusé : ce circuit garde donc son itinéraire actuel jusqu’à ce que la feuille soit corrigée.</li>
          <li><strong>Rien n’est deviné.</strong> Une ligne qui pose problème est refusée avec le motif, et le reste du fichier est quand même importé. Le résultat indique le premier motif ; corrigez-le et importez à nouveau pour voir le suivant.</li>
          <li><strong>La ligne d’exemple est ignorée.</strong> Tout code commençant par <code>EXAMPLE-</code> est ignoré : importer un exemple sans le modifier ne crée donc rien. Et si <em>toutes</em> les lignes sont encore des exemples, l’import le dit, au lieu d’annoncer « rien à faire ».</li>
          <li><strong>Un code ne peut apparaître qu’une fois</strong> dans une feuille de circuits ; une répétition est refusée.</li>
          <li><strong>Vos codes vous appartiennent.</strong> Deux organisations peuvent utiliser le même code de circuit sans conflit.</li>
          <li><strong>Qui peut importer :</strong> les administrateurs et les responsables, comme pour le reste de Gestion des circuits.</li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/importing-tours" language="fr" />
    </div>
  )
}
