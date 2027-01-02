// French copy of app/(public)/docs/chat-to-booking/page.tsx. English as of: 4ea3be6fc553
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/chat-to-booking', 'fr')

export default function ChatToBookingPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">De la conversation à la réservation</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">De la conversation à la réservation</h1>
      <p className="text-gray-600 mb-8">
        Un client vous écrit, et la conversation devient une demande, un devis puis une réservation, sans que personne ait à recopier quoi que ce soit d’un endroit à l’autre. Ce guide suit un client du début à la fin. C’est toujours une personne de votre équipe qui vérifie les informations, envoie le devis et décide quoi répondre.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les étapes</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Le client écrit</strong> &mdash; sur WhatsApp, par e-mail, dans le chat de votre site web ou avec son formulaire. Tout arrive dans la <strong>Boîte de réception</strong>, et la même personne reste un seul <Link href={fr('/docs/clients')} className="text-primary-600 hover:underline">client</Link>, quel que soit le canal</li>
          <li><strong>Son message devient une demande</strong> &mdash; une carte dans le <Link href={fr('/docs/sales-board')} className="text-primary-600 hover:underline">Suivi des ventes</Link>. La boîte de réception l’affiche au-dessus des messages : son étape, son devis, sa réservation et qui s’en occupe</li>
          <li><strong>Les informations du voyage se remplissent</strong> &mdash; si cette fonction est activée, Autoura lit la conversation et propose les dates, les voyageurs et les villes. Vous les confirmez</li>
          <li><strong>Vous établissez le devis</strong> &mdash; <strong>Établir un devis</strong> ouvre « Créer un devis » avec les informations que vous avez confirmées</li>
          <li><strong>Le client accepte</strong> &mdash; sur la page du devis, ou dans un message quand vous cliquez sur <strong>Le client a dit oui</strong>. La réservation est créée</li>
          <li><strong>Personne n’est oublié</strong> &mdash; quand un client attend trop longtemps ou ne répond plus, quelqu’un de votre équipe reçoit une tâche</li>
        </ol>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Le chat de votre site web</h2>
        <p className="text-gray-600 mb-3">
          Si votre site web a le concierge IA, ses conversations arrivent dans la boîte de réception dès que le visiteur laisse une adresse e-mail ou un numéro de téléphone, avec tout ce qui a été dit avant. Un visiteur qui ne laisse ni l’un ni l’autre reste avec l’IA et n’arrive pas dans Autoura. L’équipe Autoura active le concierge pour vous et le relie à votre site web.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Les retrouver</strong> &mdash; dans l’onglet <strong>Toutes</strong> de la boîte de réception. <strong>Chat du site web uniquement</strong>, dans la liste des canaux, n’affiche que ces conversations. La cloche sonne une fois à l’arrivée de la conversation, et de nouveau si le visiteur demande à parler à une personne</li>
          <li><strong>Répondre</strong> &mdash; choisissez <strong>Chat du site web</strong> au-dessus du champ du message. Une ligne y indique si le visiteur est sur le site en ce moment et où ira votre réponse. Ce chat ne permet pas d’envoyer des fichiers</li>
          <li><strong>L’IA s’arrête quand vous répondez</strong> &mdash; à partir de là, elle ne répond plus dans cette conversation, et la cloche sonne à chaque nouveau message. Elle reste silencieuse jusqu’à ce que quelqu’un clique sur <strong>Rendre la main à l’IA</strong>. <strong>Arrêter l’IA</strong> la rend silencieuse avant même que vous ayez écrit</li>
          <li><strong>Si le visiteur est parti</strong> &mdash; votre réponse est envoyée à son adresse e-mail. Si ce n’est pas possible, elle part par WhatsApp, à condition qu’il ait donné un numéro avec l’indicatif du pays et que les règles de WhatsApp le permettent. Elle l’attend aussi dans le chat s’il revient. Autoura vous dit par où elle est partie, ou pourquoi elle n’a pas pu être envoyée</li>
          <li><strong>Si le visiteur supprime la conversation</strong> &mdash; ce qu’il a écrit est effacé dans Autoura aussi</li>
        </ul>
        <Tip>
          Un visiteur qui regarde un autre onglet de son navigateur est considéré comme parti : il peut donc recevoir votre réponse à la fois dans le chat et par e-mail.
        </Tip>
        <p className="text-gray-600 mt-3">
          Ces personnes sont dans la boîte de réception et dans le Suivi des ventes, sous <strong>Concierge IA</strong>. Elles n’apparaissent dans <Link href={fr('/docs/concierge-leads')} className="text-primary-600 hover:underline">Demandes</Link> que si le concierge envoie aussi un résumé complet du projet de voyage.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les informations du voyage, lues dans la conversation</h2>
        <p className="text-gray-600 mb-3">
          L’équipe Autoura active cette fonction pour votre entreprise. Quand une conversation est calme depuis environ une minute, Autoura la lit et propose les informations du voyage, chacune accompagnée des mots exacts du client. Elles se trouvent au-dessus des messages dans la boîte de réception, et sur la demande dans le Suivi des ventes.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Ce qui est recherché</strong> &mdash; premier et dernier jour, nombre de jours, adultes, enfants et leur âge, villes, centres d’intérêt, budget, langue et nationalité</li>
          <li><strong>Vous décidez</strong> &mdash; <strong>Confirmer</strong>, <strong>Corriger</strong> ou <strong>Incorrect</strong> pour chacune, ou <strong>Confirmer les N</strong> pour toutes à la fois. Rien n’est utilisé avant votre confirmation</li>
          <li><strong>Quand le client change d’avis</strong> &mdash; une information que vous avez confirmée ne change jamais toute seule. La nouvelle s’affiche à côté, avec <strong>Dit maintenant</strong>, pour que vous la confirmiez</li>
          <li><strong>Relire</strong> relance la lecture de la conversation. Vous pouvez aussi saisir une information vous-même</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Les conversations qui ne sont pas des demandes de voyage, comme l’offre d’un fournisseur, ne reçoivent aucune proposition. Si un deuxième voyage, différent, est évoqué dans la même demande ouverte, il peut se mélanger au premier : vérifiez donc les informations avant d’établir le devis.
        </p>
        <p className="text-gray-600 mb-0">
          Une fois la nationalité confirmée, « Créer un devis » applique le tarif UE ou hors UE pour les hôtels et les croisières sur le Nil. Si elle n’est pas connue, il applique le plus élevé des deux et le signale dans le devis.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Devis et réservation</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Établir un devis</strong> &mdash; au-dessus des messages, tant que la demande n’a pas de devis. Relisez les jours et les prix avant d’enregistrer</li>
          <li><strong>Le devis rejoint la conversation</strong> &mdash; quand le client a écrit par e-mail dans les 60 derniers jours et que votre messagerie est connectée, l’e-mail du devis part en réponse dans le même fil</li>
          <li><strong>Accepté sur la page du devis</strong> &mdash; la réservation se crée toute seule. Si quelque chose l’empêche, vous recevez une alerte avec la raison</li>
          <li><strong>Accepté dans un message</strong> &mdash; cliquez sur <strong>Le client a dit oui</strong>. Si plusieurs devis sont ouverts, vous choisissez lequel. Seule une personne peut le faire, jamais l’IA</li>
          <li><strong>Un contrôle des prix dans les brouillons de l’IA</strong> &mdash; quand un brouillon cite un montant qui ne figure pas dans vos tarifs, une note jaune vous prévient avant l’envoi</li>
        </ul>
        <p className="text-gray-600 mb-0">
          Pour en savoir plus : <Link href={fr('/docs/quote-trip-page')} className="text-primary-600 hover:underline">Page du devis et du voyage</Link> et <Link href={fr('/docs/bookings')} className="text-primary-600 hover:underline">Réservations</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quand une demande reste silencieuse</h2>
        <p className="text-gray-600 mb-3">
          Ces rappels fonctionnent sans aucun réglage :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Le client vous attend</strong> &mdash; un client qui attend votre réponse depuis 8 heures ouvrées devient une tâche</li>
          <li><strong>Le client ne répond plus</strong> &mdash; un client qui n’a pas répondu 3 jours après votre message devient une tâche de relance, suivie d’une deuxième 7 jours plus tard. Il n’y en a jamais de troisième</li>
          <li><strong>WhatsApp va bientôt se fermer</strong> &mdash; WhatsApp vous laisse écrire librement pendant 24 heures après le dernier message du client. S’il attend toujours quand il reste 4 heures, une personne est prévenue. Si votre bureau doit être fermé à ce moment-là, l’avertissement arrive une heure avant la fermeture</li>
        </ul>
        <p className="text-gray-600 mb-3">
          La tâche va à la personne chargée de la demande. Si personne n’en est chargé, elle est ouverte à tous et le propriétaire est prévenu. Elle se ferme toute seule quand quelqu’un écrit, ou quand la demande est réservée ou fermée. Une entreprise en reçoit au maximum 10 nouvelles par jour. Rien n’est envoyé automatiquement au client.
        </p>
        <p className="text-gray-600 mb-0">
          Si un <strong>poste</strong> de l’<Link href={fr('/docs/ai-team')} className="text-primary-600 hover:underline">Équipe IA</Link> relance les demandes, les tâches lui sont confiées, et un agent IA peut préparer les messages que vous approuverez.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Une personne, une conversation</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Les messages restent avec le bon voyage</strong> &mdash; voir <Link href={fr('/docs/sales-board')} className="text-primary-600 hover:underline">À quelle demande appartient un message</Link>, et comment déplacer une conversation</li>
          <li><strong>Deux fiches pour une même personne</strong> &mdash; les propriétaires et les administrateurs les fusionnent dans <Link href={fr('/docs/clients')} className="text-primary-600 hover:underline">Clients &rarr; Doublons</Link></li>
          <li><strong>Les fournisseurs ne sont pas des clients</strong> &mdash; quand un fournisseur dont le numéro est enregistré vous écrit, la conversation s’ouvre à son nom, hors de vos clients et du Suivi des ventes</li>
          <li><strong>STOP est respecté</strong> &mdash; une personne qui écrit STOP sur WhatsApp n’y reçoit plus rien jusqu’à ce qu’elle écrive de nouveau. Voir <Link href={fr('/docs/communication')} className="text-primary-600 hover:underline">Quand vous pouvez écrire</Link></li>
        </ul>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/chat-to-booking" language="fr" />
    </div>
  )
}
