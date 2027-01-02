// French copy of app/(public)/docs/copilot/page.tsx. English as of: 0dd1df9b8815
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/copilot', 'fr')

export default function CopilotPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Copilot IA</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Copilot IA</h1>
      <p className="text-gray-600 mb-8">
        Copilot IA rédige des brouillons de réponse aux messages WhatsApp et aux e-mails reçus : votre équipe les relit et les envoie au lieu de tout écrire. Un brouillon de Copilot n’arrive jamais chez un client tant que personne de votre équipe ne l’a envoyé. (La réponse sur les <strong>excursions d’une journée en groupe</strong> est une option à part, qui répond toute seule &mdash; voir les paramètres de Copilot plus bas.)
      </p>

      {/* Review Queue */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La file d’attente à examiner</h2>
        <p className="text-gray-600 mb-3">
          Ouvrez <strong>Copilot</strong> dans le menu latéral (section Communication). Les conversations qui attendent une réponse sont listées à gauche &mdash; d’abord celles qui ont le plus de brouillons à examiner, puis les plus récentes. Chacune affiche :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Le point d’urgence</strong> &mdash; rouge pour urgent, orange pour une urgence élevée, gris sinon</li>
          <li><strong>L’icône du canal</strong> &mdash; WhatsApp ou e-mail</li>
          <li><strong>Le client</strong> (ou son numéro ou son adresse), l’objet, depuis combien de temps, et un extrait du message</li>
          <li><strong>« N brouillons à examiner »</strong> quand des brouillons attendent</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Dans l’en-tête, choisissez votre <strong>Ton</strong> &mdash; professionnel, chaleureux ou formel &mdash; pour les brouillons que vous demandez ; ce choix est enregistré pour vous. Le bouton d’actualisation recharge la file. Quand rien n’attend : <em>« Aucune conversation à examiner. »</em>
        </p>
        <DocScreenshot src="/docs/copilot/review-queue.webp" alt="La page Copilot : la file d’attente à gauche, le panneau d’examen à droite et le choix du ton dans l’en-tête" />
      </section>

      {/* Reviewing a Draft */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Examiner un brouillon</h2>
        <p className="text-gray-600 mb-3">
          Les brouillons sont dans la langue du client : celle de son dernier devis ou de sa fiche client (voir{' '}
          <Link href={fr('/docs/customer-language')} className="text-primary-600 hover:underline">Langue du client</Link>), sinon la langue dans laquelle il a écrit.
        </p>
        <p className="text-gray-600 mb-3">
          Cliquez sur une conversation pour l’ouvrir à droite :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Message du client</strong> &mdash; Le dernier message auquel répondre, avec un lien vers le client</li>
          <li><strong>La fiche de contexte</strong> (repliable) &mdash; Les informations du client avec une étoile VIP, ses coordonnées, sa nationalité et sa langue, et ses <strong>Voyages récents</strong>, <strong>Factures</strong> et <strong>Paiements</strong></li>
          <li><strong>Brouillon de réponse de l’IA</strong> &mdash; Le brouillon, que vous pouvez modifier, avec une étiquette <strong>confiance élevée</strong>, <strong>confiance moyenne</strong> ou <strong>confiance faible</strong></li>
          <li><strong>Un bandeau rouge</strong> &mdash; <em>« L’IA signale que ce message doit être traité par une personne »</em>, avec le motif, quand quelqu’un doit intervenir avant tout envoi : une réclamation, une demande de remboursement ou d’annulation, une urgence, une menace de poursuites</li>
        </ul>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Les actions</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Refuser</strong> &mdash; Écarte le brouillon</li>
          <li><strong>Rédiger de nouveau</strong> &mdash; Ouvre une instruction facultative (« proposer une remise de 10 % ») ; cliquez sur <strong>Rédiger</strong> pour obtenir un nouveau brouillon</li>
          <li><strong>Approuver</strong> &mdash; Enregistre le brouillon avec vos modifications, sans l’envoyer</li>
          <li><strong>Envoyer</strong> (WhatsApp) &mdash; Envoie tout de suite le texte de l’éditeur et marque la conversation comme traitée</li>
          <li><strong>Approuver et ouvrir pour l’envoi</strong> (e-mail) &mdash; Les brouillons d’e-mail s’envoient depuis l’onglet <strong>Toutes</strong> de la boîte de réception, pour que la réponse reste dans le fil de l’e-mail : cliquez sur <strong>Ouvrir la conversation</strong>, et la zone de réponse est déjà remplie avec le brouillon approuvé et son objet. Vérifiez, puis envoyez.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Un brouillon rédigé par l’un de vos propres <Link href={fr('/docs/ai-agents')} className="text-primary-600 hover:underline">agents IA</Link> attend dans la même file, sous le titre <strong>Brouillon de réponse de l’agent</strong> et avec l’étiquette <strong>Rédigé par &lt;nom de l’agent&gt;</strong>. Il a les mêmes actions ; un agent n’envoie jamais lui-même une réponse.
        </p>
        <p className="text-gray-600 mt-3">
          Une conversation sans brouillon indique <em>« Aucun brouillon de l’IA pour cette conversation. »</em> Les brouillons ne sont rédigés d’avance que si <strong>Préparer les brouillons à l’avance</strong> est activé (paramètres de Copilot) ; sinon, demandez-en un avec <strong>Suggérer une réponse</strong> dans la boîte de réception.
        </p>
        <ScreenshotPlaceholder caption="Review panel showing the customer message, expanded context card with client details, an editable AI draft with confidence badge, and the Reject / Regenerate / Approve / Send actions" />
      </section>

      {/* Inline */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Copilot dans la boîte de réception</h2>
        <p className="text-gray-600 mb-3">
          La boîte de réception a un panneau <strong>Copilot IA</strong> au-dessus de la zone de message, dans les onglets <strong>WhatsApp</strong>, <strong>E-mail</strong> et <strong>Toutes</strong>. Dans l’onglet E-mail, il apparaît quand vous répondez :
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Cliquez sur <strong>Suggérer une réponse</strong> &mdash; Copilot écrit deux propositions, <strong>Option 1</strong> et <strong>Option 2</strong>, avec son niveau de confiance et ses raisons. Un brouillon rédigé d’avance s’affiche tout de suite, avec la mention <strong>prêt</strong>.</li>
          <li>Si un brouillon cite un montant absent de vos tarifs, une note jaune <strong>À vérifier avant l’envoi</strong> l’indique. La note disparaît quand vous modifiez ou retirez ce montant.</li>
          <li><strong>Utiliser</strong> place une option dans la zone de message, où vous la modifiez et l’envoyez ; le bouton <strong>&times;</strong> l’écarte</li>
          <li><strong>Rédiger de nouveau</strong> relance la demande ; <strong>Tout ignorer</strong> efface les options</li>
        </ol>
      </section>

      {/* Knowledge */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les connaissances de Copilot</h2>
        <p className="text-gray-600 mb-3">
          <strong>Connaissances de Copilot</strong> (<strong>Paramètres &rsaquo; IA et contenus</strong>, administrateurs et responsables) est la <strong>base de connaissances de Copilot</strong> : les informations sur lesquelles il s’appuie pour rédiger.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Les types</strong> &mdash; <strong>Question fréquente</strong>, <strong>Politique</strong>, <strong>Circuit</strong> et <strong>Autre</strong>, avec des filtres qui affichent le nombre d’entrées de chacun</li>
          <li><strong>Ajouter une entrée</strong> &mdash; Choisissez le type et un titre ; une question fréquente a une question et sa réponse</li>
          <li><strong>Activer</strong> / <strong>Désactiver</strong>, <strong>Modifier</strong> ou <strong>Supprimer</strong> chaque entrée ; une entrée désactivée n’est pas utilisée</li>
          <li><strong>Import groupé</strong> &mdash; Collez un document (20 caractères au minimum). <strong>Structuré par l’IA</strong> le répartit en entrées par type (40 au maximum) ; <strong>En une seule entrée</strong> le garde entier, avec le type et le titre que vous choisissez. Un texte long est découpé automatiquement. Le résultat s’affiche ainsi : « Entrées importées : X sur Y ».</li>
          <li><strong>Votre ton dans Copilot</strong> &mdash; Le même choix de ton que dans la page Copilot</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Les connaissances sont <em>ce que</em> dit Copilot ; vos <strong>Règles de rédaction</strong> (<strong>Paramètres &rsaquo; IA et contenus</strong>) sont <em>la façon</em> dont il le dit. Les règles pour <strong>E-mails</strong>, <strong>WhatsApp</strong> ou <strong>Toutes</strong> sont suivies dans chaque brouillon et dans <strong>Améliorer</strong> (<Link href={fr('/docs/content-library')} className="text-primary-600 hover:underline">Règles de rédaction</Link>).
        </p>
        <DocScreenshot src="/docs/copilot/knowledge.webp" alt="Page Connaissances de Copilot avec votre ton, les filtres Question fréquente, Politique, Circuit et Autre, et les entrées" />
      </section>

      {/* Settings */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les paramètres de Copilot</h2>
        <p className="text-gray-600 mb-3">
          <strong>Paramètres de Copilot</strong> se trouve dans <strong>Paramètres &rsaquo; IA et contenus</strong>, pour les administrateurs. La page contient deux options valables pour toute l’entreprise :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Préparer les brouillons à l’avance</strong> (désactivé par défaut) &mdash; Copilot rédige une réponse dès qu’un message WhatsApp ou un e-mail arrive : elle attend déjà dans la file à examiner. Les brouillons rédigés ainsi utilisent le ton professionnel. Rien n’est envoyé.</li>
          <li><strong>Répondre automatiquement aux demandes d’excursions d’une journée en groupe</strong> (désactivé par défaut) &mdash; Quand un client demande, par WhatsApp ou par e-mail, à rejoindre une excursion d’une journée en groupe, Copilot répond aussitôt, dans sa langue, et l’oriente vers le site web que vous indiquez. Vous pouvez écrire ce qu’il doit dire. Il répond une seule fois par conversation, n’écrit rien si votre équipe a écrit au cours des deux dernières heures, et avertit votre équipe à chaque fois.</li>
        </ul>
        <ScreenshotPlaceholder caption="Copilot Settings: the Proactive draft pre-generation switch and the group day tour answer" />
      </section>

      {/* Analytics */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les statistiques de Copilot</h2>
        <p className="text-gray-600 mb-3">
          Les statistiques de Copilot sont dans l’onglet <strong>Copilot</strong> de <strong>Rapports</strong> (en haut du menu latéral), pour les administrateurs et les responsables. Choisissez <strong>7 derniers j</strong>, <strong>30 derniers j</strong> (par défaut), <strong>90 derniers j</strong> ou <strong>Depuis le début</strong> :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Brouillons générés</strong>, <strong>Envoyés aux clients</strong>, <strong>Écartés</strong> et <strong>À relire</strong></li>
          <li><strong>Taux d’acceptation</strong>, <strong>Taux de modification</strong> (la part des brouillons envoyés qui ont d’abord été modifiés), <strong>Usage des connaissances</strong> (la part des brouillons qui ont utilisé la base de connaissances) et <strong>Préparés à l’avance</strong></li>
          <li><strong>Volume quotidien</strong>, et les répartitions <strong>Par canal</strong>, <strong>Par ton</strong> et <strong>Confiance</strong></li>
          <li><strong>Connaissances les plus utilisées</strong> &mdash; Les entrées dont Copilot se sert le plus</li>
          <li><strong>Activité par utilisateur</strong> &mdash; Les brouillons que chaque personne a examinés et envoyés, et son taux d’acceptation</li>
        </ul>
        <ScreenshotPlaceholder caption="Reports, Copilot tab: the period buttons, the draft counts, the rates, the daily volume chart and the breakdowns" />
      </section>

      {/* Who */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qui peut l’utiliser</h2>
        <p className="text-gray-600">
          Copilot est ouvert aux administrateurs, aux responsables et aux membres. Les connaissances de Copilot et l’onglet Rapports &rsaquo; Copilot sont réservés aux administrateurs et aux responsables ; les paramètres de Copilot, aux administrateurs.
        </p>
        <Tip>
          Tenez la base de connaissances à jour &mdash; vos conditions, vos prix et vos questions fréquentes &mdash; et les brouillons de Copilot seront meilleurs. Désactivez une entrée au lieu de la supprimer, le temps de vérifier si elle est toujours vraie.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/copilot" language="fr" />
    </div>
  )
}
