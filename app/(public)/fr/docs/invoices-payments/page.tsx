// French copy of app/(public)/docs/invoices-payments/page.tsx. English as of: e23c5ea9e559
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ScreenshotPlaceholder, Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/invoices-payments', 'fr')

const ACTIONS: Array<[string, string]> = [
  ['Envoyer par WhatsApp', 'Envoie la facture au client sur WhatsApp. Un brouillon passe à Envoyée.'],
  ['Télécharger le PDF', 'La facture en PDF, à vos couleurs et avec votre logo.'],
  ['Marquer comme envoyée', 'Un brouillon passe à Envoyée (une facture qui a des paiements garde le statut qu’ils lui donnent).'],
  ['Enregistrer un paiement', 'L’argent reçu pour cette facture. Non proposé sur un brouillon ni sur une facture annulée.'],
  ['Créer la facture de solde', 'Sur une facture d’acompte payée, et une seule fois : la facture de solde, pour le reste.'],
]

export default function InvoicesPaymentsPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Factures et paiements</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Factures et paiements</h1>
      <p className="text-gray-600 mb-8">
        L’argent qui entre (factures, paiements, reçus, ce que doivent les clients) et l’argent qui va aux fournisseurs :
        leurs factures et ce que vous leur devez. Tout se trouve dans la section <strong>Finances</strong> du menu latéral. Les membres
        voient Factures, Paiements et Reçus, peuvent créer et envoyer des factures et enregistrer des paiements ; les liens À encaisser,
        Factures fournisseurs et À payer, ainsi que toute suppression, sont réservés aux responsables et aux administrateurs. Les comptes en lecture seule ne voient rien de tout cela.
      </p>

      {/* Where things are */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Où se trouve quoi</h2>
        <p className="text-gray-600 mb-3">
          Trois pages avec leurs onglets. Chaque onglet a aussi son propre lien dans la section Finances, et sa propre adresse :
          un favori ouvre donc le bon. Les anciens liens vers les comptes clients, les reçus, les factures fournisseurs et les comptes
          fournisseurs ouvrent l’onglet correspondant.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Page</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Onglets (lien du menu latéral)</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Factures</td>
                <td className="px-4 py-2.5"><strong>Toutes</strong> (Factures) &middot; <strong>Impayées</strong> (À encaisser &mdash; responsables et administrateurs)</td>
              </tr>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Paiements</td>
                <td className="px-4 py-2.5"><strong>Paiements</strong> (Paiements) &middot; <strong>Reçus</strong> (Reçus)</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">Factures fournisseurs</td>
                <td className="px-4 py-2.5"><strong>À payer</strong> (Factures fournisseurs s’ouvre ici) &middot; <strong>Factures</strong> &middot; <strong>Dépenses à payer</strong> (À payer) &mdash; responsables et administrateurs</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Invoices */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La liste des factures</h2>
        <p className="text-gray-600 mb-3">
          L’onglet <strong>Toutes</strong> de Factures. Sept cartes en haut : <strong>Total</strong> des factures, <strong>D’acompte</strong>, <strong>De solde</strong>,{' '}
          <strong>Facturé</strong>, <strong>Payé</strong>, <strong>Restant dû</strong> et <strong>En retard</strong>. Les montants sont
          présentés par devise, sans jamais additionner des devises différentes. Facturé et Restant dû comptent ce qui a été envoyé : les brouillons et
          les factures annulées en sont exclus.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Colonnes : numéro de facture, type, client, date d’émission, échéance, total, solde et statut.</li>
          <li>Filtrez par <strong>type</strong> (Standard, Acompte, Solde) et par <strong>statut</strong> : Brouillon, Envoyée, Payée en partie, Payée, En retard, Annulée.</li>
          <li><strong>En retard</strong> se calcule à partir de l’échéance : une facture envoyée qui a encore un solde après son échéance. Un brouillon n’est jamais en retard.</li>
          <li>Recherchez par numéro de facture, nom du client ou e-mail.</li>
        </ul>
        <DocScreenshot src="/docs/invoices-payments/invoices-list.webp" alt="Factures, onglet Toutes, avec les cartes de synthèse, les filtres de type et de statut et le tableau des factures" />
      </section>

      {/* Creating */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Créer une facture</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>
            <strong>À partir d’un voyage</strong> &mdash; dans l’itinéraire, <strong>Documents &rarr; Créer une facture</strong>. La facture contient une seule
            ligne pour le total du voyage, dans la devise du voyage. Elle reprend le client du voyage, retrouvé par son e-mail ou
            son nom, et ajouté comme client s’il n’existe pas. Une fois la facture créée, le même menu l’ouvre.
          </li>
          <li>
            <strong>Dans la page Factures</strong> (onglet Toutes) &mdash; <strong>Nouvelle facture</strong> : choisissez le client, associez un voyage si vous le souhaitez,
            ajoutez les lignes, la taxe et la remise (un montant, ou un pourcentage du sous-total qui suit les lignes quand vous les modifiez). La devise proposée au départ est celle de votre agence. Un total de 0 ou moins est refusé.
          </li>
        </ul>
        <p className="text-gray-600 mt-3">Une nouvelle facture reste un <strong>Brouillon</strong> tant qu’elle n’est pas envoyée.</p>
      </section>

      {/* Types */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Facture standard, d’acompte et de solde</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Standard</strong> &mdash; le montant entier.</li>
          <li><strong>Acompte</strong> &mdash; une part du voyage. Le pourcentage proposé vient de votre règle d’acompte, dans <strong>Paramètres &rsaquo; Entreprise et marque &rsaquo; Entreprise</strong> (Acompte (%)), et peut être modifié sur la facture.</li>
          <li><strong>Solde</strong> &mdash; le reste, créé à partir de la facture d’acompte une fois l’acompte payé.</li>
        </ul>
        <p className="mt-3 text-gray-600">Une facture d’acompte et sa facture de solde affichent un bandeau qui mène de l’une à l’autre.</p>
      </section>

      {/* Statuses */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les statuts</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>C’est vous qui choisissez <strong>Brouillon</strong>, <strong>Envoyée</strong> et <strong>Annulée</strong>.</li>
          <li><strong>Payée en partie</strong> et <strong>Payée</strong> suivent les paiements : enregistrez-en un et le statut avance ; supprimez-en un et il revient en arrière.</li>
          <li>Une facture qui a des paiements ne peut pas être annulée : supprimez d’abord les paiements.</li>
        </ul>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Quand un voyage est annulé</h3>
        <p className="text-gray-600 mb-3">
          <strong>Annuler le voyage</strong>, dans un itinéraire, affiche les factures ouvertes du voyage et les règle en même temps : un
          voyage annulé ne montre donc plus d’argent dû.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Les factures <strong>impayées</strong> sont annulées (Annulée).</li>
          <li>Pour chaque facture <strong>payée en partie</strong>, vous choisissez : <strong>garder ce qui a été payé et passer le reste en perte</strong>, ou <strong>la laisser ouverte</strong>, par exemple pour organiser vous-même un remboursement.</li>
          <li>Les factures payées et celles déjà annulées restent telles quelles. Aucun remboursement n’est enregistré à votre place.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Le passage en perte (responsables et administrateurs) ramène la facture à ce qui a été payé : elle s’affiche donc comme <strong>Payée</strong>,
          avec une note qui indique le montant passé en perte et pourquoi. Pour un voyage déjà annulé,
          l’onglet Finances propose <strong>Annuler la facture</strong> et <strong>Passer le solde en perte</strong> au lieu d’Enregistrer un paiement.
        </p>
      </section>

      {/* Detail */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La page de la facture</h2>
        <p className="text-gray-600 mb-3">
          Le client, les lignes, la taxe et la remise, le <strong>Montant payé</strong> et le <strong>Solde à régler</strong>, les paiements
          avec leur date et leur mode (chacun avec son reçu à télécharger et, pour les responsables, Supprimer) et{' '}
          l’<strong>Historique des rappels</strong> (voir <Link href={fr('/docs/followups-reminders')} className="text-primary-600 underline hover:text-primary-700">Relances et rappels</Link>).
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Remise</strong> &mdash; sur une facture standard, sous le sous-total, le bouton <strong>Ajouter une remise</strong> (ou{' '}
          <strong>Modifier</strong> à côté d’une remise existante) accepte un montant ou un pourcentage du sous-total, et affiche le nouveau
          total avant que vous cliquiez sur <strong>Enregistrer</strong>. Cela fonctionne aussi sur une facture créée à partir d’un voyage. Le total ne peut pas
          descendre à zéro, ni sous ce qui a déjà été payé. Les factures d’acompte et de solde sont une part du voyage et n’ont pas de remise
          propre : baissez plutôt le prix du voyage.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Action</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-900 border-b border-gray-200">Ce qu’elle fait</th>
              </tr>
            </thead>
            <tbody className="text-gray-700">
              {ACTIONS.map(([a, d], i) => (
                <tr key={a} className={`border-b border-gray-100 ${i % 2 ? 'bg-gray-50/50' : ''}`}>
                  <td className="px-4 py-2.5 font-medium whitespace-nowrap">{a}</td>
                  <td className="px-4 py-2.5">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ScreenshotPlaceholder caption="Invoice page with lines, Amount Paid / Balance Due, payments and Reminder History" />
      </section>

      {/* Recording a payment */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Enregistrer un paiement</h2>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Dans la facture, cliquez sur <strong>Enregistrer un paiement</strong>.</li>
          <li>Saisissez le montant, la date, le mode de paiement (Virement bancaire, Tab, Carte bancaire, Espèces, PayPal, Stripe ou Autre) et, si vous le souhaitez, une référence ou des notes.</li>
          <li>Cliquez sur <strong>Enregistrer un paiement</strong>.</li>
        </ol>
        <Tip>
          Un paiement est dans la devise de la facture et ne peut pas dépasser le solde à régler.
        </Tip>
      </section>

      {/* Payments */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Paiements</h2>
        <p className="text-gray-600 mb-3">
          L’onglet <strong>Paiements</strong> de Paiements réunit tous les paiements au même endroit : ceux enregistrés sur des factures et ceux enregistrés sur des
          voyages. Chaque ligne indique la date, l’origine, la facture ou le voyage, le client, le montant, le mode de paiement
          et la référence, et ouvre la facture ou le voyage.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Filtrez par origine (paiements de factures ou de voyages) et par mode de paiement ; lancez une recherche.</li>
          <li><strong>Total reçu</strong> et <strong>Ce mois-ci</strong> ne comptent que les paiements finalisés, pas ceux en attente, échoués ou remboursés.</li>
          <li><strong>Ajouter un paiement</strong> enregistre un paiement pour une facture ou un voyage (il faut l’un ou l’autre).</li>
        </ul>
        <DocScreenshot src="/docs/invoices-payments/payments-list.webp" alt="Paiements, onglet Paiements : les paiements de factures et d’itinéraires réunis, avec les filtres d’origine et de mode de paiement" />
      </section>

      {/* Receipts */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Reçus</h2>
        <p className="text-gray-600 mb-3">
          L’onglet <strong>Reçus</strong> de Paiements (le lien <strong>Reçus</strong> du menu latéral) affiche un reçu pour chaque paiement de facture et chaque paiement de voyage finalisé, avec{' '}
          <strong>Total des reçus</strong>, <strong>Total reçu</strong> et <strong>Reçu ce mois-ci</strong>. Téléchargez un
          reçu, ou envoyez-le sur WhatsApp si le client a un numéro de téléphone. Un reçu se télécharge aussi depuis
          la page de la facture.
        </p>
        <DocScreenshot src="/docs/invoices-payments/receipts.webp" alt="Paiements, onglet Reçus, avec les cartes de totaux, la recherche et le reçu de chaque paiement à télécharger" />
      </section>

      {/* Receivables */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">À encaisser</h2>
        <p className="text-gray-600 mb-3">
          L’onglet <strong>Impayées</strong> de Factures (le lien <strong>À encaisser</strong> du menu latéral ; responsables et administrateurs). Ce que doivent les clients : toutes les factures envoyées qui ont un solde, regroupées <strong>Par client</strong> ou présentées{' '}
          <strong>Par facture</strong>. Les brouillons ne sont pas encore dus et n’y figurent pas.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Classées selon le nombre de jours écoulés depuis l’échéance : <strong>Non échu</strong>, <strong>1-30 jours</strong>, <strong>31-60 jours</strong> et <strong>Plus de 60 jours</strong>. Une facture sans échéance est non échue.</li>
          <li>Filtrez par ancienneté, lancez une recherche et ouvrez un client pour voir ses factures.</li>
          <li><strong>Envoyer un rappel</strong> ouvre un e-mail de rappel dans votre propre logiciel de messagerie (les rappels de l’application se trouvent dans la page Rappels de paiement).</li>
        </ul>
        <DocScreenshot src="/docs/invoices-payments/accounts-receivable.webp" alt="Factures, onglet Impayées : ce qui reste à encaisser, réparti par ancienneté" />
      </section>

      {/* To pay */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">À payer</h2>
        <p className="text-gray-600">
          Le premier onglet de Factures fournisseurs : ce que vous devez à chaque fournisseur pour vos réservations, et pour quand, avec des rappels et un
          relevé mensuel à leur envoyer. Les conditions de paiement, l’enregistrement des paiements et les anciens voyages sont expliqués dans{' '}
          <Link href={fr('/docs/supplier-payments')} className="text-primary-600 hover:underline">Paiements aux fournisseurs</Link>.
        </p>
      </section>

      {/* Payables */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Dépenses à payer</h2>
        <p className="text-gray-600 mb-3">
          L’onglet <strong>Dépenses à payer</strong> de Factures fournisseurs (le lien <strong>À payer</strong> du menu latéral). Ce que vous devez aux fournisseurs, d’après vos <Link href={fr('/docs/expenses-commissions')} className="text-primary-600 hover:underline">dépenses</Link>{' '}
          en attente ou approuvées. Une facture fournisseur à laquelle aucune dépense n’est associée n’apparaît pas ici : voir
          la section suivante.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>
            Une dépense est due à l’échéance de la facture fournisseur qui lui est associée, ou 14 jours après la date de la dépense si elle
            n’en a pas. L’ancienneté compte les jours écoulés depuis : <strong>Pas encore à échéance</strong>, <strong>1 à 30</strong>, <strong>31 à 60</strong> et{' '}
            <strong>Plus de 60 jours de retard</strong>.
          </li>
          <li>Trois vues : <strong>Par fournisseur</strong>, <strong>Par dépense</strong> et <strong>Historique des paiements</strong> (les 50 dernières dépenses payées).</li>
          <li>Filtrez par ancienneté, type de fournisseur et statut (En attente d’approbation, Approuvée) ; recherchez un fournisseur ou une dépense.</li>
          <li><strong>Approuver</strong> une dépense en attente, puis <strong>Marquer comme payée</strong>. Marquer ici une dépense comme payée ne marque pas sa facture fournisseur comme payée : réglez la facture fournisseur dans sa propre page (onglet Factures), ce qui règle aussi ses dépenses.</li>
        </ul>
        <DocScreenshot src="/docs/invoices-payments/accounts-payable.webp" alt="Factures fournisseurs, onglet Dépenses à payer : ce qui est dû, avec quel retard, et la liste par fournisseur" />
      </section>

      {/* Supplier invoices */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Factures fournisseurs</h2>
        <p className="text-gray-600 mb-3">
          L’onglet <strong>Factures</strong> de <strong>Factures fournisseurs</strong> : les factures que vos fournisseurs vous envoient, rapprochées de vos dépenses, approuvées et payées. Chaque facture a sa propre page.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-4 mb-2">En ajouter une</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>
            <strong>Nouvelle facture</strong>, puis saisissez les informations ou importez la facture (PDF, PNG, JPG, WebP ou GIF, 20 Mo
            au maximum) : l’IA remplit le fournisseur, le numéro, les dates, le montant, la taxe et la devise. Vérifiez-les, puis{' '}
            <strong>Créer</strong> ; le document importé est joint à la nouvelle facture.
          </li>
          <li>Si l’IA ne parvient pas à lire la devise, c’est à vous de la choisir : elle n’est jamais devinée. Le formulaire propose au départ la devise de votre agence.</li>
          <li>Le montant doit être supérieur à 0 ; les dates sont vérifiées.</li>
        </ul>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-2">Rapprocher, approuver, payer</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>
            <strong>Associer des dépenses</strong> &mdash; les dépenses que couvre cette facture. Seulement des dépenses en attente ou approuvées, dans la
            devise de la facture, et chaque dépense sur une seule facture. Quand leur total correspond à la facture (au centime près), elle est{' '}
            <strong>Rapprochée</strong> ; sinon, le rapprochement est <strong>Partiel</strong> ou présente un <strong>Écart</strong>.
          </li>
          <li><strong>Approuver</strong> &mdash; une facture rapprochée ou, après votre confirmation, une facture au rapprochement partiel ou avec un écart. Une facture sans aucune dépense associée ne peut pas être approuvée.</li>
          <li><strong>Marquer comme payée</strong> &mdash; une facture approuvée, avec une référence facultative. Les dépenses associées sont marquées comme payées en même temps ; si c’est impossible, la page l’indique.</li>
        </ol>
        <p className="text-gray-600 mt-3">
          Vous pouvez associer et dissocier des dépenses tant que la facture est reçue ou rapprochée. <strong>Contester</strong> est possible pour une facture qui n’est pas
          encore payée ; une facture contestée peut être <strong>résolue</strong> (elle redevient reçue) ou <strong>annulée</strong>. Toute facture pas
          encore payée peut être annulée.
        </p>
        <Tip>Les cartes comptent toutes les factures, avec le total par devise.</Tip>
        <DocScreenshot src="/docs/invoices-payments/supplier-invoices.webp" alt="Factures fournisseurs, onglet Factures : chaque facture avec son rapprochement, son statut et son montant" />
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/invoices-payments" language="fr" />
    </div>
  )
}
