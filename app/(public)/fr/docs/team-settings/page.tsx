// French copy of app/(public)/docs/team-settings/page.tsx. English as of: 30350e681ce0
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/team-settings', 'fr')

export default function TeamSettingsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Équipe et paramètres</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-6">Équipe et paramètres</h1>
      <p className="text-gray-600 mb-8">
        Autoura distingue votre <strong>annuaire du personnel</strong> (les personnes à qui vous confiez du travail) des <strong>accès des utilisateurs</strong> (qui peut se connecter et ce que chacun peut faire). Cette page explique les deux, vos propres paramètres et le reste de l’espace <strong>Paramètres</strong>.
      </p>

      {/* Settings area */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">L’espace Paramètres</h2>
        <p className="text-gray-600 mb-4">
          Paramètres est un espace à part de l’application, avec son propre menu à gauche. Ouvrez-le depuis <strong>Paramètres</strong>, en bas du menu latéral principal, ou depuis le <strong>menu du compte</strong> (vos initiales, en haut à droite). <strong>&larr; Retour à l’application</strong>, en haut de son menu, vous ramène à la page où vous étiez. Sur un téléphone, le menu est un simple sélecteur de page, placé au-dessus de la page.
        </p>
        <p className="text-gray-600 mb-3">
          Le menu est organisé en groupes, et chacun ne voit que les pages que son rôle lui permet d’ouvrir. Les pages marquées <strong>Administrateurs uniquement</strong> sont réservées aux administrateurs :
        </p>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Groupe</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Pages</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Compte</td>
                <td className="px-4 py-2.5">Profil &middot; E-mail et signature &middot; Notifications &mdash; les vôtres, pour tous les rôles</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Entreprise et marque</td>
                <td className="px-4 py-2.5">Entreprise &middot; Pages clients &middot; Facturation et abonnement &mdash; toutes pour les administrateurs</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Équipe et mon entreprise</td>
                <td className="px-4 py-2.5">Approbations (tout le personnel) &middot; Équipe et rôles (administrateurs) &middot; Annuaire du personnel &middot; Services internes &middot; Postes (administrateurs) &middot; Agents IA (administrateurs)</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Tarifs</td>
                <td className="px-4 py-2.5">Vue d’ensemble des tarifs &middot; Vérification des tarifs, puis les <Link href={fr('/docs/tours-rates')} className="text-primary-600 hover:underline">grilles de tarifs</Link> en quatre groupes repliables &mdash; administrateurs et responsables</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Prix et fournisseurs</td>
                <td className="px-4 py-2.5">Prix par défaut (administrateurs) &middot; Devises et taux de change (administrateurs) &middot; Majorations de saison &middot; Réseau de fournisseurs</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Création de voyages</td>
                <td className="px-4 py-2.5">Destinations &middot; Journées types &middot; Zones &middot; Temps de route &middot; Noms des sites &middot; Vocabulaire &mdash; toutes pour les administrateurs</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Messagerie et intégrations</td>
                <td className="px-4 py-2.5">Modèles de messages &middot; WhatsApp (administrateurs) &middot; Webhooks (administrateurs) &middot; Google Drive (administrateurs)</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">IA et contenus</td>
                <td className="px-4 py-2.5">Bibliothèque de contenus &middot; Règles de rédaction &middot; Instructions IA &middot; Connaissances de Copilot &middot; Paramètres de Copilot (administrateurs)</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600">
          Les pages sans mention particulière sont ouvertes aux administrateurs et aux responsables, sauf le groupe Compte et Modèles de messages, que les membres utilisent aussi. Les anciens favoris vers les précédents onglets de Paramètres, Gestion des utilisateurs, Membres de l’équipe et Modèles de messages ouvrent les nouvelles pages.
        </p>
        <Tip>
          Appuyez sur <strong>&#8984;K</strong> (Ctrl&nbsp;K sous Windows), ou cliquez sur le champ de recherche dans la barre du haut, et tapez le nom d’un paramètre pour y aller directement. Le même champ trouve n’importe quelle page, grille de tarifs ou client par son nom.
        </Tip>
      </section>

      {/* Personal settings */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Compte : vos propres paramètres (tous les rôles)</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Profil</strong> &mdash; menu du compte &rarr; <strong>Profil</strong>, ou Paramètres &rsaquo; Compte &rsaquo; Profil. Modifiez votre nom, votre téléphone et votre photo, changez votre mot de passe et consultez <strong>Votre activité</strong> (quand les résumés d’activité sont activés dans votre entreprise). Votre e-mail et votre rôle y sont affichés, mais ne s’y modifient pas.</li>
          <li><strong>E-mail et signature</strong> (administrateurs, responsables et membres) &mdash; une page à trois onglets : <strong>Connexion</strong> connecte votre propre Gmail, qui sert à lire les e-mails des clients et à y répondre dans la boîte de réception ; <strong>Signatures</strong> contient vos signatures (celle par défaut est ajoutée à vos réponses) ; <strong>Modèles</strong> contient vos modèles d’e-mails.</li>
          <li><strong>Notifications</strong> &mdash; ce dont vous êtes averti, et où :
            <ul className="list-disc list-inside ml-6 mt-1 space-y-1">
              <li>Les interrupteurs <strong>E-mail</strong> et <strong>Dans l’application</strong> (sous la cloche de la barre du haut) pour vos notifications.</li>
              <li>Les rappels <strong>Tâche bientôt à échéance</strong> (24 heures avant) et <strong>Tâche en retard</strong> suivent leurs propres interrupteurs.</li>
              <li><strong>Tâche attribuée</strong> &mdash; quand une tâche vous est attribuée ou réattribuée (pas quand vous vous l’attribuez vous-même). <strong>Tâche terminée</strong> &mdash; quand quelqu’un d’autre termine une tâche que vous avez créée. Les deux par e-mail et dans l’application, selon les deux interrupteurs ci-dessus.</li>
            </ul>
          </li>
        </ul>
        <p className="text-gray-600 mt-3">
          Une personne qui travaille pour plusieurs entreprises sur Autoura passe de l’une à l’autre avec <strong>Changer d’entreprise</strong>, dans le menu du compte.
        </p>
      </section>

      {/* Team & roles */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Équipe et rôles</h2>
        <p className="text-gray-600 mb-4">
          <strong>Paramètres &rsaquo; Équipe et mon entreprise &rsaquo; Équipe et rôles</strong> (administrateurs et propriétaires ; anciennement Gestion des utilisateurs) détermine qui peut se connecter à votre espace de travail :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Inviter un utilisateur</strong> &mdash; saisissez un e-mail et choisissez un rôle. Vous pouvez donner un rôle inférieur au vôtre : un administrateur invite des responsables, des membres et des utilisateurs en lecture seule, et un propriétaire peut aussi inviter des administrateurs. Personne n’est invité comme propriétaire. Chaque invitation occupe une place de votre abonnement ; elle est refusée quand l’abonnement est complet.</li>
          <li>Si l’e-mail d’invitation n’a pas pu être envoyé, la page vous le dit et vous donne le lien à transmettre vous-même.</li>
          <li>Les invitations <strong>en attente</strong> et <strong>expirées</strong> peuvent être renvoyées (avec un nouveau lien et une nouvelle date d’expiration) ou révoquées.</li>
          <li>Changez le rôle d’un utilisateur dans le menu déroulant, ou désactivez-le. Vous ne pouvez ni changer votre propre rôle ni vous désactiver vous-même, seul un propriétaire peut agir sur un propriétaire, et le dernier propriétaire ou administrateur actif ne peut être ni désactivé ni rétrogradé.</li>
          <li>Désactiver une personne lui retire l’accès à <em>cet</em> espace de travail seulement ; rien ne change dans les autres entreprises avec lesquelles elle travaille.</li>
          <li>Une personne qui travaille déjà pour une autre entreprise sur Autoura accepte avec son mot de passe habituel ; elle passe d’une entreprise à l’autre avec <strong>Changer d’entreprise</strong>, dans le menu du compte.</li>
        </ul>
        <DocScreenshot src="/docs/getting-started/user-management.webp" alt="Page Équipe et rôles avec les utilisateurs, les rôles et la gestion des invitations" />
        <Tip>
          Ce que voit chaque rôle est expliqué dans{' '}
          <Link href={fr('/docs/getting-started')} className="text-primary-600 underline hover:text-primary-700">Premiers pas</Link>.
        </Tip>
      </section>

      {/* Staff directory */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Annuaire du personnel</h2>
        <p className="text-gray-600 mb-4">
          <strong>Paramètres &rsaquo; Équipe et mon entreprise &rsaquo; Annuaire du personnel</strong> (administrateurs et responsables ; anciennement Membres de l’équipe) est aussi le lien <strong>Équipe</strong> de la section Contacts du menu latéral. Il liste les personnes à qui vous confiez des tâches. Y ajouter quelqu’un ne lui donne <strong>pas</strong> de compte de connexion.
        </p>
        <p className="text-gray-600 mb-3">
          Le rôle y est un intitulé de fonction, pas une autorisation, et c’est le type de personnel que lisent les listes de choix des guides et des chauffeurs.
          La page entière est décrite dans <Link href={fr('/docs/team-members')} className="text-primary-600 underline hover:text-primary-700">Annuaire du personnel</Link>.
        </p>
        <DocScreenshot src="/docs/team-settings/team-members.webp" alt="Annuaire du personnel avec les fonctions, les services internes et les filtres" />
      </section>

      {/* Pricing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Prix par défaut et Devises et taux de change (administrateurs)</h2>
        <p className="text-gray-600 mb-3">
          Ces réglages faisaient autrefois partie des préférences de chacun ; ils sont maintenant définis une seule fois pour toute l’entreprise. Les modifications attendent dans une barre en bas de la page jusqu’à ce que vous cliquiez sur <strong>Enregistrer</strong>.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mb-3">Prix par défaut</h3>
        <p className="text-gray-600 mb-3">Utilisés pour chaque nouveau devis et itinéraire ; chaque itinéraire peut toujours les modifier.</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Calcul des coûts</strong> &mdash; le mode dans lequel commence un nouvel itinéraire : <strong>Calcul automatique</strong> (coûts tirés de vos tarifs) ou <strong>Saisie manuelle</strong> (le personnel saisit chaque coût). Le réglage propre à chaque itinéraire permet toujours de changer un seul voyage.</li>
          <li><strong>Catégorie de service par défaut</strong> &mdash; l’une de vos catégories (de Votre vocabulaire), choisie d’avance pour les nouveaux devis ; Copilot choisit des fournisseurs de cette catégorie pour les nouveaux itinéraires.</li>
          <li><strong>Marge ajoutée au coût fournisseur</strong> &mdash; la marge ajoutée de votre entreprise, appliquée au coût total des fournisseurs pour obtenir le prix de vente. Un exemple montre le prix de vente et la marge bénéficiaire qui en résulte. Une marge saisie dans un devis l’emporte toujours ; 0 % est accepté. Tant qu’elle n’est pas définie, les nouveaux devis partent de la valeur par défaut de la plateforme.</li>
          <li><strong>Marge ajoutée par type de prestation</strong> &mdash; facultatif : une marge ajoutée différente pour les hôtels, les croisières sur le Nil, les voitures et les trains, les guides, les billets d’entrée, les activités, les repas, les vols ou tout le reste. Une case vide reprend la marge ajoutée ci-dessus ; une case vide pour les croisières sur le Nil reprend celle des hôtels quand elle est définie. Les voyages et les devis enregistrés gardent la leur.</li>
          <li><strong>Enfants</strong> &mdash; ce que paie un enfant, en pourcentage du prix adulte, selon l’âge et le type de prestation. Utilisé dans les nouveaux devis pour vos propres clients ; les voyages enregistrés avec des enfants gardent leurs valeurs.</li>
          <li>Un lien vers <strong>Majorations de saison</strong>, appliquées après la marge ajoutée.</li>
        </ul>
        <DocScreenshot src="/docs/team-settings/settings-preferences.webp" alt="Prix par défaut : calcul des coûts, catégorie de service, marge ajoutée avec un exemple chiffré, et vols dans le prix public" />
        <h3 className="text-lg font-medium text-gray-900 mb-3">Devises et taux de change</h3>
        <p className="text-gray-600 mb-3">Les clients sont facturés dans la devise de votre agence. Ces réglages changent seulement la façon dont un devis est <em>affiché</em> dans une autre devise :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Devise par défaut des devis</strong> &mdash; les nouveaux devis commencent dans cette devise ; le personnel peut en changer pour chaque devis.</li>
          <li><strong>Marge de change</strong> &mdash; de 0 à 20 %, ajoutée aux prix affichés dans une autre devise, pour vous protéger si le taux bouge entre le devis et le paiement. Jamais appliquée au montant facturé. 0 signifie désactivée.</li>
          <li><strong>Taux de change</strong> &mdash; une ligne par devise : <strong>Utilisé</strong> (si les devis proposent cette devise), le <strong>Taux de l’API</strong>, celui du marché, et <strong>Votre taux</strong> si vous voulez le remplacer. Un taux que vous fixez indique qui l’a fixé et quand.</li>
        </ul>
      </section>

      {/* Lists and pricing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Création de voyages : vos mots, vos lieux et vos journées types (administrateurs)</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Destinations</strong> &mdash; les pays où vous opérez et les villes que vous vendez. Tous les menus déroulants de villes suivent cette liste. Vous pouvez ajouter un pays ou une ville qui manque au catalogue (les noms sont comparés sans tenir compte des majuscules : « luxor » trouve Luxor) ; vos ajouts rejoignent le catalogue partagé.</li>
          <li><strong>Journées types</strong> &mdash; vos journées habituelles, enregistrées une seule fois : ce que chacune comprend et où se passe la nuit. Exportez la feuille, modifiez-la dans Excel ou Google Sheets et réimportez-la ; vous voyez ce qui changerait avant tout enregistrement. Un site payant sans billet d’entrée correspondant est signalé. Une journée type peut être marquée comme jour 1, jour 2&hellip; d’un <strong>forfait terrestre</strong> (Paramètres &rsaquo; Tarifs &rsaquo; Guides et prestations &rsaquo; Forfaits terrestres) : Créer un devis ajoute alors le forfait une seule fois et laisse de côté ce qu’il comprend, et un site couvert par son billet n’a pas besoin de billet d’entrée à lui. Pour une journée hors de la ville, commencez sa ligne de transport par le trajet, par exemple <em>road Hurghada-Luxor-Hurghada, 15h</em> : la voiture est alors chiffrée depuis cette ville de départ, même quand la journée n’a pas d’hôtel.</li>
          <li><strong>Zones</strong> &mdash; les parties d’une ville selon lesquelles le transport est chiffré, comme à Louxor : rive est et rive ouest. Choisissez une ville parmi vos Destinations et ajoutez ses zones. Vous pouvez les renommer, les réorganiser et en marquer une comme zone <strong>par défaut</strong> de la ville ; la première zone ajoutée devient celle par défaut. Les hôtels d’une ville découpée en zones ont alors besoin d’une zone, et les fiches de transport ont une zone de prise en charge (voir <Link href={fr('/docs/tours-rates')} className="text-primary-600 hover:underline">Circuits et tarifs</Link>). Une zone utilisée par des hôtels ou des fiches de transport ne peut pas être supprimée ; le message indique lesquels. La zone par défaut ne peut être supprimée que si c’est la dernière de la ville. Une ville sans zones est chiffrée comme toujours.</li>
          <li><strong>Noms des sites</strong> &mdash; vos circuits nomment un site d’une façon, votre grille de billets d’entrée peut le nommer autrement. Indiquez à quel billet correspond une formulation, et tous les circuits qui l’emploient sont chiffrés avec ce billet. Le panneau du haut liste toutes les formulations de vos circuits qui ne mènent à aucun billet &mdash; chacune est un manque dans le prix.</li>
          <li><strong><Link href={fr('/docs/vocabulary')} className="text-primary-600 hover:underline">Vocabulaire</Link></strong> &mdash; les 41 listes derrière vos menus déroulants : catégories, types de fournisseurs, véhicules, types de repas et autres.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          <strong><Link href={fr('/docs/seasonal-premiums')} className="text-primary-600 hover:underline">Majorations de saison</Link></strong> (administrateurs et responsables) se trouve dans le groupe Prix et fournisseurs. <strong><Link href={fr('/docs/extras')} className="text-primary-600 hover:underline">Extras</Link></strong>, les ajouts que vous vendez en plus d’un voyage, se trouve dans le menu latéral principal, sous Produits.
        </p>
        <p className="text-gray-600 mt-3">Les modifications des listes et des destinations arrivent sur tous les écrans ouverts en cinq minutes au plus, ou tout de suite si l’on recharge la page.</p>
      </section>

      {/* Other admin pages */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Entreprise, facturation et le reste</h2>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Entreprise</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>Informations de base</strong> &mdash; le nom de l’entreprise et l’e-mail de contact ; vos pourcentages de marge minimale et d’acompte, et le délai de paiement de l’acompte (laissés vides, les valeurs par défaut de la plateforme s’appliquent) ; le fuseau horaire de l’entreprise ; le pays où vous opérez et le droit applicable aux contrats ; la devise de votre agence ; et la <strong>devise des tarifs</strong>, celle dans laquelle sont enregistrés les tarifs de vos fournisseurs (la changer demande une confirmation, car les tarifs existants ne sont pas convertis). Votre marge ajoutée est affichée ici et se règle dans Prix par défaut.</li>
          <li><strong>Limites</strong> &mdash; fixées par votre abonnement.</li>
          <li><strong>Activité de l’équipe</strong> &mdash; activez les <Link href={fr('/docs/activity-summary')} className="text-primary-600 hover:underline">résumés d’activité</Link>.</li>
          <li><strong>Image de marque</strong> &mdash; le logo et les couleurs principale et secondaire, utilisés sur vos documents. Si l’import du logo échoue, rien n’est enregistré.</li>
          <li><strong>En-tête et pied de page des documents</strong> &mdash; slogan, téléphone, site web, adresse, numéros de licence et de taxe, et une note de pied de page.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Facturation et abonnement</h3>
        <p className="text-gray-600 mb-4">
          Votre abonnement, son prix et votre utilisation par rapport à ses limites ; <strong>Passer à l’offre supérieure</strong> ouvre les abonnements ; <strong>Gérer la facturation</strong> ouvre le portail Stripe pour les cartes et les factures.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Services internes</h3>
        <p className="text-gray-600 mb-4">
          (Administrateurs et responsables.) Les équipes à qui les tâches sont envoyées : chaque service interne indique les types de prestations dont il s’occupe, et les tâches générées pour un voyage vont au service interne qui les prend en charge.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Postes (Mon entreprise)</h3>
        <p className="text-gray-600 mb-4">
          (Administrateurs, si Autoura a activé Mon entreprise pour vous.) Un poste est une fonction nommée au sein d’un service interne &mdash; « Bureau des réservations » &mdash; occupée par une personne, un <Link href={fr('/docs/ai-agents')} className="text-primary-600 hover:underline">agent IA</Link> ou personne. Un poste par service interne peut <strong>recevoir les tâches générées</strong> : son titulaire reçoit les tâches du service interne pour un voyage, sauf si quelqu’un d’autre est choisi. Trois autres missions ont chacune un seul poste pour toute l’entreprise : <strong>Suit les vérifications des voyages</strong> (une tâche par voyage réservé pour lequel il faut écrire à un fournisseur ou à un voyageur), <strong>Relance les demandes</strong> (les clients qui attendent trop longtemps ou ne répondent plus avant de réserver) et <strong>Écrit aux anciens clients</strong> (ceux à qui il est temps de proposer un nouveau voyage, 5 par jour au maximum). Quand vous changez le titulaire d’un poste, l’application propose de transférer aussi ses tâches ouvertes ; une personne qui prend un poste en est avertie une seule fois. Pour un poste occupé par un agent IA, choisissez qui est prévenu quand l’agent rend une tâche ; si personne n’est choisi, ce sont les propriétaires et les administrateurs. Quand Mon entreprise est activé, <strong>Approbations</strong> et (pour les administrateurs) <strong>Postes</strong> et <strong>Agents IA</strong> se trouvent dans Paramètres, dans le groupe <strong>Équipe et mon entreprise</strong>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Réseau de fournisseurs</h3>
        <p className="text-gray-600 mb-4">
          (Les administrateurs le modifient ; les responsables peuvent le consulter.) Où votre agence réserve ses fournisseurs &mdash; votre propre liste, le réseau Autoura ou les deux &mdash; et les fournisseurs dont l’accès attend votre confirmation. Ces demandes d’accès apparaissent aussi dans <Link href={fr('/docs/suppliers')} className="text-primary-600 hover:underline">Fournisseurs</Link>, où vous les voyez au quotidien.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Paramètres de Copilot</h3>
        <p className="text-gray-600 mb-4">
          (IA et contenus.) <strong>Préparer les brouillons à l’avance</strong> rédige des réponses en arrière-plan, pour qu’elles soient prêtes quand quelqu’un ouvre la conversation ; il faut toujours une personne pour les envoyer.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">WhatsApp</h3>
        <p className="text-gray-600 mb-4">
          (Messagerie et intégrations.) Votre propre numéro est connecté avec l’aide de l’équipe Autoura ; si vous voyez <strong>Connecter WhatsApp</strong>, un administrateur peut le connecter ou le déconnecter ici. La page montre si la connexion est en place, envoie un message de test, contient les modèles approuvés qui partent quand un client n’a pas écrit depuis 24 heures, et compte les messages que vous avez envoyés chaque mois.
          <strong> Numéros bloqués</strong> liste les numéros que votre entreprise a bloqués : quand, pourquoi, combien de messages ont été ignorés et l’heure du dernier. Vous pouvez bloquer un numéro en le saisissant, ou en débloquer un. Les propriétaires, les administrateurs et les responsables peuvent modifier la liste. Le personnel peut seulement la voir.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Webhooks et agents IA</h3>
        <p className="text-gray-600 mb-4">
          (Administrateurs.) Les <strong>Webhooks</strong> préviennent vos propres systèmes quand une demande, un devis, une réservation ou un paiement change. <strong>Agents IA</strong> donne à votre propre agent IA un poste avec les autorisations que vous choisissez : deux par entreprise, gratuits, en dehors des places d’utilisateurs de votre abonnement. Voir <Link href={fr('/docs/ai-agents')} className="text-primary-600 hover:underline">Agents IA et webhooks</Link>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Calendrier de capacité</h3>
        <p className="text-gray-600 mb-4">
          Il n’est pas dans Paramètres : c’est la vue <strong>Capacité</strong> de <strong>Départs</strong> (menu latéral, Opérations ; administrateurs). Une vue par mois de vos départs et de votre limite de groupes par jour. Fixez la valeur <strong>par défaut</strong> pour tous les jours (vide = sans limite) et modifiez certains jours, ou fermez-en un. Les groupes d’un jour sont vos réservations actives sur le terrain ce jour-là, plus ceux que vous indiquez comme réservés hors d’Autoura. Une réservation qui dépasserait la limite d’un jour, ou qui tomberait sur un jour fermé &mdash; depuis un devis ou en confirmant un itinéraire &mdash; est refusée, avec les jours concernés ; un responsable ou un administrateur peut réserver quand même. Les réponses de l’assistant WhatsApp sur les disponibilités comptent de la même façon. Voir <Link href={fr('/docs/tasks-departures')} className="text-primary-600 hover:underline">Tâches, départs et capacité</Link>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Chat d’assistance</h3>
        <p className="text-gray-600">
          Le bouton de chat présent sur chaque page écrit à l’équipe d’assistance d’Autoura ; les réponses arrivent dans la fenêtre du chat et par e-mail.
        </p>
      </section>

      {/* Multilingual */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Travailler dans d’autres langues</h2>
        <p className="text-gray-600 mb-4">
          Autoura vous aide à lire et à écrire des <strong>messages</strong> dans la langue de votre client. Le
          <strong> devis</strong> d’un client &mdash; le PDF, la page du devis, la page du voyage et le message &mdash; peut être envoyé en
          11 langues : voir <Link href={fr('/docs/customer-language')} className="text-primary-600 hover:underline">Langue du client</Link>.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Traduire une conversation</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Ouvrez une conversation WhatsApp ou e-mail</li>
          <li>Cliquez sur <strong>Traduire</strong> sur un message envoyé par le client</li>
          <li>Choisissez la langue dans laquelle vous voulez le lire</li>
        </ol>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Répondre dans la langue du client</h3>
        <p className="text-gray-600 mb-3">
          Copilot IA prépare les réponses dans la langue employée par le client. Vous relisez et
          approuvez chaque brouillon avant l’envoi &mdash; rien ne part automatiquement, sauf si un
          administrateur a activé la réponse aux demandes d’excursions d’une journée en groupe.
        </p>

        <Tip>
          L’application elle-même existe en anglais, en espagnol et en français. Chacun choisit sa langue dans son
          <strong> Profil</strong>, et <strong>Paramètres &rsaquo; Entreprise</strong> fixe la langue de l’équipe. Ces
          choix changent les textes de l’application, pas la langue que vous utilisez avec vos clients.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/team-settings" language="fr" />
    </div>
  )
}
