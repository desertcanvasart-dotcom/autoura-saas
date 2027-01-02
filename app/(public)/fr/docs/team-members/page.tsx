// French copy of app/(public)/docs/team-members/page.tsx. English as of: ce21eee6309c
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/team-members', 'fr')

export default function TeamMembersDocPage() {
  return (
    <div>
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Annuaire du personnel</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Annuaire du personnel</h1>
      <p className="text-gray-600 mb-8">
        L’annuaire de votre personnel (auparavant « Membres de l’équipe ») : <strong>Équipe</strong>, dans la section Contacts du menu latéral, ou <strong>Paramètres &rsaquo; Équipe et mon entreprise &rsaquo; Annuaire du personnel</strong> &mdash; c’est la même page. Il contient les guides, les chauffeurs et le personnel de bureau
        à qui l’on confie des voyages, des tâches et des conversations WhatsApp. Ajouter quelqu’un ici ne lui donne <strong>pas</strong> de
        compte de connexion &mdash; les connexions et leurs autorisations se trouvent dans <strong>Paramètres &rsaquo; Équipe et rôles</strong> (voir{' '}
        <Link href={fr('/docs/team-settings')} className="text-primary-600 hover:underline">Équipe et paramètres</Link>).
        Les administrateurs et les responsables voient et modifient l’annuaire.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">L’annuaire</h2>
        <p className="text-gray-600 mb-3">
          Les chiffres en haut de la page donnent le nombre de personnes actives et combien ont chaque rôle. Recherchez par nom ou par e-mail, filtrez par rôle ou par
          service interne, et cochez <strong>Afficher les inactifs</strong> pour voir les personnes désactivées. <strong>Gérer les services internes</strong>{' '}
          ouvre la liste des services (<strong>Paramètres &rsaquo; Équipe et mon entreprise &rsaquo; Services internes</strong>).
        </p>
        <p className="text-gray-600 mb-3">
          Les trois petits boutons à côté de <strong>Ajouter une personne</strong> changent l’affichage des mêmes personnes :{' '}
          <strong>Vue en tableau</strong> (une ligne par personne avec toutes ses informations ; cliquez sur Nom, Rôle, Service interne ou Statut pour trier), <strong>Vue en fiches</strong>{' '}
          (la vue habituelle) ou <strong>Vue compacte</strong> (une ligne courte par personne, pour une longue liste). La recherche, les filtres et
          les boutons fonctionnent dans les trois vues, et votre navigateur se souvient de celle que vous avez choisie.
        </p>
        <DocScreenshot src="/docs/team-settings/team-members.webp" alt="Annuaire du personnel avec les rôles (fonctions), les services internes et les filtres" />
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ajouter ou modifier une personne</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Nom</strong> &mdash; le seul champ obligatoire.</li>
          <li><strong>E-mail</strong> &mdash; facultatif, mais deux personnes ne peuvent pas avoir le même ; le formulaire le signale si c’est le cas.</li>
          <li><strong>Téléphone</strong> &mdash; avec l’indicatif du pays (+20 &hellip;).</li>
          <li><strong>Rôle</strong> &mdash; une fonction : Propriétaire, Responsable, Coordinateur, Ventes, Guide, Chauffeur ou Personnel. Ce n’est pas une autorisation.</li>
          <li>
            <strong>Type de personnel</strong> &mdash; Bureau, Guide, Chauffeur, Personnel d’aéroport ou Personnel d’hôtel. C’est ce que lisent
            les listes d’affectation : un voyage ou un véhicule qui a besoin d’un chauffeur vous propose vos chauffeurs. Choisir le rôle
            Guide ou Chauffeur règle ce champ sur Guide ou Chauffeur ; vous pouvez encore le changer. Une nouvelle personne est du type Bureau,
            sauf si vous choisissez autre chose.
          </li>
        </ul>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mt-2">
          <li><strong>Service interne</strong> et <strong>Notes</strong> &mdash; facultatifs.</li>
        </ul>
        <p className="text-gray-600 mt-3">Si un enregistrement est refusé, le motif s’affiche en haut du formulaire.</p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les personnes qui se connectent aussi</h2>
        <p className="text-gray-600">
          Une personne dont l’e-mail est celui de la connexion d’un utilisateur est liée à cet utilisateur. Si vous changez l’e-mail, le lien
          suit la nouvelle adresse. Quand les résumés d’activité sont activés, une personne liée a un bouton <strong>Activité</strong>{' '}
          &mdash; consultez <Link href={fr('/docs/activity-summary')} className="text-primary-600 hover:underline">Activité de l’équipe</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Désactiver</h2>
        <p className="text-gray-600">
          <strong>Désactiver</strong> retire une personne de l’annuaire et des listes de choix sans la supprimer : les
          tâches et les voyages auxquels elle a participé gardent son nom. <strong>Réactiver</strong> la fait revenir.
        </p>
        <Tip>Vérifiez que le type de personnel des guides et des chauffeurs est juste &mdash; c’est grâce à lui qu’ils vous sont proposés quand vous affectez un voyage.</Tip>
      </section>

      <DocPager href="/docs/team-members" language="fr" />
    </div>
  )
}
