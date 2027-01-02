// French copy of app/(public)/docs/supplier-answers/page.tsx. English as of: 59361784cc6e
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/supplier-answers', 'fr')

export default function SupplierAnswersDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Réponses des fournisseurs</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Réponses des fournisseurs</h1>
      <p className="text-gray-600 mb-4">
        Demandez à un chauffeur, un guide ou un hôtel de confirmer une prestation grâce à un lien. Il répond depuis son téléphone, sans connexion ni application, et la réservation se met à jour toute seule. Vous voyez toujours ce qui est couvert et ce qui ne l’est pas.
      </p>
      <DocScreenshot src="/docs/supplier-answers/booking-suppliers.webp" alt="L’onglet Fournisseurs d’une réservation : chaque prestation avec son fournisseur, son statut et l’échéance de la réponse" />

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Solliciter un fournisseur</h2>
        <p className="text-gray-600 mb-3">
          Ouvrez la réservation et son onglet <strong>Fournisseurs</strong>. Chaque prestation a sa propre ligne ; <strong>Synchroniser avec l’itinéraire</strong> ajoute les prestations qui manquent.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-4">
          <li>Si personne n’est choisi, cliquez sur <strong>Qui s’en charge</strong>. Les fournisseurs qui ont un tarif pour cette prestation sont affichés, le moins cher en premier. Votre propre équipe et vos propres voitures y figurent aussi, et sont affectées sans rien demander</li>
          <li>Cliquez sur <strong>Ajouter l’heure et la prise en charge</strong>, pour que le fournisseur sache quand et où</li>
          <li>Cliquez sur <strong>Demander sur WhatsApp</strong> ou <strong>Envoyer par e-mail</strong></li>
        </ol>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>WhatsApp</strong> s’ouvre sur votre propre appareil avec le message déjà écrit. Envoyez-le, puis répondez <strong>Oui</strong> à <strong>L’avez-vous envoyé ?</strong> : le délai de réponse commence alors. Vous pouvez aussi utiliser <strong>Copier le lien</strong></li>
          <li><strong>L’e-mail</strong> s’ouvre en aperçu et part d’Autoura quand vous cliquez sur <strong>Envoyer</strong>. Le fournisseur doit avoir une adresse e-mail</li>
        </ul>
        <p className="text-gray-600">
          Le message donne la prestation, la date et l’heure, la prise en charge et la dépose, le nombre de voyageurs, le nom du client et le délai de réponse. Il ne montre aucun prix. Si votre entreprise a son propre numéro WhatsApp, le message l’indique aussi, pour les fournisseurs qui préfèrent écrire.
        </p>
        <p className="text-gray-600 mt-3">
          Quand un fournisseur écrit au numéro WhatsApp de votre entreprise, la conversation s’ouvre dans la <strong>Boîte de réception</strong> sous le nom du fournisseur. Il n’est ajouté ni à vos clients ni au suivi des ventes. Pour cela, son numéro doit figurer sur sa fiche fournisseur, et une personne qui est déjà un client le reste. Un « OK » écrit ne modifie pas la réservation à lui seul : définissez le statut dans l’onglet <strong>Fournisseurs</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce que voit le fournisseur</h2>
        <div className="max-w-[300px] mx-auto">
          <DocScreenshot src="/screens/supplier-answer.webp" alt="La demande sur le téléphone du fournisseur, avec Accepter, Refuser et Indiquer le véhicule" />
        </div>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Accepter</strong>, ou <strong>Refuser</strong> avec un motif s’il le souhaite</li>
          <li>Pour le transport, <strong>Indiquer le véhicule (immatriculation)</strong> : le numéro d’immatriculation et, s’il le veut, le nom et le téléphone du chauffeur</li>
          <li>Pour une visite guidée, <strong>Indiquer le guide</strong> : le nom et, s’il le veut, le téléphone</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Il peut changer de voiture ou de guide plus tard avec le même lien. Après un refus, il peut encore accepter ; après avoir accepté, il doit vous contacter pour annuler. Il ne peut pas proposer une autre heure ou un autre prix sur la page : mettez-vous d’accord directement avec lui.
        </p>
        <p className="text-gray-600">
          Le lien fonctionne jusqu’au lendemain de la prestation. Il s’arrête plus tôt si vous choisissez un autre fournisseur ou marquez la prestation <strong>Pas nécessaire</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Suivre les réponses</h2>
        <p className="text-gray-600 mb-3">Le haut de l’onglet indique combien de prestations sont couvertes. Chaque ligne a un statut :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>À organiser</strong> &mdash; rien n’a encore été demandé</li>
          <li><strong>Demandé</strong> &mdash; la demande est partie ; vous voyez l’échéance de la réponse et si le lien a été ouvert</li>
          <li><strong>Accepté</strong> &mdash; le fournisseur a dit oui</li>
          <li><strong>Attribué</strong> &mdash; la voiture ou le guide est indiqué</li>
          <li><strong>Fait</strong> &mdash; se met tout seul après la date de la prestation</li>
          <li><strong>Refusé</strong>, <strong>Sans réponse</strong> et <strong>Pas nécessaire</strong></li>
        </ul>
        <p className="text-gray-600 mb-3">
          Un fournisseur a <strong>4 heures</strong> pour répondre, ou <strong>1 heure</strong> quand la prestation a lieu dans les 48 heures.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Quand il répond, votre équipe reçoit une alerte dans Autoura</li>
          <li>À la moitié du délai, une alerte vous dit qu’il n’a pas répondu. Vous pouvez alors <strong>Rappeler sur WhatsApp</strong> ou <strong>Rappeler par e-mail</strong></li>
          <li>Après l’échéance, la ligne passe à <strong>Sans réponse</strong>, et l’alerte propose à qui vous adresser ensuite : vos fournisseurs préférés d’abord, puis les moins chers</li>
        </ul>
        <p className="text-gray-600">
          Autoura ne relance jamais le fournisseur et n’en change jamais de lui-même. La proposition ne tient pas compte des jours non travaillés : cherchez donc la mention <strong>jour non travaillé</strong> dans <strong>Qui s’en charge</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quand le programme change</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Nouvelle heure ou prise en charge</strong> &mdash; modifiez-la sur la ligne. Le lien du fournisseur montre le changement, mais personne ne le prévient : envoyez-lui un message</li>
          <li><strong>Autre fournisseur</strong> &mdash; remettez la ligne à <strong>À organiser</strong> si la demande était déjà partie, puis choisissez qui s’en charge et envoyez-lui la demande</li>
          <li><strong>Prestation annulée</strong> &mdash; mettez-la à <strong>Pas nécessaire</strong>, puis cliquez sur <strong>Prévenir que ce n’est plus nécessaire</strong></li>
        </ul>
        <Tip>
          Seule une réponse donnée sur la page est enregistrée. Si un fournisseur répond par un simple message WhatsApp, un e-mail ou un appel, définissez vous-même le statut. <strong>Historique</strong>, sur chaque ligne, montre ce qui s’est passé, avec le motif en cas de refus.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La page du fournisseur</h2>
        <p className="text-gray-600 mb-3">
          Un fournisseur qui travaille souvent avec vous peut avoir toutes ses prestations pour vous sur une seule page. Ouvrez le fournisseur et cherchez <strong>Page du fournisseur</strong> : <strong>Envoyer sur WhatsApp</strong> ou <strong>Copier le lien</strong>. <strong>Désactiver</strong> ferme la page.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
          <li><strong>À traiter</strong> et <strong>À venir</strong> &mdash; les demandes et les prestations confirmées</li>
          <li><strong>Jours où vous ne pouvez pas travailler</strong> &mdash; les jours non travaillés que le fournisseur indique lui-même. Vous recevez une alerte, et un avertissement si vous le choisissez pour ce jour-là</li>
          <li><strong>Terminées</strong> &mdash; les prestations passées</li>
          <li><strong>Ce qui vous est dû</strong> &mdash; ce qui est en cours de vérification, approuvé ou payé</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Les fournisseurs qui travaillent avec plusieurs agences peuvent utiliser <strong>Accès fournisseurs</strong>, en bas de notre site web. Ils saisissent le numéro de téléphone que vous avez enregistré et reçoivent un code par WhatsApp ou par e-mail. Un propriétaire ou un administrateur doit ensuite cliquer sur <strong>Confirmer, c’est bien lui</strong> avant qu’ils voient quoi que ce soit de chez vous. Les agences ne sont jamais mélangées, et aucune ne voit le travail d’une autre.
        </p>
        <Tip>
          Un lien fonctionne pour toute personne qui l’a. Envoyez-le seulement au fournisseur, et désactivez la page si un téléphone est perdu.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Qui peut faire quoi</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Les responsables et les administrateurs sollicitent les fournisseurs, changent qui se charge d’une prestation et envoient la page du fournisseur</li>
          <li>Les membres et les personnes en lecture seule voient l’onglet, mais ne peuvent pas le modifier</li>
          <li>Les propriétaires et les administrateurs confirment les demandes d’accès des fournisseurs, et choisissent si vous utilisez aussi les fournisseurs du réseau d’Autoura, dans <strong>Paramètres &rsaquo; Prix et fournisseurs &rsaquo; Réseau de fournisseurs</strong></li>
        </ul>
        <p className="text-gray-600">
          Consultez aussi <Link href={fr('/docs/suppliers')} className="text-primary-600 hover:underline">Fournisseurs</Link> pour votre répertoire et le réseau, et <Link href={fr('/docs/resources-documents')} className="text-primary-600 hover:underline">Ressources et documents</Link> pour les bons d’échange.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/supplier-answers" language="fr" />
    </div>
  )
}
