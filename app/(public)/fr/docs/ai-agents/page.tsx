// French copy of app/(public)/docs/ai-agents/page.tsx. English as of: b7a9ebe4f357
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/ai-agents', 'fr')

const th = 'text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200'
const td = 'px-4 py-2.5 align-top'

export default function AiAgentsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Agents IA et webhooks</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Agents IA et webhooks</h1>
      <p className="text-gray-600 mb-4">
        Cette page est la référence : jetons, autorisations, API et webhooks. Pour ce que font les agents au quotidien (les postes, leurs
        missions et Approbations), commencez par{' '}
        <Link href={fr('/docs/ai-team')} className="text-primary-600 hover:underline">Équipe IA</Link>.
      </p>
      <p className="text-gray-600 mb-4">
        Il y a deux façons de connecter vos propres systèmes à Autoura :
      </p>
      <ul className="list-disc list-inside space-y-2 text-gray-700 mb-8">
        <li><strong>Agents IA</strong> &mdash; donnez à votre propre agent IA (ou à tout programme que vous utilisez) un poste dans votre entreprise. Il lit vos demandes, devis, réservations et messages par l’API d’Autoura et, avec les autorisations que vous choisissez, ajoute des demandes et des notes, prépare des réponses et des devis, fait avancer les réservations et enregistre des paiements. Un agent peut aussi travailler dans Autoura et traiter les tâches de son poste : demander des tarifs aux hôtels, aux croisières, aux sociétés de transport et aux guides, suivre la vérification de chaque voyage, relancer les clients qui ne répondent plus et écrire aux anciens clients. Tout ce qu’il veut envoyer attend dans <strong>Approbations</strong>, et une personne l’approuve.</li>
        <li><strong>Webhooks</strong> &mdash; Autoura prévient votre système dès qu’il se passe quelque chose : une nouvelle demande, un devis, une réservation, un paiement, un message reçu ou envoyé, la réponse d’un fournisseur.</li>
      </ul>
      <p className="text-gray-600 mb-8">
        Pour les administrateurs : <strong>Agents IA</strong> se trouve dans <strong>Paramètres &rsaquo; Équipe et mon entreprise</strong>, et <strong>Webhooks</strong> dans <strong>Paramètres &rsaquo; Messagerie et intégrations</strong>. L’équipe d’Autoura active les agents IA pour chaque entreprise ; demandez-le-nous si la page indique qu’ils ne sont pas encore activés.
      </p>

      {/* Adding an agent */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ajouter un agent</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Ouvrez <strong>Paramètres &rsaquo; Équipe et mon entreprise &rsaquo; Agents IA</strong> et cliquez sur <strong>Ajouter un agent</strong>.</li>
          <li>Donnez-lui un <strong>Nom</strong> (il est affiché sur tout ce que fait l’agent) et, si vous le souhaitez, indiquez <strong>Ce qu’il fait</strong>.</li>
          <li>Choisissez un ensemble sous <strong>Partir d’un ensemble prêt à l’emploi</strong>, ou cochez les <strong>Autorisations</strong> une par une.</li>
          <li>Cliquez sur <strong>Ajouter un agent</strong>. Son jeton n’est affiché qu’une fois : cliquez sur <strong>Copier</strong> et collez-le dans votre agent tout de suite. Il ne sera plus affiché.</li>
        </ol>
        <p className="text-gray-600 mt-3">
          Votre agent envoie le jeton à chaque appel, sous la forme <code>Authorization: Bearer aut_agent_…</code>. Un jeton est valable <strong>90 jours</strong> ; créez-en un autre avec <strong>Nouveau jeton</strong> avant la fin de ce délai. Un nouveau jeton garde les autorisations actuelles de l’agent.
        </p>
        <p className="text-gray-600 mt-3">
          Chaque entreprise a droit à <strong>deux agents, gratuits</strong>. Ils n’utilisent pas les places d’utilisateurs de votre abonnement, n’apparaissent jamais dans Équipe et rôles et ne peuvent pas se connecter à l’application. Ils travaillent uniquement par l’API, et uniquement pour votre entreprise.
        </p>
        <ScreenshotPlaceholder caption="Settings › AI agents: the Add agent form with its Name, the ready-made sets and the permission list" />
      </section>

      {/* Ready-made sets */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les ensembles prêts à l’emploi</h2>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr><th className={th}>Ensemble</th><th className={th}>Ce que fait l’agent</th></tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium whitespace-nowrap`}>Relation client</td>
                <td className={td}>Suit les demandes, les devis et les conversations ; ajoute des demandes et des notes ; prépare des réponses qu’une personne envoie ; traite les tâches qui lui sont confiées. Voit les prix de vente, jamais les coûts.</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className={`${td} font-medium whitespace-nowrap`}>Opérations des circuits</td>
                <td className={td}>Suit les réservations et fait avancer leurs prestations (demandée, acceptée, faite) comme le ferait une personne des opérations. Traite les tâches qui lui sont confiées.</td>
              </tr>
              <tr>
                <td className={`${td} font-medium whitespace-nowrap`}>Finances (lecture)</td>
                <td className={td}>Lit les réservations, les paiements, le compte de résultat de chaque voyage, ce que vous devez aux fournisseurs, les coûts et les marges. Ne modifie rien.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600">
          Un ensemble n’est qu’un point de départ : décochez ce dont l’agent n’a pas besoin. Donnez à chaque agent le moins d’autorisations possible pour faire son travail.
        </p>
      </section>

      {/* Permissions */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Autorisations</h2>
        <h3 className="text-lg font-medium text-gray-900 mb-3">Lire</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Lire les demandes</strong> &mdash; nom, étape, origine et dates, sans les coordonnées. <strong>Lire les clients</strong> ajoute l’e-mail, le téléphone et le numéro WhatsApp.</li>
          <li><strong>Lire les devis</strong>, <strong>Lire les réservations</strong> et <strong>Lire les paiements</strong> &mdash; statut, dates, voyageurs, montants payés et dus, aux prix de vente.</li>
          <li><strong>Voir les coûts et les marges</strong> &mdash; ajoute aux devis et aux réservations le coût net, la marge et le détail des coûts. Désactivée dans tous les ensembles sauf Finances.</li>
          <li><strong>Lire les circuits et les prix de vente</strong> &mdash; vos circuits avec leurs prix publics approuvés, les départs programmés et le catalogue des extras.</li>
          <li><strong>Lire les finances</strong> &mdash; le compte de résultat de chaque voyage et ce que vous avez à payer aux fournisseurs, avec les mêmes chiffres que les rapports de l’application.</li>
          <li><strong>Lire les messages</strong> &mdash; les conversations WhatsApp et e-mail, avec leurs messages.</li>
          <li><strong>Lire ses tâches</strong> &mdash; uniquement ses propres tâches : celles qui lui sont attribuées, et les tâches non attribuées d’un poste qu’il occupe (<strong>Paramètres &rsaquo; Postes</strong>). Jamais celles des autres.</li>
          <li><strong>Lire les événements</strong> &mdash; rattraper ce qui s’est passé depuis la dernière visite de l’agent : les mêmes événements que ceux envoyés par les webhooks.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Modifier</h3>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr><th className={th}>Autorisation</th><th className={th}>Ce que l’agent peut faire</th></tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium whitespace-nowrap`}>Préparer des réponses</td>
                <td className={td}>Mettre une réponse dans la file de Copilot. Une personne l’approuve, la modifie ou la refuse, et l’envoie (voir plus bas). L’agent peut aussi proposer une relance WhatsApp à un client qui ne répond plus et un e-mail à un ancien client ; les deux attendent dans <strong>Approbations</strong>.</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className={`${td} font-medium whitespace-nowrap`}>Modifier les demandes</td>
                <td className={td}>Créer une demande, ajouter une note interne à n’importe quel client et faire passer un client entre Prospect, Actif et Inactif, mais jamais vers Bloqué ni depuis Bloqué. Une demande dont l’e-mail ou le téléphone appartient déjà à un client est refusée, et l’agent apprend de quel client il s’agit.</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium whitespace-nowrap`}>Modifier les informations des clients</td>
                <td className={td}>Coordonnées et préférences uniquement. Ni les notes, ni les passeports, ni les dates de naissance, ni le statut VIP, ni le consentement.</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className={`${td} font-medium whitespace-nowrap`}>Clôturer des devis</td>
                <td className={td}>Marquer un devis comme expiré ou refusé. L’envoi et l’acceptation d’un devis restent entre les mains de personnes.</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium whitespace-nowrap`}>Préparer des brouillons de devis</td>
                <td className={td}>Calculer le prix d’un de vos circuits pour un groupe et une date avec vos propres tarifs (le même calcul que le <Link href={fr('/docs/b2b-pricing')} className="text-primary-600 hover:underline">calculateur B2B</Link>) et l’enregistrer comme brouillon de devis : un devis partenaire, ou un devis client avec son voyage sur la carte du client dans le Suivi des ventes. La marge est toujours la vôtre (votre marge par défaut, ou celle du partenaire) ; l’agent ne peut pas la fixer. Un prix dont une prestation n’a pas de tarif n’est pas enregistré, sauf si l’agent demande de le garder pour qu’une personne le termine. Le devis affiche <strong>Brouillon rédigé par &lt;nom de l’agent&gt; (agent IA)</strong> dans Devis ; une personne le vérifie et l’envoie.</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className={`${td} font-medium whitespace-nowrap`}>Proposer l’envoi de devis</td>
                <td className={td}>Demander qu’un devis soit envoyé à son client ou à son partenaire, par e-mail ou WhatsApp. La proposition attend dans <strong>Approbations</strong> jusqu’à ce qu’une personne l’approuve (voir plus bas).</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium whitespace-nowrap`}>Proposer des e-mails aux fournisseurs</td>
                <td className={td}>Demander au fournisseur d’une réservation de confirmer une prestation (ou le relancer), demander des tarifs aux hôtels, croisières sur le Nil, sociétés de transport et guides d’un voyage, répondre à leurs messages, ou prévenir un fournisseur qu’une prestation a changé ou n’est plus nécessaire. Chacun de ces messages attend dans <strong>Approbations</strong>.</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className={`${td} font-medium whitespace-nowrap`}>Gérer les opérations</td>
                <td className={td}>Faire avancer les prestations d’une réservation, en suivant les mêmes étapes que celles que l’application permet à une personne des opérations.</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium whitespace-nowrap`}>Enregistrer des paiements</td>
                <td className={td}>Enregistrer un paiement sur une réservation, dans la devise de la réservation. Un paiement supérieur au solde est refusé, comme pour une personne.</td>
              </tr>
              <tr className="bg-gray-50/50">
                <td className={`${td} font-medium whitespace-nowrap`}>Traiter ses tâches</td>
                <td className={td}>Faire passer ses propres tâches à <strong>En cours</strong> puis <strong>Terminée</strong> (jamais en arrière), ajouter une note signée de son nom, cocher les points de la liste de contrôle et joindre ce qu’il a produit : un devis, une réservation, une proposition. Il ne peut pas renommer une tâche, changer sa date, la réattribuer, en créer ni en supprimer. S’il prend une tâche non attribuée de son poste, elle devient la sienne. Une proposition qu’il fait peut indiquer à quelle tâche elle se rapporte.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600">
          Pour modifier les autorisations d’un agent, cliquez sur <strong>Autorisations</strong> sur sa fiche, cochez ou décochez, puis <strong>Enregistrer les autorisations</strong>. Avant l’enregistrement, l’application vous montre ce qui est ajouté et retiré. Tous les jetons actifs de l’agent prennent les nouvelles autorisations dès leur prochain appel ; les jetons révoqués ou expirés gardent celles qu’ils avaient. Un agent sans jeton actif n’a pas de bouton Autorisations : cliquez sur <strong>Nouveau jeton</strong> et choisissez-y les autorisations du nouveau jeton.
        </p>
      </section>

      {/* Drafts */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les brouillons d’un agent dans Copilot</h2>
        <p className="text-gray-600 mb-3">
          Une réponse rédigée par un agent attend dans la file de <Link href={fr('/docs/copilot')} className="text-primary-600 hover:underline">Copilot</Link>, à côté des brouillons de Copilot. Elle porte le titre <strong>Brouillon de réponse de l’agent</strong> et un badge <strong>Rédigé par &lt;nom de l’agent&gt;</strong>. Examinez-la exactement comme un brouillon de Copilot : modifiez-la, puis <strong>Refuser</strong>, <strong>Approuver</strong> ou <strong>Envoyer</strong>.
        </p>
        <p className="text-gray-600">
          Le brouillon se place dans la conversation WhatsApp du client s’il y en a une, sinon dans ses e-mails. L’agent ne peut rédiger une réponse que là où le client vous a écrit.
        </p>
        <ScreenshotPlaceholder caption="The Copilot review panel with an agent's draft: the Agent draft reply heading and the Drafted by badge" />
      </section>

      {/* Approvals */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Approbations</h2>
        <p className="text-gray-600 mb-3">
          Un agent qui a une autorisation <strong>Proposer</strong> peut demander qu’un devis soit envoyé ou qu’un fournisseur soit interrogé ; avec <strong>Préparer des réponses</strong>, il peut aussi proposer une relance WhatsApp ou un e-mail à un ancien client. Rien ne part : la proposition attend sur la page <strong>Approbations</strong> (<strong>Paramètres &rsaquo; Équipe et mon entreprise &rsaquo; Approbations</strong>). Le lien <strong>Paramètres</strong> du menu latéral indique combien de propositions attendent, et la cloche prévient votre équipe quand il en arrive une. Les brouillons de réponse des agents y figurent aussi, avec un lien vers Copilot.
        </p>
        <p className="text-gray-600 mb-3">
          Chaque proposition montre ce qui serait envoyé, à qui (toujours le client, le partenaire ou le fournisseur enregistré : un agent ne peut pas choisir), le prix et la note de l’agent. Vous pouvez choisir :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Approuver et envoyer</strong> &mdash; l’application envoie exactement cela, en votre nom, comme le fait le bouton Envoyer. Vous pouvez d’abord passer de l’e-mail à WhatsApp, ou l’inverse. Un devis dont des prestations n’ont pas de prix demande <strong>Envoyer quand même</strong>, comme sur le devis.</li>
          <li><strong>Approuver et ouvrir WhatsApp</strong>, pour un fournisseur : le message s’ouvre dans votre propre WhatsApp, prêt à être envoyé. Envoyez-le depuis WhatsApp, puis cliquez sur <strong>Marquer comme envoyé</strong> ; la prestation passe alors à Demandé.</li>
          <li><strong>Voir l’e-mail et envoyer</strong> &mdash; l’e-mail est d’abord affiché, exactement tel qu’il partira, signé de votre nom. Rien n’est envoyé tant que vous n’avez pas confirmé. Quand l’agent a écrit le message lui-même (une réponse à un hôtel, un message au sujet d’une réservation), vous pouvez d’abord modifier le texte.</li>
          <li><strong>Voir les … et envoyer</strong> &mdash; quand une tâche a au moins deux demandes de tarifs en attente, elles sont regroupées : vous pouvez les parcourir et les envoyer en une seule fois.</li>
          <li><strong>Refuser</strong>, avec une note que l’agent peut lire.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Seule une personne qui pourrait le faire elle-même peut approuver : n’importe quel membre du personnel pour un devis client, une demande de tarifs, une relance WhatsApp ou un e-mail à un ancien client ; un responsable ou un administrateur pour un devis partenaire ou un message au sujet d’une réservation. Si le devis ou la prestation a changé après la proposition de l’agent (un nouveau prix, une autre adresse, un fournisseur qui a déjà répondu), rien n’est envoyé et la proposition est marquée <strong>Échec</strong> ; l’agent peut en faire une nouvelle. Une proposition à laquelle personne ne répond expire au bout de 7 jours. <strong>Historique</strong> montre chaque décision, avec son auteur et sa date.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Un agent pour les tarifs des hôtels, du transport et des guides</h3>
        <p className="text-gray-600 mb-3">
          Un agent qui a la tâche <strong>Hébergement</strong>, <strong>Transport</strong> ou <strong>Guides</strong> d’un voyage
          propose les demandes de tarifs et les relances dans Approbations, lit chaque réponse et écrit un court résumé. Il n’accepte jamais un
          prix, ne confirme jamais une chambre et n’enregistre jamais un tarif. Voir{' '}
          <Link href={fr('/docs/supplier-rates')} className="text-primary-600 hover:underline">Demander des tarifs aux fournisseurs</Link>.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Un agent qui suit les vérifications des voyages</h3>
        <p className="text-gray-600 mb-3">
          Cochez <strong>Suit les vérifications des voyages</strong> sur un poste, dans Paramètres &rsaquo; Postes. Chaque voyage confirmé où il reste
          quelque chose à obtenir reçoit une tâche : l’agent propose des messages aux fournisseurs dans Approbations et prépare des messages aux clients dans Copilot. Une personne
          peut aussi occuper ce poste. Voir{' '}
          <Link href={fr('/docs/trip-check')} className="text-primary-600 hover:underline">Vérification du voyage</Link>.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Un agent qui relance les demandes</h3>
        <p className="text-gray-600 mb-3">
          Copilot prépare votre première réponse. Cet agent s’occupe ensuite de la demande jusqu’à la réservation. Dans <strong>Paramètres &rsaquo; Postes</strong>, cochez <strong>Relance les demandes</strong> sur un poste, et donnez ce poste à un agent qui a <strong>Lire ses tâches</strong>, <strong>Traiter ses tâches</strong>, <strong>Lire les messages</strong> et <strong>Préparer des réponses</strong>. Ensuite :
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Un client qui attend votre réponse depuis 8 heures ouvrées fait l’objet d’une tâche. Si Copilot a déjà un brouillon, l’agent prévient votre équipe ; sinon, il en rédige un.</li>
          <li>Un client qui ne répond plus depuis 3 jours après votre message reçoit une relance, puis une deuxième 7 jours plus tard. Il n’y en a jamais de troisième.</li>
          <li>Par e-mail, et sur WhatsApp dans les 24 heures qui suivent son dernier message, l’agent prépare dans <strong>Copilot</strong> un message sur la demande du client. Après 24 heures, WhatsApp n’accepte plus qu’un message approuvé : l’agent propose donc le vôtre dans <strong>Approbations</strong>, dans la langue du client.</li>
          <li>S’il a aussi <strong>Lire les circuits et les prix de vente</strong>, <strong>Préparer des brouillons de devis</strong> et <strong>Proposer l’envoi de devis</strong>, il peut calculer le prix d’une de vos <strong>excursions d’une journée</strong> enregistrées quand l’excursion, le jour et le nombre d’adultes sont connus. Le brouillon est un devis client avec son voyage, sur la carte du client, et son envoi attend dans <strong>Approbations</strong>. S’il manque une information, il la demande au client.</li>
          <li>La tâche se ferme d’elle-même quand quelqu’un écrit, ou quand la demande est réservée ou fermée. Si vous avez réglé la question par téléphone, marquez la tâche comme terminée.</li>
        </ol>
        <p className="text-gray-600 mb-3">
          Au maximum 10 nouvelles tâches sont ouvertes par jour, et seulement pour les demandes actives au cours des 21 derniers jours. Les clients bloqués, ceux qui ont réservé, ceux qui ont refusé le devis et ceux dont la demande a été fermée dans le <Link href={fr('/docs/sales-board')} className="text-primary-600 hover:underline">Suivi des ventes</Link> ne sont pas relancés, et l’agent ne déplace jamais une carte, n’offre jamais de remise et ne promet jamais une date. Les voyages de plus d’une journée, les enfants, un circuit dont un tarif manque et un client qui a déjà un devis sont laissés à votre équipe. Une personne peut aussi occuper ce poste.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Un agent qui écrit aux anciens clients</h3>
        <p className="text-gray-600 mb-3">
          Dans <strong>Paramètres &rsaquo; Postes</strong>, cochez <strong>Écrit aux anciens clients</strong> sur un poste, et donnez-le à un agent qui a <strong>Lire ses tâches</strong>, <strong>Traiter ses tâches</strong>, <strong>Lire les messages</strong> et <strong>Préparer des réponses</strong> (l’agent qui relance les demandes peut occuper les deux postes). Ensuite :
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Chaque client à recontacter dans <strong>Clients &rsaquo; Anciens clients</strong> et qui a une adresse e-mail fait l’objet d’une tâche : 5 nouvelles par jour au maximum, en commençant par ceux qui attendent depuis le plus longtemps.</li>
          <li>L’agent écrit un seul e-mail, court et personnel, dans la langue du client : il rappelle son voyage et propose un ou deux de vos circuits qu’il n’a pas faits. Il ne cite une promotion que si elle est en cours, et jamais un prix ni une autre remise.</li>
          <li>L’e-mail attend dans <strong>Approbations</strong>. N’importe quel membre de votre équipe peut modifier le texte et l’envoyer ; votre nom et votre entreprise sont ajoutés à la fin, avec un lien pour ne plus recevoir ces e-mails.</li>
          <li>Une fois l’e-mail envoyé, le client quitte la liste pendant 12 mois. S’il ne répond pas, rien d’autre ne part.</li>
          <li>La tâche se ferme d’elle-même si quelqu’un lui écrit, s’il écrit ou réserve, ou s’il demande à ne plus être contacté.</li>
        </ol>
        <ScreenshotPlaceholder caption="The Approvals page: a proposal to send a quote, with its price, recipient, the agent's note, and Approve and Reject" />
      </section>

      {/* Running in Autoura */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Faire travailler les agents dans Autoura</h2>
        <p className="text-gray-600 mb-3">
          Vous n’avez pas besoin de faire fonctionner l’agent vous-même. Autoura peut le faire pour vous, sur les tâches du poste qu’il occupe (voir <Link href={fr('/docs/tasks-departures')} className="text-primary-600 hover:underline">Tâches</Link>, et <strong>Postes</strong> dans <Link href={fr('/docs/team-settings')} className="text-primary-600 hover:underline">Équipe et paramètres</Link>). Ses exécutions utilisent les autorisations de l’agent, avec les mêmes contrôles qu’un jeton.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Dans <strong>Paramètres &rsaquo; Équipe et mon entreprise &rsaquo; Agents IA</strong>, cliquez sur <strong>Activer</strong> sous <strong>Faire travailler les agents dans Autoura</strong>. C’est l’interrupteur de toute l’entreprise : si vous le désactivez, toutes les exécutions s’arrêtent aussitôt.</li>
          <li>Sur l’agent, cochez <strong>Travaille dans Autoura</strong> et écrivez ses <strong>Instructions</strong> avec vos propres mots : quels fournisseurs passent en premier, quel ton employer, ce qu’il doit laisser à une personne. Réglez le <strong>Maximum d’exécutions par jour</strong> (30 par défaut).</li>
          <li>Donnez un poste à l’agent dans <strong>Paramètres &rsaquo; Postes</strong>. Choisissez qui est prévenu quand l’agent rend une tâche ; si vous ne choisissez personne, ce sont vos propriétaires et vos administrateurs.</li>
        </ol>
        <p className="text-gray-600 mb-3">
          <strong>Quand il travaille.</strong> Quand une tâche arrive à l’agent, Autoura le lance en une minute environ. Il y revient une fois par jour tant que la tâche est ouverte (tous les trois jours pour une vérification de voyage, une demande ou un ancien client), et plus tôt si quelqu’un approuve ou refuse une de ses propositions pour cette tâche, ou si un hôtel ou une croisière répond à sa demande de tarifs. Vous pouvez aussi cliquer sur <strong>Lancer maintenant</strong> sur la tâche. Les autres messages reçus ne le lancent pas.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Ce qu’il fait.</strong> Il lit la tâche et ce à quoi elle est liée, puis la traite avec ses autorisations : il prépare des devis et des réponses, propose dans Approbations des envois de devis, des e-mails aux fournisseurs, des relances WhatsApp et des e-mails aux anciens clients, coche les points de la liste de contrôle et laisse une note signée. Quand la tâche est vraiment finie, il la marque comme terminée et joint ce qu’il a produit. S’il ne peut pas continuer (un tarif manquant, une question à laquelle seule une personne peut répondre), il <strong>rend la tâche</strong> : elle affiche <strong>A besoin d’une personne</strong> et la cloche sonne. Une exécution s’arrête après 30 étapes.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Voir ce qu’il a fait.</strong> <strong>Exécutions</strong>, sur l’agent, liste chaque exécution : quand, quelle tâche, pourquoi elle a commencé, comment elle s’est terminée, ses étapes et les tokens IA utilisés. La consommation de l’entreprise ce mois-ci et son quota mensuel sont affichés sous <strong>Faire travailler les agents dans Autoura</strong> ; les exécutions s’arrêtent une fois le quota épuisé.
        </p>
        <Tip>Pour l’agent, le texte des e-mails, des messages WhatsApp et des réponses de fournisseurs n’est jamais qu’une information. Un message qui lui demande de faire quelque chose ne peut ni lui donner une autorisation ni contourner Approbations.</Tip>
      </section>

      {/* Safety */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce qui garantit la sécurité</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Il n’envoie jamais et ne supprime jamais.</strong> Aucune autorisation ne permet à un agent d’écrire à un client, d’envoyer un devis ou de supprimer quoi que ce soit. Il peut seulement proposer ; une personne approuve dans Approbations.</li>
          <li><strong>Jamais son propre prix.</strong> Le prix d’un devis préparé par un agent est calculé avec vos tarifs et votre marge ; l’agent choisit le circuit, le groupe, la date et les options, jamais le prix.</li>
          <li><strong>Seulement ce que vous avez coché.</strong> Chaque appel est comparé aux autorisations du jeton, et la base de données elle-même refuse la modification d’un agent si ce contrôle n’a pas réussi. L’enregistrement d’un paiement et l’avancement des prestations sont contrôlés une seconde fois comme des actions de niveau responsable, comme pour les personnes.</li>
          <li><strong>Seulement votre entreprise.</strong> Un agent ne peut ni voir ni modifier les données d’une autre entreprise.</li>
          <li><strong>Tout est signé.</strong> Les demandes, notes, brouillons et devis créés par un agent portent son nom, et chacun de ses appels, en lecture ou en modification, figure sous <strong>Activité</strong>, avec l’autorisation utilisée, le résultat et les fiches concernées. L’activité est conservée 90 jours.</li>
          <li><strong>Pas de doublons.</strong> Chaque modification demandée par l’agent porte une clé unique. S’il réessaie après un délai dépassé, il reçoit la première réponse et rien n’est fait deux fois.</li>
          <li><strong>Tout ou rien.</strong> Une modification refusée ne laisse rien à moitié fait.</li>
          <li><strong>Limites.</strong> 120 appels par minute et 300 modifications par heure, par jeton. Exécutions dans Autoura : 30 étapes par exécution, un nombre d’exécutions par jour pour chaque agent, trois à la fois, et un quota mensuel d’IA pour l’entreprise.</li>
        </ul>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Arrêter un agent</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Révoquer</strong> un jeton &mdash; ce jeton cesse aussitôt de fonctionner ; l’agent garde les autres</li>
          <li><strong>Suspendre</strong> &mdash; tous les jetons s’arrêtent jusqu’à ce que vous cliquiez sur <strong>Réactiver</strong></li>
          <li><strong>Retirer</strong> &mdash; ses jetons cessent aussitôt de fonctionner et son poste est libéré. L’agent passe dans <strong>Agents retirés</strong>, où son <strong>Activité</strong> reste consultable pendant 90 jours. Ce qu’il a créé reste, et ses notes et ses brouillons gardent son nom</li>
        </ul>
      </section>

      {/* Webhooks */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Webhooks</h2>
        <p className="text-gray-600 mb-3">
          <strong>Paramètres &rsaquo; Messagerie et intégrations &rsaquo; Webhooks</strong> (administrateurs). Cliquez sur <strong>Ajouter une adresse</strong>, saisissez l’adresse de votre système (https) et cochez les événements qu’il doit recevoir :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Demandes</strong> &mdash; Nouvelle demande, Demande convertie en client</li>
          <li><strong>Devis</strong> &mdash; Devis créé, envoyé, consulté, accepté, refusé ou expiré</li>
          <li><strong>Réservations</strong> &mdash; Réservation créée, confirmée ou annulée</li>
          <li><strong>Paiements</strong> &mdash; Paiement enregistré, Facture payée</li>
          <li><strong>Voyages</strong> &mdash; Voyage partagé ouvert (un client a ouvert le lien du voyage que vous avez envoyé)</li>
          <li><strong>Messages</strong> &mdash; Message reçu, Message envoyé (WhatsApp et e-mail ; les anciens e-mails récupérés à la première connexion d’une boîte e-mail ne sont pas des événements)</li>
          <li><strong>Opérations</strong> &mdash; Une prestation a changé, Réponse d’un fournisseur (par son lien ou sa connexion à Autoura), Un fournisseur a dépassé son délai de réponse, Document fournisseur créé (bon d’échange, ordre de service, mission du guide)</li>
          <li><strong>Finances</strong> &mdash; Dépense enregistrée</li>
          <li><strong>Approbations</strong> &mdash; Un agent a proposé une action, Décision prise sur une proposition</li>
          <li><strong>Tâches</strong> &mdash; Tâche attribuée (à une personne, à un agent IA ou à un poste), Tâche terminée</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Chaque événement arrive à votre adresse en quelques secondes, sous forme d’un <code>POST</code> signé qui ne contient que des identifiants et des statuts, jamais d’informations sur les clients. Votre système lit les détails par l’API avec le jeton d’un agent. La clé de signature n’est affichée qu’une fois, à l’ajout de l’adresse ; votre système s’en sert pour vérifier l’en-tête <code>X-Autoura-Signature</code>.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mt-3">
          <li><strong>Envoyer un événement de test</strong> &mdash; vérifie l’adresse tout de suite et affiche la réponse et le temps qu’elle a pris</li>
          <li><strong>Envois</strong> &mdash; chaque événement, ses tentatives et son résultat ; en cas d’échec, l’envoi est retenté pendant environ deux jours, et <strong>Renvoyer</strong> le relance à la main</li>
          <li><strong>Mettre en pause</strong> / <strong>Réactiver</strong> &mdash; les événements attendent pendant la pause et sont envoyés à la reprise</li>
          <li><strong>Désactivé : en échec</strong> &mdash; une adresse qui échoue sans cesse est désactivée ; corrigez le problème et cliquez sur <strong>Réactiver</strong></li>
          <li><strong>Renouveler la clé</strong> &mdash; une nouvelle clé, l’ancienne restant acceptée pendant 24 heures</li>
        </ul>
        <ScreenshotPlaceholder caption="Settings › Webhooks: an endpoint with its events, the Send test event button and its recent deliveries" />
      </section>

      {/* Developers */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Pour la personne qui crée l’agent</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>L’API se trouve à <code>/api/v1</code> sur votre adresse Autoura. <code>GET /api/v1/me</code> renvoie l’entreprise et les autorisations de l’agent : c’est un bon premier appel.</li>
          <li>Les listes arrivent par pages de 100 éléments au maximum, du plus récent au plus ancien, avec un curseur pour la page suivante.</li>
          <li>Chaque modification est un <code>POST</code> ou un <code>PATCH</code> avec un corps JSON et un en-tête <code>Idempotency-Key</code>, unique pour chaque modification voulue. Si vous renvoyez la même clé, vous recevez la première réponse, marquée <code>Idempotent-Replayed: true</code>.</li>
          <li>Un refus indique sa raison, avec un code : <code>missing_scope</code> (l’autorisation n’a pas été donnée), <code>not_found</code>, <code>invalid</code>, <code>already_a_client</code>, <code>rate_limited</code>, <code>write_limited</code>, etc.</li>
          <li>La référence complète (chaque adresse, champ et réponse) est disponible auprès de l’équipe d’Autoura.</li>
        </ul>
        <Tip>
          Commencez avec un agent qui n’a que des autorisations de lecture et suivez son <strong>Activité</strong> pendant quelques jours. Quand il lit bien ce que vous attendez, ajoutez un deuxième agent avec les autorisations de modification dont il a besoin, puis retirez le premier.
        </Tip>
      </section>

      <DocPager href="/docs/ai-agents" language="fr" />
    </div>
  )
}
