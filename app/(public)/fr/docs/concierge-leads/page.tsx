// French copy of app/(public)/docs/concierge-leads/page.tsx. English as of: 88551d66e66a
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/concierge-leads', 'fr')

export default function ConciergeLeadsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Demandes</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Demandes</h1>
      <p className="text-gray-600 mb-4">
        <strong>Demandes</strong> réunit dans une seule liste toutes les personnes qui vous ont écrit, d’où qu’elles viennent : les résumés de voyage du concierge IA de votre site web, et les nouvelles personnes qui vous ont contacté par e-mail, par WhatsApp ou par le formulaire de votre site. Vous voyez d’un coup d’œil qui est encore un prospect et qui a déjà réservé. Pour suivre chaque demande jusqu’à la fin du voyage, utilisez le <Link href={fr('/docs/sales-board')} className="text-primary-600 hover:underline">Suivi des ventes</Link>.
      </p>
      <p className="text-gray-600 mb-8">
        Quand un visiteur échange avec le concierge IA sur votre site web, la conversation est condensée en un résumé de voyage structuré, remis directement à votre équipe. L’essentiel de ce guide porte sur le tri de ces résumés. Vous pouvez aussi répondre dans le chat lui-même : dès que le visiteur laisse une adresse e-mail ou un numéro de téléphone, il s’ouvre dans la boîte de réception. Consultez <Link href={fr('/docs/chat-to-booking')} className="text-primary-600 hover:underline">De la conversation à la réservation</Link>.
      </p>

      {/* Every source */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Une seule liste pour toutes les sources</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Source</strong> &mdash; filtrez par <strong>Toutes les sources</strong>, <strong>Concierge IA</strong>, <strong>E-mail</strong>, <strong>WhatsApp</strong> ou <strong>Site web</strong>. Chaque carte indique d’où elle vient. Les demandes venues par e-mail, WhatsApp et site web renvoient à leur conversation dans la boîte de réception.</li>
          <li><strong>Étape</strong> &mdash; <strong>Prospects</strong>, <strong>Devenus clients</strong> ou <strong>Tout le monde</strong>. Une carte indique <strong>Prospect</strong> tant que la personne n’a pas de réservation ; ensuite, elle indique <strong>&#9733; Client</strong>. Le changement se fait tout seul à la première réservation.</li>
          <li><strong>Le formulaire de demande de votre propre site web</strong> &mdash; un site que vous avez déjà, créé hors d’Autoura, peut envoyer son formulaire directement ici. Chaque envoi devient une demande <strong>Site web</strong> : la personne est rapprochée d’un client par son e-mail ou son WhatsApp, ou ajoutée comme nouvelle, chacune de ses réponses est enregistrée dans une note du client, et la cloche prévient l’équipe. Si la même demande est envoyée deux fois, elle n’est classée qu’une fois. C’est l’équipe d’Autoura qui relie votre formulaire.</li>
          <li><strong>Les formulaires qui écrivent à votre bureau</strong> &mdash; quand votre site web envoie une demande par e-mail depuis votre propre adresse, avec le voyageur dans <em>Reply-To</em>, la boîte de réception la classe comme un message du voyageur : elle devient une demande, et votre réponse part au voyageur. L’adresse qui la reçoit doit être une boîte que vous avez connectée.</li>
          <li>Les onglets d’examen décrits plus bas (À examiner, En cours&hellip;) apparaissent quand la source est <strong>Concierge IA</strong>. Les résumés archivés ne figurent pas dans <strong>Toutes les sources</strong>.</li>
        </ul>
      </section>

      {/* Setup */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Avant votre première demande</h2>
        <p className="text-gray-600">
          C’est l’équipe d’Autoura qui active le concierge IA pour votre compte et le relie à votre site web. D’ici là, la page reste vide : <em>« Aucune demande dans cette vue »</em>. Contactez l’équipe d’Autoura si vous attendez des demandes et que rien n’arrive.
        </p>
      </section>

      {/* Overview */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Vue d’ensemble</h2>
        <p className="text-gray-600 mb-3">
          Ouvrez <strong>Demandes</strong> dans le menu latéral, section <strong>Communication</strong>, sous Boîte de réception, E-mail et WhatsApp. Les résumés arrivent tout seuls : il n’y a rien à importer. La page est organisée en onglets, chacun avec son nombre :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>À examiner</strong> (s’ouvre en premier) &mdash; Les nouveaux résumés dont personne ne s’occupe encore, et ceux que le visiteur a <strong>mis à jour</strong> depuis (une mise à jour rouvre la demande)</li>
          <li><strong>En cours</strong> &mdash; Les résumés que quelqu’un est en train de traiter</li>
          <li><strong>Répondue</strong> &mdash; Les résumés auxquels vous avez répondu</li>
          <li><strong>Archivée</strong> &mdash; Les résumés que vous avez mis de côté</li>
          <li><strong>Toutes</strong> &mdash; Tout dans une seule liste</li>
        </ul>
        <p className="text-gray-600 mt-3">
          La page affiche les 200 résumés les plus récents. Les nombres correspondent à la liste telle qu’elle a été chargée : actualisez la page pour voir les résumés arrivés depuis.
        </p>
        <DocScreenshot src="/docs/concierge-leads/briefs-list.webp" alt="La page Demandes avec toutes les sources affichées : les filtres par source et par étape, et des résumés du concierge à examiner" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Quand une demande arrive</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Toute l’équipe reçoit une <strong>notification dans la cloche</strong> (« Nouvelle demande du concierge IA : &hellip; », ou « Demande du concierge IA mise à jour : &hellip; » quand un visiteur modifie son résumé) et une <strong>notification push</strong> pour ceux qui l’ont activée</li>
          <li>Le menu latéral affiche une <strong>pastille</strong> avec le nombre de demandes à examiner, et un message « Nouvelle demande du concierge IA » apparaît sur les autres pages</li>
          <li>Le visiteur est recherché parmi vos <strong>clients</strong> par son e-mail, puis par son téléphone, ou ajouté comme nouveau <strong>Prospect</strong> ; ses centres d’intérêt, ses besoins particuliers et une note interne avec le résumé sont ajoutés au client</li>
          <li>Le résumé apparaît aussi dans <Link href={fr('/docs/copilot')} className="text-primary-600 hover:underline">Copilot</Link>, pour préparer une réponse par le canal que préfère le visiteur</li>
        </ul>
        <p className="text-gray-600 mt-3">Aucun e-mail n’est envoyé pour une nouvelle demande.</p>
      </section>

      {/* Cards */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Lire la carte d’un résumé</h2>
        <p className="text-gray-600 mb-3">
          Chaque carte donne l’essentiel d’un résumé en un coup d’œil :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Visiteur et statut</strong> &mdash; Le nom du visiteur (ou « Demande du concierge ») et une pastille de statut ; une pastille rouge <strong>Aucun contact</strong> quand le visiteur n’a laissé ni e-mail ni téléphone, et <strong>rév. 2</strong>, <strong>rév. 3</strong>&hellip; quand il a mis son résumé à jour</li>
          <li><strong>Échéance de réponse</strong> &mdash; <strong>En retard de 3 h</strong> en rouge une fois le délai de réponse promis dépassé ; <strong>Réponse attendue sous 45 min</strong> en orange quand il reste 2 heures ou moins, ou en vert quand il reste plus de temps. Elle disparaît une fois la demande répondue ou archivée.</li>
          <li><strong>Coordonnées</strong> &mdash; L’e-mail et le téléphone, et quand le résumé a été reçu</li>
          <li><strong>Informations du voyage</strong> &mdash; Les voyageurs, les dates (ou une période de voyage, ou un nombre de jours), les destinations et le niveau de confort</li>
          <li><strong>Résumé et étiquettes</strong> &mdash; Un court résumé, et des étiquettes pour les centres d’intérêt et les éventuels besoins liés à l’alimentation, à la mobilité, à la religion ou à la santé</li>
          <li><strong>Détails</strong> ouvre le résumé complet ; <strong>Client</strong> ouvre la fiche client du visiteur</li>
        </ul>
        <ScreenshotPlaceholder caption="A single brief card showing visitor name, status and deadline badges, contact details, trip facts (travelers, dates, destinations, comfort level), summary, interest chips, and constraint chips" />
      </section>

      {/* Status flow */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Faire avancer les résumés</h2>
        <p className="text-gray-600 mb-3">
          Chaque statut propose les étapes suivantes, sur la carte et dans le panneau de détails :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>À examiner</strong> &rarr; <strong>Commencer l’examen</strong> ou <strong>Archiver</strong></li>
          <li><strong>En cours</strong> &rarr; <strong>Marquer comme répondue</strong> ou <strong>Archiver</strong></li>
          <li><strong>Répondue</strong> &rarr; <strong>Rouvrir</strong> (retour à À examiner) ou <strong>Archiver</strong></li>
          <li><strong>Archivée</strong> &rarr; <strong>Rouvrir</strong></li>
        </ul>
        <p className="text-gray-600 mt-3">
          Les responsables et les administrateurs peuvent <strong>Supprimer</strong> une demande depuis n’importe quel onglet, après confirmation. Pour un résumé du concierge (<strong>Supprimer définitivement</strong> dans le panneau), le résumé et sa conversation avec le concierge sont effacés pour de bon ; la fiche client reste dans Clients. Une demande venue par e-mail, WhatsApp ou site web est supprimée avec sa fiche client, seulement si celle-ci n’a ni réservation, ni itinéraire, ni facture ; sa conversation dans la boîte de réception est conservée. Une demande par e-mail supprimée n’est pas classée de nouveau à la synchronisation suivante de la boîte. Les clients n’ont pas de bouton Supprimer.
        </p>
        <Tip>
          <strong>Conseil sur l’échéance :</strong> Le compte à rebours s’arrête quand vous marquez un résumé comme répondu, pas quand vous commencez à l’examiner. Surveillez les pastilles orange « Réponse attendue sous » pour respecter le délai promis.
        </Tip>
      </section>

      {/* Details drawer */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Le panneau de détails</h2>
        <p className="text-gray-600 mb-3">
          Cliquez sur <strong>Détails</strong> sur une carte pour voir tout ce que le concierge a recueilli. L’en-tête reprend les pastilles de statut, d’échéance et Aucun contact (un <strong>Répondue</strong> vert une fois la réponse donnée), avec le résumé en dessous :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Contact</strong> &mdash; E-mail, téléphone, canal préféré, fuseau horaire, nationalité et langue</li>
          <li><strong>Voyage</strong> &mdash; Voyageurs, dates, ville d’origine et vols internationaux</li>
          <li><strong>Préférences</strong> &mdash; Niveau de confort, destinations, centres d’intérêt, ce qu’il faut voir et ce qu’il faut éviter</li>
          <li><strong>Besoins particuliers</strong> &mdash; Alimentation, mobilité, religion et santé (s’il y en a)</li>
          <li><strong>Délai de réponse</strong> &mdash; <strong>Réponse promise avant</strong>, à votre heure locale, les heures du Caire et du visiteur annoncées par le concierge, et quand le résumé a été reçu</li>
          <li><strong>Conversation complète</strong> &mdash; Tout l’échange avec le concierge, sous forme de bulles</li>
          <li><strong>Autres informations</strong> &mdash; La référence de la conversation, la révision et les signalements</li>
        </ul>
        <ScreenshotPlaceholder caption="Details drawer open on a brief: contact, trip, preferences, constraints, response window, and the chat transcript rendered as bubbles" />
      </section>

      {/* Create itinerary */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Transformer un résumé en itinéraire</h2>
        <p className="text-gray-600 mb-3">
          Le bas du panneau indique <strong>Aucun itinéraire pour le moment</strong>, avec un bouton <strong>Créer l’itinéraire</strong>. Ce bouton crée un <strong>itinéraire en brouillon</strong> (code <strong>CON-&hellip;</strong>) pour le client correspondant au visiteur, rempli à partir du résumé : le nom du voyage d’après ses destinations, les dates, le nombre de voyageurs, et le résumé dans les notes. Quand il manque une information, il met une valeur provisoire (un départ dans 30 jours, 7 jours, 2 adultes) : vérifiez-les. Les jours eux-mêmes ne sont pas encore préparés.
        </p>
        <p className="text-gray-600 mb-3">
          Vous pouvez cliquer sans crainte : aucun doublon ne sera créé, et le bouton devient ensuite <strong>Voir l’itinéraire (CODE)</strong>, avec un lien vers l’itinéraire créé. <strong>Voir le client</strong> ouvre la fiche client du visiteur.
        </p>
        <ScreenshotPlaceholder caption="Details drawer footer showing the Create itinerary button (and the View itinerary state after creation) plus the View client button" />
        <p className="text-gray-600">
          Continuez ensuite dans <Link href={fr('/docs/itineraries')} className="text-primary-600 hover:underline">Itinéraires</Link> pour préparer les jours et chiffrer le voyage, et utilisez <Link href={fr('/docs/communication')} className="text-primary-600 hover:underline">Communication</Link> pour répondre au visiteur par son canal préféré.
        </p>
      </section>

      {/* Who */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qui peut l’utiliser</h2>
        <p className="text-gray-600">
          Les administrateurs, les responsables et les membres voient Demandes ; pas les personnes en lecture seule. Seuls les responsables et les administrateurs peuvent supprimer une demande.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/concierge-leads" language="fr" />
    </div>
  )
}
