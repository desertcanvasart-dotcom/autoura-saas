// French copy of app/(public)/docs/customer-language/page.tsx. English as of: 2a6ed07d11b8
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/customer-language', 'fr')

export default function CustomerLanguageDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Langue du client</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Langue du client</h1>
      <p className="text-gray-600 mb-4">
        Le devis d’un client peut partir dans la langue qu’il lit. Le PDF, la{' '}
        <Link href={fr('/docs/quote-trip-page')} className="text-primary-600 hover:underline">page du devis</Link>, la page du voyage après
        la réservation, et l’e-mail ou le message WhatsApp qui l’accompagne sont tous dans cette langue. Vous lisez et approuvez chaque phrase
        avant tout envoi : rien n’arrive donc chez un client sans avoir été vérifié.
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les langues</h2>
        <p className="text-gray-600 mb-3">
          Anglais, espagnol, français, allemand, italien, japonais, portugais (Brésil), néerlandais, russe, chinois (simplifié) et
          coréen. Les mots qu’Autoura imprime lui-même (« Prix par personne », « Ce qui est inclus », les
          lignes sur l’acompte et la validité) sont écrits une fois pour chaque langue. Le texte propre à votre voyage, comme son nom,
          le récit, les notes et les lignes de prix, est traduit pour chaque devis.
        </p>
        <p className="text-gray-600 mb-3">
          Les dates et les prix s’écrivent comme le veut chaque langue : « 15 de enero » et « 1.250,00 US$ »
          en espagnol, « 2027年1月15日 » en chinois.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Mettre un devis dans une autre langue</h2>
        <p className="text-gray-600 mb-3">
          Sur le devis d’un client, l’encadré <strong>Langue du client</strong> indique la langue dans laquelle le client lit le devis.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Choisissez la langue. Si une autre langue est enregistrée pour le client, l’encadré le signale : cliquez sur <strong>L’utiliser</strong>. Choisir une langue l’enregistre aussi dans la fiche du client</li>
          <li>Cliquez sur <strong>Traduire</strong>. L’IA prépare chaque phrase que le client lira</li>
          <li>Lisez chaque phrase à côté de son texte anglais. Modifiez celles que vous voulez, puis cliquez sur <strong>Approuver</strong>, ou sur <strong>Approuver les N telles quelles</strong> pour celles qui vous conviennent comme elles sont</li>
          <li>Quand toutes les phrases sont approuvées, l’encadré indique <strong>Prêt</strong>, et le devis part dans cette langue</li>
        </ol>
        <div className="max-w-[360px] mx-auto"><DocScreenshot src="/docs/customer-language/card.webp" alt="L’encadré Langue du client d’un devis : chaque phrase en anglais avec son texte espagnol en dessous, trois approuvées et quatre à vérifier" /></div>
        <p className="text-gray-600 mb-3">
          Tant que toutes les phrases ne sont pas approuvées, le devis ne peut pas être envoyé dans cette langue. Une phrase est traduite une seule fois pour votre
          entreprise : le devis suivant qui contient la même phrase la trouve déjà approuvée, et vous ne vérifiez que ce qui est nouveau.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La vérification</h2>
        <p className="text-gray-600 mb-3">
          Chaque traduction est comparée à son texte anglais avant que vous la voyiez. Elle doit garder les mêmes nombres, les mêmes prix et
          devises, les mêmes mois et jours de la semaine. Une traduction qui change l’un d’eux est redemandée ; si elle échoue
          encore, elle est marquée <strong>Échec de la vérification</strong> et précise ce qui diffère. Quand vous modifiez une phrase vous-même, la même
          vérification a lieu avant qu’elle puisse être approuvée.
        </p>
        <Tip>
          La vérification protège les faits, pas le style. Lisez chaque phrase comme le ferait votre client.
        </Tip>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce que reçoit le client</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Le PDF du devis</strong>, avec des polices adaptées à chaque langue, chinois et coréen compris</li>
          <li><strong>La page du devis</strong>, avec un bouton pour la lire en anglais</li>
          <li><strong>La page du voyage</strong> après la réservation : les jours, l’équipe, les documents et les messages</li>
          <li><strong>L’e-mail ou le message WhatsApp</strong> qui accompagne le devis, et les relances standard</li>
        </ul>
        <DocScreenshot src="/docs/customer-language/quote-page.webp" alt="La page du devis en espagnol, avec Read in English en haut" />
        <p className="text-gray-600 mb-3">
          Si vous modifiez le devis ou le voyage après l’approbation, ou si vous approuvez ou retirez le récit de la page du voyage, les phrases modifiées sont nouvelles et doivent être approuvées de nouveau. Si vous approuvez une liste qui a changé entre-temps, Autoura vous dit combien de phrases ne figurent plus dans le devis et affiche les phrases actuelles. D’ici
          là, le client voit le texte anglais, jamais une ancienne traduction.
        </p>
        <p className="text-gray-600 mb-3">
          Si vous affichez <Link href={fr('/docs/quote-trip-page')} className="text-primary-600 hover:underline">les catégories d’hôtel jusqu’à l’acompte</Link>, vous approuvez les phrases avec les catégories. Une fois l’acompte payé, les phrases qui nomment maintenant les hôtels sont nouvelles et doivent être approuvées de nouveau.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Modifier le message</h2>
        <p className="text-gray-600 mb-3">
          Dans la fenêtre <strong>Envoyer</strong>, <strong>Le message</strong> montre ce que le client recevra, dans sa langue.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>E-mail :</strong> modifiez l’objet et le début (la formule d’appel et le premier paragraphe). Le récapitulatif du prix, le bouton vers le devis et la conclusion restent conformes au devis</li>
          <li><strong>WhatsApp :</strong> modifiez tout le texte. <strong>{'{link}'}</strong> marque l’emplacement du lien vers le devis. Si vous le supprimez, le lien est ajouté à la fin</li>
          <li><strong>Revenir au texte standard</strong> annule vos modifications</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Les réponses de Copilot</h2>
        <p className="text-gray-600 mb-3">
          Quand le dernier devis d’un client ou sa fiche est dans une autre langue,{' '}
          <Link href={fr('/docs/copilot')} className="text-primary-600 hover:underline">Copilot</Link> prépare ses réponses dans cette
          langue, même si le client vous écrit en anglais. Il ne change de langue que si le client le demande ou écrit dans une troisième.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Bon à savoir</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>Seulement pour les devis des clients. Les devis et les grilles de tarifs des partenaires (B2B) restent en anglais</li>
          <li>Les factures, les reçus, les contrats, les itinéraires et les programmes de voyage peuvent être en espagnol, en français ou en japonais ; pour toute autre langue, ils sont en anglais</li>
          <li>Les mots qu’Autoura imprime lui-même ont été préparés avec l’IA et sont en cours de relecture par des personnes dont c’est la langue maternelle. Si un mot sonne mal dans la langue de vos clients, dites-le-nous</li>
        </ul>
      </section>

      <DocPager href="/docs/customer-language" language="fr" />
    </div>
  )
}
