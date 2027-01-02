// French copy of app/(public)/docs/trip-plans/page.tsx. English as of: 22a10e129b4a
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/trip-plans', 'fr')

export default function TripPlansDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Programmes de voyage</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Programmes de voyage</h1>
      <p className="text-gray-600 mb-4">
        Beaucoup de voyageurs changent la première proposition, ou ne savent pas encore ce qu’ils veulent. Un <strong>programme de voyage</strong> décrit seulement le voyage : les jours, les villes, où ils dorment, ce qu’ils voient, les repas, leurs moyens de transport et la catégorie d’hôtel. Il n’a ni fournisseurs ni prix : il est donc rapide à écrire et à modifier. Vous vous mettez d’abord d’accord sur les jours avec le client, puis vous chiffrez le voyage une seule fois. Ouvrez vos programmes avec <strong>Programmes de voyage</strong> dans le menu latéral (Ventes).
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Commencer un programme</h2>
        <p className="text-gray-600 mb-3">Il y a quatre façons de commencer. Aucune ne recherche de tarifs ni de prix.</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Depuis une conversation WhatsApp ou un e-mail</strong> &mdash; dans WhatsApp, ouvrez le menu <strong>&#8942;</strong> et choisissez <strong>Le programme d’abord</strong> ; dans un e-mail, cliquez sur l’icône violette en forme d’étincelles, puis sur <strong>Le programme d’abord</strong>. L’IA lit les jours, et le programme s’ouvre avec le client, la date d’arrivée, les voyageurs et la demande à côté</li>
          <li><strong>Depuis Créer un devis</strong> &mdash; cliquez sur <strong>Le programme d’abord</strong>, à côté de <strong>Lire et créer le devis</strong>, pour un texte collé comme pour une photo, un PDF ou un fichier Word importé. Le client choisi dans Créer un devis est repris</li>
          <li><strong>À partir d’une conversation que vous collez</strong> &mdash; dans <strong>Programmes de voyage</strong>, cliquez sur <strong>Nouveau programme</strong>, puis sur <strong>À partir d’une conversation</strong>. Collez les messages, l’e-mail ou les notes, ajoutez une photo, un PDF ou un fichier Word, ou faites les deux. Choisissez le client si vous le souhaitez, et cliquez sur <strong>Rédiger le programme</strong></li>
          <li><strong>Vide</strong> &mdash; <strong>Nouveau programme</strong>, puis <strong>Commencer un programme vide</strong>, pour l’écrire vous-même</li>
        </ul>
        <p className="text-gray-600">
          Si l’IA ne parvient pas à lire les jours, le programme s’ouvre vide, avec la demande à côté.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">L’éditeur du programme</h2>
        <p className="text-gray-600 mb-3">En haut se trouvent le <strong>Client</strong>, la <strong>Date d’arrivée</strong>, les <strong>Adultes</strong> et les <strong>Enfants</strong> avec leur âge. La <strong>Catégorie d’hôtel</strong> est l’une de vos catégories, ou <strong>Sans hôtels</strong>. Chaque jour contient ensuite :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>un titre et une ville</li>
          <li>où ils dorment (<strong>Nuit à</strong>)</li>
          <li>ce qu’ils voient, et comment ils se déplacent</li>
          <li>le texte de la journée, et les repas</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Déplacez les jours vers le haut ou le bas, retirez-les, utilisez <strong>Ajouter un jour</strong>, ou <strong>Ajouter depuis les journées types</strong> pour reprendre un jour déjà écrit. Le client ne voit jamais les <strong>Notes pour l’équipe</strong>. <strong>Le programme en texte</strong> donne les jours prêts à coller dans WhatsApp.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Enregistrer pour réutiliser</strong> garde une copie sans client ni dates dans <strong>Programmes de voyage &rsaquo; Programmes enregistrés</strong>. <strong>Créer un programme à partir de celui-ci</strong> la copie pour un nouveau client, et la liste indique combien de fois chacun a servi. Un nouveau programme propose ceux que vous avez enregistrés avec les mêmes villes et à peu près la même durée.
        </p>
        <p className="text-gray-600">
          <strong>Archiver</strong> met de côté un programme que le client n’a pas retenu. <strong>Supprimer</strong> l’efface définitivement ; un voyage déjà chiffré à partir de ce programme est conservé.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Jusqu’à 3 options</h2>
        <p className="text-gray-600 mb-3">
          <strong>Ajouter une option</strong> donne au programme une autre façon de faire le voyage, par exemple « Croisière sur le Nil » et « Hôtels et train ». Un programme peut avoir jusqu’à 3 options. Chaque nouvelle option est au départ une copie de celle qui est à l’écran : donnez-lui un nom, puis modifiez ses jours.
        </p>
        <p className="text-gray-600">
          Le client voit toutes les options et en choisit une. L’option choisie est signalée dans l’éditeur. Une seule option est chiffrée.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Envoyer le programme</h2>
        <p className="text-gray-600 mb-3">
          Cliquez sur <strong>Envoyer le programme</strong>. Envoyez-le par <strong>WhatsApp</strong> ou par <strong>E-mail</strong>, depuis le numéro ou l’expéditeur de votre entreprise, en <strong>Page web</strong>, en <strong>PDF</strong> ou avec <strong>Les deux</strong>. La page et le PDF sont à l’image de votre entreprise, et aucun prix n’y figure.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Vous pouvez écrire <strong>Un mot au-dessus du message</strong></li>
          <li><strong>Voir le PDF</strong> montre le PDF avant l’envoi, et <strong>Aperçu</strong> montre l’e-mail</li>
          <li><strong>Copier le lien</strong> crée seulement la page web et copie son lien, à coller où vous voulez. Rien n’est envoyé</li>
          <li>Si vous n’envoyez que le PDF, le client vous répond dans la conversation</li>
        </ul>
        <p className="text-gray-600">
          <strong>Envoyé au client</strong>, dans le programme, présente tous les envois : par quel moyen, à qui, s’il a été ouvert, et la réponse avec le mot du client. Chaque envoi garde le programme tel qu’il a été envoyé : vos modifications ultérieures ne changent donc jamais ce que le client a vu. Un nouvel envoi ferme le lien précédent.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce que voit le client</h2>
        <p className="text-gray-600 mb-3">
          La page web est à l’image de votre entreprise. Elle montre la durée, les dates, les lieux, les voyageurs et la catégorie d’hôtel, puis chaque jour avec ses visites, ses trajets, ses repas et l’endroit où ils dorment. S’il y a plusieurs options, elle les présente l’une après l’autre. Elle précise qu’il n’y a pas encore de prix.
        </p>
        <p className="text-gray-600 mb-3">Le client répond sur la page :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Cela nous convient</strong> &mdash; s’il y a plusieurs options, il indique laquelle</li>
          <li><strong>J’aimerais des changements</strong> &mdash; il écrit ce qu’il faut changer, avec ses propres mots</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Il peut aussi utiliser <strong>Télécharger le PDF</strong> ou <strong>Nous contacter</strong>. Votre équipe est prévenue par la cloche, et le programme affiche <strong>Accepté</strong> ou <strong>Changements demandés</strong>.
        </p>
        <p className="text-gray-600">
          Si vous ouvrez le lien en étant connecté, vous voyez un aperçu : votre visite n’est pas comptée et les boutons ne font rien.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Dans le suivi des ventes</h2>
        <p className="text-gray-600">
          Dans le <Link href={fr('/docs/sales-board')} className="text-primary-600 hover:underline">Suivi des ventes</Link>, une demande dont le programme a été envoyé se trouve dans <strong>Programme envoyé</strong>, entre En conversation et Devis envoyé, jusqu’à l’envoi d’un devis. La carte indique <strong>A accepté le programme</strong> ou <strong>Souhaite des changements au programme</strong>, et la demande a un lien vers le programme.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Chiffrer le programme</h2>
        <p className="text-gray-600 mb-3">
          <strong>Chiffrer ce programme</strong> enregistre le programme et ouvre <Link href={fr('/docs/itinerary-creation')} className="text-primary-600 hover:underline">Créer un devis</Link> avec tous les jours remplis et associés à vos journées types, pour le client, la date et les voyageurs du programme. La catégorie d’hôtel devient la catégorie du voyage ; <strong>Sans hôtels</strong> ne chiffre que les visites.
        </p>
        <p className="text-gray-600 mb-3">
          C’est l’option à l’écran qui est chiffrée. Si le client en a choisi une autre, vous êtes d’abord averti. L’option que vous chiffrez devient l’option choisie.
        </p>
        <p className="text-gray-600">
          Quand vous enregistrez le voyage, le programme affiche <strong>Chiffré</strong> et un lien vers ce voyage. Vous pouvez encore modifier le programme et le chiffrer de nouveau.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">L’IA apprend de vos clients</h2>
        <p className="text-gray-600 mb-3">
          Quand un client demande des changements sur la page du programme, son mot est gardé en mémoire. Les prochaines premières versions de l’IA tiennent compte des changements les plus fréquents de vos clients : davantage de nuits quelque part, l’avion plutôt que la route, ou un rythme plus calme. Ce que dit la demande l’emporte toujours.
        </p>
        <p className="text-gray-600 mb-3">
          Seuls les mots reçus par votre propre entreprise sont utilisés : les 15 plus récents, sans e-mails, numéros de téléphone ni liens. Quand d’anciens changements ont influencé une première version, un message le signale et vous demande de vérifier les jours.
        </p>
        <Tip>
          Modifiez le programme et renvoyez-le aussi souvent que nécessaire : rien n’est chiffré tant que vous n’avez pas cliqué sur Chiffrer ce programme.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/trip-plans" language="fr" />
    </div>
  )
}
