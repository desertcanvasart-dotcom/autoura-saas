// French copy of app/(public)/docs/on-the-ground/page.tsx. English as of: e00585db8e89
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/on-the-ground', 'fr')

/** A phone screen at phone size: a full-width picture would be taller than the page. */
function PhoneShot({ src, alt }: { src: string; alt: string }) {
  return (
    <figure className="my-6">
      {/* eslint-disable-next-line @next/next/no-img-element -- static screenshot, like DocScreenshot */}
      <img src={src} alt={alt} width={640} height={1313} loading="lazy" className="mx-auto w-[260px] max-w-full h-auto border border-gray-200 rounded-2xl shadow-sm" />
      <figcaption className="text-xs text-gray-400 mt-2 text-center">{alt}</figcaption>
    </figure>
  )
}

export default function OnTheGroundDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Sur le terrain</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Sur le terrain</h1>
      <p className="text-gray-600 mb-4">
        <strong>Les opérations en direct :</strong> une seule vue en direct de chaque voyage en cours, partagée par le bureau, les personnes sur le terrain et le voyageur.
      </p>
      <p className="text-gray-600 mb-6">
        Dès qu’un voyage commence, Autoura donne les mêmes informations au bureau, à l’équipe de terrain et au voyageur. Les guides, les chauffeurs et le personnel d’aéroport et d’hôtel reçoivent un lien privé : d’un seul geste, ils indiquent « pris en charge », « arrivé » ou « en retard ». Le bureau voit en direct tous les voyages du jour, sur un ordinateur ou un téléphone. La page du voyage montre au voyageur qui l’accompagne aujourd’hui et les dernières nouvelles, avec un chat avec le bureau et un bouton pour signaler un problème. Aucune application à installer, et plus de discussions de groupe à suivre.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qui fait quoi</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border border-gray-200 mb-4">
            <thead className="bg-gray-50 text-gray-900">
              <tr>
                <th className="px-3 py-2 border-b border-gray-200">Qui</th>
                <th className="px-3 py-2 border-b border-gray-200">Où</th>
                <th className="px-3 py-2 border-b border-gray-200">Ce qu’il fait</th>
              </tr>
            </thead>
            <tbody className="text-gray-700 align-top">
              <tr>
                <td className="px-3 py-2 border-b border-gray-100 font-medium">Votre bureau</td>
                <td className="px-3 py-2 border-b border-gray-100"><strong>Opérations</strong> dans l’itinéraire, <strong>Voyages du jour</strong> dans le Tableau de bord, et la <strong>vue Opérations</strong></td>
                <td className="px-3 py-2 border-b border-gray-100">Affecte l’équipe, envoie à chacun ses consignes et un lien du personnel, suit tous les voyages du jour et répond au voyageur</td>
              </tr>
              <tr>
                <td className="px-3 py-2 border-b border-gray-100 font-medium">Votre équipe de terrain</td>
                <td className="px-3 py-2 border-b border-gray-100">Son <strong>lien du personnel</strong>, une page privée sans connexion</td>
                <td className="px-3 py-2 border-b border-gray-100">Indique d’un geste où en sont les choses. Chaque étape s’affiche aussitôt pour le bureau et sur la page du voyageur</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-medium">Le voyageur</td>
                <td className="px-3 py-2">Sa <Link href={fr('/docs/quote-trip-page')} className="text-primary-600 hover:underline">page du voyage</Link>, le même lien que son devis</td>
                <td className="px-3 py-2">Voit qui l’accompagne aujourd’hui et les nouvelles en direct, écrit au bureau ou signale un problème</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">1. Affectez l’équipe</h2>
        <p className="text-gray-600 mb-3">
          Dans l’itinéraire, ouvrez <strong>Opérations</strong> et affectez le guide, le chauffeur, le véhicule, le personnel d’aéroport ou d’hôtel à leurs jours (voir <Link href={fr('/docs/resources-documents')} className="text-primary-600 hover:underline">Ressources et documents</Link>). Pour chaque personne :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Envoyer les consignes</strong> &mdash; les informations du voyage qui la concernent, par WhatsApp ou par e-mail</li>
          <li><strong>Lien du personnel</strong> &mdash; copie son lien privé, ou l’envoie depuis votre propre WhatsApp</li>
        </ul>
        <p className="text-gray-600">
          Une fois l’affectation confirmée, la personne apparaît sur la page du voyage du voyageur, sous <strong>Qui vous accompagne</strong>, avec les boutons Appeler et WhatsApp.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">2. L’équipe de terrain donne des nouvelles</h2>
        <p className="text-gray-600 mb-3">
          Le lien du personnel s’ouvre sur n’importe quel téléphone, sans application ni mot de passe. Il montre à la personne sa propre affectation et rien d’autre, et un grand bouton pour chaque étape :
        </p>
        <p className="text-gray-700 mb-3">
          Parti &middot; En route &middot; Arrivé &middot; Voyageurs pris en charge &middot; Voyageurs déposés &middot; Check-in fait &middot; Check-out fait &middot; En retard &middot; Terminé
        </p>
        <p className="text-gray-600">
          Si le téléphone le permet, la position est transmise en même temps, et le voyageur voit un lien <strong>Carte</strong> à côté de la nouvelle.
        </p>
        <PhoneShot src="/screens/ground-field.webp" alt="Le lien du personnel d’un guide : un bouton pour chaque étape, et ce qu’il a déjà signalé" />
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">3. Le bureau suit tous les voyages</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Voyages du jour</strong> &mdash; dans le Tableau de bord : tous les voyages en cours aujourd’hui, avec leur dernière nouvelle et les messages non lus</li>
          <li><strong>Vue Opérations</strong> &mdash; la même liste pour votre téléphone. Ouvrez-la par <strong>vue Opérations</strong> dans le Tableau de bord et ajoutez-la à votre écran d’accueil. Touchez un voyage pour voir son suivi complet et son chat</li>
          <li><strong>Alertes</strong> &mdash; activez les alertes sur le téléphone dans la vue Opérations, et chaque nouvelle du terrain vous parvient, par exemple « Ahmed &mdash; En retard »</li>
          <li><strong>Suivi en direct</strong> &mdash; dans l’itinéraire, sous <strong>Opérations</strong>. Les notes que votre équipe y ajoute restent dans votre équipe</li>
        </ul>
        <PhoneShot src="/screens/ground-office.webp" alt="La vue Opérations sur un téléphone : tous les voyages du jour, leur dernière nouvelle et leurs messages non lus" />
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">4. Le voyageur le voit aussi</h2>
        <p className="text-gray-600 mb-3">Sur sa page du voyage, après vérification du numéro de réservation ou du nom de famille :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Qui vous accompagne</strong> &mdash; les personnes affectées, avec « Avec vous aujourd’hui » le jour même</li>
          <li><strong>Nouvelles en direct</strong> &mdash; les étapes signalées sur le terrain, au fur et à mesure</li>
          <li><strong>Chat du voyage</strong> &mdash; un message à votre bureau. Vous répondez dans la Boîte de réception, sous <strong>Chat du voyage</strong>, dans l’itinéraire, sous <strong>Messages</strong>, ou dans la vue Opérations</li>
          <li><strong>Signaler un problème</strong> &mdash; crée une tâche urgente pour votre équipe</li>
        </ul>
        <PhoneShot src="/screens/ground-traveller.webp" alt="La page du voyage du voyageur : son guide et son chauffeur, avec lui aujourd’hui, et les nouvelles en direct" />
        <Tip>
          Le chat du voyage se passe entre le voyageur et votre bureau. Votre équipe de terrain n’y participe pas : contactez-la par WhatsApp ou par téléphone ; elle donne des nouvelles par son lien du personnel.
        </Tip>
      </section>

      <DocPager href="/docs/on-the-ground" language="fr" />
    </div>
  )
}
