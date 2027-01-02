// French copy of app/(public)/docs/b2b-pricing/page.tsx. English as of: 924a7119d6c8
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/b2b-pricing', 'fr')

export default function B2BPricingPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Prix B2B</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Prix B2B</h1>
      <p className="text-gray-600 mb-8">
        Le calculateur B2B chiffre un programme de circuit pour vos partenaires à partir de vos tarifs actuels : le coût de chaque prestation, votre marge ajoutée et une grille de tarifs pour des groupes de 1 à 10 personnes, avec ou sans accompagnateur.
      </p>

      {/* Access */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ouvrir le calculateur</h2>
        <p className="text-gray-600 mb-3">
          Le calculateur n’a pas d’entrée à lui dans le menu latéral. Ouvrez-le depuis :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Produits &rarr; Circuits</strong> (Gestion des circuits) &mdash; l’icône de calculatrice (<em>Calculer le prix</em>) de n’importe quelle variante</li>
          <li><strong>Créer un devis</strong> &mdash; après un enregistrement B2B, le calculateur s’ouvre sur le nouveau programme (voir <Link href={fr('/docs/b2b-import')} className="text-primary-600 hover:underline">Convertir des itinéraires en B2B</Link>)</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Il chiffre toujours une seule variante d’un programme de circuit, dans la catégorie de cette variante. Il est réservé aux responsables et aux administrateurs ; les autres voient <em>« Accès refusé »</em>.
        </p>
        <ScreenshotPlaceholder caption="The calculator's inputs and the View Saved Quotes link" />
      </section>

      {/* Inputs */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les informations à saisir</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Nombre de voyageurs</strong> &mdash; de 1 à 50</li>
          <li><strong>Accompagnateur</strong> &mdash; <strong>+0 (sans)</strong> ou <strong>+1 (avec)</strong> ; les coûts de l’accompagnateur sont partagés entre les voyageurs payants</li>
          <li><strong>Guide</strong> &mdash; <strong>Par ville</strong> (un guide les jours de visite) ou <strong>Tout le voyage +1</strong> (un seul guide accompagne tout le voyage : un tarif chaque jour, un lit chaque nuit au tarif guide de l’hébergement, les repas pour les petits groupes ; le véhicule est choisi pour les voyageurs seulement) ; la <strong>Langue du guide</strong> (une langue sans tarif porte la mention <em>pas de tarif</em>) ; et le <strong>niveau</strong>, l’un de vos propres niveaux de guide, le premier étant celui par défaut</li>
          <li><strong>Date du voyage</strong> &mdash; détermine les tarifs d’hôtel et de croisière de la période, ainsi que votre majoration de saison (ajoutée à la marge et à chaque ligne de la grille de tarifs)</li>
          <li><strong>Type de passeport</strong> &mdash; <strong>Passeport européen</strong> ou <strong>Passeport non européen</strong>, pour les tarifs d’hôtel et de croisière sur le Nil</li>
          <li><strong>Marge ajoutée (%)</strong> &mdash; ajoutée au coût. Au départ, c’est votre propre marge (Paramètres &rarr; Prix par défaut), ou 25 % si vous n’en avez pas défini. <strong>Par type</strong> donne une marge particulière aux hôtels, aux voitures, aux guides, etc. Si vous choisissez un partenaire avec une marge convenue, elle s’applique à tout</li>
          <li><strong>Extras</strong> &mdash; cochez les extras à inclure, pris dans votre <Link href={fr('/docs/extras')} className="text-primary-600 hover:underline">liste d’extras</Link></li>
        </ul>
      </section>

      {/* Results */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Calculer un prix</h2>
        <p className="text-gray-600 mb-3">Cliquez sur <strong>Calculer le prix</strong> :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Résumé</strong> &mdash; <strong>Coût total</strong>, <strong>Marge ajoutée</strong>, <strong>Prix de vente</strong> et <strong>Par personne</strong>, avec les étiquettes de la saison et de l’accompagnateur</li>
          <li><strong>Supplément chambre individuelle</strong> &mdash; ce que paie en plus chaque personne en chambre individuelle, quand le programme en prévoit un</li>
          <li><strong>Options de ce programme</strong> &mdash; les prestations facultatives du programme (définies dans Gestion des circuits) ; cochez celles que le partenaire achète et le prix se met à jour</li>
          <li><strong>À vérifier</strong> &mdash; des remarques qui méritent un coup d’œil mais ne bloquent pas le prix, par exemple une croisière dont les jours de départ ne correspondent pas à la date</li>
        </ul>
        <ScreenshotPlaceholder caption="Price summary cards, the single supplement and the cost breakdown by day" />
      </section>

      {/* Breakdown */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Le détail des coûts</h2>
        <p className="text-gray-600">
          Toutes les prestations, regroupées par <strong>Jour</strong> (et <strong>Tout le voyage</strong>), avec Source, Mode, Qté, Unité et Total. Les extras et les options portent la mention <strong>Extra</strong> ou <strong>Option</strong>. Le bas du tableau montre le sous-total, le coût de l’accompagnateur, la marge ajoutée et le total.
        </p>
      </section>

      {/* Incomplete */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Prix incomplet</h2>
        <p className="text-gray-600 mb-3">
          Le calculateur n’invente jamais un prix. Une prestation sans tarif s’affiche en rouge dans son jour, avec la mention <strong>pas de tarif</strong>, à 0, et un bandeau les énumère : <em>« &#9888; Prix incomplet : N élément(s) sans tarif &hellip; Ajoutez les tarifs manquants avant d’envoyer cette grille de tarifs à un partenaire. »</em>
        </p>
      </section>

      {/* Rate sheet */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La grille de tarifs</h2>
        <p className="text-gray-600 mb-3">
          <strong>Créer la grille de tarifs (1-10 pers.)</strong> chiffre le même programme pour chaque taille de groupe, de 1 à 10 : Pers., Coût, Marge ajoutée, Vente et Par personne (avec la mention <strong>(+1)</strong> s’il y a un accompagnateur). <strong>Exporter en CSV</strong> la télécharge. Quand vous enregistrez le devis, cette grille devient le tableau de prix du partenaire.
        </p>
        <ScreenshotPlaceholder caption="Rate sheet for 1-10 pax with the Export CSV button" />
      </section>

      {/* How */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Comment le prix évolue avec le groupe</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Les coûts par personne</strong> (hôtels, billets d’entrée, repas) sont multipliés par le nombre de voyageurs</li>
          <li><strong>Les coûts de groupe</strong> (le guide) sont partagés entre eux</li>
          <li><strong>Le transport</strong> passe à un véhicule plus grand à mesure que le groupe s’agrandit : par défaut berline, monospace, van, minibus et autocar, ou vos propres véhicules définis dans Votre vocabulaire</li>
          <li><strong>Les activités</strong> dont le tarif dépend de la taille du groupe (Paramètres &rsaquo; Tarifs &rsaquo; Guides et prestations &rsaquo; Activités) prennent le tarif prévu pour le groupe</li>
          <li><strong>Un accompagnateur</strong> : ses coûts sont partagés entre les voyageurs payants</li>
        </ul>
      </section>

      {/* Save */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Enregistrer le devis</h2>
        <p className="text-gray-600">
          <strong>Enregistrer comme devis</strong> crée un brouillon de devis B2B pour un partenaire, valable 30 jours (voir <Link href={fr('/docs/b2b-quotes')} className="text-primary-600 hover:underline">Devis B2B</Link>). <strong>Voir les devis enregistrés</strong> en affiche la liste.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/b2b-pricing" language="fr" />
    </div>
  )
}
