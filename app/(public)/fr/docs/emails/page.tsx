// French copy of app/(public)/docs/emails/page.tsx. English as of: d5ed42c72dc8
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/emails', 'fr')

const th = 'text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200'
const td = 'px-4 py-2.5 align-top'

export default function EmailsDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Les e-mails que vous envoyez</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Les e-mails que vous envoyez</h1>
      <p className="text-gray-600 mb-4">
        Cette page présente tous les e-mails qu’Autoura envoie pour vous : aux clients, aux partenaires et aux fournisseurs. Pour chacun, elle indique d’où vous l’envoyez, de quelle adresse il part et si vous le voyez avant.
      </p>
      <p className="text-gray-600 mb-4">
        En bref : presque tous les e-mails s’ouvrent d’abord en <strong>aperçu</strong>, exactement comme ils arriveront. Vous cliquez sur <strong>Envoyer</strong>, ou sur <strong>Retour</strong> pour changer quelque chose. Regarder un aperçu n’envoie rien et ne change rien.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Deux expéditeurs</h2>
        <p className="text-gray-600 mb-3">Un e-mail part de l’un de ces deux endroits :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Votre propre Gmail</strong> &mdash; la messagerie que vous avez connectée dans <strong>Paramètres &rsaquo; Compte &rsaquo; E-mail et signature</strong>. Ce que vous écrivez dans la boîte de réception et les documents pour les fournisseurs partent d’ici. Vous les retrouvez dans les messages envoyés de votre Gmail, comme tout autre e-mail.</li>
          <li><strong>L’expéditeur d’Autoura</strong> &mdash; pour les devis, les programmes, les e-mails de réservation, les rappels et les demandes aux fournisseurs. L’e-mail porte le nom de votre entreprise. Il part de l’adresse d’Autoura tant qu’un administrateur n’a pas ajouté votre propre domaine dans <strong>Domaine d’envoi</strong>, sur la même page de paramètres ; une fois le domaine vérifié, ces e-mails partent de votre propre adresse.</li>
        </ul>
        <p className="text-gray-600">
          Quand le client ou le fournisseur clique sur <strong>Répondre</strong> dans un e-mail de l’expéditeur d’Autoura, sa réponse arrive à l’e-mail de contact de votre entreprise (<strong>Paramètres &rsaquo; Entreprise et marque &rsaquo; Entreprise</strong>), et non chez Autoura. Seule exception, les demandes de tarifs : les réponses arrivent dans un Gmail connecté, pour qu’Autoura puisse les lire et les rattacher à la demande.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Tous les e-mails dans un tableau</h2>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border border-gray-200 rounded-lg">
            <thead className="bg-gray-50">
              <tr><th className={th}>E-mail</th><th className={th}>Qui le reçoit</th><th className={th}>D’où vous l’envoyez</th><th className={th}>Expéditeur</th><th className={th}>Aperçu avant l’envoi</th></tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Devis</td>
                <td className={td}>Client</td>
                <td className={td}>La fenêtre d’envoi du devis (<strong>Aperçu de l’e-mail</strong>), ou <strong>Envoyer par e-mail</strong> sur un itinéraire qui a un devis client</td>
                <td className={td}>L’expéditeur d’Autoura</td>
                <td className={td}>Oui</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Grille de tarifs partenaire</td>
                <td className={td}>Partenaire</td>
                <td className={td}><strong>Envoyer l’e-mail</strong> sur un devis B2B</td>
                <td className={td}>L’expéditeur d’Autoura</td>
                <td className={td}>Oui</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Programme de voyage</td>
                <td className={td}>Client</td>
                <td className={td}><strong>Envoyer le programme</strong>, puis <strong>Aperçu</strong></td>
                <td className={td}>L’expéditeur d’Autoura</td>
                <td className={td}>Oui</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>PDF de l’itinéraire</td>
                <td className={td}>Client</td>
                <td className={td}><strong>Envoyer par e-mail</strong> sur un itinéraire sans devis client</td>
                <td className={td}>L’expéditeur d’Autoura</td>
                <td className={td}>Oui</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Confirmation de réservation</td>
                <td className={td}>Client</td>
                <td className={td}><strong>Envoyer l’e-mail</strong> en haut d’une réservation</td>
                <td className={td}>L’adresse d’Autoura, avec le nom de votre entreprise</td>
                <td className={td}>Oui</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Détails d’une journée</td>
                <td className={td}>Client</td>
                <td className={td}><strong>Par e-mail</strong> sur un jour de la réservation</td>
                <td className={td}>L’expéditeur d’Autoura</td>
                <td className={td}>Oui</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Rappel de paiement</td>
                <td className={td}>Client</td>
                <td className={td}><strong>Rappels de paiement</strong>, un seul ou plusieurs à la fois</td>
                <td className={td}>L’expéditeur d’Autoura</td>
                <td className={td}>Oui</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Rappel de paiement automatique</td>
                <td className={td}>Client</td>
                <td className={td}>Autoura l’envoie tout seul (voir plus bas)</td>
                <td className={td}>L’expéditeur d’Autoura</td>
                <td className={td}>Non</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Demande d’avis</td>
                <td className={td}>Client</td>
                <td className={td}><strong>Demander un avis</strong> sur une réservation</td>
                <td className={td}>L’adresse d’Autoura, avec le nom de votre entreprise</td>
                <td className={td}>Vous lisez et modifiez le texte avant</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Demande de prestation, rappel ou « nous n’en avons plus besoin »</td>
                <td className={td}>Fournisseur</td>
                <td className={td}><strong>Envoyer par e-mail</strong> ou <strong>Rappeler par e-mail</strong> sur une ligne de prestation de la réservation</td>
                <td className={td}>L’expéditeur d’Autoura</td>
                <td className={td}>Oui</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Liste des chambres</td>
                <td className={td}>Hôtel</td>
                <td className={td}><strong>Envoyer par e-mail</strong> sous <strong>Listes des chambres</strong> dans une réservation</td>
                <td className={td}>L’expéditeur d’Autoura</td>
                <td className={td}>Oui</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Bon d’échange, ordre de service ou mission du guide</td>
                <td className={td}>Fournisseur</td>
                <td className={td}><strong>E-mail</strong> sur le document</td>
                <td className={td}>Votre propre Gmail</td>
                <td className={td}>Oui</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Demande de tarifs</td>
                <td className={td}>Hôtel, croisière, transporteur ou guide</td>
                <td className={td}><strong>Demandes de tarifs</strong> sur une tâche</td>
                <td className={td}>L’expéditeur d’Autoura ; les réponses arrivent dans votre Gmail</td>
                <td className={td}>La première demande : vous voyez son texte dans le formulaire. Un rappel : oui</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Nouvel e-mail, réponse, transfert</td>
                <td className={td}>Tout destinataire</td>
                <td className={td}>La boîte de réception (<strong>Aperçu</strong> à côté d’<strong>Envoyer</strong>)</td>
                <td className={td}>Votre propre Gmail</td>
                <td className={td}>Oui</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Modèle enregistré</td>
                <td className={td}>Tout destinataire</td>
                <td className={td}><Link href={fr('/docs/message-templates')} className="text-primary-600 hover:underline">Modèles de messages</Link></td>
                <td className={td}>Votre propre Gmail</td>
                <td className={td}>Vous voyez avant le texte déjà rempli</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>E-mail d’un agent IA</td>
                <td className={td}>Client, partenaire ou fournisseur</td>
                <td className={td}><strong>Voir l’e-mail et envoyer</strong> dans <Link href={fr('/docs/ai-team')} className="text-primary-600 hover:underline">Approbations</Link></td>
                <td className={td}>L’expéditeur d’Autoura</td>
                <td className={td}>Oui</td>
              </tr>
              <tr>
                <td className={`${td} font-medium`}>Réponse sur les excursions d’une journée en groupe</td>
                <td className={td}>Client</td>
                <td className={td}>Part toute seule, si elle est activée (voir plus bas)</td>
                <td className={td}>Le Gmail qui a reçu la question</td>
                <td className={td}>Non</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600 mb-3">
          Pour plusieurs rappels de paiement, tous les e-mails sont dans la liste. Choisissez un client pour lire le sien, puis cliquez sur <strong>Envoyer</strong> pour les envoyer tous. Dans Approbations, quand une tâche a au moins deux demandes de tarifs, vous pouvez les lire et les envoyer ensemble avec <strong>Voir les … et envoyer</strong>.
        </p>
        <p className="text-gray-600">
          L’aperçu d’un devis ou d’un programme montre un exemple de lien vers la page. Le vrai lien est créé à l’envoi. Les liens d’un aperçu ne s’ouvrent pas.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce qui part sans aperçu</h2>
        <p className="text-gray-600 mb-3">Trois types d’e-mails partent sans aperçu à valider :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Les rappels de paiement automatiques.</strong> Une vérification a lieu chaque jour. Une facture impayée reçoit son premier rappel une semaine avant l’échéance, puis un par semaine au maximum. Personne n’est là pour cliquer sur Envoyer, il n’y a donc pas d’aperçu. Pour les arrêter sur une facture, mettez-la en pause dans <strong>Rappels de paiement</strong>.</li>
          <li><strong>Les demandes d’avis.</strong> <strong>Demander un avis</strong> affiche le message lui-même, et vous pouvez en changer l’objet et le texte. C’est du texte simple avec votre lien pour les avis : il n’y a rien de plus à voir en aperçu. On ne le demande qu’une fois à chaque client.</li>
          <li><strong>La réponse sur les excursions d’une journée en groupe.</strong> Un administrateur peut activer <strong>Répondre automatiquement aux demandes d’excursions d’une journée en groupe</strong> dans <strong>Paramètres &rsaquo; IA et contenus &rsaquo; Paramètres de Copilot</strong>. Copilot répond alors aussitôt, dans sa langue, au client qui demande à rejoindre une excursion d’une journée en groupe, et le dirige vers le site web de vos excursions en groupe. Il répond dans le même fil d’e-mails (ou sur WhatsApp), une fois par conversation, se tait si votre équipe a écrit dans les deux dernières heures, et prévient votre équipe à chaque fois. Voir <Link href={fr('/docs/copilot')} className="text-primary-600 hover:underline">Copilot IA</Link>.</li>
        </ul>
        <p className="text-gray-600">
          Un agent IA n’envoie jamais rien tout seul. Ses e-mails attendent dans Approbations et s’ouvrent en aperçu quand vous les approuvez.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">L’e-mail du devis à l’image de votre entreprise</h2>
        <p className="text-gray-600 mb-3">
          L’e-mail du devis client et la grille de tarifs partenaire ont la même apparence que votre <Link href={fr('/docs/quote-trip-page')} className="text-primary-600 hover:underline">page du devis</Link>. Vous la définissez une seule fois, dans <strong>Paramètres &rsaquo; Entreprise et marque &rsaquo; Pages clients</strong> :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Logo</strong> &mdash; celui de vos pages clients. Gmail n’affiche pas les images SVG : si ce logo est un SVG, l’e-mail utilise à la place le logo importé sous <strong>Image de marque</strong> dans <strong>Paramètres &rsaquo; Entreprise et marque &rsaquo; Entreprise</strong>. Importez-y un PNG</li>
          <li><strong>Couleurs</strong>, et une police avec ou sans empattements, avec des angles arrondis ou droits</li>
          <li><strong>Photo de couverture</strong> &mdash; la photo du voyage ou, à défaut, celle de votre entreprise. Une photo impossible à recadrer au format de l’e-mail n’est pas affichée</li>
          <li><strong>Ligne de licence</strong> &mdash; la courte mention au pied de vos pages clients, avec vos coordonnées</li>
        </ul>
        <p className="text-gray-600 mb-3">
          L’e-mail d’un devis client a un seul bouton, <strong>Voir votre devis</strong>, qui ouvre la page du devis. Les détails du voyage et le prix figurent en lignes au-dessous. Si vous avez choisi d’envoyer aussi le PDF, l’e-mail indique qu’il est joint.
        </p>
        <p className="text-gray-600">
          Les autres e-mails (rappels de paiement, confirmations de réservation, demandes aux fournisseurs) sont plus simples. Les rappels de paiement portent votre logo, votre couleur et vos coordonnées, pris dans <strong>Paramètres &rsaquo; Entreprise et marque &rsaquo; Entreprise</strong>. Les autres portent le nom de votre entreprise.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Devis client ou grille de tarifs partenaire</h2>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border border-gray-200 rounded-lg">
            <thead className="bg-gray-50">
              <tr><th className={th}></th><th className={th}>Devis client</th><th className={th}>Grille de tarifs partenaire</th></tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Objet</td>
                <td className={td}>Le vôtre, ou l’objet habituel avec le numéro du devis</td>
                <td className={td}>« Partner rate sheet », le numéro du devis et le voyage</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Ce qu’il montre</td>
                <td className={td}>Le voyage, le prix et le bouton <strong>Voir votre devis</strong></td>
                <td className={td}>Le voyage et un seul tableau de tarifs : taille du groupe, prix par personne, total</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className={`${td} font-medium`}>Ce que vous choisissez</td>
                <td className={td}>La page, le PDF ou les deux ; vos propres mots d’introduction ; la langue du client</td>
                <td className={td}>Le PDF est toujours joint</td>
              </tr>
              <tr>
                <td className={`${td} font-medium`}>Qui peut l’envoyer</td>
                <td className={td}>Toute l’équipe, sauf les membres en lecture seule</td>
                <td className={td}>Les responsables et les administrateurs</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600">
          Une grille de tarifs montre jusqu’à six tailles de groupe. S’il y en a plus, elle montre les cinq premières et la plus grande, et précise que les autres sont dans le PDF. Le PDF et le message WhatsApp portent le même nom, « Partner rate sheet ». Voir <Link href={fr('/docs/b2b-quotes')} className="text-primary-600 hover:underline">Devis B2B</Link>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Réponses et copies</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Adresse de réponse</strong> &mdash; les e-mails de l’expéditeur d’Autoura ont pour adresse de réponse l’e-mail de contact de votre entreprise. Les demandes de tarifs ont à la place un Gmail connecté, pour que les réponses reviennent dans Autoura.</li>
          <li><strong>Copie cachée</strong> &mdash; <strong>Envoyer par e-mail</strong> sur un itinéraire envoie une copie cachée à l’e-mail de contact de votre entreprise, qu’il s’agisse de l’e-mail du devis ou du PDF seul. Les autres e-mails ne le font pas.</li>
          <li><strong>Adresses rejetées</strong> &mdash; une adresse qui a déjà rejeté un e-mail, ou qui l’a signalé comme indésirable, n’en reçoit plus. Autoura vous demande de la vérifier dans la fiche du client ou du fournisseur.</li>
        </ul>
        <Tip>
          Indiquez l’e-mail de contact de votre entreprise avant tout envoi. C’est là qu’arrivent les réponses des clients à un devis, un rappel ou une confirmation.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/emails" language="fr" />
    </div>
  )
}
