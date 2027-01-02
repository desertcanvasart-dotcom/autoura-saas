// French copy of app/(public)/docs/sales-coupons/page.tsx. English as of: 17145a7ba4a7
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/sales-coupons', 'fr')

export default function SalesCouponsDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Promotions et codes promo</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Promotions et codes promo</h1>
      <p className="text-gray-600 mb-4">
        Une <strong>promotion</strong> baisse pour un temps le prix des circuits de votre choix, sur les devis de vos clients. Un <strong>code promo</strong> fait la même chose, mais seulement pour un client qui vous donne ce code. Les deux se trouvent dans <strong>Paramètres &rsaquo; Prix et fournisseurs &rsaquo; Promotions et remises</strong>, pour les responsables et les administrateurs.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les règles</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Jamais en dessous de votre coût</strong> &mdash; chaque devis est comparé à ce que ce voyage vous coûte. Si la remise le faisait passer en dessous, elle n’est pas appliquée</li>
          <li><strong>Jamais en très haute saison</strong> &mdash; un voyage qui part pendant l’une de vos <Link href={fr('/docs/seasonal-premiums')} className="text-primary-600 hover:underline">périodes de très haute saison</Link> est au prix normal</li>
          <li><strong>Jamais sur les prix des partenaires</strong> &mdash; les devis B2B et les grilles de tarifs ne changent pas</li>
          <li><strong>Une seule remise à la fois</strong> &mdash; entre deux promotions, ou entre une promotion et un code promo, le client obtient la plus avantageuse, jamais les deux</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Créer une promotion</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Cliquez sur <strong>Nouvelle promotion</strong> et donnez-lui un nom. Les clients voient ce nom sur leur devis</li>
          <li>Choisissez la remise : <strong>un pourcentage</strong> ou <strong>un montant par personne</strong>. Un montant est déduit du prix de chaque adulte ; un enfant qui paie la moitié en reçoit la moitié</li>
          <li>Fixez le premier et le dernier jour de la promotion. Vous pouvez aussi la limiter aux voyages qui partent entre deux dates</li>
          <li>Choisissez les circuits. Recherchez-les, ou affichez uniquement les excursions d’une journée ou les forfaits pour les choisir tous à la fois</li>
          <li>Cliquez sur <strong>Enregistrer</strong>. La promotion reste un brouillon jusqu’à ce que vous cliquiez sur <strong>Activer</strong></li>
        </ol>
        <p className="text-gray-600 mb-3">
          Pendant que vous saisissez un pourcentage, le formulaire montre ce qu’il reste de votre marge ajoutée habituelle après la promotion, et vous avertit si le prix passe en dessous du coût.
        </p>
        <p className="text-gray-600 mb-3">
          Vous pouvez modifier une promotion jusqu’à son premier jour. Une fois qu’elle a commencé, vous pouvez seulement l’arrêter. Les devis déjà faits gardent le prix et la date de fin qui leur ont été donnés.
        </p>
        <Tip>
          Le prix promotionnel se termine avec la promotion : le client doit accepter le devis au plus tard le dernier jour. Le devis l’indique.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Créer un code promo</h2>
        <p className="text-gray-600 mb-3">
          Cliquez sur <strong>Nouveau code promo</strong>. Il se crée comme une promotion, avec trois éléments de plus :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Le code</strong> que saisissent les clients, par exemple WINTER10 : de 3 à 30 lettres, chiffres ou tirets. Les majuscules et les minuscules reviennent au même</li>
          <li><strong>Pour tous les circuits</strong> &mdash; cochez cette case pour que le code fonctionne sur n’importe quel voyage, même s’il n’est pas un de vos circuits. Sinon, choisissez les circuits</li>
          <li><strong>Nombre de réservations qui peuvent l’utiliser</strong> &mdash; facultatif. Une utilisation est comptée quand une réservation est confirmée, et rendue si la réservation est annulée</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Chaque client ne peut utiliser un code qu’une fois. La carte du code promo indique combien de réservations confirmées l’ont utilisé jusqu’ici.
        </p>
        <Tip>
          Un code reste à vous après la fin du code promo : il ne peut donc pas servir pour un nouveau. L’année prochaine, utilisez WINTER27 plutôt que WINTER à nouveau.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Sur un devis</h2>
        <p className="text-gray-600 mb-3">
          Quand un voyage a été créé à partir d’un de vos circuits en promotion (par exemple avec <strong>Établir un devis pour ce circuit</strong> sur une demande du site web), le devis du client reçoit la promotion automatiquement. La carte <strong>Promotion</strong> du devis indique laquelle s’applique et jusqu’à quand.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>À quel circuit correspond ce voyage ?</strong> &mdash; si le devis ne connaît pas son circuit, choisissez-le sur la carte, puis cliquez sur <strong>Appliquer la promotion</strong>. Seuls les circuits actuellement en promotion sont proposés</li>
          <li><strong>Code du client</strong> &mdash; saisissez le code que le client vous a donné et cliquez sur <strong>Appliquer</strong>. La carte indique s’il est appliqué au devis, ou pourquoi il ne l’est pas : code inconnu, circuit ou dates non concernés, code déjà utilisé par ce client, ou nombre d’utilisations épuisé</li>
          <li><strong>Retirer</strong> enlève le code</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Le client voit le nom de la promotion sur son devis, avec le code s’il en a utilisé un. S’il a déjà reçu le devis, renvoyez-le-lui après un changement.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Sur votre site web</h2>
        <p className="text-gray-600 mb-3">
          Si votre développeur web a créé votre propre site, le <Link href={fr('/docs/website')} className="text-primary-600 hover:underline">flux de données</Link> peut lui dire quels circuits sont actuellement en promotion, pour qu’il affiche le prix promotionnel, et si un code est valable, pour que votre formulaire de demande propose une case <strong>Vous avez un code ?</strong> Les codes promo ne sont jamais listés dans le flux : un code ne fonctionne que pour la personne qui le saisit.
        </p>
        <p className="text-gray-600">
          Un code envoyé avec une demande arrive sous la forme d’une ligne dans la demande. Saisissez-le dans la carte Promotion du devis.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/sales-coupons" language="fr" />
    </div>
  )
}
