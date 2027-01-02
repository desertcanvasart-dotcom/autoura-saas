// French copy of app/(public)/docs/bulk-csv/page.tsx. English as of: c9b87b725e4a
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/bulk-csv', 'fr')

const ROWS: Array<{ what: string; suppliers: string; properties: string; rates: string }> = [
  {
    what: 'Où',
    suppliers: 'Fournisseurs → Importer / Exporter : Fichier d’exemple · Exporter les fournisseurs · Importer des fournisseurs',
    properties: 'Fournisseurs → Importer / Exporter : Exporter les hébergements · Importer des hébergements (pas d’exemple : partez d’un export)',
    rates: 'Toutes les pages de tarifs : Importer / Exporter → Exporter · Fichier d’exemple · Importer',
  },
  {
    what: 'Une ligne est reconnue par',
    suppliers: 'son Code, sinon son Name',
    properties: 'son Property ID, sinon le même fournisseur, type et nom',
    rates: 'sa clé : le Service Code dans la plupart des fichiers ; Cruise Code pour les croisières ; trajet, type de service, ville, zone et véhicule pour le transport ; Name pour les extras ; Cost Type pour les coûts fixes',
  },
  {
    what: 'Reconnue',
    suppliers: 'mise à jour',
    properties: 'mise à jour',
    rates: 'mise à jour',
  },
  {
    what: 'Non reconnue',
    suppliers: 'créée, avec le prochain SUP-#### si elle n’a pas de code',
    properties: 'créée sous son fournisseur',
    rates: 'créée. Une ligne sans code est comparée sur ce qui identifie le tarif (un hôtel par nom, ville, catégorie et pension ; un repas par restaurant, repas, ville et catégorie…) et met ce tarif à jour',
  },
  {
    what: 'Une cellule vide',
    suppliers: 'garde la valeur enregistrée',
    properties: 'vide le champ (une colonne absente du fichier n’est pas touchée)',
    rates: 'garde la valeur enregistrée',
  },
  {
    what: 'Une ligne avec un problème',
    suppliers: 'refusée ; le reste est importé',
    properties: 'refusée ; le reste est importé',
    rates: 'tout le fichier est refusé : corrigez d’abord toutes les lignes ; l’aperçu en donne la liste',
  },
  {
    what: 'Aperçu avant l’import',
    suppliers: 'non',
    properties: 'non',
    rates: 'oui',
  },
]

