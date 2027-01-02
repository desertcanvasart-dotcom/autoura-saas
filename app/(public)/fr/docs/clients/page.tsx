// French copy of app/(public)/docs/clients/page.tsx. English as of: e31f17e2d3bf
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/clients', 'fr')

export default function ClientsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Clients</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Clients</h1>
      <p className="text-gray-600 mb-8">
        Vos voyageurs, dans <strong>Contacts &rarr; Clients</strong> du menu latéral. Les tour-opérateurs et les agences à qui vous
        vendez sont à part, dans <Link href={fr('/docs/partners')} className="text-primary-600 hover:underline">Partenaires</Link> ;
        votre propre personnel est dans l’<Link href={fr('/docs/team-members')} className="text-primary-600 hover:underline">Annuaire du personnel</Link> (le lien <strong>Équipe</strong>).
      </p>

      {/* Stages */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Prospect, Client, Inactif, Bloqué</h2>
        <p className="text-gray-600 mb-3">Chaque fiche client a une étape :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Prospect</strong> &mdash; a écrit, mais n’a encore rien réservé. Un client créé à partir d’un e-mail reçu, d’un message WhatsApp, du chat du site web ou d’un résumé du concierge commence ici.</li>
          <li><strong>Client</strong> &mdash; a réservé au moins une fois. La première réservation fait passer automatiquement un prospect à cette étape.</li>
          <li><strong>Inactif</strong> et <strong>Bloqué</strong> &mdash; se choisissent à la main sur la page de modification.</li>
        </ul>
      </section>

      {/* Conversations */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les clients et leurs conversations</h2>
        <p className="text-gray-600 mb-3">
          Cette page porte sur la fiche du client. Ce qu’il vous écrit est dans la <strong>Boîte de réception</strong>, et chaque voyage qu’il demande est une carte du <Link href={fr('/docs/sales-board')} className="text-primary-600 hover:underline">Suivi des ventes</Link>. Les trois vont ensemble :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Le client est créé pour vous</strong> &mdash; quand une nouvelle personne écrit sur WhatsApp, envoie une demande par e-mail ou laisse ses coordonnées sur votre site web. Sa demande est ouverte en même temps</li>
          <li><strong>Un seul client, tous les canaux</strong> &mdash; la même personne est reconnue à son e-mail ou à son numéro de téléphone, où qu’elle écrive</li>
          <li><strong>Un seul client, plusieurs voyages</strong> &mdash; chaque voyage a sa propre demande, et ses messages y restent</li>
        </ul>
        <p className="text-gray-600">
          Pour suivre un client du premier message à la réservation, lisez <Link href={fr('/docs/chat-to-booking')} className="text-primary-600 hover:underline">De la conversation à la réservation</Link>.
        </p>
      </section>

      {/* The list */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La liste des clients</h2>
        <p className="text-gray-600 mb-3">
          Cinq chiffres figurent en haut : <strong>Total des clients</strong>, <strong>Clients avec réservation</strong>,{' '}
          <strong>Clients VIP</strong>, <strong>Nouveaux (ce mois-ci)</strong> et <strong>Prospects</strong>. En dessous, chaque
          client apparaît avec son nom et son code, ses coordonnées, son type et son étape, son origine, son nombre de réservations et son chiffre d’affaires.
        </p>
        <DocScreenshot src="/docs/clients/client-list.webp" alt="Liste des clients avec les chiffres en haut, la recherche, les filtres et les colonnes client, contact, type et statut, origine, réservations et chiffre d’affaires" />
        <ul className="list-disc list-inside space-y-2 text-gray-700 mt-4">
          <li><strong>Rechercher</strong> porte sur le nom, l’e-mail, le téléphone ou le code client.</li>
          <li><strong>Les filtres</strong> réduisent la liste par étape, type de client, origine, VIP ou date d’ajout du client. <strong>Effacer</strong> les remet à zéro.</li>
          <li><strong>Triez</strong> par plus récent, plus ancien, nom, chiffre d’affaires (du plus haut ou du plus bas) ou nombre de réservations.</li>
          <li>
            <strong>Voyages</strong> compte les réservations non annulées du client. <strong>Chiffre d’affaires</strong>{' '}
            en donne le total dans la devise de votre agence ; la colonne affiche &mdash; quand une réservation est dans une devise
            impossible à convertir, plutôt qu’un total qui l’oublierait.
          </li>
          <li>
            <strong>Origine</strong> est celle choisie sur la fiche du client. Si aucune n’a été choisie, c’est le canal par lequel
            le client est arrivé (WhatsApp, e-mail, concierge).
          </li>
        </ul>
      </section>

      {/* Adding */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ajouter un client</h2>
        <p className="text-gray-600 mb-3">
          <strong>Nouveau client</strong> ouvre un formulaire en cinq étapes. Vous pouvez passer de l’une à l’autre et enregistrer à la dernière.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li><strong>Infos de base</strong> &mdash; nom, e-mail, téléphones, nationalité, type de passeport (<strong>Passeport de l’UE</strong> ou <strong>Autre passeport</strong>, ce qui détermine si un devis utilise les tarifs UE ou hors UE des hôtels et des croisières sur le Nil), date de naissance, langue. Cette langue est proposée pour ses devis, et Copilot l’utilise pour rédiger les réponses (<Link href={fr('/docs/customer-language')} className="text-primary-600 hover:underline">Langue du client</Link>).</li>
          <li><strong>Contact</strong> &mdash; moyen de contact préféré, meilleur moment, fuseau horaire (celui de votre agence au départ), adresse.</li>
          <li><strong>Préférences</strong> &mdash; niveau d’hébergement, besoins alimentaires et d’accessibilité, centres d’intérêt.</li>
          <li><strong>Entreprise</strong> &mdash; société, fonction, s’il s’agit d’un agent de voyages et sa commission, devise préférée (celle de votre agence au départ).</li>
          <li><strong>Classification</strong> &mdash; type de client, VIP, origine, consentements marketing, étiquettes, notes internes.</li>
        </ol>
        <p className="text-gray-600 mt-3">
          Seul le <strong>prénom</strong> est obligatoire : pour une demande reçue par téléphone, vous n’avez peut-être pas encore de nom de famille
          ni d’e-mail. S’il manque au moment d’enregistrer, le formulaire revient à l’étape 1 et vous le signale. Une adresse e-mail
          non valable est refusée.
        </p>
        <DocScreenshot src="/docs/clients/new-client-wizard.webp" alt="Assistant Nouveau client à l’étape Infos de base, avec les champs prénom, nom, nationalité et type de passeport" />
        <Tip>
          Dans une conversation WhatsApp, <strong>Ajouter comme client</strong>, dans l’en-tête, ouvre ce formulaire avec le téléphone déjà rempli
          et WhatsApp comme origine, et relie la conversation au nouveau client quand vous enregistrez.
        </Tip>
      </section>

      {/* Profile */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La fiche du client</h2>
        <p className="text-gray-600 mb-3">Cliquez sur un client pour ouvrir sa fiche. Elle a cinq onglets :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Vue d’ensemble</strong> &mdash; ses informations, VIP, réservations, chiffre d’affaires et valeur moyenne d’une réservation, centres d’intérêt et étiquettes.</li>
          <li><strong>Échanges</strong> &mdash; les e-mails reliés au client depuis la boîte de réception, et les appels, rendez-vous et messages notés avec lui.</li>
          <li><strong>Voyages</strong> &mdash; tous ses itinéraires, du plus récent au plus ancien, avec les dates, les voyageurs et le même total que sur la page du voyage. <strong>Nouveau voyage</strong> ouvre Créer un devis pour ce client.</li>
          <li><strong>Notes</strong> &mdash; des notes internes, réservées à votre équipe. Chacune indique qui l’a écrite (<strong>Par :</strong> un collègue ou l’un de vos agents IA) ; le nom reste, même si cette personne ou cet agent est retiré plus tard.</li>
          <li><strong>Relances</strong> &mdash; les rappels liés au client ; cochez-les une fois faits.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Les actions rapides (<strong>Noter un échange</strong>, <strong>Ajouter une relance</strong>, <strong>Ajouter une note</strong>){' '}
          sont sur le côté de l’onglet Vue d’ensemble.
        </p>
        <ScreenshotPlaceholder caption="Client profile with the Overview tab" />
      </section>

      {/* Edit / delete */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Modifier et supprimer</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Modifier le client</strong> permet de changer ses informations, son étape, VIP, son origine, ses centres d’intérêt et ses étiquettes. Renommer un client change son nom partout : dans la liste, la recherche et les documents.</li>
          <li>
            <strong>Supprimer</strong> (dans la liste ou sur la fiche) retire le client avec ses notes, ses relances, ses préférences
            et son journal des échanges. Un client qui a des voyages, des réservations, des factures, des paiements ou des e-mails ne peut pas être supprimé ;
            le message précise ce qui l’empêche. Sa conversation WhatsApp est conservée, mais n’est plus reliée à lui.
          </li>
        </ul>
      </section>

      {/* Past clients */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Anciens clients</h2>
        <p className="text-gray-700 mb-3">
          <strong>Clients &rarr; Anciens clients</strong> indique à qui écrire de nouveau pour proposer un nouveau voyage. Rien ne part tout seul. Vous écrivez, puis cliquez sur <strong>Je lui ai écrit</strong>, ou un <Link href={fr('/docs/ai-agents')} className="text-primary-600 hover:underline">agent IA</Link> rédige l’e-mail et une personne l’approuve.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Un voyageur est à recontacter 11 mois après la fin de son dernier voyage, pour que vous puissiez écrire avant le retour de sa saison.</li>
          <li>Une demande classée comme perdue pour le motif <em>Ne voyage plus pour l’instant</em> ou <em>Dates non disponibles</em> est à reprendre 10 mois après sa clôture. Les demandes perdues à cause du prix ou au profit d’une autre entreprise ne sont pas proposées.</li>
          <li>Personne n’est proposé plus d’une fois en 12 mois. Sont aussi exclus : les clients marqués <strong>Ne plus contacter</strong>, les clients bloqués, les partenaires, et ceux qui ont une demande ouverte ou un voyage pas encore terminé.</li>
          <li><strong>Importer d’anciens clients</strong> accepte un fichier CSV des voyageurs que vous aviez avant Autoura : prénom et nom, e-mail, téléphone, pays, langue, date de fin de leur dernier voyage et quelques mots à son sujet. <strong>Fichier d’exemple</strong> donne les colonnes. Vous voyez ce qui serait ajouté avant d’enregistrer. Une personne déjà présente dans Autoura (même e-mail ou même téléphone) n’est pas ajoutée une deuxième fois ; seul son dernier voyage est complété. L’import est ouvert aux responsables et aux administrateurs.</li>
          <li><strong>Rapports &rsaquo; Statistiques</strong> montre la suite : qui a répondu, demandé un voyage ou réservé.</li>
          <li>Un e-mail rédigé par l’agent se termine par un lien pour ne plus recevoir ces messages. Le client qui l’utilise est marqué <strong>Ne plus contacter</strong>.</li>
          <li><strong>Ne plus contacter</strong> se trouve dans la liste et sur la fiche de chaque client, à côté de son étape, avec <strong>annuler</strong>.</li>
        </ul>
      </section>

      {/* Roles */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Clients en double</h2>
        <p className="text-gray-600 mb-3">
          WhatsApp, l’e-mail, votre site web et Créer un devis reconnaissent tous un client à son e-mail ou à son numéro de téléphone, quelle que soit la façon dont le numéro est écrit ; une même personne n’a donc qu’une fiche. Si deux fiches partagent quand même un e-mail ou un numéro, les propriétaires et les administrateurs les trouvent dans <strong>Clients &rarr; Doublons</strong>.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Choisissez la fiche à conserver et cliquez sur <strong>Fusionner</strong>. Les conversations, les demandes, les devis, les réservations et les notes de l’autre fiche y sont transférés, et les informations manquantes sont complétées. Une fusion est irréversible</li>
          <li><strong>Ce sont deux personnes différentes</strong> &mdash; un couple avec un seul téléphone, par exemple. Ces fiches ne sont plus proposées</li>
          <li><strong>Fusionnés précédemment</strong> liste toutes les fusions, avec leur auteur et leur date</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qui peut faire quoi</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Les membres, les responsables et les administrateurs</strong> ajoutent et modifient les clients.</li>
          <li><strong>Les responsables et les administrateurs</strong> les suppriment.</li>
          <li><strong>Les utilisateurs en lecture seule</strong> ne voient ni les clients, ni les e-mails, ni les conversations, ni les notes. Leur tableau de bord indique combien de messages attendent une réponse.</li>
        </ul>
        <Tip>
          Notez les préférences (besoins alimentaires, goûts en matière d’hôtels, centres d’intérêt) sur la fiche du client : le prochain voyage partira de là.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/clients" language="fr" />
    </div>
  )
}
