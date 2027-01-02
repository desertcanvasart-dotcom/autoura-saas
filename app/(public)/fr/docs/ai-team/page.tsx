// French copy of app/(public)/docs/ai-team/page.tsx. English as of: bd50ea060410
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/ai-team', 'fr')

export default function AiTeamDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Équipe IA</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Équipe IA : postes, missions et approbations</h1>
      <p className="text-gray-600 mb-4">
        Votre entreprise est faite de missions : quelqu’un demande des tarifs aux hôtels, quelqu’un réclame ce qui manque encore à un voyage, quelqu’un relance les clients silencieux. Dans Autoura, chaque mission est un <strong>poste</strong>. Une personne peut l’occuper, ou un agent IA. Quand c’est un agent, il fait le travail et une personne approuve tout ce qui sort de l’entreprise.
      </p>
      <p className="text-gray-600 mb-4">
        Cette page explique l’idée en mots simples. Pour les jetons, les autorisations, l’API et les webhooks, voir <Link href={fr('/docs/ai-agents')} className="text-primary-600 hover:underline">Agents IA et webhooks</Link>.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Mon entreprise</h2>
        <p className="text-gray-600 mb-3">
          Les postes, les approbations et les agents IA font partie de <strong>Mon entreprise</strong>. C’est l’équipe Autoura qui l’active pour votre entreprise ; écrivez-nous si la page Postes indique que ce n’est pas encore fait.
        </p>
        <p className="text-gray-600">
          Une fois l’option activée, le groupe <strong>Équipe et mon entreprise</strong> des Paramètres contient <strong>Approbations</strong> (tout le monde, sauf les comptes en lecture seule), <strong>Services internes</strong> (administrateurs et responsables), ainsi que <strong>Postes</strong> et <strong>Agents IA</strong> (administrateurs).
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les postes</h2>
        <p className="text-gray-600 mb-3">
          Un poste est une mission qui porte un nom, dans un service interne : par exemple « Bureau des réservations ». Ouvrez <strong>Paramètres &rsaquo; Équipe et mon entreprise &rsaquo; Postes</strong> et cliquez sur <strong>Ajouter un poste</strong> sous un service interne. Chaque poste est occupé par :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>une personne de votre équipe,</li>
          <li>un agent IA, ou</li>
          <li>personne (<strong>Vacant</strong>).</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Quand vous confiez un poste à quelqu’un d’autre, Autoura propose de transférer aussi ses tâches ouvertes : <strong>Changer et transférer les tâches</strong> ou <strong>Changer sans transférer les tâches</strong>. La personne qui prend un poste est avertie une seule fois de ses tâches.
        </p>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Les postes qui reçoivent les tâches générées</h3>
        <p className="text-gray-600 mb-3">
          Quand un voyage est réservé, Autoura crée ses tâches et envoie chacune au service interne qui s’occupe de ce type de prestation (voir <Link href={fr('/docs/tasks-departures')} className="text-primary-600 hover:underline">Tâches, départs et capacité</Link>). Cochez <strong>Reçoit les tâches générées du service « &hellip; »</strong> sur un poste d’un service interne, et le titulaire de ce poste reçoit les tâches du service. Personne n’a à choisir quelqu’un à chaque fois. Un seul poste par service interne peut avoir cette option.
        </p>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Les missions pour toute l’entreprise</h3>
        <p className="text-gray-600">
          Trois missions ont chacune un seul poste pour toute l’entreprise. Cochez la case sur le poste qui s’en charge : <strong>Suit les vérifications des voyages</strong>, <strong>Relance les demandes</strong> et <strong>Écrit aux anciens clients</strong>. Cocher la case sur un poste la décoche sur tout autre.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les missions qu’un agent peut accomplir</h2>
        <p className="text-gray-600 mb-3">
          Une personne peut aussi occuper chacun de ces postes. Elle reçoit les mêmes tâches et fait le travail elle-même.
        </p>

        <h3 className="text-lg font-semibold text-gray-900 mb-2">Demande des tarifs aux fournisseurs</h3>
        <p className="text-gray-600 mb-4">
          Confiez à un agent le poste qui reçoit vos tâches <strong>Hébergement</strong>. Pour chaque voyage, il rédige une demande de tarifs pour chaque hôtel et chaque croisière sur le Nil, et peut ajouter quelques alternatives dans la même ville et la même catégorie. Le poste qui reçoit les tâches <strong>Transport</strong> ou <strong>Guides</strong> fonctionne de la même façon, avec un e-mail par transporteur ou par guide. Quand un fournisseur répond, l’agent lit la réponse et écrit un court résumé sur la tâche. Il n’accepte jamais un prix et n’enregistre jamais un tarif : c’est à vous de le faire. Voir <Link href={fr('/docs/supplier-rates')} className="text-primary-600 hover:underline">Demander des tarifs aux fournisseurs</Link>.
        </p>

        <h3 className="text-lg font-semibold text-gray-900 mb-2">Suit les vérifications des voyages</h3>
        <p className="text-gray-600 mb-4">
          Chaque matin, chaque voyage confirmé auquel il manque quelque chose donne lieu à une tâche : un fournisseur qui n’a pas confirmé, les noms des voyageurs, un vol, un solde. L’agent propose les demandes et les rappels aux fournisseurs, et prépare un message au client pour ce que celui-ci doit envoyer. Il vérifie de nouveau tous les trois jours, et la tâche se ferme d’elle-même quand tout est réglé. Voir <Link href={fr('/docs/trip-check')} className="text-primary-600 hover:underline">Vérification du voyage</Link>.
        </p>

        <h3 className="text-lg font-semibold text-gray-900 mb-2">Relance les demandes</h3>
        <p className="text-gray-600 mb-4">
          Un client qui attend votre réponse depuis 8 heures ouvrées donne lieu à une tâche. De même pour un client qui ne répond plus depuis 3 jours après votre message : une première relance, une deuxième 7 jours plus tard, jamais de troisième. L’agent prépare le message à partir de la demande du client. Si celle-ci porte sur l’une de vos excursions d’une journée et que le jour et le nombre d’adultes sont connus, il peut aussi créer un brouillon de devis avec vos propres tarifs. Voir <Link href={fr('/docs/ai-agents')} className="text-primary-600 hover:underline">Agents IA et webhooks</Link>.
        </p>

        <h3 className="text-lg font-semibold text-gray-900 mb-2">Écrit aux anciens clients</h3>
        <p className="text-gray-600">
          Chaque ancien client à qui il est temps d’écrire donne lieu à une tâche, 5 nouvelles par jour au maximum. L’agent rédige un e-mail court et personnel, dans la langue du client : il rappelle son voyage et propose un ou deux de vos circuits qu’il n’a pas encore faits. Une fois l’e-mail envoyé, le client n’est plus sollicité pendant 12 mois. Voir <Link href={fr('/docs/clients')} className="text-primary-600 hover:underline">Clients</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Approbations</h2>
        <p className="text-gray-600 mb-3">
          Tout ce qu’un agent veut envoyer attend dans la page <strong>Approbations</strong> (<strong>Paramètres &rsaquo; Équipe et mon entreprise &rsaquo; Approbations</strong>). Le lien <strong>Paramètres</strong> du menu latéral indique combien d’envois sont en attente, et la cloche avertit votre équipe quand il en arrive un. Ce qui attend ici :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>un devis à envoyer à un client ou à un partenaire</li>
          <li>une demande ou un rappel à un fournisseur pour une prestation réservée, ou un message pour lui dire qu’une prestation a changé ou n’est plus nécessaire</li>
          <li>les demandes de tarifs aux hôtels, croisières, transporteurs et guides, leurs rappels et les réponses à leurs questions</li>
          <li>une relance WhatsApp à un client qui ne répond plus</li>
          <li>un e-mail à un ancien client</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Chaque proposition montre ce qui partirait, à qui, et la note de l’agent. Un e-mail s’ouvre avec <strong>Voir l’e-mail et envoyer</strong> : vous le voyez exactement tel qu’il arrivera, et rien ne part tant que vous n’avez pas cliqué sur Envoyer. Si l’agent a écrit le texte lui-même, vous pouvez d’abord le modifier. Vous pouvez aussi <strong>Refuser</strong>, avec une note que l’agent peut lire.
        </p>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Qui peut approuver quoi</h3>
        <p className="text-gray-600 mb-3">Vous ne pouvez approuver que ce que vous pourriez faire vous-même :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Toute l’équipe</strong> (sauf les comptes en lecture seule) &mdash; un devis client, une demande de tarifs, son rappel ou une réponse, une relance WhatsApp, un e-mail à un ancien client</li>
          <li><strong>Responsables et administrateurs</strong> &mdash; un devis partenaire, et tout envoi à un fournisseur à propos d’une prestation réservée</li>
        </ul>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Échec, Expiré et Historique</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Échec</strong> &mdash; le devis ou la prestation a changé depuis la proposition de l’agent : un nouveau prix, une autre adresse, un fournisseur qui a déjà répondu. Rien n’est envoyé. L’agent peut refaire la proposition</li>
          <li><strong>Expiré</strong> &mdash; personne n’a décidé dans les 7 jours</li>
          <li><strong>Historique</strong> &mdash; chaque décision, par qui et quand</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quand un agent travaille</h2>
        <p className="text-gray-600 mb-3">
          Un administrateur active <strong>Faire travailler les agents dans Autoura</strong> pour l’entreprise, et <strong>Travaille dans Autoura</strong> sur l’agent, dans <strong>Paramètres &rsaquo; Équipe et mon entreprise &rsaquo; Agents IA</strong>. C’est aussi là que vous écrivez les instructions de l’agent, avec vos propres mots.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Une nouvelle tâche à son poste le met au travail en une minute environ.</li>
          <li>Il y revient une fois par jour tant que la tâche est ouverte (tous les trois jours pour une vérification de voyage, une demande ou un ancien client).</li>
          <li>Il reprend plus tôt quand vous approuvez ou refusez une de ses propositions, ou quand un hôtel ou une croisière répond à sa demande de tarifs.</li>
          <li><strong>Lancer maintenant</strong>, sur la tâche, le met au travail immédiatement.</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Quand il ne peut pas continuer (un tarif manquant, une question à laquelle seule une personne peut répondre), il rend la tâche. Elle affiche <strong>A besoin d’une personne</strong> et la cloche le signale. Sur le poste, choisissez qui doit être prévenu ; si personne n’est choisi, ce sont vos propriétaires et administrateurs.
        </p>
        <Tip>
          Rien ne parvient à un fournisseur ou à un client sans l’approbation d’une personne. Un agent ne peut que proposer et préparer. Ses e-mails attendent dans Approbations, et ses réponses attendent dans <Link href={fr('/docs/copilot')} className="text-primary-600 hover:underline">Copilot</Link> que quelqu’un les envoie.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Voir les résultats</h2>
        <p className="text-gray-600 mb-3">Dans <strong>Rapports &rsaquo; Statistiques</strong> :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Quand les clients ne répondent plus</strong> &mdash; parmi les clients restés 3 jours sans répondre, combien ont répondu ou réservé quand vous leur avez écrit de nouveau, et combien quand personne ne l’a fait. Vous y voyez aussi combien de ces relances un agent IA a préparées, et leurs résultats</li>
          <li><strong>Anciens clients recontactés</strong> &mdash; parmi les anciens clients à qui vous avez écrit au sujet d’un nouveau voyage, combien ont répondu dans les 30 jours, demandé un voyage ou réservé, et les mêmes chiffres pour les e-mails écrits par un agent IA</li>
        </ul>
        <p className="text-gray-600">
          Les <strong>Exécutions</strong> et l’<strong>Activité</strong> de chaque agent, dans <strong>Paramètres &rsaquo; Équipe et mon entreprise &rsaquo; Agents IA</strong>, montrent ce qu’il a fait et quand. Voir <Link href={fr('/docs/analytics-reports')} className="text-primary-600 hover:underline">Rapports</Link>.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/ai-team" language="fr" />
    </div>
  )
}