export default function BulkCsvPage() {
  return (
    <div>
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Import en masse (CSV)</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Import en masse (CSV)</h1>
      <p className="text-gray-600 mb-8">
        Les fournisseurs, leurs hébergements, toutes les grilles de tarifs et vos circuits peuvent être chargés depuis un tableur
        au lieu d’être saisis un par un. La méthode est la même partout : téléchargez un exemple ou
        un export, remplissez-le, importez-le. Les différences qui comptent sont dans le tableau ci-dessous.
        Tout est importé dans les données de votre agence et nulle part ailleurs, et seuls les administrateurs et les
        responsables peuvent importer.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Exemple &rarr; Export &rarr; Import</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Fichier d’exemple</strong> &mdash; les bons en-têtes de colonnes et une ligne d’exemple : vous n’avez jamais à deviner la forme du fichier.</li>
          <li><strong>Exporter</strong> &mdash; ce que contient l’application en ce moment, sous la même forme. Modifiez-le et importez-le pour changer beaucoup de fiches d’un coup.</li>
          <li><strong>Importer</strong> &mdash; relit un fichier rempli.</li>
        </ul>
        <ScreenshotPlaceholder caption="The Import / Export menu on the Suppliers directory" />
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Comment chaque fichier est importé</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-3 py-2 font-semibold text-gray-900 border-b border-gray-200"></th>
                <th className="text-left px-3 py-2 font-semibold text-gray-900 border-b border-gray-200">Fournisseurs</th>
                <th className="text-left px-3 py-2 font-semibold text-gray-900 border-b border-gray-200">Hébergements des fournisseurs</th>
                <th className="text-left px-3 py-2 font-semibold text-gray-900 border-b border-gray-200">Tarifs</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              {ROWS.map((r, i) => (
                <tr key={r.what} className={`border-b border-gray-100 align-top ${i % 2 ? 'bg-gray-50/50' : ''}`}>
                  <td className="px-3 py-2 font-medium whitespace-nowrap">{r.what}</td>
                  <td className="px-3 py-2">{r.suppliers}</td>
                  <td className="px-3 py-2">{r.properties}</td>
                  <td className="px-3 py-2">{r.rates}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-gray-600 mt-3">
          Les codes et les clés sont reconnus sans tenir compte des majuscules. Les circuits ont leurs deux propres fichiers et leurs propres règles :
          voir <Link href={fr('/docs/importing-tours')} className="text-primary-600 hover:underline">Importer des circuits</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce qu’un fichier contient et ne contient pas</h2>
        <p className="text-gray-600">
          Une ligne contient des informations simples : des noms, des types, des coordonnées, des prix et des listes séparées
          par des points-virgules. Une fiche qui en regroupe d’autres a un second fichier pour celles-ci, une ligne pour chacune :
          les hébergements d’un fournisseur, les jours d’un circuit. Certaines listes tiennent dans une cellule : les
          différents rôles d’un fournisseur (<code>hotel | transport_company</code>), les noms de ses
          hébergements (<code>hotel:Nile Star | ship:MS Hapi</code>), les tranches de taille de groupe d’une activité
          (<code>1-4:25; 5-8:40</code>), les jours de départ d’une croisière (<code>mon;fri</code>).
        </p>
        <p className="text-gray-600 mt-3">
          Les listes de ce genre dans les fichiers de tarifs : <strong>Other Cities</strong> et{' '}
          <strong>Other Languages</strong> pour un prix de guide, <strong>Other Meal Types</strong> pour un prix de repas, et <strong>Sights Covered</strong> pour
          une fiche de transport (<code>Karnak Temple; Luxor Temple</code>), où chaque site est vérifié dans
          votre grille de billets d’entrée. Les hôtels et le transport ont une colonne <strong>Zone</strong>, la zone à l’intérieur de la
          ville définie dans Paramètres &rsaquo; Zones (un nom comme <code>West Bank</code>). Une zone qui appartient à une autre ville est
          refusée, et la ligne est indiquée. Une cellule vide dans l’une de ces colonnes garde ce qui est enregistré : les anciens fichiers s’importent donc toujours.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Rien n’est deviné</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>
            <strong>Les mots de votre vocabulaire</strong> (types, catégories, pensions, véhicules, saisons) peuvent être
            écrits comme vous les voyez dans le formulaire, ou par la clé correspondante. Un mot qui ne correspond à rien est refusé.
          </li>
          <li>
            <strong>Les nombres et les cellules oui/non</strong> sont vérifiés : « ten » ou « ture » est
            refusé, et non enregistré comme 0 ou « non ». Les cellules oui/non acceptent true/false, yes/no, y/n et 1/0.
          </li>
          <li>
            <strong>Les doublons sont refusés.</strong> Deux lignes avec le même code ou la même clé dans un fichier, ou une clé de
            tarif que partagent deux de vos tarifs enregistrés (une seule ligne remplacerait les deux).
          </li>
          <li>
            <strong>Les en-têtes.</strong> Les fichiers des fournisseurs et des hébergements acceptent les variantes courantes d’un nom de colonne ;
            les fichiers de tarifs demandent les noms de colonnes tels que l’exemple et l’export les écrivent. Les colonnes qu’un import ne
            lit pas sont ignorées.
          </li>
          <li>
            <strong>La ligne d’exemple est ignorée.</strong> La ligne d’exemple du fichier (un code qui commence par{' '}
            <code>EXAMPLE-</code>) n’est jamais importée : un fichier d’exemple importé sans modification ne crée rien, et
            un fichier de tarifs qui ne contient que cet exemple vous le signale.
          </li>
          <li>
            <strong>Préféré.</strong> Un fichier de tarifs qui marque d’une étoile un hôtel, un bateau ou un restaurant comme préféré retire
            l’étoile à celui qui l’avait, comme le fait l’étoile de la page.
          </li>
        </ul>
        <Tip>
          Avant de modifier un fichier, exportez-le depuis l’application où vous allez l’importer. Un export de tarifs ne contient que les tarifs de votre
          agence : les lignes du catalogue partagé n’y sont pas, et le réimporter ne les copie donc jamais.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les tarifs et le code fournisseur</h2>
        <p className="text-gray-600">
          Les fichiers de tarifs liés à un fournisseur ont une colonne <strong>code fournisseur</strong>, pour que chaque tarif
          retrouve le bon fournisseur. Un code que votre agence n’a pas est signalé et la ligne est
          ignorée : importez d’abord le fournisseur (ou corrigez le code), puis recommencez l’import. Une ligne sans code
          mais avec un nom de fournisseur est associée par ce nom quand un seul fournisseur le porte, et signalée dans le cas contraire.
          Pourquoi les codes sont importants : <Link href={fr('/docs/suppliers')} className="text-primary-600 hover:underline">Fournisseurs</Link>.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/bulk-csv" language="fr" />
    </div>
  )
}
