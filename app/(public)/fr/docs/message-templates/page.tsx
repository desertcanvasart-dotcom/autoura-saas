// French copy of app/(public)/docs/message-templates/page.tsx. English as of: 13cbb97ffe3f
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/message-templates', 'fr')

export default function MessageTemplatesPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Modèles de messages</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Modèles de messages</h1>
      <p className="text-gray-600 mb-8">
        Créez, gérez et envoyez des messages déjà prêts aux clients, aux partenaires, aux fournisseurs et aux membres de l’équipe, par e-mail, WhatsApp ou SMS. Les modèles vous font gagner du temps : vous réutilisez les messages courants, avec des variables qui sont remplacées par les vraies données.
      </p>

      {/* Viewing Templates */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Consulter les modèles</h2>
        <p className="text-gray-600 mb-3">
          Ouvrez <strong>Modèles de messages</strong> dans le menu latéral (section Communication). La même page se trouve aussi dans <strong>Paramètres &rsaquo; Messagerie et intégrations &rsaquo; Modèles de messages</strong>. Chaque fiche montre le nom du modèle, sa catégorie et sa sous-catégorie, l’icône du canal, le drapeau de la langue, le début du message et, une fois le modèle modifié, une étiquette <strong>v2</strong>, <strong>v3</strong>&hellip;
        </p>
        <ul className="list-disc list-inside space-y-1 text-gray-700 mb-3">
          <li><strong>Rechercher un modèle&hellip;</strong> trouve les modèles par nom, description ou contenu</li>
          <li>Filtrer par catégorie : <strong>Tous les modèles</strong>, <strong>Client</strong>, <strong>Fournisseur</strong>, <strong>Partenaire B2B</strong>, <strong>Interne</strong></li>
          <li>Filtrer par canal : <strong>Tous les canaux</strong>, <strong>E-mail</strong>, <strong>WhatsApp</strong>, <strong>SMS</strong>, <strong>Les deux</strong> (un modèle prévu pour tous les canaux apparaît sous chacun d’eux)</li>
        </ul>
        <DocScreenshot src="/docs/message-templates/templates-list.webp" alt="Liste des modèles de messages avec la recherche, les filtres par catégorie et par canal, et les fiches des modèles avec leur bouton Envoyer" />
      </section>

      {/* Starter */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Modèles de départ</h2>
        <p className="text-gray-600">
          <strong>Ajouter les modèles de départ</strong> (en haut de la page, et sur une page vide) ajoute 37 modèles prêts à l’emploi, en anglais : devis, confirmations, rappels de paiement, réservations d’hôtel et de transport, offres aux partenaires, passages de relais dans l’équipe. Ils sont prévus pour l’e-mail et WhatsApp et contiennent déjà les variables présentées plus bas. Ceux que vous avez déjà sont ignorés : vous pouvez donc cliquer de nouveau sans risque. Adaptez-les ensuite à votre façon d’écrire.
        </p>
      </section>

      {/* Creating a Template */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Créer un modèle</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Cliquez sur <strong>Nouveau modèle</strong></li>
          <li>Saisissez un <strong>Nom</strong> (ex. : « Confirmation de réservation ») et, si vous le souhaitez, une <strong>Description</strong></li>
          <li>Choisissez la <strong>Catégorie</strong> :
            <ul className="list-disc list-inside ml-6 mt-2 space-y-1 text-gray-600">
              <li><strong>Client (voyageurs B2C)</strong> &mdash; pour les messages destinés aux clients</li>
              <li><strong>Fournisseur (hôtels, croisières, guides)</strong> &mdash; pour les hôtels, les croisières, le transport et les guides</li>
              <li><strong>Partenaire B2B (tour-opérateurs)</strong> &mdash; pour les agences qui vendent vos voyages</li>
              <li><strong>Interne (équipe)</strong> &mdash; pour la communication au sein de l’équipe</li>
            </ul>
          </li>
          <li>Indiquez une <strong>Sous-catégorie</strong> si vous le souhaitez. Pour les modèles destinés aux fournisseurs, elle détermine la liste d’envoi : <code className="bg-gray-100 px-1 py-0.5 rounded text-xs">cruise_hold</code> ou <code className="bg-gray-100 px-1 py-0.5 rounded text-xs">cruise_voucher</code> &rarr; croisières sur le Nil ; <code className="bg-gray-100 px-1 py-0.5 rounded text-xs">transport_booking</code> ou <code className="bg-gray-100 px-1 py-0.5 rounded text-xs">transport_voucher</code> &rarr; transport ; <code className="bg-gray-100 px-1 py-0.5 rounded text-xs">guide_booking</code> ou <code className="bg-gray-100 px-1 py-0.5 rounded text-xs">guide_voucher</code> &rarr; guides ; toute autre valeur &rarr; hôtels. Saisissez-la exactement ainsi.</li>
          <li>Choisissez le <strong>Canal</strong> :
            <ul className="list-disc list-inside ml-6 mt-2 space-y-1 text-gray-600">
              <li><strong>E-mail</strong> &mdash; un objet et le corps du message</li>
              <li><strong>WhatsApp</strong> &mdash; le corps du message seulement</li>
              <li><strong>SMS</strong> &mdash; le corps du message seulement</li>
              <li><strong>Tous les canaux</strong> &mdash; vous choisissez le canal au moment de l’envoi</li>
            </ul>
          </li>
          <li>Choisissez la <strong>Langue</strong></li>
          <li>Rédigez l’<strong>Objet (e-mail)</strong> pour les modèles d’e-mail, puis le <strong>Corps du message</strong>. Les boutons <strong>Variables rapides</strong> ajoutent une variable à la fin du message ; l’<strong>Aperçu en direct</strong> met en évidence toutes les variables utilisées.</li>
          <li>Cliquez sur <strong>Créer un modèle</strong> (<strong>Enregistrer les modifications</strong> si vous modifiez un modèle)</li>
        </ol>
        <ScreenshotPlaceholder caption="Template creation form with name, category, subcategory, channel, language, body, and live preview" />
      </section>

      {/* Placeholders */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Variables</h2>
        <p className="text-gray-600 mb-4">
          Une variable est un mot entre doubles accolades, comme <code className="bg-gray-100 px-1.5 py-0.5 rounded text-sm">{'{{client_first_name}}'}</code>. À l’envoi, elle est remplacée par la vraie donnée. Elle doit être écrite exactement ainsi : l’orthographe et les majuscules comptent.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Les variables qui se remplissent toutes seules</h3>
        <p className="text-gray-600 mb-3">
          Les variables remplies dépendent de la catégorie du modèle et du destinataire choisi. Les modèles Client reprennent aussi les informations de voyage et de paiement de l’<strong>itinéraire le plus récent</strong> du client.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Modèle</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Variables</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium">Tous les modèles (l’expéditeur)</td>
                <td className="px-4 py-2.5 font-mono text-xs">{'{{agent_name}}'} {'{{company_name}}'} {'{{company_phone}}'} {'{{company_email}}'}</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium">Client &mdash; ses coordonnées</td>
                <td className="px-4 py-2.5 font-mono text-xs">{'{{client_name}}'} {'{{client_first_name}}'} {'{{client_email}}'} {'{{client_phone}}'}</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium">Client &mdash; son dernier voyage</td>
                <td className="px-4 py-2.5 font-mono text-xs">{'{{trip_name}}'} {'{{itinerary_code}}'} {'{{booking_ref}}'} {'{{confirmation_number}}'} {'{{start_date}}'} {'{{end_date}}'} {'{{trip_dates}}'} {'{{total_days}}'} {'{{num_adults}}'} {'{{num_children}}'} {'{{total_travelers}}'}</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium">Client &mdash; les montants</td>
                <td className="px-4 py-2.5 font-mono text-xs">{'{{total}}'} {'{{deposit}}'} {'{{balance}}'} {'{{total_paid}}'} {'{{currency}}'} {'{{payment_status}}'} {'{{deposit_due_date}}'} {'{{final_payment_due}}'}</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium">Partenaire B2B</td>
                <td className="px-4 py-2.5 font-mono text-xs">{'{{partner_company}}'} {'{{partner_name}}'}</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium">Fournisseur</td>
                <td className="px-4 py-2.5 font-mono text-xs">{'{{supplier_name}}'} &mdash; et {'{{HotelName}}'}, {'{{CruiseName}}'}, {'{{GuideName}}'} ou {'{{TransportCompany}}'} selon la sous-catégorie</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium">Interne</td>
                <td className="px-4 py-2.5 font-mono text-xs">{'{{team_member_name}}'}</td>
              </tr>
              <tr className=" bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium">N’importe quel modèle</td>
                <td className="px-4 py-2.5 font-mono text-xs">{'{{today}}'}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <Tip>
          Toute autre variable (une heure de prise en charge, un type de chambre, la date d’arrivée à l’hôtel) a son champ sous <strong>Remplir les variables</strong> au moment de l’envoi : vous y saisissez la valeur. Un message dont une variable est encore vide n’est pas envoyé : l’application indique ce qui manque. Placez les variables dans le corps du message : celle qui ne figure que dans l’objet de l’e-mail n’a pas de champ.
        </Tip>
      </section>

      {/* Sending a Template */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Envoyer un modèle</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Cliquez sur <strong>Envoyer</strong> sur la fiche d’un modèle, ou ouvrez l’<strong>Aperçu</strong> (l’icône en forme d’œil) et cliquez sur <strong>Envoyer ce modèle</strong></li>
          <li>La liste des destinataires dépend de la catégorie du modèle : <strong>Choisir un client</strong>, <strong>Choisir un partenaire B2B</strong>, <strong>Choisir un membre de l’équipe</strong> ou, pour un modèle destiné aux fournisseurs, la liste des hôtels, des croisières sur le Nil, des transporteurs ou des guides, selon la sous-catégorie</li>
          <li>Choisissez le destinataire ; les variables du tableau ci-dessus se remplissent</li>
          <li>Saisissez ce qui est encore vide sous <strong>Remplir les variables</strong>. L’<strong>Aperçu</strong> montre le message tel qu’il partira.</li>
          <li>Pour un modèle prévu pour tous les canaux, choisissez <strong>Envoyer par</strong> : WhatsApp, SMS ou E-mail. Si le modèle a des traductions, choisissez la <strong>Langue</strong>.</li>
          <li>Cliquez sur <strong>Envoyer sur WhatsApp</strong>, <strong>Envoyer le SMS</strong> ou <strong>Envoyer l’e-mail</strong></li>
        </ol>
        <p className="text-gray-600 mt-3">
          Les e-mails partent de votre propre compte Gmail connecté (connectez-le dans <strong>Paramètres &rsaquo; Compte &rsaquo; E-mail et signature</strong>) ; les messages WhatsApp partent du numéro WhatsApp de votre entreprise.
        </p>
        <ScreenshotPlaceholder caption="Send template dialog with recipient selection, Fill Placeholders, and the preview" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Envoyer à plusieurs personnes</h3>
        <p className="text-gray-600">
          Cochez <strong>Envoi groupé</strong>, choisissez les destinataires (ou <strong>Tout sélectionner</strong>) et cliquez sur <strong>Envoyer à N destinataires</strong>. Chacun reçoit le message avec ses propres informations, et une barre de progression montre l’avancement de l’envoi. Vous ne pouvez pas choisir un destinataire sans adresse e-mail ou sans téléphone pour le canal voulu.
        </p>
      </section>

      {/* Inbox */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les modèles dans la boîte de réception</h2>
        <p className="text-gray-600">
          Quand vous écrivez ou répondez dans l’onglet <strong>E-mail</strong> de la boîte de réception, le menu <strong>Modèles</strong> liste vos modèles Client, Partenaire B2B et Interne. Utilisez son champ de recherche pour en trouver un par nom, objet ou contenu (dans toutes les langues), choisissez-le, remplissez ses variables à partir du client, du partenaire ou de l’itinéraire, puis cliquez sur <strong>Appliquer le modèle</strong>. Les modèles réservés à WhatsApp y sont grisés. Mettez <code>{'{{payment_link}}'}</code> là où doit se trouver un lien de paiement : la fenêtre vous le demande, et l’adresse web que vous collez devient un lien sur lequel le client peut cliquer.
        </p>
      </section>

      {/* Languages */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Langues et traductions</h2>
        <p className="text-gray-600">
          Un modèle peut être en anglais, arabe, espagnol, français, allemand, italien, portugais, russe, chinois ou japonais. <strong>Ajouter une traduction</strong> (dans le menu d’un modèle) crée une copie dans une autre langue, liée à l’original ; à l’envoi, vous choisissez la langue.
        </p>
      </section>

      {/* Analytics */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Statistiques des modèles</h2>
        <p className="text-gray-600 mb-3">
          Cliquez sur <strong>Statistiques</strong> en haut de la page pour ouvrir <strong>Statistiques des modèles</strong> :
        </p>
        <ul className="list-disc list-inside space-y-1 text-gray-700">
          <li><strong>Total des modèles</strong></li>
          <li><strong>Messages envoyés</strong> &mdash; au cours des 30 derniers jours</li>
          <li><strong>Taux de réussite</strong> &mdash; la part de ces envois partis sans erreur</li>
          <li><strong>Programmés</strong> &mdash; l’envoi programmé n’est pas encore disponible, ce chiffre reste donc à 0</li>
          <li><strong>Modèles les plus utilisés</strong> &mdash; vos cinq modèles les plus utilisés, avec le nombre d’utilisations de chacun</li>
          <li><strong>Modèles par canal</strong> &mdash; le nombre de modèles pour chaque canal</li>
        </ul>
        <ScreenshotPlaceholder caption="Template Analytics: Total Templates, Messages Sent, success rate, Most Used Templates and Templates by Channel" />
      </section>

      {/* Managing Templates */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Gérer les modèles</h2>
        <p className="text-gray-600 mb-3">Depuis la fiche d’un modèle, vous pouvez utiliser :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Copier</strong> &mdash; copie le message dans votre presse-papiers</li>
          <li><strong>Aperçu</strong> &mdash; affiche le modèle en entier</li>
          <li>Dans le menu de la fiche : <strong>Modifier</strong>, <strong>Dupliquer</strong> (une copie nommée « &lt;nom&gt; (Copy) »), <strong>Ajouter une traduction</strong> ou <strong>Supprimer</strong></li>
        </ul>
        <p className="text-gray-600 mt-3">Chaque envoi ou copie compte comme une utilisation dans les statistiques.</p>
      </section>

      {/* Example Template */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Exemple de modèle</h2>
        <p className="text-gray-600 mb-3">Un modèle Client dont toutes les variables se remplissent à partir du client et de son dernier itinéraire :</p>
        <div className="bg-gray-50 rounded-lg p-5 border border-gray-200">
          <p className="text-sm font-medium text-gray-900 mb-2">Confirmation de réservation (WhatsApp, Client)</p>
          <div className="text-sm text-gray-700 space-y-2 font-mono">
            <p>Bonjour {'{{client_first_name}}'},</p>
            <p>Votre réservation pour {'{{trip_name}}'} est confirmée !</p>
            <p>Dates : {'{{trip_dates}}'}<br />
            Voyageurs : {'{{total_travelers}}'}<br />
            Référence : {'{{itinerary_code}}'}</p>
            <p>Total : {'{{total}}'}<br />
            Acompte : {'{{deposit}}'}, à régler avant le {'{{deposit_due_date}}'}</p>
            <p>Cordialement,<br />{'{{agent_name}}'}<br />{'{{company_name}}'}</p>
          </div>
        </div>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/message-templates" language="fr" />
    </div>
  )
}
