// French copy of app/(public)/docs/supplier-rates/page.tsx. English as of: e44386c63e51
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/supplier-rates', 'fr')

export default function SupplierRatesDocPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Demander des tarifs aux fournisseurs</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-4">Demander des tarifs aux fournisseurs</h1>
      <p className="text-gray-600 mb-4">
        Avant de réserver un voyage, il vous faut souvent le prix et les disponibilités d’un hôtel, d’une croisière sur le Nil, d’une société de transport ou d’un guide. <strong>Demander des tarifs</strong> leur écrit depuis le voyage, avec les dates et les nombres déjà remplis, et garde leurs réponses avec le voyage.
      </p>
      <p className="text-gray-600 mb-4">
        Ce n’est pas la même chose que demander à un fournisseur de <em>confirmer</em> une prestation déjà réservée. Cela se fait depuis la réservation, avec un lien auquel il répond sur son téléphone : voir <Link href={fr('/docs/supplier-answers')} className="text-primary-600 hover:underline">Réponses des fournisseurs</Link>. Une demande de tarifs pose la question « Êtes-vous disponible, et à quel prix ? » ; une demande de confirmation dit « C’est réservé, merci de confirmer. »
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">D’où partent les demandes</h2>
        <p className="text-gray-600 mb-3">
          Les demandes de tarifs partent des tâches d’un voyage (voir <Link href={fr('/docs/tasks-departures')} className="text-primary-600 hover:underline">Tâches, départs et capacité</Link>). Ouvrez la tâche et cliquez sur <strong>Demander des tarifs</strong> :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Hébergement</strong> &mdash; les séjours à l’hôtel et les croisières sur le Nil du voyage, une demande pour chacun</li>
          <li><strong>Transport</strong> &mdash; les sociétés de transport du voyage, une demande par société</li>
          <li><strong>Guides</strong> &mdash; les guides du voyage, une demande par guide</li>
        </ul>
        <p className="text-gray-600">
          Chaque fournisseur est affiché avec l’e-mail enregistré : l’e-mail de réservation ou de contact du tarif, sinon celui du fournisseur. Un hôtel ou une croisière sans e-mail est grisé, avec <strong>Ajouter un e-mail</strong>. Une ligne de transport ou de guide sans fournisseur reste grisée tant que vous n’en avez pas choisi un dans le voyage.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Ce que dit la demande</h2>
        <p className="text-gray-600 mb-3">
          Cochez les fournisseurs à interroger. <strong>Détails</strong> montre ce qui sera demandé, rempli à partir du voyage ; modifiez-le avant l’envoi si besoin.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Hôtels</strong> &mdash; dates d’arrivée et de départ, voyageurs, chambres et pension</li>
          <li><strong>Croisières sur le Nil</strong> &mdash; dates d’embarquement et de débarquement, nuits, voyageurs et cabines</li>
          <li><strong>Sociétés de transport</strong> &mdash; toutes leurs lignes du voyage, chacune avec sa date et sa ville, le nombre de voyageurs et le véhicule</li>
          <li><strong>Guides</strong> &mdash; tous leurs jours du voyage, chacun avec sa date et sa ville, le nombre de voyageurs et la langue</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Pour le transport et les guides, vous pouvez modifier le nombre de voyageurs et le véhicule ou la langue. Les lignes et les dates viennent toujours du voyage. Le nom du client ne figure jamais dans la demande.
        </p>
        <p className="text-gray-600 mb-3">
          <strong>Interroger aussi</strong> ajoute jusqu’à trois autres fournisseurs de vos tarifs, pour comparer :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>des hôtels de la même ville et de la même catégorie</li>
          <li>des croisières sur le Nil de la même catégorie et de la même durée</li>
          <li>des sociétés de transport qui ont un tarif dans la même ville</li>
          <li>des guides qui ont un tarif dans la même ville et la même langue</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">L’envoi</h2>
        <p className="text-gray-600 mb-3">
          <strong>Voir l’e-mail</strong> le montre tel qu’il partira. Cliquez sur <strong>Envoyer</strong>. Chaque demande reçoit sa propre référence, par exemple <strong>RQ-4F2KM</strong>, ajoutée à la fin de l’objet. C’est grâce à elle que la réponse retrouve sa demande.
        </p>
        <p className="text-gray-600 mb-3">
          Les e-mails partent de l’adresse d’envoi de votre entreprise, signés de votre nom, et les réponses arrivent dans votre boîte e-mail connectée.
        </p>
        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Sur WhatsApp</h3>
        <p className="text-gray-600 mb-3">
          Beaucoup de sociétés de transport et de guides n’ont qu’un téléphone. Ceux qui n’ont pas d’e-mail sont interrogés <strong>sur WhatsApp</strong>. Quand l’e-mail et le téléphone sont enregistrés, c’est vous qui choisissez. Autoura n’envoie rien : l’application affiche le message avec sa référence, et vous l’envoyez depuis votre propre téléphone avec <strong>Ouvrir WhatsApp</strong> ou <strong>Copier</strong>. La demande est tout de même enregistrée, et vous la suivez comme les autres.
        </p>
        <p className="text-gray-600">
          Les hôtels et les croisières sont interrogés uniquement par e-mail.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quand ils répondent</h2>
        <p className="text-gray-600 mb-3">
          À chaque synchronisation de votre boîte e-mail, Autoura cherche les réponses. Une réponse est rattachée à sa demande :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li>grâce à la référence <strong>RQ</strong> dans son objet, ou</li>
          <li>sans référence, grâce à l’adresse de l’expéditeur, mais seulement si une seule demande envoyée à cette adresse attend une réponse. Deux demandes en cours auprès du même hôtel ne peuvent pas être distinguées : aucune n’est donc rattachée</li>
        </ul>
        <p className="text-gray-600 mb-3">
          Une réponse rattachée s’affiche sous sa demande, avec <strong>Ouvrir dans la boîte de réception</strong>. La demande passe à <strong>Réponse reçue</strong>, et la cloche de la personne qui l’a envoyée sonne.
        </p>
        <p className="text-gray-600">
          Quand un fournisseur répond sur WhatsApp ou par téléphone, cliquez sur <strong>Ils ont répondu</strong>, collez sa réponse, puis cliquez sur <strong>Enregistrer la réponse</strong>. Elle reste avec la demande, avec la mention <strong>Noté à la main</strong>.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Sans réponse, et relances</h2>
        <p className="text-gray-600 mb-3">
          Une demande restée sans réponse après <strong>24 heures</strong> passe à <strong>Sans réponse</strong>. Quand le voyage commence dans moins d’une semaine, le délai est de <strong>4 heures</strong>. Votre cloche sonne une fois : « Pas de réponse : &hellip; ».
        </p>
        <p className="text-gray-600 mb-3">Tant qu’une demande est en attente, vous pouvez utiliser :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Relancer</strong> &mdash; envoie par e-mail un court rappel avec le même objet, suivi de la première demande. Vous le voyez d’abord, exactement tel qu’il partira. Le délai repart de zéro. (Pour une demande par WhatsApp, utilisez <strong>Copier le message</strong> et renvoyez-le vous-même.)</li>
          <li><strong>Ils ont répondu</strong> &mdash; indique à la main que la réponse est arrivée</li>
          <li><strong>Ils ont refusé</strong> &mdash; ils ne peuvent pas assurer la prestation</li>
          <li><strong>Annuler</strong> &mdash; vous n’avez plus besoin de la réponse</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Enregistrer les prix</h2>
        <p className="text-gray-600 mb-3">
          Sous la réponse d’un hôtel ou d’une croisière, <strong>Reporter dans les tarifs</strong> ouvre le lecteur de grilles de tarifs, avec cette réponse et son fournisseur déjà choisis. Si les prix sont dans une pièce jointe, choisissez-la à cet endroit. Vérifiez les prix et enregistrez-les. La demande affiche alors <strong>Prix enregistrés dans vos tarifs</strong>.
        </p>
        <p className="text-gray-600">
          <strong>Reporter dans les tarifs</strong> n’existe pas pour le transport et les guides. Mettez leur prix à jour vous-même à partir de la réponse (voir <Link href={fr('/docs/tours-rates')} className="text-primary-600 hover:underline">Circuits et tarifs</Link>).
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Vos propres textes</h2>
        <p className="text-gray-600 mb-3">
          Autoura a un texte prévu pour chaque type de demande. Pour utiliser le vôtre, ajoutez un modèle dans <strong>Paramètres &rsaquo; Modèles de messages</strong> (voir <Link href={fr('/docs/message-templates')} className="text-primary-600 hover:underline">Modèles de messages</Link>) :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><strong>Demande de tarifs</strong> &mdash; hôtels</li>
          <li><strong>Demande de tarifs de croisière</strong> &mdash; croisières sur le Nil</li>
          <li><strong>Demande de tarifs de transport</strong> &mdash; sociétés de transport</li>
          <li><strong>Demande de tarifs de guide</strong> &mdash; guides</li>
        </ul>
        <p className="text-gray-600 mb-3">Ces champs se remplissent tout seuls :</p>
        <ul className="list-disc list-inside space-y-2 text-gray-700 mb-3">
          <li><code>{'{{supplier_name}}'}</code> &mdash; l’hôtel, le bateau, la société ou le guide</li>
          <li><code>{'{{check_in}}'}</code> et <code>{'{{check_out}}'}</code> &mdash; les dates (embarquement et débarquement pour une croisière ; pour le transport et les guides, <code>{'{{check_in}}'}</code> est le premier jour)</li>
          <li><code>{'{{nights}}'}</code> et <code>{'{{num_guests}}'}</code></li>
          <li><code>{'{{room_details}}'}</code> &mdash; les chambres ou les cabines, et <code>{'{{meal_plan}}'}</code></li>
          <li><code>{'{{service_list}}'}</code> &mdash; pour le transport et les guides : les prestations ou les jours, un par ligne, chacun avec sa date et sa ville</li>
          <li><code>{'{{requirements}}'}</code> &mdash; pour le transport et les guides : le véhicule ou la langue</li>
          <li><code>{'{{agent_name}}'}</code>, <code>{'{{company_name}}'}</code> et <code>{'{{company_phone}}'}</code> &mdash; qui fait la demande</li>
        </ul>
        <p className="text-gray-600">
          Une ligne dont tous les champs sont vides est supprimée : le fournisseur ne voit donc jamais « Pension : » sans rien après. La référence <strong>RQ</strong> est toujours ajoutée à l’objet ; aucun champ n’est nécessaire pour elle.
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Un agent IA qui demande pour vous</h2>
        <p className="text-gray-600 mb-3">
          Un <Link href={fr('/docs/ai-agents')} className="text-primary-600 hover:underline">agent IA</Link> peut faire ce travail. Donnez-lui le poste qui reçoit vos tâches <strong>Hébergement</strong>, <strong>Transport</strong> ou <strong>Guides</strong>, avec les autorisations <strong>Traiter ses tâches</strong> et <strong>Proposer des e-mails aux fournisseurs</strong>, et activez <strong>Travaille dans Autoura</strong>. Ensuite, pour chaque voyage :
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-3">
          <li>Il propose les demandes de tarifs, avec jusqu’à trois alternatives pour chacune. L’adresse, les dates, les voyageurs et les chambres viennent de vos données ; l’agent ne peut pas les définir. Le nom du client ne figure jamais dans l’e-mail</li>
          <li>Les propositions s’affichent sur la tâche, en attente d’approbation. Vous les approuvez dans <strong>Approbations</strong>, une par une ou toutes ensemble avec <strong>Voir les … et envoyer</strong>. Elles partent signées de votre nom</li>
          <li>Quand une réponse est rattachée à sa demande, l’agent la lit et écrit un court résumé en dessous : disponible ou non, le prix, la durée de l’option et les conditions d’annulation. Comparez-le à l’e-mail du fournisseur</li>
          <li>Si le fournisseur a posé une question, il propose une réponse. Si personne n’a répondu à temps, il propose une relance, une seule</li>
          <li>Il interroge les sociétés de transport et les guides uniquement par e-mail. Un fournisseur qui n’a qu’un téléphone est signalé dans sa note, pour qu’une personne l’interroge sur WhatsApp</li>
        </ol>
        <Tip>
          L’agent n’accepte jamais un prix, ne confirme jamais une chambre, n’enregistre jamais un tarif et ne modifie jamais un devis. Tout cela vous revient. Pour enregistrer les prix, utilisez <strong>Reporter dans les tarifs</strong>.
        </Tip>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/supplier-rates" language="fr" />
    </div>
  )
}
