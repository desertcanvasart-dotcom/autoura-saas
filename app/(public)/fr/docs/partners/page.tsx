// French copy of app/(public)/docs/partners/page.tsx. English as of: 9648a5ca6b6e
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/partners', 'fr')

export default function PartnersDocPage() {
  return (
    <div>
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Partenaires</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Partenaires</h1>
      <p className="text-gray-600 mb-8">
        Les tour-opérateurs et les agences de voyages à qui vous vendez, dans <strong>Contacts &rarr; Partenaires</strong> du menu latéral. Ils sont
        séparés de vos <Link href={fr('/docs/clients')} className="text-primary-600 hover:underline">clients</Link>, les
        voyageurs eux-mêmes. Les administrateurs et les responsables voient et modifient les partenaires ; les autres non.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La liste des partenaires</h2>
        <p className="text-gray-600 mb-3">
          Quatre chiffres en haut (<strong>Total des partenaires</strong>, <strong>Actifs</strong>,{' '}
          <strong>Pays</strong> et <strong>Marge moyenne</strong>) et, en dessous, le nom et le code de chaque partenaire,
          son contact, son pays, sa marge par défaut et son statut. Recherchez par nom ou par code. La liste montre les partenaires actifs ;
          le bouton <strong>Actifs uniquement</strong> permet d’afficher tous les partenaires.
        </p>
        <DocScreenshot src="/docs/b2b-quotes/partners.webp" alt="La page Partenaires B2B : le contact, le pays et la marge par défaut de chaque partenaire" />
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ajouter ou modifier un partenaire</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Nom de l’entreprise</strong> &mdash; le seul champ obligatoire.</li>
          <li>
            <strong>Code du partenaire</strong> &mdash; laissez-le vide et le prochain code libre est attribué : les trois premières
            lettres de l’entreprise et un numéro (<code>NIL-001</code>, puis <code>NIL-002</code> pour le prochain « Nile &hellip; »).
          </li>
          <li><strong>Nom du contact</strong>, <strong>E-mail</strong>, <strong>Téléphone</strong>.</li>
          <li><strong>Pays</strong> &mdash; saisissez n’importe quel pays ; les plus courants sont suggérés.</li>
          <li><strong>Devise</strong> &mdash; la devise dans laquelle travaille le partenaire ; celle de votre agence, sauf si vous en choisissez une autre. C’est une simple information sur le partenaire : elle ne change pas la devise des devis.</li>
          <li><strong>Marge par défaut (%)</strong> &mdash; de 0 à 100 ; 0 % est une vraie marge (au prix coûtant). Voir ci-dessous.</li>
          <li><strong>Conditions de paiement</strong>, <strong>Plafond de crédit</strong>, <strong>Notes</strong> &mdash; pour votre information.</li>
          <li><strong>Le partenaire est actif</strong> &mdash; décochez cette case pour mettre un partenaire de côté sans le supprimer.</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La marge par défaut</h2>
        <p className="text-gray-600 mb-3">La marge de départ pour les prix d’un partenaire :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>
            Dans le <strong>calculateur B2B</strong>, choisissez le partenaire à côté de <strong>Marge ajoutée (%)</strong> avant de
            lancer le calcul : sa marge est reprise. Si vous ne le choisissez que dans la fenêtre d’enregistrement et que le devis a été
            calculé avec une autre marge, la fenêtre vous le signale.
          </li>
          <li>Dans <strong>Créer un devis</strong>, en mode B2B, choisir le partenaire reprend sa marge.</li>
          <li>Si vous modifiez la marge ensuite, c’est la vôtre que le devis utilise.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          En savoir plus : <Link href={fr('/docs/b2b-pricing')} className="text-primary-600 hover:underline">Prix B2B</Link> et{' '}
          <Link href={fr('/docs/b2b-quotes')} className="text-primary-600 hover:underline">Devis B2B</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Supprimer un partenaire</h2>
        <p className="text-gray-600">
          Un partenaire qui a des devis, des réservations ou des voyages ne peut pas être supprimé : le message indique combien. Décochez plutôt{' '}
          <strong>Le partenaire est actif</strong>. Un partenaire qui n’en a aucun est supprimé.
        </p>
        <Tip>Les partenaires désactivés disparaissent des listes de choix, mais gardent leurs devis, leurs réservations et leurs voyages.</Tip>
      </section>

      <DocPager href="/docs/partners" language="fr" />
    </div>
  )
}
