// French copy of app/(public)/docs/activity-summary/page.tsx. English as of: 24ef27bbe679
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { DocScreenshot, Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/activity-summary', 'fr')

export default function ActivitySummaryDocs() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Activité de l’équipe</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-6">Activité de l’équipe</h1>
      <p className="text-gray-600 mb-8">
        Activité de l’équipe donne aux administrateurs et aux responsables une image honnête de l’utilisation d’Autoura par chaque membre de l’équipe :
        sa dernière connexion, son temps de travail actif approximatif et ce qu’il a réellement produit, c’est-à-dire des tâches,
        des itinéraires, des messages, des devis et des factures. La fonction est <strong>désactivée par défaut</strong> et <strong>transparente par principe</strong>{' '}
        (chaque membre voit exactement les mêmes chiffres que son responsable), et elle mesure <strong>le travail produit plutôt que la présence</strong>.
      </p>

      {/* Enabling */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">L’activer</h2>
        <p className="text-gray-600 mb-4">
          Un administrateur active la fonction dans les paramètres <strong>Entreprise</strong> (la carte <strong>Activité de l’équipe</strong>) :
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Activez l’interrupteur &mdash; une confirmation apparaît</li>
          <li>Cochez <strong>« Mon équipe a été informée que les résumés d’activité seront visibles »</strong> &mdash; l’activation est bloquée tant que vous n’avez pas confirmé</li>
          <li>Cliquez sur <strong>Activer</strong> &mdash; chaque membre actif de l’équipe reçoit dans l’application un message indiquant que les résumés d’activité sont activés</li>
        </ol>
        <p className="text-gray-600 mb-3">
          La désactivation prend effet immédiatement : tant que la fonction est désactivée, rien ne s’affiche et ni la présence ni le temps de travail actif ne sont enregistrés. La dernière connexion provient toujours des journaux de connexion, et seuls les administrateurs et les responsables voient celle des autres.
        </p>
        <DocScreenshot src="/docs/activity-summary/team-activity-settings.webp" alt="Paramètres de l’entreprise avec la carte Activité de l’équipe activée" />
      </section>

      {/* What it shows */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce que vous voyez</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Dernière connexion</strong> &mdash; tirée des journaux de connexion ; exacte dès le premier jour</li>
          <li><strong>Dernière activité</strong> &mdash; mise à jour toutes les 5 minutes tant qu’un onglet Autoura est ouvert, et enregistrée seulement quand les résumés sont activés</li>
          <li><strong>Temps de travail actif</strong> &mdash; une estimation par tranches de 5 minutes, comptée seulement quand l’onglet est visible <em>et</em> que la personne l’a utilisé dans les 5 dernières minutes ; un onglet resté ouvert en arrière-plan ne compte pas, et plusieurs onglets ne comptent qu’une fois</li>
          <li><strong>Travail produit</strong> sur la période choisie (Aujourd’hui / 7 jours / 30 jours, en jours entiers à l’heure UTC) : tâches terminées (les tâches confiées à la personne et terminées pendant la période), itinéraires travaillés, messages envoyés (WhatsApp et e-mail), devis créés, factures émises et brouillons Copilot relus ou envoyés</li>
        </ul>
        <Tip>
          Les réponses automatiques ne comptent jamais : les messages envoyés par la réponse automatique aux excursions d’une journée en groupe ou par un agent IA ne sont attribués
          à personne. Les messages, les devis et les factures sont comptés depuis août 2026 ; les éléments plus anciens ne sont pas attribués à un utilisateur.
        </Tip>
      </section>

      {/* Where to find it */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Où la trouver</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Annuaire du personnel</strong> (le lien <strong>Équipe</strong>, ou Paramètres &rsaquo; Annuaire du personnel) &mdash; les membres qui ont un accès à l’application ont un bouton <strong>Activité</strong> (administrateurs et responsables) qui ouvre le résumé</li>
          <li><strong>Votre profil</strong> &mdash; menu du compte (vos initiales, en haut à droite) &rarr; <strong>Profil</strong> : chaque membre voit sa propre carte <strong>Votre activité</strong>, avec les mêmes chiffres que son responsable</li>
        </ul>
        <DocScreenshot src="/docs/activity-summary/activity-modal.webp" alt="Résumé d’activité d’un membre de l’équipe : dernière connexion et dernière activité, barres du temps de travail actif et chiffres du travail produit" />
        <DocScreenshot src="/docs/activity-summary/your-activity.webp" alt="La carte Votre activité sur la page du profil" />
      </section>

      {/* Honest limits */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce que la fonction ne fait pas</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Elle ne voit que le travail fait <strong>dans Autoura</strong> &mdash; les appels, les réunions, les visites chez les fournisseurs et les messages envoyés depuis des appareils personnels lui échappent</li>
          <li>Pas de captures d’écran, pas d’enregistrement des frappes au clavier, pas d’accès à la webcam, pas de suivi en dehors de l’onglet de l’application : jamais</li>
          <li>Ce n’est pas une note de productivité &mdash; peu de temps dans l’application ne prouve pas que quelqu’un ne travaille pas</li>
        </ul>
        <Tip>
          Lisez ces chiffres comme des éléments de contexte, pas comme des verdicts. « Qu’a produit cette personne cette semaine ? » est une question juste ;
          « Pourquoi son temps de travail actif était-il faible mardi ? » ne l’est généralement pas : une grande partie du vrai travail d’un tour-opérateur
          se fait hors de l’application.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/activity-summary" language="fr" />
    </div>
  )
}
