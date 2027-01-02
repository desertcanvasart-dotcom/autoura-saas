// French copy of app/(public)/docs/getting-started/page.tsx. English as of: f6c68bfc6b23
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { DocScreenshot, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/getting-started', 'fr')

export default function GettingStartedPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Premiers pas</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-6">Premiers pas</h1>

      {/* Logging In */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Se connecter</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Ouvrez l’adresse de votre Autoura (ex. : <code className="bg-gray-100 px-1.5 py-0.5 rounded text-sm">https://getautoura.net</code>)</li>
          <li>Saisissez votre e-mail et votre mot de passe</li>
          <li>Cliquez sur <strong>Se connecter</strong></li>
        </ol>
        <p className="mt-3 text-gray-600">
          Vous avez oublié votre mot de passe ? Utilisez le lien <strong>Mot de passe oublié ?</strong> de la page de connexion pour le réinitialiser par e-mail.
        </p>
        <DocScreenshot src="/docs/getting-started/login-page.webp" alt="Page de connexion avec les champs e-mail et mot de passe et le lien Mot de passe oublié" />
      </section>

      {/* Creating an Account */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Créer un compte</h2>
        <p className="text-gray-600 mb-3">
          Si votre entreprise découvre Autoura, cliquez sur <strong>S’inscrire</strong> sur la page de connexion ; aucune invitation n’est nécessaire. Saisissez
          vos informations, puis confirmez votre adresse depuis l’e-mail que nous vous envoyons. À la première connexion, un assistant configure votre
          entreprise en sept étapes :
        </p>
        <ol className="list-decimal list-inside space-y-1 text-gray-700">
          <li><strong>Bienvenue</strong> &mdash; Une courte présentation</li>
          <li><strong>Entreprise</strong> &mdash; Les informations sur votre entreprise</li>
          <li><strong>Vocabulaire</strong> &mdash; Les villes que vous vendez, le nom de vos catégories de service et les types de fournisseurs avec lesquels vous travaillez. Les valeurs pour l’Égypte sont déjà remplies ; tous les menus déroulants de l’application suivent vos choix, et un administrateur peut les modifier à tout moment dans Paramètres &rsaquo; Création de voyages &rsaquo; Vocabulaire</li>
          <li><strong>Marque</strong> &mdash; Le logo et les couleurs de vos documents</li>
          <li><strong>Équipe</strong> &mdash; Invitez vos collègues : chacun reçoit un e-mail d’invitation (s’il ne peut pas être envoyé, le lien s’affiche pour que vous le transmettiez). Facultatif : vous pourrez inviter plus tard depuis Paramètres &rsaquo; Équipe et rôles</li>
          <li><strong>Visite</strong> &mdash; Une courte visite de l’application</li>
          <li><strong>Terminé</strong> &mdash; Vous pouvez commencer à travailler</li>
        </ol>
        <Tip>
          L’assistant est réservé au propriétaire et aux administrateurs : si vous le quittez en cours de route, vous reprenez à l’étape suivante à votre prochaine connexion. Les collègues qui se connectent avant la fin arrivent directement sur le tableau de bord.
        </Tip>
      </section>

      {/* First-Time Setup */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Rejoindre une équipe sur invitation</h2>
        <p className="text-gray-600 mb-3">Si vous avez reçu un e-mail d’invitation (il indique l’entreprise et votre rôle) :</p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Cliquez sur le lien d’invitation dans l’e-mail. Il est valable 7 jours ; un administrateur peut renvoyer l’invitation avec un nouveau lien.</li>
          <li>Saisissez votre <strong>Nom complet</strong> et un <strong>Mot de passe</strong>, puis remplissez <strong>Confirmez le mot de passe</strong> (8 caractères au minimum)</li>
          <li>Vous arrivez sur le tableau de bord ; aucun autre e-mail de confirmation n’est nécessaire, car le lien d’invitation prouve déjà que l’adresse est la vôtre</li>
        </ol>
        <Tip>
          <strong>Conseil :</strong> Si vous ne voyez pas l’e-mail d’invitation au bout de quelques minutes, regardez dans vos courriers indésirables.
          Vous utilisez déjà Autoura avec une autre entreprise ? Ouvrez le même lien et connectez-vous avec votre mot de passe habituel : la nouvelle entreprise est
          ajoutée à votre compte et s’ouvre aussitôt.
        </Tip>
      </section>

      {/* Several companies */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Travailler pour plusieurs entreprises</h2>
        <p className="text-gray-600 mb-3">
          Un même compte peut appartenir à plusieurs entreprises, avec un rôle différent dans chacune. Dans ce cas, le menu du compte (vos initiales, en haut
          à droite) les affiche sous <strong>Changer d’entreprise</strong> : choisissez-en une et Autoura se recharge avec ses clients, ses voyages,
          ses tarifs, ses paramètres et le rôle que vous y avez. Autoura se souvient de votre choix à la connexion suivante.
        </p>
        <p className="text-gray-600">
          Si votre accès à l’entreprise choisie est désactivé, vous passez automatiquement à votre entreprise suivante.
        </p>
        <p className="text-gray-600 mt-3">
          Votre Gmail se connecte entreprise par entreprise : dans chacune, connectez la messagerie que vous utilisez pour elle dans
          <strong> Paramètres &rsaquo; Compte &rsaquo; E-mail et signature</strong> (l’adresse peut être la même). La boîte de réception, les réponses et la synchronisation des e-mails utilisent la
          messagerie de l’entreprise ouverte, et la déconnecter dans une entreprise laisse les autres connectées.
        </p>
      </section>

      {/* Finding your way */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Se repérer</h2>
        <p className="text-gray-600 mb-3">
          Le <strong>menu latéral</strong>, à gauche, contient votre travail de tous les jours, réparti en sections. Vous ne voyez que les liens que votre rôle peut ouvrir :
        </p>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Section</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Liens</th>
              </tr>
            </thead>
            <tbody className="text-gray-600">
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium text-gray-900 whitespace-nowrap">(en haut)</td>
                <td className="px-4 py-2.5">Tableau de bord &middot; Rapports</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium text-gray-900 whitespace-nowrap">Communication</td>
                <td className="px-4 py-2.5">Boîte de réception &middot; E-mail &middot; WhatsApp &middot; Demandes &middot; Copilot &middot; Modèles de messages</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium text-gray-900 whitespace-nowrap">Ventes</td>
                <td className="px-4 py-2.5"><Link href={fr('/docs/sales-board')} className="text-primary-600 hover:underline">Suivi des ventes</Link> &middot; Programmes de voyage &middot; Créer un devis &middot; Devis &middot; Itinéraires &middot; Réservations &middot; Calendrier</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium text-gray-900 whitespace-nowrap">Opérations</td>
                <td className="px-4 py-2.5">Tâches &middot; Départs &middot; Documents</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium text-gray-900 whitespace-nowrap">Produits</td>
                <td className="px-4 py-2.5">Circuits &middot; Inventaire &middot; Extras &middot; Site web</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium text-gray-900 whitespace-nowrap">Contacts</td>
                <td className="px-4 py-2.5">Clients &middot; Partenaires &middot; Fournisseurs &middot; Équipe</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium text-gray-900 whitespace-nowrap">Finances</td>
                <td className="px-4 py-2.5">Factures &middot; À encaisser &middot; Paiements &middot; Reçus &middot; Factures fournisseurs &middot; À payer &middot; Dépenses &middot; Commissions &middot; Compte de résultat</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600 mb-3">
          <strong>Paramètres</strong> reste en bas du menu latéral et ouvre l’espace Paramètres, avec son propre menu par groupes (voir{' '}
          <Link href={fr('/docs/team-settings')} className="text-primary-600 hover:underline">Équipe et paramètres</Link>). Plusieurs pages ont
          des onglets (Rapports, Boîte de réception, Devis, Tâches, Départs, Fournisseurs, Factures, Paiements et Factures fournisseurs), et certains
          liens du menu ouvrent directement un onglet (À encaisser est par exemple l’onglet Impayées de Factures). Chaque onglet a sa propre adresse :
          vous pouvez donc l’ajouter à vos favoris. Les favoris créés avant le changement de menu fonctionnent toujours : ils ouvrent la page ou l’onglet qui a pris le relais.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">La barre du haut</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Rechercher ou aller à</strong> &mdash; cliquez dessus ou appuyez sur <strong>&#8984;K</strong> (Ctrl&nbsp;K sous Windows), partout dans l’application, Paramètres compris. Tapez quelques lettres pour aller à une page que vous pouvez ouvrir, à une grille de tarifs, à un paramètre ou à un client par son nom. La recherche connaît aussi les anciens noms anglais : « analytics » trouve Rapports, « follow-ups » trouve l’onglet Relances de Tâches.</li>
          <li><strong>La cloche</strong> &mdash; vos notifications</li>
          <li><strong>Le menu du compte</strong> &mdash; vos initiales : <strong>Profil</strong>, <strong>Paramètres</strong>, <strong>Changer d’entreprise</strong> (si vous travaillez pour plusieurs) et <strong>Se déconnecter</strong></li>
        </ul>
        <p className="text-gray-600 mt-3">Sur un téléphone, le bouton de menu en haut à gauche ouvre le menu latéral.</p>
      </section>

      {/* Roles */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Votre rôle</h2>
        <p className="text-gray-600 mb-4">
          Votre rôle est choisi au moment de l’invitation (les administrateurs invitent des responsables, des membres et des personnes en lecture seule ; les propriétaires peuvent aussi inviter des administrateurs). Il détermine ce que vous pouvez voir et faire :
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Rôle</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Ce que vous pouvez faire</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-3 font-medium text-gray-900">Propriétaire</td>
                <td className="px-4 py-3 text-gray-600">Tout ce que peut faire un administrateur. Seul un propriétaire peut nommer un autre propriétaire, changer le rôle d’un propriétaire ou désactiver son accès</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-3 font-medium text-gray-900">Administrateur</td>
                <td className="px-4 py-3 text-gray-600">Tout, y compris les pages de Paramètres réservées aux administrateurs : entreprise, équipe et rôles, facturation, prix par défaut, devises, destinations, vocabulaire, paramètres de WhatsApp et de Copilot</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-3 font-medium text-gray-900">Responsable</td>
                <td className="px-4 py-3 text-gray-600">Tout le travail quotidien, ainsi que Tarifs, toute la section Finances, Fournisseurs, Itinéraires, Départs, Circuits, Partenaires, l’annuaire du personnel, Documents et les onglets Finances et Copilot de Rapports ; dans Paramètres, le groupe Tarifs et les pages des groupes Équipe, Prix et fournisseurs et IA et contenus qui ne sont pas réservées aux administrateurs</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-3 font-medium text-gray-900">Membre</td>
                <td className="px-4 py-3 text-gray-600">La vente et le service au quotidien : la boîte de réception (E-mail et WhatsApp), Demandes, Copilot, Modèles de messages, Programmes de voyage, Créer un devis, les devis B2C, Réservations, Calendrier, Tâches (les siennes et celles qui ne sont attribuées à personne) et Relances, Clients, l’onglet Statistiques de Rapports, ainsi que Factures, Paiements, Reçus et Dépenses (ajouter et modifier, mais pas supprimer). Les itinéraires s’ouvrent depuis les liens de son travail (un devis, une réservation, une notification), mais ne figurent pas dans son menu latéral. Pas d’accès à Tarifs, Fournisseurs, Circuits, devis B2B, Partenaires, Équipe, Départs, Documents, À encaisser, Factures fournisseurs, À payer, Commissions ni Compte de résultat ; dans Paramètres, le groupe Compte (profil, e-mail et signature, notifications), Approbations, Modèles de messages et Publication</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-gray-900">Lecture seule</td>
                <td className="px-4 py-3 text-gray-600">Le tableau de bord (sans les montants), l’onglet Statistiques de Rapports, le calendrier, les notifications, et les paramètres de son propre profil et de ses notifications</td>
              </tr>
            </tbody>
          </table>
        </div>
        <DocScreenshot src="/docs/getting-started/user-management.webp" alt="Page Équipe et rôles avec la liste des utilisateurs et le rôle de chacun" />
      </section>

      {/* Getting Help */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Obtenir de l’aide</h2>
        <p className="text-gray-600">
          Chaque page de l’application a, dans un coin, le bouton flottant du <strong>chat d’assistance</strong>. Utilisez-le pour écrire directement à l’équipe d’assistance d’Autoura : un e-mail vous prévient quand elle répond, et toute la conversation reste dans le chat.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/getting-started" language="fr" />
    </div>
  )
}
