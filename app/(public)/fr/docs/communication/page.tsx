// French copy of app/(public)/docs/communication/page.tsx. English as of: f75ab7f29fc2
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Tip, DocScreenshot } from '@/app/(public)/docs/layout'
import { DocPager } from '@/app/(public)/docs/pager'
import { docMetadata } from '@/app/(public)/docs/seo'
import { fr } from '@/lib/site/paths'

export const metadata = docMetadata('/docs/communication', 'fr')

export default function CommunicationPage() {
  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href={fr('/docs')} className="hover:text-primary-600 transition-colors">Aide</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">Communication</span>
      </nav>

      <h1 className="text-3xl font-bold text-gray-900 mb-6">Communication</h1>
      <p className="text-gray-600 mb-4">
        Tout ce qui vous sert à échanger avec les clients se trouve dans la section <strong>Communication</strong> du menu latéral, juste sous Tableau de bord et Rapports. Elle contient, dans l’ordre :
      </p>
      <ul className="list-disc list-inside space-y-1 text-gray-700 mb-4">
        <li><strong>Boîte de réception</strong> &mdash; tous les canaux au même endroit : WhatsApp, l’e-mail, le chat du voyage et le chat de votre site web</li>
        <li><strong>E-mail</strong> &mdash; votre Gmail connecté (l’onglet E-mail de la boîte de réception)</li>
        <li><strong>WhatsApp</strong> &mdash; les conversations WhatsApp (l’onglet WhatsApp de la boîte de réception)</li>
        <li><strong>Demandes</strong> &mdash; toutes les personnes qui vous ont sollicité : les résumés du concierge IA et les nouvelles demandes par e-mail, WhatsApp et site web (<Link href={fr('/docs/concierge-leads')} className="text-primary-600 hover:underline">guide</Link>)</li>
        <li><strong>Copilot</strong> &mdash; des réponses rédigées par l’IA (<Link href={fr('/docs/copilot')} className="text-primary-600 hover:underline">guide</Link>)</li>
        <li><strong>Modèles de messages</strong> (<Link href={fr('/docs/message-templates')} className="text-primary-600 hover:underline">guide</Link>)</li>
      </ul>
      <p className="text-gray-600 mb-4">
        Leurs réglages sont dans <strong>Paramètres</strong> : <strong>E-mail et signature</strong> (votre connexion Gmail et vos signatures, dans Compte), <strong>WhatsApp</strong> (dans Messagerie et intégrations, administrateurs), ainsi que Bibliothèque de contenus, Règles de rédaction, Instructions IA et Connaissances de Copilot (dans IA et contenus, administrateurs et responsables &mdash; <Link href={fr('/docs/content-library')} className="text-primary-600 hover:underline">guide</Link>).
      </p>
      <p className="text-gray-600 mb-8">
        Les utilisateurs en lecture seule ne voient pas la section Communication.
      </p>

      {/* Inbox tabs */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">La boîte de réception et ses onglets</h2>
        <p className="text-gray-600 mb-4">
          La <strong>Boîte de réception</strong> est une seule page, avec un onglet par canal : <strong>Toutes</strong>, <strong>E-mail</strong> et <strong>WhatsApp</strong>. Les liens <strong>Boîte de réception</strong>, <strong>E-mail</strong> et <strong>WhatsApp</strong> du menu latéral ouvrent chacun l’onglet correspondant, et une pastille sur les liens E-mail et WhatsApp signale ce qui est nouveau. Chaque onglet a sa propre adresse : un favori ou le lien d’une notification ouvre donc le bon. Les anciens liens vers Conversations ou vers la boîte WhatsApp mènent aux onglets Toutes et WhatsApp.
        </p>
      </section>

      {/* Conversations */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Tous les canaux</h2>
        <p className="text-gray-600 mb-4">
          L’onglet <strong>Toutes</strong> de la boîte de réception (anciennement Conversations) réunit dans une seule liste vos conversations WhatsApp, vos échanges d’e-mails, le <strong>chat du voyage</strong> (les messages que les voyageurs envoient depuis la page partagée de leur voyage) et le chat de votre site web. Vous voyez ainsi tous les échanges avec un client, quel que soit le canal.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Filtrez</strong> par canal (Tous les canaux, WhatsApp uniquement, E-mail uniquement, Chat du voyage uniquement, Chat du site web uniquement) et par statut (Actives, Archivées, Toutes), ou <strong>recherchez</strong> une conversation</li>
          <li><strong>Marquez comme suivies</strong> (l’étoile) les conversations à reprendre plus tard ; celles qui ne sont pas lues portent une pastille. Les e-mails lus, suivis et supprimés restent synchronisés avec Gmail dans les deux sens, et ouvrir une conversation marque son e-mail comme lu pour tous ceux qui partagent la boîte</li>
          <li><strong>Synchroniser les e-mails</strong> récupère les derniers messages de votre Gmail connecté</li>
          <li><strong>Répondez</strong> depuis la zone de saisie, en bas : pour WhatsApp, du texte avec des sauts de ligne et <strong>Améliorer</strong> (voir plus bas), les fichiers s’envoyant depuis l’onglet WhatsApp ; pour l’e-mail, un éditeur avec mise en forme, vos signatures et des pièces jointes, et <strong>Aperçu</strong> pour voir l’e-mail avant son départ. Les deux proposent la réponse suggérée par Copilot.</li>
          <li><strong>Chat du site web</strong> &mdash; quand un visiteur laisse une adresse e-mail ou un numéro de téléphone au concierge IA de votre site web, la conversation s’ouvre ici. Votre réponse s’affiche sur le site web, et l’IA s’arrête jusqu’à ce que vous lui rendiez la conversation. Voir <Link href={fr('/docs/chat-to-booking')} className="text-primary-600 hover:underline">De la conversation à la réservation</Link></li>
          <li><strong>La demande de voyage</strong> &mdash; au-dessus des messages : son étape, son devis, sa réservation et la personne qui s’en occupe, avec <strong>Établir un devis</strong> et <strong>Le client a dit oui</strong></li>
          <li><strong>Voir le client</strong> ouvre la fiche du client associé</li>
        </ul>
        <Tip>
          Pour que Créer un devis lise une conversation entière, ouvrez-la dans l’onglet <strong>WhatsApp</strong> ou <strong>E-mail</strong>.
        </Tip>
      </section>

      {/* WhatsApp Inbox */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">WhatsApp</h2>
        <p className="text-gray-600 mb-4">
          L’onglet <strong>WhatsApp</strong> de la boîte de réception. Quand un client écrit au numéro WhatsApp de votre entreprise, la conversation apparaît ici automatiquement et l’équipe est prévenue.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Utiliser l’onglet WhatsApp</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Cliquez sur <strong>WhatsApp</strong> dans le menu latéral (section Communication), ou sur l’onglet <strong>WhatsApp</strong> de la boîte de réception</li>
          <li>Le panneau de gauche liste les conversations avec le dernier message, son heure, le nombre de messages non lus et la personne à qui chacune est attribuée. Utilisez la <strong>recherche</strong> pour en trouver une, ou les onglets <strong>Toutes</strong>, <strong>Les miennes</strong> (celles qui vous sont attribuées) et <strong>Non attribuées</strong> pour filtrer.</li>
          <li>Cliquez sur une conversation pour l’ouvrir à droite ; elle est alors marquée comme lue</li>
          <li>Saisissez votre réponse dans la zone de message et envoyez-la. Les outils sont sous le texte : joindre un fichier, <strong>Suggérer une réponse</strong>, <strong>Améliorer</strong> et <strong>Traduire</strong>. Chaque message envoyé indique s’il est envoyé, distribué, lu ou en échec.</li>
        </ol>
        <p className="text-gray-600 mt-3">La liste s’actualise toute seule toutes les 15 secondes ; le bouton d’actualisation la met à jour immédiatement.</p>
        <p className="text-gray-600 mt-3">Certaines personnes utilisent un nom d’utilisateur WhatsApp et ne partagent pas leur numéro de téléphone. Leur conversation affiche leur nom et la mention <strong>Numéro de téléphone non communiqué</strong>, et vous répondez comme d’habitude. Si un message suivant apporte le numéro, il est ajouté à la même conversation et au même client.</p>
        <DocScreenshot src="/docs/communication/whatsapp-inbox.webp" alt="Boîte de réception, onglet WhatsApp : les conversations à gauche, et une conversation ouverte avec sa demande, une réponse prête à utiliser et une seule zone de message avec ses outils" />

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Dans une conversation</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Traduction par l’IA dans les deux sens</strong> &mdash; Cliquez sur <strong>Traduire</strong> sous la zone de message (le bouton indique <strong>Traduction activée</strong> tant qu’elle est active), puis choisissez la langue du client dans <strong>Envoyer en :</strong> et la vôtre dans <strong>Lire en :</strong>. Les messages reçus sont traduits pour vous, avec l’original en dessous, et <strong>Traduire</strong> / <strong>Voir l’original</strong> permet de passer de l’un à l’autre pour chaque message. Pendant que vous écrivez, l’aperçu <strong>Sera envoyé :</strong> montre le texte traduit qui partira.</li>
          <li><strong>Attribution</strong> &mdash; Le nom en haut à droite est celui de la personne qui s’occupe de la conversation. Cliquez dessus pour choisir <strong>M’en charger</strong>, <strong>Attribuer à</strong> un membre de l’équipe, ou <strong>Personne</strong>. <strong>Gérer l’équipe commerciale</strong> (en haut de la liste) ajoute les membres de l’équipe qui traitent les conversations WhatsApp et les indique comme Disponible ou Absent.</li>
          <li><strong>Qui a répondu</strong> &mdash; Vos messages affichent le nom de la personne qui les a envoyés, d’après son compte de connexion. La première personne qui répond à une conversation non attribuée en devient automatiquement responsable ; une conversation déjà attribuée le reste. Pour cela, votre compte doit être relié à votre fiche dans la liste de l’équipe. Si ce n’est pas le cas, une note jaune au-dessus des conversations le signale : les propriétaires, les administrateurs et les responsables y choisissent qui ils sont et cliquent sur <strong>C’est moi</strong> ; les autres demandent à un propriétaire ou à un administrateur d’inscrire leur e-mail de connexion sur leur fiche dans l’Annuaire du personnel.</li>
          <li><strong>Copilot IA</strong> &mdash; Si un brouillon est déjà prêt pour le dernier message, il s’affiche au-dessus de la zone de message ; sinon, cliquez sur <strong>Suggérer une réponse</strong>. <strong>Utiliser</strong> le place dans la zone de saisie pour que vous le modifiiez et l’envoyiez ; vous pouvez aussi l’ignorer.</li>
          <li><strong>Le client</strong> &mdash; cliquez sur le nom du client pour ouvrir sa fiche. S’il ne fait pas encore partie de vos clients, <strong>Ajouter comme client</strong> ouvre une nouvelle fiche avec le numéro de téléphone déjà rempli</li>
          <li><strong>Devis</strong> &mdash; La ligne au-dessus des messages montre la demande, avec <strong>Détails</strong> et <strong>Établir un devis</strong>, qui ouvre Créer un devis avec les détails du voyage que vous avez confirmés. Si votre entreprise ne fait pas lire ses conversations pour en tirer les détails du voyage, ce même bouton <strong>Établir un devis</strong> lit toute la conversation (voir plus bas)</li>
          <li><strong>Le menu &#8942;</strong> &mdash; ce dont vous avez besoin de temps en temps : <strong>Calculer le prix depuis cette conversation</strong>, <strong>Le programme d’abord</strong>, <strong>Historique</strong>, <strong>Bloquer le numéro</strong> et <strong>Supprimer la conversation</strong></li>
          <li><strong>Messages plus anciens</strong> &mdash; Une conversation s’ouvre sur ses 50 derniers messages. <strong>Afficher les messages plus anciens</strong>, en haut, en charge 50 de plus à chaque fois, jusqu’à la mention <strong>Début de la conversation</strong></li>
          <li><strong>Historique</strong> &mdash; Dans le menu &#8942; : montre ce qui s’est passé dans la conversation</li>
          <li><strong>Nouvelle conversation</strong> &mdash; Le <strong>+</strong> vert ouvre <strong>Nouvelle conversation</strong> : saisissez le numéro de téléphone et cliquez sur <strong>Démarrer la conversation</strong></li>
          <li><strong>Supprimer la conversation</strong> &mdash; Dans le menu &#8942; : masque la conversation dans la boîte de réception. Si le client écrit de nouveau, elle réapparaît.</li>
          <li><strong>Bloquer le numéro</strong> &mdash; (propriétaires, administrateurs et responsables) Dans le menu &#8942; : bloque le numéro, après votre confirmation. Dès lors, tout message de ce numéro à votre entreprise est ignoré. Rien n’est conservé et la cloche ne signale rien. Aucune demande n’est créée et l’IA ne répond pas. L’en-tête affiche une étiquette rouge <strong>Bloqué</strong>, et <strong>Débloquer le numéro</strong>, dans le même menu, annule le blocage. La conversation que vous avez déjà reste telle quelle. La liste des numéros bloqués par votre entreprise est dans Paramètres &rsaquo; WhatsApp &rsaquo; <strong>Numéros bloqués</strong>. Dans le WhatsApp de l’expéditeur, le message apparaît toujours comme distribué, car Autoura l’ignore au lieu de le refuser.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Écrire un message</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Les sauts de ligne sont conservés</strong> &mdash; <strong>Entrée</strong> envoie et <strong>Maj+Entrée</strong> passe à la ligne, comme dans WhatsApp Web. Un texte collé garde sa disposition, et <code>*gras*</code> s’affiche en gras sur le téléphone du client.</li>
          <li><strong>Messages longs</strong> &mdash; un message plus long que ce que WhatsApp autorise part en plusieurs messages, coupés à la fin d’un paragraphe, d’une ligne ou d’une phrase.</li>
          <li><strong>Améliorer</strong> &mdash; écrivez votre réponse à votre façon, dans n’importe quelle langue ou en les mélangeant, comme de simples notes. Choisissez ensuite un style (<strong>Professionnel et chaleureux</strong>, <strong>Court</strong>, <strong>Détaillé</strong> ou <strong>Formel</strong>) et cliquez sur <strong>Améliorer</strong>. La zone se remplit avec un message prêt à envoyer, dans la langue du dernier message du client. Rien ne part tant que vous n’avez pas cliqué sur Envoyer. <strong>Annuler</strong> rétablit vos notes, et un nouvel essai dans un autre style repart de vos notes. Améliorer n’ajoute ni prix, ni date, ni heure, ni nombre de personnes absents de vos notes ou de la conversation. S’il en apparaît un malgré tout, il vous est signalé pour vérification. Améliorer est disponible dans les onglets WhatsApp, E-mail et Toutes.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Quand vous pouvez écrire</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>24 heures</strong> &mdash; WhatsApp ne distribue un message saisi que dans les 24 heures qui suivent le dernier message de la personne. La conversation vous prévient quand il reste moins de 4 heures. Ensuite, seul un modèle approuvé par WhatsApp peut partir : <strong>Envoyer une relance</strong> apparaît au-dessus de la zone de message, et un devis, une confirmation de réservation ou un message à un guide ou à un fournisseur part avec le modèle approuvé prévu pour cela, si vous en avez un. Sans modèle, rien n’est envoyé et Autoura vous dit pourquoi. Si votre entreprise a changé de numéro WhatsApp, les 24 heures ne comptent qu’à partir des messages écrits au numéro que vous utilisez maintenant.</li>
          <li><strong>Vos modèles</strong> &mdash; Paramètres &rsaquo; Messagerie et intégrations &rsaquo; WhatsApp les range par usage (relance, devis prêt, réservation confirmée, demande à un fournisseur) et par langue, avec la décision de WhatsApp pour chacun. La langue du client est utilisée si vous avez le modèle dans cette langue, sinon l’anglais.</li>
          <li><strong>STOP</strong> &mdash; quand une personne écrit seulement STOP, ou l’équivalent dans sa langue, elle reçoit un unique message qui confirme que c’est fait, et votre équipe en est informée. Plus rien ne peut lui être envoyé par WhatsApp tant qu’elle ne vous a pas réécrit, et la conversation l’indique. Elle ne reçoit plus non plus d’offres ni de relances par e-mail. Les messages concernant un voyage qu’elle a réservé continuent de partir par e-mail.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Messages vocaux, photos et fichiers</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Ce que les clients envoient s’affiche dans la conversation</strong> &mdash; un message vocal s’écoute sur place, une photo ou une vidéo s’affiche (cliquez sur une photo pour l’ouvrir en taille réelle), et tout autre fichier, comme un PDF, apparaît avec son nom et un lien <strong>Ouvrir</strong>. Chaque photo, vidéo et document a aussi un lien <strong>Télécharger</strong>, qui l’enregistre sous son propre nom de fichier. Autoura garde sa propre copie de chaque fichier envoyé par un client. Tous les fichiers s’ouvrent par Autoura, qui vérifie d’abord que vous avez le droit de voir la conversation.</li>
          <li><strong>Envoyer un fichier</strong> &mdash; le trombone de la zone de message, dans l’onglet WhatsApp, joint une photo (JPG, PNG, jusqu’à 5 Mo), une vidéo (MP4), un PDF, un fichier Word, Excel, PowerPoint, texte ou CSV (jusqu’à 16 Mo). Le texte que vous avez saisi l’accompagne comme légende.</li>
          <li><strong>Les messages vocaux deviennent du texte</strong> &mdash; le message vocal d’un client est retranscrit automatiquement quelques secondes après son arrivée, en arabe, en anglais et dans la plupart des autres langues, et le texte apparaît sous le lecteur. Quand la traduction est activée, la transcription est traduite comme un message écrit. Copilot et le résumé de la conversation la lisent aussi : une question posée uniquement à l’oral reçoit donc quand même un brouillon de réponse. Les messages vocaux antérieurs à l’arrivée de la transcription ont un bouton <strong>Transcrire</strong> ; en cas d’échec, cliquez sur <strong>Réessayer</strong>.</li>
          <li><strong>Envoyer un message vocal</strong> &mdash; quand la zone de message est vide, le bouton vert est un <strong>micro</strong>. Cliquez dessus (la première fois, le navigateur demande l’autorisation d’utiliser votre micro), parlez, puis appuyez sur le carré pour arrêter ; 5 minutes au maximum. Réécoutez-vous, puis cliquez sur <strong>Envoyer</strong> ou jetez l’enregistrement avec la corbeille. Il arrive comme un message vocal WhatsApp ordinaire. L’enregistrement fonctionne dans Chrome, Edge, Firefox et Safari 18.4 ou version ultérieure.</li>
        </ul>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Votre numéro WhatsApp</h3>
        <p className="text-gray-600 mb-3">
          <strong>Paramètres &rsaquo; Messagerie et intégrations &rsaquo; WhatsApp</strong> (administrateurs) affiche le numéro que voient vos clients, sous <strong>Votre numéro WhatsApp</strong> :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Votre propre numéro</strong> &mdash; Tous les messages qu’il reçoit arrivent à votre entreprise, même ceux d’une personne qui n’avait jamais écrit : elle est ajoutée à vos clients comme nouveau <strong>Prospect</strong>, et tout ce que vous envoyez part de votre numéro. L’équipe d’Autoura vous aide à le connecter. Si la page affiche <strong>Connecter WhatsApp</strong>, un administrateur peut le faire : préparez un compte Facebook, la raison sociale et le site web de votre entreprise, un numéro qui n’est pas utilisé sur WhatsApp en ce moment et une carte de paiement. Meta vous facture directement les messages payants.</li>
          <li><strong>Le numéro partagé de la plateforme</strong> &mdash; Les réponses de vos clients existants vous parviennent, mais une personne qui y écrit pour la première fois ne peut pas être rattachée à votre entreprise. Demandez votre propre numéro à l’équipe d’Autoura.</li>
        </ul>
        <p className="text-gray-600 mt-3">
          La même page propose <strong>Tester la connexion</strong>, qui envoie un message de test depuis votre numéro à un téléphone qui vous a écrit dans les dernières 24 heures, et <strong>Messages envoyés</strong>, le nombre de messages envoyés chaque mois par votre entreprise, par type.
        </p>
        <p className="text-gray-600 mt-3">
          <strong>Modèles WhatsApp</strong>, sur la même page, liste les modèles de messages de votre compte WhatsApp avec la décision de WhatsApp pour chacun : approuvé, en attente, ou refusé avec le motif. Les propriétaires et les administrateurs peuvent cliquer sur <strong>Nouveau modèle</strong> : donnez-lui un nom, une langue et un type (service ou marketing), écrivez le message avec des champs à remplir comme {'{{1}}'} et {'{{2}}'}, donnez un exemple pour chaque champ, puis cliquez sur <strong>Envoyer à WhatsApp pour approbation</strong>. Le formulaire vérifie les règles de WhatsApp avant l’envoi. Il faut pour cela que votre propre numéro soit connecté par Meta ; la page vous indique si ce n’est pas le cas. Précisez à quoi sert le modèle et ce qui va dans chaque champ, et Autoura l’utilisera dès que WhatsApp l’aura approuvé.
        </p>
        <Tip>
          Les factures, les devis, les reçus et les rappels s’envoient par WhatsApp depuis leurs propres pages (pour une facture, sa page de détail), et non depuis la boîte de réception.
        </Tip>
      </section>

      {/* A conversation into the Quote Builder */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Chiffrer toute une conversation</h2>
        <p className="text-gray-600 mb-4">
          La demande d’un client peut passer dans <strong>Créer un devis</strong> (la grille de prix), qui la lit, organise le voyage jour par jour et calcule le prix de chaque journée à partir de vos tarifs. Elle peut aussi devenir d’abord un <Link href={fr('/docs/itinerary-creation')} className="text-primary-600 hover:underline">programme de voyage</Link> : les journées sans prix, à valider avec le client avant de les chiffrer.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Comment faire</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Dans une conversation WhatsApp, ouvrez le menu <strong>&#8942;</strong> et choisissez <strong>Calculer le prix depuis cette conversation</strong>. Dans l’onglet E-mail de la boîte de réception, cliquez sur l’icône violette en forme d’étincelles de l’e-mail, puis sur <strong>Chiffrer maintenant</strong>. <strong>Le programme d’abord</strong>, aux mêmes endroits, crée plutôt un programme de voyage.</li>
          <li>Créer un devis s’ouvre et lit la demande : les journées et leurs villes, le nombre de voyageurs, la date de début, la nationalité, le nom du voyage et le nom du client sont remplis pour vous</li>
          <li>À partir d’un e-mail, l’adresse du client est remplie aussi, même quand l’e-mail vient de chez vous : un formulaire de site web envoyé depuis votre propre adresse, ou une demande qu’un collègue a transférée à une autre de vos boîtes. Les adresses de votre entreprise ne sont jamais utilisées. Si l’e-mail ne cite aucun client, le champ reste vide et c’est à vous de le remplir.</li>
          <li>Vérifiez chaque journée, ajustez les prestations, la catégorie et la marge, puis cliquez sur <strong>Enregistrer</strong></li>
        </ol>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Le client dans votre CRM</h3>
        <p className="text-gray-600 mb-4">
          À l’enregistrement, l’itinéraire et le devis sont rattachés à un client du CRM. Si la conversation est déjà liée à un client, c’est lui qui est utilisé (une étiquette verte <strong>Client du CRM</strong> apparaît dans la grille). Sinon, la grille cherche un client avec le même e-mail, puis avec le même téléphone. S’il n’y en a pas, un nouveau <strong>Prospect</strong> est créé à partir du nom et de l’e-mail ou du téléphone, et une conversation WhatsApp qui n’a pas encore de client lui est liée. Les devis B2B ne créent jamais de prospect.
        </p>
        <Tip>
          Si vous changez l’e-mail ou le téléphone dans la grille, l’enregistrement se fait sur le client à qui appartiennent ces nouvelles coordonnées ; corriger l’orthographe du nom conserve le même client. L’adresse de votre propre bureau n’est jamais enregistrée comme e-mail du client.
        </Tip>
      </section>

      {/* Email Inbox */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">E-mail</h2>
        <p className="text-gray-600 mb-4">
          L’onglet <strong>E-mail</strong> de la boîte de réception (le lien <strong>E-mail</strong> du menu latéral) est le Gmail de votre entreprise, dans Autoura.
        </p>

        <h3 className="text-lg font-medium text-gray-900 mb-3">Connecter Gmail</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Allez dans <strong>Paramètres &rsaquo; Compte &rsaquo; E-mail et signature</strong>, ou cliquez sur <strong>Connectez votre Gmail</strong> dans un onglet E-mail vide</li>
          <li>Dans l’onglet <strong>Connexion</strong>, cliquez sur <strong>Connecter Gmail</strong></li>
          <li>Connectez-vous avec votre compte Google et accordez toutes les autorisations demandées</li>
        </ol>

        <h3 className="text-lg font-medium text-gray-900 mt-6 mb-3">Utiliser l’onglet E-mail</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Qui a répondu</strong> &mdash; quand l’équipe partage une même boîte, une conversation ouverte affiche le nom de la personne qui a envoyé chaque réponse, et <strong>Suivie par</strong> indique la première personne à y avoir répondu. Une réponse écrite dans Gmail même, hors d’Autoura, n’a pas de nom : seul Autoura sait qui est connecté.</li>
          <li><strong>Dossiers</strong> &mdash; Boîte de réception, Envoyés et Brouillons, plus vos propres dossiers (vos libellés Gmail). <strong>Nouveau dossier</strong> en crée un ; <strong>Déplacer vers un dossier</strong> classe un e-mail.</li>
          <li><strong>Filtres</strong> &mdash; <strong>Professionnels</strong> (le choix par défaut : il écarte les Promotions, Réseaux sociaux et Forums de Gmail et les expéditeurs automatiques, comme les adresses no-reply ; les e-mails de vos clients, partenaires et fournisseurs s’affichent toujours), <strong>Tout</strong>, <strong>Non lus</strong> et <strong>Suivis</strong> ; ou <strong>Rechercher un e-mail</strong></li>
          <li><strong>Actions</strong> &mdash; Archiver, Supprimer (place l’e-mail dans la corbeille de Gmail), marquer comme lu ou non lu, et marquer comme suivi. Ces actions sont synchronisées avec Gmail dans les deux sens : ce que vous faites dans Gmail apparaît ici à la synchronisation suivante. Les e-mails supprimés sont masqués, pas effacés.</li>
          <li><strong>Rédiger</strong>, <strong>Répondre</strong> et <strong>Transférer</strong> dans un éditeur avec mise en forme (styles, liens, images). L’e-mail auquel vous répondez ou que vous transférez reste à part, sous la zone de saisie, et part tel quel : <strong>Modifier</strong> le place dans l’éditeur, <strong>Retirer</strong> envoie le message sans lui. Un e-mail transféré montre son texte complet, et les images contenues dans un e-mail s’affichent.</li>
          <li><strong>Aperçu</strong> &mdash; montre l’e-mail exactement comme il arrivera ; <strong>Envoyer</strong> l’envoie, <strong>Retour</strong> revient à l’éditeur</li>
          <li><strong>Copilot IA</strong> &mdash; quand vous répondez, <strong>Suggérer une réponse</strong> rédige un brouillon ; <strong>Utiliser</strong> le place dans l’e-mail pour que vous le modifiiez et l’envoyiez</li>
          <li><strong>Améliorer</strong> &mdash; réécrit ce que vous avez saisi sous forme d’e-mail abouti, dans la langue du dernier e-mail du client. Votre signature et l’e-mail cité restent tels quels.</li>
          <li><strong>Traduire</strong> &mdash; affiche un e-mail reçu dans la langue de votre choix</li>
          <li><strong>Liens</strong> &mdash; les adresses web, les adresses e-mail et les numéros de téléphone internationaux d’un e-mail sont cliquables, ici, dans sa traduction et dans l’onglet Toutes</li>
          <li><strong>Modèles</strong> &mdash; Insérez un modèle de message pendant la rédaction ; ses champs se remplissent à partir du client, du partenaire ou de l’itinéraire</li>
          <li><strong>Signatures</strong> &mdash; Votre signature par défaut est ajoutée automatiquement ; choisissez-en une autre dans le menu Signatures</li>
          <li><strong>Pièces jointes</strong> &mdash; Téléchargez ce qu’un client a envoyé ; dans l’onglet Toutes, les PDF, les images et les fichiers texte s’ouvrent aussi dans le navigateur</li>
          <li><strong>Lier à un client</strong> &mdash; Rattachez l’e-mail à la fiche d’un client</li>
        </ul>
        <DocScreenshot src="/docs/communication/email-inbox.webp" alt="Boîte de réception, onglet E-mail, avec la liste des messages : l’expéditeur, l’objet et un extrait de chaque e-mail" />
      </section>

      {/* Copilot */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Copilot (réponses rédigées par l’IA)</h2>
        <p className="text-gray-600 mb-3">
          Copilot rédige des réponses aux messages reçus ; vous vérifiez chacune avant son envoi. Ses pages :
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Copilot</strong> (Communication) &mdash; La file des réponses à vérifier : <strong>Approuver</strong> et <strong>Envoyer</strong> un brouillon WhatsApp (pour un brouillon d’e-mail, <strong>Approuver et ouvrir pour l’envoi</strong> : il s’ouvre dans l’onglet Toutes de la boîte de réception, déjà rempli, et c’est vous qui l’envoyez), le <strong>Rédiger de nouveau</strong> ou le <strong>Refuser</strong>. Choisissez le ton : professionnel, chaleureux ou formel.</li>
          <li><strong>Connaissances de Copilot</strong> (Paramètres &rsaquo; IA et contenus) &mdash; Les questions fréquentes, les conditions et les informations sur les circuits dont Copilot se sert</li>
          <li><strong>Paramètres de Copilot</strong> (Paramètres &rsaquo; IA et contenus, administrateurs) &mdash; Y compris la rédaction des réponses d’avance, dès l’arrivée des messages</li>
          <li><strong>Rapports &rsaquo; Copilot</strong> (onglet pour les administrateurs et les responsables) &mdash; Le nombre de brouillons et combien sont acceptés</li>
        </ul>
        <p className="text-gray-600 mt-3">
          Les brouillons de Copilot ne partent jamais tout seuls. Un seul réglage, désactivé tant qu’un administrateur ne l’active pas, répond sans vérification : <strong>Répondre automatiquement aux demandes d’excursions d’une journée en groupe</strong>. Voir le <Link href={fr('/docs/copilot')} className="text-primary-600 hover:underline">guide de Copilot IA</Link>.
        </p>
      </section>

      {/* Signatures */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Réglages de l’e-mail et de la signature</h2>
        <p className="text-gray-600">
          <strong>Paramètres &rsaquo; Compte &rsaquo; E-mail et signature</strong> est une seule page avec trois onglets : <strong>Connexion</strong> (connecter ou déconnecter votre Gmail), <strong>Signatures</strong> (vos signatures personnelles) et <strong>Modèles</strong> (vos modèles d’e-mail). La signature par défaut est ajoutée automatiquement quand vous rédigez un e-mail ou répondez dans l’onglet E-mail ou Toutes de la boîte de réception.
        </p>
      </section>

      {/* Concierge */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Demandes</h2>
        <p className="text-gray-600">
          <strong>Demandes</strong>, dans la section Communication, est une seule liste de toutes les personnes qui vous ont sollicité : les résumés de projets de voyage du <strong>Concierge IA</strong> de votre site web, et les nouvelles personnes qui ont écrit par e-mail, par WhatsApp ou avec le formulaire de votre site web. Filtrez par origine et par étape : <strong>Demandes</strong> ou <strong>Devenus clients</strong> (les personnes qui ont réservé). Faites avancer les résumés du concierge par les étapes À examiner, En cours et Répondue, et transformez-les en itinéraire avec <strong>Créer l’itinéraire</strong>. Voir le <Link href={fr('/docs/concierge-leads')} className="text-primary-600 hover:underline">guide des demandes</Link>.
        </p>
      </section>

      {/* Support */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Besoin d’aide ?</h2>
        <p className="text-gray-600">
          Utilisez le bouton flottant du <strong>chat d’assistance</strong> (en bas à droite de chaque page) pour écrire à l’équipe d’assistance d’Autoura ; nous répondons dans le chat et par e-mail.
        </p>
      </section>

      {/* Previous / next — from the docs order (pager.tsx) */}
      <DocPager href="/docs/communication" language="fr" />
    </div>
  )
}
