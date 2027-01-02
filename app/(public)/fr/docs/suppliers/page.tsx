// French copy of app/(public)/docs/suppliers/page.tsx. English as of: 389ea8f008c2
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/suppliers', 'fr')

export default function SuppliersPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Fournisseurs</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Fournisseurs</h1>
      <p className="text-gray-600 mb-8">
        La page Fournisseurs est l’annuaire de toutes les entreprises et personnes à qui vous achetez : hôtels,
        sociétés de transport, guides, compagnies de croisière, restaurants et autres. Elle se trouve dans{' '}
        <strong>Contacts &rarr; Fournisseurs</strong>, dans le menu latéral (administrateurs et responsables).
      </p>

      {/* Tabs */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Mes fournisseurs et Réseau</h2>
        <p className="text-gray-600 mb-3">La page a deux onglets :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Mes fournisseurs</strong> &mdash; votre propre annuaire, décrit dans la suite de cette page. C’est l’onglet sur lequel s’ouvre Fournisseurs.</li>
          <li>
            <strong>Réseau</strong> &mdash; le réseau partagé d’Autoura : des fournisseurs vérifiés qui ont choisi d’être visibles par d’autres agences.
            Cherchez par <strong>Ville</strong>, <strong>Langue</strong> et <strong>Mots-clés</strong> (nom ou présentation), puis cliquez sur{' '}
            <strong>Ajouter à mes fournisseurs</strong> ; un fournisseur déjà ajouté affiche <strong>Dans votre liste</strong>. Une fois qu’il est ajouté, vous le sollicitez
            comme n’importe quel fournisseur et vous convenez de chaque prix avec lui. Les autres agences ne voient jamais vos tarifs ni vos notes, et vous ne voyez jamais les leurs.
            <strong> Paramètres &rsaquo; Prix et fournisseurs &rsaquo; Réseau de fournisseurs</strong> renvoie aussi à cet onglet, et les anciens liens vers Fournisseurs du réseau arrivent ici.
          </li>
        </ul>
        <p className="text-gray-600 mb-3">
          Un fournisseur avec qui vous êtes en lien (vous avez confirmé sa connexion, ou vous l’avez ajouté depuis le
          réseau) tient son propre profil : ses services, ses langues, ses villes et quelques mots de
          présentation. Ce profil apparaît sur sa fiche sous <strong>Son propre profil</strong>, avec l’avancement de la vérification par
          Autoura. Il est en lecture seule : il ne change ni votre fiche ni vos tarifs. Les fournisseurs se connectent par
          le lien <strong>Connexion des fournisseurs</strong>, en bas du site web d’Autoura. Pour leur
          demander de confirmer une prestation, voir <Link href={fr('/docs/supplier-answers')} className="text-primary-600 hover:underline">Réponses des fournisseurs</Link>.
        </p>
        <p className="text-gray-600 mb-3">
          Les autres agences ne trouvent un fournisseur qu’une fois ses documents vérifiés par l’équipe Autoura. Celui qui
          a demandé à être visible sans envoyer ses documents reçoit un e-mail de rappel au bout de deux jours, puis chaque semaine (trois
          au maximum), jusqu’à ce qu’il les envoie ou renonce à être visible.
        </p>
        <p className="text-gray-600">
          Vous réservez auprès de votre propre liste, du réseau ou des deux : cela se règle dans{' '}
          <strong>Paramètres &rsaquo; Prix et fournisseurs &rsaquo; Réseau de fournisseurs</strong> (les administrateurs le modifient, les responsables peuvent le consulter). La même
          page liste les fournisseurs qui attendent que vous confirmiez leur connexion. Si la recherche dans le réseau est désactivée pour votre agence, l’onglet Réseau
          le signale et renvoie aux Paramètres.
        </p>
      </section>

      {/* Types */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Types de fournisseurs</h2>
        <p className="text-gray-600 mb-3">
          Les types sont <Link href={fr('/docs/vocabulary')} className="text-primary-600 hover:underline">les vôtres</Link>{' '}
          (Paramètres &rsaquo; Création de voyages &rsaquo; Vocabulaire &rarr; Types de fournisseurs). La liste de départ contient Hôtel,
          Société de transport, Chauffeur, Guide, Croisière, Compagnie ferroviaire, Compagnie aérienne, Prestataire d’activités,
          Site, Tour-opérateur, Agent d’assistance, Restaurant, Boutique et Autre ; renommez-les, masquez-les ou ajoutez
          les vôtres. Un fournisseur peut avoir <strong>plusieurs</strong> rôles, par exemple un agent d’assistance qui
          exploite aussi un bateau de croisière, et chaque rôle détermine ce qu’il peut avoir (bateaux, hôtels, trains).
        </p>
        <p className="text-gray-600">
          Chaque fournisseur a un statut (<strong>actif</strong>, <strong>inactif</strong> ou{' '}
          <strong>en attente</strong>) : les anciens contacts restent enregistrés sans encombrer la liste.
        </p>
      </section>

      {/* Browsing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">L’annuaire</h2>
        <p className="text-gray-600 mb-3">Dans l’onglet <strong>Mes fournisseurs</strong> :</p>
        <ul className="list-disc list-inside space-y-1 text-gray-700 mb-3">
          <li><strong>Vues</strong> &mdash; grille, tableau et liste, par pages de 12 ou plus</li>
          <li><strong>Onglets par type</strong> &mdash; le type choisi est conservé dans l’adresse : vous pouvez ajouter une vue filtrée à vos favoris</li>
          <li><strong>Rechercher</strong> &mdash; nom, nom du contact, e-mail et ville ; et un filtre par <strong>statut</strong></li>
          <li><strong>Trier</strong> (vue en tableau) &mdash; par nom, type, ville ou statut</li>
          <li><strong>Choisir</strong> plusieurs fournisseurs, puis <strong>Supprimer la sélection</strong> ; liens WhatsApp, e-mail et téléphone sur chaque fournisseur</li>
        </ul>
        <p className="text-gray-600">
          L’en-tête contient <strong>Ajouter un fournisseur</strong>, le menu <strong>Importer / Exporter</strong> et{' '}
          <strong>Rapprocher les codes</strong> (voir plus bas).
        </p>
        <ScreenshotPlaceholder caption="Suppliers directory: type tabs, search, status filter, and the Import / Export menu" />
      </section>

      {/* Adding */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ajouter un fournisseur</h2>
        <p className="text-gray-600 mb-3">
          <strong>Ajouter un fournisseur</strong> demande le nom et au moins un type, puis les
          coordonnées (nom du contact, e-mail, téléphone, second téléphone, WhatsApp, site web, adresse, ville), la
          commission (un taux, et si vous la recevez ou la versez), les conditions de paiement, le statut
          et les notes. Le formulaire est le même pour tous les types. Le pays est celui où travaille votre
          agence (Paramètres &rsaquo; Entreprise et marque &rsaquo; Entreprise) ; les villes sont celles de vos destinations.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Ville</strong> est l’endroit où le fournisseur est basé. S’il travaille aussi ailleurs, choisissez ces
          villes dans <strong>Travaille aussi à</strong> ; cochez <strong>Se déplace partout</strong> pour celui qui
          suit le groupe partout, comme un guide présent tout le voyage. Pour un <strong>guide</strong>, le formulaire
          demande aussi les <strong>Langues</strong> parlées (vos langues de guides, Paramètres &rsaquo; Création de voyages &rsaquo; Vocabulaire).
          Quand vous affectez un guide à un voyage, la liste propose tous ceux qui couvrent la ville du jour, et pas seulement
          ceux qui y sont basés ; la fiche d’un guide indique toutes ses villes (« Toutes les villes » pour celui qui
          se déplace partout) et ses langues. Ce qu’un guide <em>coûte</em> par ville et par langue se règle dans la
          grille de tarifs (<Link href={fr('/docs/tours-rates')} className="text-primary-600 hover:underline">Circuits et tarifs</Link>).
        </p>
        <p className="text-gray-600">
          Quand vous enregistrez un hôtel, une compagnie de croisière ou une compagnie ferroviaire, son onglet <strong>Hébergements</strong> s’ouvre :
          vous pouvez ajouter tout de suite ses hôtels, ses bateaux ou ses trains.
        </p>
      </section>

      {/* Code */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Le code fournisseur (SUP-####)</h2>
        <p className="text-gray-600 mb-3">
          Chaque nouveau fournisseur reçoit le code suivant de votre agence (<strong>SUP-0001</strong>,{' '}
          <strong>SUP-0002</strong>, etc.), affiché dans son onglet Détails. Un code qui arrive par un
          import est conservé tel quel : vous pouvez donc reprendre votre propre numérotation. Les codes sont uniques au sein de votre
          agence ; le SUP-0001 d’une autre agence n’appartient qu’à elle.
        </p>
        <p className="text-gray-600">
          C’est le code qui rend les tarifs <em>transportables</em> : une grille de tarifs désigne son fournisseur par son code. Des
          tarifs exportés ici et importés ailleurs se rattachent donc au fournisseur qui porte le même code, au lieu
          d’arriver sans lien. <strong>Rapprocher les codes</strong> reporte sur vos fournisseurs les codes de l’export d’une autre
          installation, en les reconnaissant par e-mail ou téléphone, après un
          aperçu.
        </p>
      </section>

      {/* CSV */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Importer et exporter des fournisseurs</h2>
        <p className="text-gray-600 mb-3">
          Le menu <strong>Importer / Exporter</strong> propose deux feuilles.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-2">La feuille de fournisseurs</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Fichier d’exemple</strong>, <strong>Exporter les fournisseurs</strong>, <strong>Importer des fournisseurs</strong>.</li>
          <li>
            L’import <strong>met à jour</strong> le fournisseur auquel correspond une ligne, par son <strong>Code</strong>{' '}
            (sans tenir compte des majuscules) ou, à défaut, par son <strong>Name</strong>, et <strong>crée</strong>{' '}
            les autres, chacun avec un nouveau code si la ligne n’en a pas. Un fournisseur renommé est retrouvé grâce à son
            code. Une ligne dont le nom appartient à un fournisseur portant un autre code est refusée.
          </li>
          <li>
            Lors d’une mise à jour, les cellules remplies sont écrites ; une cellule vide laisse la valeur enregistrée.
            Une ligne sans Type garde les rôles du fournisseur (un nouveau est classé dans Autre, et c’est signalé).
          </li>
          <li>
            La cellule <strong>Type</strong> peut contenir plusieurs rôles (<code>hotel | transport_company</code>),
            avec vos mots ou les clés. <strong>Commission</strong> est un nombre (<code>10</code> ou{' '}
            <code>10%</code>). Une cellule <strong>Properties</strong> (<code>hotel:Nile Star | ship:MS Hapi</code>)
            ajoute les hôtels, les bateaux ou les trains que le fournisseur n’a pas encore.
          </li>
          <li>
            <strong>Also Works In</strong> liste d’autres villes (<code>Luxor | Aswan</code>), <strong>All Cities</strong>{' '}
            vaut <code>yes</code> ou <code>no</code> (se déplace partout) et <strong>Languages</strong> liste les
            langues d’un guide (<code>english | french</code>).
          </li>
          <li>
            Sont refusés, et jamais devinés : un type inconnu, une commission qui n’est pas un nombre, un nom ou un code
            en double dans un même fichier. Le reste est quand même importé. La ligne d’exemple du fichier d’exemple (code{' '}
            <code>EXAMPLE-SUP-0001</code>) est ignorée.
          </li>
        </ul>
        <h3 className="text-lg font-medium text-gray-900 mb-2">La feuille d’hébergements</h3>
        <p className="text-gray-600 mb-3">
          <strong>Exporter les hébergements</strong> et <strong>Importer des hébergements</strong> : une ligne par hôtel,
          bateau ou train, sous son fournisseur (par Supplier Code ou, à défaut, par nom). Une ligne met à jour l’hébergement
          qui porte son Property ID ou, à défaut, celui qui a le même fournisseur, le même type et le même nom, et crée les autres.
          Une cellule vide efface le champ ; une colonne absente de la feuille n’est pas touchée. Rien n’est
          jamais supprimé : pour retirer un hébergement, mettez Active = false.
        </p>
        <Tip>
          Importez les fournisseurs <em>avant</em> leurs tarifs. Un tarif dont le code fournisseur n’existe pas dans votre
          agence est signalé et ignoré : les fournisseurs d’abord, les tarifs ensuite. Les règles communes aux CSV
          sont dans <Link href={fr('/docs/bulk-csv')} className="text-primary-600 hover:underline">Import en masse (CSV)</Link>.
        </Tip>
      </section>

      {/* Viewing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les onglets d’un fournisseur</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Détails</strong> &mdash; contacts, code, statut, commission et conditions de paiement, notes.</li>
          <li><strong>Tarifs</strong> &mdash; pour les sociétés de transport et les chauffeurs : les tarifs de transport convenus avec eux.</li>
          <li>
            <strong>Hébergements</strong> &mdash; pour un fournisseur qui exploite des hôtels, des bateaux ou des trains. Un hôtel
            porte aussi son type d’hébergement (tiré de votre vocabulaire), dont héritent ses tarifs d’hôtel.
            Si vous renommez un hébergement, son nom change aussi dans ses tarifs. Un hébergement encore utilisé par ses tarifs ne peut pas être
            supprimé : rendez-le plutôt inactif.
          </li>
          <li>
            <strong>Documents</strong> &mdash; contrats, grilles de tarifs, allotements, licences et assurances :
            un fichier PDF, image, .docx ou .xlsx avec ses dates de validité, rattaché si vous le souhaitez à un hébergement.
            Les documents qui arrivent à expiration dans les 60 jours portent la mention <em>Expire bientôt</em> ; les fichiers s’ouvrent par un
            lien privé de courte durée.
          </li>
        </ul>
        <ScreenshotPlaceholder caption="A supplier's Details, Rates, Properties and Documents tabs" />
      </section>

      {/* Delete */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Supprimer un fournisseur</h2>
        <p className="text-gray-600">
          Supprimer un fournisseur supprime aussi ses hébergements et ses documents. Si des tarifs portent sur l’un
          de ses hôtels, bateaux ou trains, la suppression est refusée et le nombre de tarifs est indiqué : supprimez d’abord ces
          tarifs, ou rendez le fournisseur inactif.
        </p>
      </section>

      {/* Finance */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les fournisseurs et l’argent</h2>
        <p className="text-gray-600">
          Ce que vous devez à chaque fournisseur pour les voyages réservés, et pour quand, se trouve dans l’onglet <strong>À payer</strong> de <strong>Factures fournisseurs</strong>,
          avec des rappels et un relevé mensuel à lui envoyer. L’échéance vient des délais définis à cet endroit (<strong>modifier</strong>, à côté du délai d’un fournisseur, lui en donne un qui lui est propre),
          et non des conditions de paiement en texte libre du formulaire du fournisseur. Voir{' '}
          <Link href={fr('/docs/supplier-payments')} className="text-primary-600 hover:underline">Paiements aux fournisseurs</Link>. Ses factures sont dans l’onglet <strong>Factures</strong>, et ce que vous devez
          au titre des dépenses dans <strong>Dépenses à payer</strong> (le tout dans la section Finances du menu latéral) ; voir{' '}
          <Link href={fr('/docs/invoices-payments')} className="text-primary-600 hover:underline">Factures et paiements</Link>.
          Ses tarifs sont dans les pages de tarifs de ce groupe ; voir{' '}
          <Link href={fr('/docs/tours-rates')} className="text-primary-600 hover:underline">Circuits et tarifs</Link>.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/suppliers" language="fr" />
    </div>
  )
}
