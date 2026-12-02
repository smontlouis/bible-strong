import type { Locale } from '../locales'

export type LegalDocumentContent = {
  title: string
  introduction: string
  sections: {
    id: string
    title: string
    paragraphs: string[]
    items?: string[]
    links?: { label: string; href: string }[]
  }[]
}

export const privacyContent: Record<Locale, LegalDocumentContent> = {
  fr: {
    title: 'Politique de confidentialité',
    introduction: 'Cette politique décrit les traitements liés au site Bible Strong, à l’application mobile, à l’application web et à l’application de bureau. Le Studio 316 est le responsable du traitement. Les données utilisées dépendent des fonctionnalités que vous utilisez et de votre connexion à un compte.',
    sections: [
      {
        id: 'account', title: 'Compte et données d’étude',
        paragraphs: ['La création d’un compte permet de retrouver vos données synchronisées. Selon votre mode de connexion, nous traitons votre identifiant de compte, votre adresse e-mail, son statut de vérification, votre nom d’affichage, votre photo de profil et le fournisseur de connexion. L’authentification est assurée par Google Firebase.', 'Les notes, surlignages, annotations, favoris, étiquettes, liens, études et paramètres d’espace de travail associés au compte peuvent être enregistrés et synchronisés. Les données créées sans compte restent dans le stockage local ; elles peuvent être rattachées à un nouveau compte lors de sa création. Les ressources bibliques téléchargées sont également conservées sur votre appareil.'],
      },
      {
        id: 'sharing', title: 'Études publiées et partage',
        paragraphs: ['Lorsque vous publiez une étude, son contenu et les informations d’auteur associées deviennent accessibles sur une page publique. Toute personne disposant du lien peut les consulter et les partager. Évitez d’y inclure des informations privées concernant vous-même ou d’autres personnes.', 'Dépublier une étude retire son accès public dans Bible Strong. Cela ne supprime pas les copies ou exports déjà enregistrés par des tiers. La suppression du compte déclenche aussi la suppression de ses études, privées ou publiées, et de leurs aperçus hébergés par Bible Strong.'],
      },
      {
        id: 'search', title: 'Recherches et statistiques de recherche',
        paragraphs: ['Une recherche en ligne transmet sa formulation au service de recherche afin de trouver des ressources. La recherche sémantique peut faire traiter cette formulation par Cloudflare Workers AI pour en calculer une représentation numérique.', 'Un dispositif distinct mesure les recherches dans les ressources bibliques et le premier résultat ouvert. Il enregistre notamment la formulation recherchée, la langue, les sources interrogées et le nombre de résultats, sans identifiant de compte, d’installation, d’appareil ou de session dans ces événements. Les adresses e-mail, numéros de téléphone, URL et certains secrets reconnaissables sont masqués avant leur enregistrement ; ce filtrage ne garantit pas la suppression de toute information personnelle saisie librement.', 'Les recherches limitées aux notes, études et liens personnels sont exclues de ces statistiques. Les recherches hors ligne ne sont pas enregistrées dans ce dispositif. Évitez de saisir des informations personnelles dans une recherche de ressources.'],
      },
      {
        id: 'analytics', title: 'Mesure d’utilisation et diagnostic',
        paragraphs: ['L’application (iOS, Android, web et bureau) utilise Google Analytics pour Firebase pour mesurer son audience : utilisateurs actifs, sessions, écrans ouverts, version de l’application, appareil et pays. Ces mesures peuvent être associées à l’identifiant de votre compte. Elle utilise aussi PostHog, hébergé dans l’Union européenne, pour mesurer son utilisation en détail : connexion et inscription, étapes de la découverte de l’application, écrans ouverts, temps d’écoute de la Bible audio par enregistrement, usage de l’assistant, consultation de l’offre Premium et achats, méditations, plans et notes. Seule une partie des appareils, tirée au hasard, est mesurée. Ces événements peuvent être associés à l’identifiant de votre compte et indiquent l’appareil, le système, la version de l’application et le pays. Ils ne contiennent aucun texte saisi : ni vos questions à l’assistant, ni vos notes, recherches ou commentaires ; une question est mesurée par sa longueur et le type de page concerné. Il n’y a ni enregistrement de session ni capture automatique des interactions. Sur le web, PostHog conserve son identifiant dans le stockage du navigateur, sans cookie. Les versions de l’application antérieures à décembre 2026 envoyaient aussi à Google Analytics pour Firebase des événements comme la connexion, l’inscription, la création de notes, la progression de lecture et l’écoute audio. Cette mesure est distincte des statistiques de recherche décrites plus haut.', 'Sentry reçoit des rapports d’erreur et des informations techniques sur le fonctionnement de l’application. Ces rapports peuvent être associés à votre identifiant et à votre adresse e-mail ; sur le web, des informations de profil peuvent également être jointes. Les services d’hébergement et de sécurité traitent aussi les informations nécessaires aux connexions, telles que l’adresse IP, le navigateur, les horaires et les requêtes.', 'Le site public et l’application web utilisent Cloudflare Web Analytics pour mesurer la fréquentation et les performances des pages : pages vues, provenance des visites, pays, navigateur et temps de chargement. Cette mesure fonctionne sans cookie ni stockage dans le navigateur, et ses résultats sont présentés de façon agrégée. Cloudflare indique ne pas identifier les visiteurs à partir de leur adresse IP ou de leur navigateur.', 'Le site public ne charge pas Google Analytics. L’application web, les services de paiement et les contenus tiers ont leurs propres traitements décrits dans cette politique.'],
      },
      {
        id: 'assistant', title: 'Assistant d’étude IA',
        paragraphs: ['Lorsque cette fonctionnalité est disponible et que vous envoyez une question, votre message, l’historique nécessaire à la conversation et le contexte de lecture joint sont transmis au service de l’assistant, hébergé par Cloudflare, pour produire une réponse. Le contexte peut contenir une référence biblique ou des extraits de la ressource éditoriale ouverte. Un historique long peut aussi être transmis pour en produire un résumé.', 'Le service fait traiter ces éléments par des modèles d’intelligence artificielle, exécutés chez notre hébergeur ou chez des fournisseurs de modèles joints par un service d’acheminement. Ces fournisseurs sont choisis parmi ceux qui ne conservent pas les requêtes et ne les utilisent pas pour entraîner leurs modèles. La dictée transmet de la même façon l’enregistrement de votre voix, pour le transcrire. La liste à jour de ces prestataires vous est communiquée sur demande.', 'Vos conversations et leurs résumés sont enregistrés avec votre compte dans Google Firebase et synchronisés entre vos appareils. Supprimer une conversation l’efface de votre compte ; la suppression du compte efface toutes ses conversations.', 'Pour appliquer la limite des questions gratuites, le service compte les questions posées par chaque compte et vérifie auprès de RevenueCat si le compte détient Premium.', 'Lorsque vous donnez un avis sur une réponse, cet avis, votre commentaire éventuel, votre question et la réponse concernée sont enregistrés avec votre compte dans Google Firebase et lus par Le Studio 316 pour améliorer l’assistant. Ils restent conservés même si vous supprimez la conversation, et sont effacés avec le compte.', 'N’incluez pas de mots de passe, de secrets ou de données personnelles concernant des tiers. Pour une demande portant sur les données transmises au service, contactez Le Studio 316.']
      },
      {
        id: 'payments', title: 'Abonnement Premium et paiements',
        paragraphs: ['L’abonnement Premium est géré par RevenueCat, qui agit pour le compte du Studio 316. RevenueCat reçoit l’identifiant de votre compte, vos achats et leur état : dates, renouvellement et boutique utilisée. Ces données sont effacées chez RevenueCat lorsque vous supprimez votre compte.', 'Un achat dans l’application iOS ou Android est traité par Apple ou par Google Play, selon leur propre politique de confidentialité. Nous ne recevons pas vos coordonnées bancaires.', 'Sur le web et dans l’application de bureau, Stripe traite le paiement comme vendeur officiel, sous le nom de Link. Il reçoit votre adresse e-mail, votre nom, votre pays et votre moyen de paiement pour calculer les taxes, prévenir la fraude, émettre les reçus et gérer l’abonnement, selon sa propre politique de confidentialité.', 'La page de soutien utilise Stripe pour les dons. L’application propose également un lien vers PayPal. Le prestataire choisi traite les informations nécessaires à votre paiement selon ses propres conditions et sa politique de confidentialité. Ne nous envoyez jamais de numéro de carte bancaire par e-mail.', 'L’ouverture de liens, de vidéos ou de contenus hébergés par des tiers peut leur transmettre des informations de connexion. Leurs règles de confidentialité s’appliquent à leurs propres services.']
      },
      {
        id: 'purposes', title: 'Pourquoi ces données sont utilisées',
        paragraphs: ['La gestion du compte, la synchronisation et l’exécution de vos demandes servent à fournir les fonctionnalités demandées. La sécurité, la prévention des abus et la résolution des incidents servent à maintenir le service. Les statistiques servent à comprendre son utilisation et à améliorer la recherche.', 'L’exécution du service demandé, les obligations légales, l’intérêt légitime à sécuriser le service et, pour les traitements qui l’exigent, le consentement constituent des fondements distincts. L’acceptation des conditions d’utilisation ou la lecture de cette politique ne vaut pas consentement à des traceurs non nécessaires.', 'Des notes, études ou messages peuvent révéler des convictions religieuses ou d’autres informations sensibles. Ne partagez que les informations nécessaires. Un traitement de données sensibles exige une condition supplémentaire prévue par le droit applicable ; la seule création d’un compte ne constitue pas un consentement explicite à tous les usages de ces données.'],
      },
      {
        id: 'providers', title: 'Qui peut recevoir les données',
        paragraphs: ['Le Studio 316 et les prestataires nécessaires aux fonctions utilisées peuvent recevoir les données correspondantes : Google Firebase pour le compte, la synchronisation, la mesure d’audience et la protection contre les abus ; PostHog pour la mesure d’utilisation ; Sentry pour les erreurs ; Cloudflare pour l’hébergement du site public, la distribution des ressources, les services de recherche et leurs statistiques, ainsi que la mesure de fréquentation du site et le service de l’assistant ; RevenueCat pour l’abonnement Premium ; Apple, Google Play et Stripe, sous le nom de Link, pour le paiement de l’abonnement ; Stripe et PayPal pour les dons ; et, lors de l’utilisation de l’assistant, un service d’acheminement et des fournisseurs de modèles d’intelligence artificielle.', 'Sur l’application web, Firebase App Check utilise reCAPTCHA Enterprise pour protéger les accès aux ressources contre les abus. Certains prestataires peuvent traiter des données hors de l’Espace économique européen. Vous pouvez nous demander des précisions sur les destinataires, lieux de traitement et garanties applicables à votre utilisation.'],
        links: [
          { label: 'Confidentialité et sécurité de Firebase', href: 'https://firebase.google.com/support/privacy' },
          { label: 'Confidentialité de Google', href: 'https://policies.google.com/privacy' },
          { label: 'Confidentialité de Sentry', href: 'https://sentry.io/privacy/' },
          { label: 'Confidentialité de PostHog', href: 'https://posthog.com/privacy' },
          { label: 'Confidentialité de Cloudflare', href: 'https://www.cloudflare.com/privacypolicy/' },
          { label: 'Confidentialité de RevenueCat', href: 'https://www.revenuecat.com/privacy' },
          { label: 'Confidentialité d’Apple', href: 'https://www.apple.com/fr/legal/privacy/fr-ww/' },
          { label: 'Confidentialité de Stripe', href: 'https://stripe.com/privacy' },
          { label: 'Confidentialité de Link', href: 'https://link.com/privacy' },
          { label: 'Confidentialité de PayPal', href: 'https://www.paypal.com/fr/legalhub/paypal/privacy-full' },
        ],
      },
      {
        id: 'storage', title: 'Stockage local, cookies et conservation',
        paragraphs: ['Le stockage de l’appareil ou du navigateur permet de conserver la connexion, les préférences, les données de travail et les ressources téléchargées. Vous pouvez effacer les données du site dans votre navigateur ou les données de l’application sur votre appareil. Cela peut supprimer des données non synchronisées et ne supprime pas votre compte distant.', 'Les données du compte sont conservées pour permettre son utilisation et sa synchronisation jusqu’à leur suppression. Les études privées et publiées sont également supprimées lors de la suppression du compte. Les limites de stockage peuvent empêcher l’enregistrement de nouveaux échanges ; elles ne constituent pas une durée d’expiration. Les informations d’achat tenues par RevenueCat sont effacées avec le compte ; les vendeurs conservent les justificatifs de paiement le temps qu’exigent leurs obligations légales, comptables notamment.', 'Les journaux techniques, statistiques, sauvegardes et données détenues par les prestataires suivent des durées propres aux services et à leurs finalités. Les éléments nécessaires à une obligation légale ou à la gestion d’un litige peuvent devoir être conservés séparément. Contactez-nous pour connaître les durées applicables à une catégorie de données ou demander sa suppression.'],
      },
      {
        id: 'rights', title: 'Vos droits et vos demandes',
        paragraphs: ['Vous pouvez demander l’accès à vos données, leur rectification ou leur effacement, ainsi que, lorsque les conditions sont réunies, leur portabilité, la limitation du traitement ou vous opposer à celui-ci. Lorsqu’un traitement repose sur votre consentement, vous pouvez le retirer pour l’avenir.', 'Écrivez à stephane@lestudio316.com, de préférence depuis l’adresse de votre compte, en précisant votre demande. Une vérification proportionnée de votre identité peut être nécessaire. Ne transmettez pas votre mot de passe. Nous répondons en principe sous un mois ; une prolongation motivée de deux mois supplémentaires est possible dans les cas prévus par le RGPD, avec information dans le premier mois.', 'Vous pouvez également adresser une réclamation à la CNIL ou à votre autorité de protection des données compétente.'],
        links: [
          { label: 'Supprimer un compte, une étude ou des données locales', href: '/fr/data-deletion' },
          { label: 'Exercer vos droits auprès de la CNIL', href: 'https://www.cnil.fr/fr/plaintes' },
        ],
      },
      {
        id: 'changes', title: 'Évolution de cette politique',
        paragraphs: ['Cette page indique la date de révision du texte. Les évolutions des fonctionnalités ou des traitements peuvent nécessiter sa mise à jour. Une modification de cette politique ne remplace pas le recueil d’un consentement lorsqu’il est nécessaire.'],
      },
    ],
  },
  en: {
    title: 'Privacy policy',
    introduction: 'This policy describes processing associated with the Bible Strong website, mobile application, web application and desktop application. Le Studio 316 is the data controller. The data used depends on the features you use and whether you sign in to an account.',
    sections: [
      {
        id: 'account', title: 'Account and study data',
        paragraphs: ['An account lets you access your synchronized data. Depending on your sign-in method, we process your account identifier, email address, verification status, display name, profile picture and sign-in provider. Google Firebase handles authentication.', 'Notes, highlights, annotations, bookmarks, tags, links, studies and workspace settings associated with your account may be stored and synchronized. Data created without an account stays in local storage; it may be associated with a new account when you create one. Downloaded Bible resources are also stored on your device.'],
      },
      {
        id: 'sharing', title: 'Published studies and sharing',
        paragraphs: ['When you publish a study, its content and associated author information become accessible on a public page. Anyone with the link can view and share them. Avoid including private information about yourself or others.', 'Unpublishing removes public access to the study within Bible Strong. It does not remove copies or exports already saved by others. Deleting your account also triggers deletion of its private and published studies and their previews hosted by Bible Strong.'],
      },
      {
        id: 'search', title: 'Searches and search statistics',
        paragraphs: ['Online search sends your query to the search service to find resources. Semantic search may send the query to Cloudflare Workers AI to compute a numerical text representation.', 'A separate system measures searches in Bible resources and the first result opened. It records information including the query, language, searched sources and result counts, without account, installation, device or session identifiers in those events. Recognizable email addresses, telephone numbers, URLs and some secrets are masked before storage; this filtering cannot guarantee removal of every piece of personal information entered as free text.', 'Searches limited to personal notes, studies and links are excluded from these statistics. Offline searches are not recorded in this system. Avoid entering personal information when searching resources.'],
      },
      {
        id: 'analytics', title: 'Usage measurement and diagnostics',
        paragraphs: ['The application (iOS, Android, web and desktop) uses Google Analytics for Firebase to measure its audience: active users, sessions, screens opened, application version, device and country. These measurements may be associated with your account identifier. It also uses PostHog, hosted in the European Union, to measure its use in detail: sign-in and registration, onboarding steps, screens opened, Bible audio listening time by recording, use of the assistant, views of the Premium offer and purchases, meditations, plans and notes. Only a randomly drawn share of devices is measured. These events may be associated with your account identifier and include the device, operating system, application version and country. They contain no text you type: not your questions to the assistant, nor your notes, searches or comments; a question is measured by its length and the kind of page it concerns. There is no session recording and no automatic capture of interactions. On the web, PostHog keeps its identifier in browser storage, without cookies. Versions of the application released before December 2026 also sent Google Analytics for Firebase events such as sign-in, registration, note creation, reading progress and audio listening. This measurement is separate from the search statistics described above.', 'Sentry receives error reports and technical information about the application. Reports may be associated with your identifier and email address; on the web, profile information may also be included. Hosting and security services also process information needed for connections, such as IP addresses, browsers, request times and requests.', 'The public website and the web application use Cloudflare Web Analytics to measure page traffic and performance: page views, where visits come from, country, browser and load times. This measurement works without cookies or browser storage, and its results are presented in aggregate. Cloudflare states that it does not identify visitors from their IP address or browser.', 'The public website does not load Google Analytics. The web application, payment services and third-party content have their own processing described in this policy.'],
      },
      {
        id: 'assistant', title: 'AI study assistant',
        paragraphs: ['When this feature is available and you send a question, your message, the conversation history needed for the exchange and the attached reading context are sent to the assistant service, hosted by Cloudflare, to generate a response. The context may contain a Bible reference or excerpts from the editorial resource you have open. A long conversation history may also be sent for summarization.', 'The service has this information processed by artificial intelligence models, run by our hosting provider or by model providers reached through a routing service. These providers are chosen among those that do not retain requests or use them to train their models. Dictation sends the recording of your voice the same way, to transcribe it. The current list of these providers is available on request.', 'Your conversations and their summaries are stored with your account in Google Firebase and synchronized between your devices. Deleting a conversation removes it from your account; deleting the account removes all its conversations.', 'To apply the limit on free questions, the service counts the questions asked by each account and checks with RevenueCat whether the account holds Premium.', 'When you give feedback on an answer, that feedback, your comment if any, your question and the answer concerned are stored with your account in Google Firebase and read by Le Studio 316 to improve the assistant. They are kept even if you delete the conversation, and are erased with the account.', 'Do not include passwords, secrets or personal information about others. Contact Le Studio 316 for requests concerning data sent to the service.']
      },
      {
        id: 'payments', title: 'Premium subscription and payments',
        paragraphs: ['RevenueCat manages the Premium subscription on behalf of Le Studio 316. RevenueCat receives your account identifier, your purchases and their status: dates, renewal and the store used. This data is erased at RevenueCat when you delete your account.', 'A purchase in the iOS or Android application is processed by Apple or Google Play under their own privacy policies. We do not receive your payment details.', 'On the web and in the desktop application, Stripe processes the payment as merchant of record, under the name Link. It receives your email address, name, country and payment method to calculate taxes, prevent fraud, issue receipts and manage the subscription, under its own privacy policy.', 'The support page uses Stripe for donations. The application also provides a PayPal link. Your chosen provider processes the information needed for payment under its own terms and privacy policy. Never send us a card number by email.', 'Opening links, videos or content hosted by third parties may send connection information to them. Their privacy rules apply to their own services.']
      },
      {
        id: 'purposes', title: 'Why the data is used',
        paragraphs: ['Account management, synchronization and handling your requests provide the features you ask for. Security, abuse prevention and incident resolution keep the service operational. Statistics help us understand usage and improve search.', 'Performance of the requested service, legal obligations, legitimate interests in securing the service and consent where required are distinct grounds for processing. Accepting the terms of use or reading this policy does not constitute consent to non-essential trackers.', 'Notes, studies or messages may reveal religious beliefs or other sensitive information. Share only what is necessary. Processing sensitive data requires an additional condition under applicable law; creating an account alone does not constitute explicit consent to every use of that data.'],
      },
      {
        id: 'providers', title: 'Who may receive data',
        paragraphs: ['Le Studio 316 and the providers needed for the features you use may receive the corresponding data: Google Firebase for accounts, synchronization, audience measurement and abuse protection; PostHog for usage measurement; Sentry for errors; Cloudflare for hosting the public website, resource delivery, search services and their statistics, website traffic measurement and the assistant service; RevenueCat for the Premium subscription; Apple, Google Play and Stripe, under the name Link, for subscription payments; Stripe and PayPal for donations; and, when you use the assistant, a routing service and artificial intelligence model providers.', 'In the web application, Firebase App Check uses reCAPTCHA Enterprise to protect resource access against abuse. Some providers may process data outside the European Economic Area. You can ask us about recipients, processing locations and safeguards applicable to your use.'],
        links: [
          { label: 'Firebase privacy and security', href: 'https://firebase.google.com/support/privacy' },
          { label: 'Google privacy policy', href: 'https://policies.google.com/privacy' },
          { label: 'Sentry privacy policy', href: 'https://sentry.io/privacy/' },
          { label: 'PostHog privacy policy', href: 'https://posthog.com/privacy' },
          { label: 'Cloudflare privacy policy', href: 'https://www.cloudflare.com/privacypolicy/' },
          { label: 'RevenueCat privacy policy', href: 'https://www.revenuecat.com/privacy' },
          { label: 'Apple privacy policy', href: 'https://www.apple.com/legal/privacy/' },
          { label: 'Stripe privacy policy', href: 'https://stripe.com/privacy' },
          { label: 'Link privacy policy', href: 'https://link.com/privacy' },
          { label: 'PayPal privacy policy', href: 'https://www.paypal.com/us/legalhub/paypal/privacy-full' },
        ],
      },
      {
        id: 'storage', title: 'Local storage, cookies and retention',
        paragraphs: ['Device or browser storage maintains your session, preferences, working data and downloaded resources. You can clear site data in your browser or application data on your device. This may delete unsynchronized data and does not delete your remote account.', 'Account data is retained to support account use and synchronization until deletion. Private and published studies are also deleted when the account is deleted. Storage limits can prevent new exchanges from being saved; they are not an expiration period. Purchase information held by RevenueCat is erased with the account; the merchants keep payment records for as long as their legal obligations, notably accounting, require.', 'Technical logs, statistics, backups and data held by providers have retention periods specific to their services and purposes. Information needed for a legal obligation or dispute may need to be retained separately. Contact us for the retention period applicable to a category of data or to request its deletion.'],
      },
      {
        id: 'rights', title: 'Your rights and requests',
        paragraphs: ['You can request access, correction or erasure of your data and, where the conditions are met, portability, restriction of processing or object to processing. Where processing relies on consent, you can withdraw it for the future.', 'Write to stephane@lestudio316.com, preferably from your account email address, explaining your request. A proportionate identity check may be needed. Do not send your password. We normally respond within one month; the GDPR permits a justified extension of two further months in certain cases, with notice during the first month.', 'You may also complain to the CNIL or your competent data protection authority.'],
        links: [
          { label: 'Delete an account, study or local data', href: '/data-deletion' },
          { label: 'Contact the CNIL', href: 'https://www.cnil.fr/en' },
        ],
      },
      {
        id: 'changes', title: 'Policy updates',
        paragraphs: ['This page shows the text revision date. Changes to features or processing may require updates. Updating this policy does not replace obtaining consent where required.'],
      },
    ],
  },
}

export const termsContent: Record<Locale, LegalDocumentContent> = {
  fr: {
    title: 'Conditions d’utilisation',
    introduction: 'Ces conditions concernent le site, l’application mobile, l’application web et l’application de bureau Bible Strong, édités par Le Studio 316. Elles décrivent les règles d’accès aux outils de lecture, d’étude et de partage.',
    sections: [
      {
        id: 'service', title: 'Utilisation de Bible Strong',
        paragraphs: ['Bible Strong propose des ressources bibliques et des outils d’étude. Les fonctionnalités disponibles varient selon la plateforme, la connexion internet, les ressources installées et les éventuelles phases de test. Certaines fonctionnalités nécessitent un compte.', 'Utilisez le service conformément à la loi et aux droits des autres personnes. N’essayez pas d’accéder aux comptes d’autrui, de contourner les contrôles de sécurité ou de perturber les services. Les droits accordés par les licences libres et les exceptions légales restent applicables.'],
      },
      {
        id: 'account', title: 'Compte et données personnelles',
        paragraphs: ['Fournissez des informations de compte exactes, protégez vos moyens de connexion et signalez-nous un accès non autorisé. Vous pouvez demander la suppression de votre compte ou utiliser la commande prévue dans l’application. La suppression efface vos données synchronisées, vos études, vos conversations avec l’assistant et les données de votre abonnement chez RevenueCat ; elle ne résilie pas un abonnement Premium.', 'La politique de confidentialité explique les données traitées. Accepter ces conditions ne vaut pas consentement à des traitements qui nécessitent un accord spécifique.'],
        links: [{ label: 'Politique de confidentialité', href: '/fr/politique-de-confidentialite' }, { label: 'Suppression des données', href: '/fr/data-deletion' }],
      },
      {
        id: 'resources', title: 'Droits sur les ressources et le logiciel',
        paragraphs: ['Les traductions bibliques, commentaires, dictionnaires, illustrations, contenus audio et autres ressources peuvent relever du domaine public ou de licences et autorisations propres à leurs ayants droit. Leur disponibilité dans Bible Strong n’accorde pas automatiquement le droit de les redistribuer ou de les exploiter commercialement.', 'Respectez les mentions de source et les conditions associées à chaque ressource. Les composants logiciels ouverts restent soumis à leurs licences respectives. Les présentes conditions ne retirent pas les droits accordés par ces licences.'],
      },
      {
        id: 'content', title: 'Vos notes et études partagées',
        paragraphs: ['Vous conservez vos droits sur les contenus que vous créez. Vous autorisez Le Studio 316 à les stocker et à les traiter dans la mesure nécessaire aux fonctionnalités que vous demandez, notamment la synchronisation. Si vous publiez une étude, cette autorisation comprend sa présentation et son partage sur une page publique.', 'Ne publiez que des contenus que vous êtes autorisé à partager. Respectez les droits d’auteur et la vie privée ; ne publiez pas de contenus illicites. Vous pouvez retirer une étude de la publication. Les copies déjà téléchargées ou réalisées par des tiers ne sont pas sous notre contrôle.', 'Pour signaler un contenu, écrivez à notre adresse de contact en indiquant son lien et les motifs du signalement. Un contenu contraire à la loi ou aux présentes conditions peut faire l’objet d’une restriction d’accès.'],
      },
      {
        id: 'assistant', title: 'Assistant d’étude IA',
        paragraphs: ['Lorsqu’il est proposé, l’assistant est un outil d’aide à l’étude. Ses réponses peuvent contenir des erreurs, des interprétations discutables ou des références inexactes. Vérifiez les citations et les sources avant de les réutiliser. Les réponses sont produites par un logiciel et ne constituent ni une parole divine ni une autorité doctrinale.', 'Vous choisissez les questions envoyées et pouvez vérifier le contexte de lecture joint. Évitez les informations personnelles sensibles et les informations concernant des tiers. La disponibilité, les quotas et les fonctions de l’assistant peuvent évoluer, notamment pendant une phase de test.'],
      },
      {
        id: 'premium', title: 'Bible Strong Premium',
        paragraphs: ['Premium est un abonnement lié à votre compte Bible Strong. Il donne accès à l’assistant d’étude sans limite quotidienne, sur tous les appareils où vous êtes connecté. Sans Premium, un compte dont l’adresse est vérifiée peut poser un nombre limité de questions par jour, indiqué dans l’application ; cette offre gratuite peut être suspendue temporairement.', 'Le prix, la périodicité et les taxes applicables sont indiqués avant le paiement. L’abonnement se renouvelle automatiquement au même prix et pour la même durée, jusqu’à sa résiliation. Si le prix change, vous en êtes informé à l’avance et pouvez résilier avant qu’il s’applique.', 'Un essai gratuit peut être proposé sur certaines formules, une seule fois par compte de la boutique. Sa durée et la date du premier paiement sont indiquées avant de le commencer. Sauf résiliation au moins 24 heures avant sa fin, l’abonnement commence à cette date et le premier paiement est prélevé.', 'Dans l’application iOS, l’abonnement est vendu et facturé par Apple ; dans l’application Android, par Google Play. Sur le web et dans l’application de bureau, Stripe traite le paiement comme vendeur officiel, sous le nom de Link : il collecte les taxes, émet les reçus et traite les remboursements. Les conditions de ces vendeurs s’appliquent au paiement.', 'Vous pouvez résilier à tout moment, dans les réglages de votre compte Apple ou Google Play, ou depuis « Gérer mon abonnement » pour un abonnement souscrit sur le web ou dans l’application de bureau. Premium reste actif jusqu’à la fin de la période payée, qui n’est pas remboursée, sauf disposition légale contraire ou décision du vendeur. Supprimer votre compte ou désinstaller l’application ne résilie pas l’abonnement : résiliez-le avant de supprimer votre compte, car Premium, lié à ce compte, ne pourra plus être utilisé.', 'Lorsque le droit de votre pays prévoit un délai de rétractation, il s’exerce auprès du vendeur (Apple, Google Play ou Link), selon ses conditions.', 'Premium est personnel : il ne permet pas de partager un compte entre plusieurs personnes, d’automatiser des questions ou de revendre l’accès à l’assistant.'],
        links: [{ label: 'Résilier un abonnement Apple', href: 'https://support.apple.com/fr-fr/118428' }, { label: 'Résilier un abonnement Google Play', href: 'https://support.google.com/googleplay/answer/7018481?hl=fr' }],
      },
      {
        id: 'support', title: 'Dons et soutien financier',
        paragraphs: ['Les modalités d’un don, notamment son montant et son caractère ponctuel ou récurrent, sont présentées au moment du paiement. Un don est distinct de l’abonnement Premium. Les opérations effectuées auprès d’un prestataire ou d’une boutique d’applications sont également soumises à leurs conditions applicables.', 'Supprimer un compte Bible Strong ou désinstaller l’application ne résilie pas automatiquement un paiement récurrent. Gérez-le auprès du prestataire ou de la boutique utilisés. Aucun avantage fiscal ne doit être présumé du seul fait d’un soutien à Bible Strong.'],
      },
      {
        id: 'availability', title: 'Disponibilité et responsabilité',
        paragraphs: ['Nous pouvons faire évoluer le service, corriger des erreurs ou interrompre temporairement son accès pour maintenance ou sécurité. Une connexion internet est nécessaire aux fonctions en ligne ; les ressources installées localement dépendent du stockage de votre appareil.', 'Conservez une copie des contenus importants, notamment avant d’effacer les données locales. Nous ne garantissons pas l’absence de toute interruption ou erreur. Aucune disposition de ces conditions ne supprime les garanties légales ni ne limite une responsabilité qui ne peut pas être limitée par la loi.'],
      },
      {
        id: 'apple', title: 'Utilisation sur les appareils Apple',
        paragraphs: ['Pour l’application distribuée par Apple, l’accord est conclu avec Le Studio 316, non avec Apple. La licence d’utilisation est personnelle et non transférable, pour les appareils Apple que vous possédez ou contrôlez, selon les règles Apple, y compris leurs dispositions sur le partage familial et les achats en volume.', 'Le Studio 316 assure l’assistance et répond aux réclamations concernant le produit, les garanties applicables et les droits de propriété intellectuelle. Apple n’a pas d’obligation d’assistance. En cas de non-conformité à une garantie applicable, vous pouvez en informer Apple pour le remboursement du prix d’achat, selon les règles applicables ; les autres obligations de garantie relèvent de Le Studio 316.', 'Vous devez respecter les accords tiers applicables et les restrictions américaines relatives aux embargos et listes de personnes interdites. Apple et ses filiales sont tiers bénéficiaires et peuvent faire appliquer ces dispositions.'],
        links: [{ label: 'Conditions des services Apple', href: 'https://www.apple.com/legal/internet-services/itunes/' }],
      },
      {
        id: 'changes', title: 'Évolutions et contact',
        paragraphs: ['La date en haut de cette page indique sa dernière révision. Les conditions peuvent être adaptées aux évolutions du service ou du droit applicable. Pour une question ou une réclamation, contactez Le Studio 316 à stephane@lestudio316.com.', 'Les règles impératives protégeant les consommateurs restent applicables. Ces conditions n’imposent pas de renoncer à vos recours légaux.'],
      },
    ],
  },
  en: {
    title: 'Terms of use',
    introduction: 'These terms cover the Bible Strong website, mobile application, web application and desktop application, published by Le Studio 316. They describe access to the reading, study and sharing tools.',
    sections: [
      {
        id: 'service', title: 'Using Bible Strong',
        paragraphs: ['Bible Strong provides Bible resources and study tools. Available features vary by platform, internet connection, installed resources and any testing phases. Some features require an account.', 'Use the service lawfully and respect other people’s rights. Do not access other people’s accounts, bypass security controls or disrupt services. Rights granted by open-source licences and statutory exceptions remain applicable.'],
      },
      {
        id: 'account', title: 'Accounts and personal data',
        paragraphs: ['Provide accurate account information, protect your sign-in credentials and notify us of unauthorized access. You can request account deletion or use the corresponding command in the application. Deletion erases your synchronized data, your studies, your conversations with the assistant and your subscription data at RevenueCat; it does not cancel a Premium subscription.', 'The privacy policy explains data processing. Accepting these terms does not constitute consent to processing that requires separate agreement.'],
        links: [{ label: 'Privacy policy', href: '/privacy-policy' }, { label: 'Data deletion', href: '/data-deletion' }],
      },
      {
        id: 'resources', title: 'Rights in resources and software',
        paragraphs: ['Bible translations, commentaries, dictionaries, illustrations, audio and other resources may be public domain or subject to licences and permissions from their rights holders. Availability in Bible Strong does not automatically grant permission to redistribute or commercially exploit them.', 'Respect source credits and the terms associated with each resource. Open-source software components remain subject to their respective licences. These terms do not remove rights granted by those licences.'],
      },
      {
        id: 'content', title: 'Your notes and shared studies',
        paragraphs: ['You retain your rights in content you create. You authorize Le Studio 316 to store and process it as needed for the features you request, including synchronization. If you publish a study, this authorization includes displaying and sharing it on a public page.', 'Only publish content you are authorized to share. Respect copyright and privacy; do not publish unlawful content. You can unpublish a study. Copies already downloaded or made by third parties are outside our control.', 'To report content, email our contact address with its link and the reasons for your report. Content that breaches the law or these terms may have its access restricted.'],
      },
      {
        id: 'assistant', title: 'AI study assistant',
        paragraphs: ['Where offered, the assistant is a study aid. Its responses may contain errors, disputed interpretations or incorrect references. Check quotations and sources before reusing them. Responses are produced by software and are neither divine speech nor doctrinal authority.', 'You choose the questions you send and can check the attached reading context. Avoid sensitive personal information and information about others. Assistant availability, quotas and features may change, especially during testing.'],
      },
      {
        id: 'premium', title: 'Bible Strong Premium',
        paragraphs: ['Premium is a subscription tied to your Bible Strong account. It gives access to the study assistant without a daily limit, on every device where you are signed in. Without Premium, an account with a verified email address may ask a limited number of questions a day, shown in the application; this free offer may be suspended temporarily.', 'The price, billing period and applicable taxes are shown before payment. The subscription renews automatically at the same price and for the same period until you cancel it. If the price changes, you are told in advance and may cancel before it applies.', 'A free trial may be offered on some plans, once per store account. Its length and the date of the first payment are shown before it starts. Unless you cancel at least 24 hours before it ends, the subscription starts on that date and the first payment is charged.', 'In the iOS application, the subscription is sold and billed by Apple; in the Android application, by Google Play. On the web and in the desktop application, Stripe processes the payment as merchant of record, under the name Link: it collects taxes, issues receipts and handles refunds. The terms of these merchants apply to the payment.', 'You may cancel at any time, in your Apple or Google Play account settings, or from “Manage my subscription” for a subscription taken on the web or in the desktop application. Premium stays active until the end of the paid period, which is not refunded unless the law or the merchant provides otherwise. Deleting your account or uninstalling the application does not cancel the subscription: cancel it before deleting your account, since Premium, tied to that account, can no longer be used.', 'Where the law of your country provides a withdrawal period, it is exercised with the merchant (Apple, Google Play or Link), under its terms.', 'Premium is personal: it does not allow sharing an account among several people, automating questions or reselling access to the assistant.'],
        links: [{ label: 'Cancel an Apple subscription', href: 'https://support.apple.com/en-us/118428' }, { label: 'Cancel a Google Play subscription', href: 'https://support.google.com/googleplay/answer/7018481?hl=en' }],
      },
      {
        id: 'support', title: 'Donations and financial support',
        paragraphs: ['The terms of a donation, including the amount and whether it is one-time or recurring, are presented at payment. A donation is separate from the Premium subscription. Transactions through a payment provider or app store are also subject to its applicable terms.', 'Deleting a Bible Strong account or uninstalling the application does not automatically cancel recurring payments. Manage them with the provider or store you used. Supporting Bible Strong does not in itself imply eligibility for a tax benefit.'],
      },
      {
        id: 'availability', title: 'Availability and liability',
        paragraphs: ['We may update the service, fix errors or temporarily interrupt access for maintenance or security. Online features need an internet connection; locally installed resources depend on your device storage.', 'Keep a copy of important content, particularly before clearing local data. We do not guarantee the absence of every interruption or error. Nothing in these terms removes statutory warranties or limits liability that cannot lawfully be limited.'],
      },
      {
        id: 'apple', title: 'Use on Apple devices',
        paragraphs: ['For the application distributed by Apple, the agreement is with Le Studio 316, not Apple. The licence is personal and non-transferable, for Apple devices you own or control, under Apple’s usage rules, including Family Sharing and volume purchasing.', 'Le Studio 316 handles support and claims concerning the product, applicable warranties and intellectual property rights. Apple has no support obligation. If the application fails to meet an applicable warranty, you may notify Apple for a refund of the purchase price under the applicable rules; other warranty obligations rest with Le Studio 316.', 'You must comply with applicable third-party agreements and US restrictions on embargoed countries and prohibited parties. Apple and its subsidiaries are third-party beneficiaries entitled to enforce these provisions.'],
        links: [{ label: 'Apple Media Services terms', href: 'https://www.apple.com/legal/internet-services/itunes/' }],
      },
      {
        id: 'changes', title: 'Updates and contact',
        paragraphs: ['The date at the top of this page indicates its latest revision. Terms may be updated as the service or applicable law changes. For questions or complaints, contact Le Studio 316 at stephane@lestudio316.com.', 'Mandatory consumer protections remain applicable. These terms do not require you to waive legal remedies.'],
      },
    ],
  },
}

export const deletionContent: Record<Locale, LegalDocumentContent> = {
  fr: {
    title: 'Supprimer mon compte et mes données',
    introduction: 'La suppression de votre compte supprime aussi vos études privées et publiées ainsi que leurs aperçus hébergés par Bible Strong, vos conversations avec l’assistant et les données de votre abonnement chez RevenueCat. Les copies locales et les exports sur vos appareils se gèrent séparément.',
    sections: [
      {
        id: 'before', title: 'Avant de supprimer votre compte',
        paragraphs: ['Exportez ou sauvegardez les contenus que vous souhaitez conserver avant de supprimer votre compte. La suppression de vos études ne nécessite aucune action séparée.', 'La suppression est irréversible. Elle concerne aussi vos études publiées, qui ne seront plus accessibles sur leurs pages publiques une fois le traitement terminé.'],
      },
      {
        id: 'account', title: 'Depuis l’application',
        paragraphs: ['Connectez-vous au compte concerné. Ouvrez votre profil, ou le menu « Plus » selon votre version, puis choisissez « Supprimer mon compte ». Saisissez le texte de confirmation demandé et validez. Une reconnexion récente peut être nécessaire pour autoriser cette opération.', 'Cette action supprime le compte d’authentification et déclenche la suppression du profil, des données synchronisées associées, de toutes ses études privées et publiées et de leurs aperçus. Elle demande aussi à RevenueCat d’effacer le client Premium associé au compte et l’historique de ses achats. Le traitement serveur peut ne pas être immédiat ; les erreurs temporaires font l’objet de nouvelles tentatives.'],
      },
      {
        id: 'request', title: 'Par e-mail, même sans accès à l’application',
        paragraphs: ['Écrivez à stephane@lestudio316.com avec l’objet « Suppression de données », de préférence depuis l’adresse associée à votre compte. Indiquez si vous demandez la suppression du compte, de certaines données ou d’une étude publiée. Vous pouvez demander l’effacement de données sans supprimer tout votre compte.', 'Nous pouvons demander les informations nécessaires pour vérifier votre identité et retrouver les données. N’envoyez ni mot de passe ni données bancaires. Nous répondons en principe sous un mois. Si une prolongation est nécessaire dans les conditions du RGPD, nous vous en expliquons la raison dans ce premier mois ; le délai peut alors être prolongé de deux mois.'],
        links: [{ label: 'Envoyer une demande de suppression', href: 'mailto:stephane@lestudio316.com?subject=Suppression%20de%20donn%C3%A9es' }],
      },
      {
        id: 'local', title: 'Données sur vos appareils et conversations IA',
        paragraphs: ['Les conversations de l’assistant sont enregistrées avec votre compte : supprimez-les une à une depuis son historique, ou supprimez le compte pour les effacer toutes.', 'Sur mobile et sur ordinateur, les réglages du système permettent de supprimer les données de l’application ou de la désinstaller, selon la plateforme. Les exports et sauvegardes que vous avez créés ailleurs doivent être supprimés séparément. Effacer des données locales ne supprime pas votre compte distant.', 'Précisez dans votre e-mail si votre demande porte aussi sur des messages déjà transmis à l’assistant.']
      },
      {
        id: 'limits', title: 'Autres données et paiements',
        paragraphs: ['Les copies détenues par d’autres personnes ne peuvent pas être effacées à distance par Bible Strong. Certains journaux, sauvegardes ou justificatifs peuvent avoir une durée de conservation distincte, notamment en raison d’obligations légales. Une demande concernant ces données est examinée selon leur nature et les obligations applicables. Si une conservation reste nécessaire, nous vous en expliquons le motif.', 'La suppression du compte ne résilie ni un don récurrent ni un abonnement Premium. Résiliez d’abord l’abonnement auprès de la boutique ou du service de paiement concerné : dans les réglages de votre compte Apple ou Google Play, ou depuis « Gérer mon abonnement » pour un abonnement souscrit sur le web. Les vendeurs conservent les justificatifs de paiement que la loi leur impose.'],
        links: [{ label: 'Politique de confidentialité et droits', href: '/fr/politique-de-confidentialite' }],
      },
    ],
  },
  en: {
    title: 'Delete my account and data',
    introduction: 'Deleting your account also deletes your private and published studies and their previews hosted by Bible Strong, your conversations with the assistant and your subscription data at RevenueCat. Local copies and exports on your devices are managed separately.',
    sections: [
      {
        id: 'before', title: 'Before deleting your account',
        paragraphs: ['Export or back up content you wish to keep before deleting your account. No separate action is needed to delete your studies.', 'Deletion is irreversible. It also covers your published studies, which will no longer be accessible on their public pages once processing is complete.'],
      },
      {
        id: 'account', title: 'From the application',
        paragraphs: ['Sign in to the account concerned. Open your profile, or the “More” menu depending on your version, then choose “Delete account”. Enter the requested confirmation text and confirm. You may need to sign in again recently to authorize this action.', 'This deletes the authentication account and triggers deletion of the profile, associated synchronized data, all its private and published studies and their previews. It also asks RevenueCat to erase the Premium customer associated with the account and its purchase history. Server processing may not be immediate; temporary failures are retried.'],
      },
      {
        id: 'request', title: 'By email, including without application access',
        paragraphs: ['Email stephane@lestudio316.com with the subject “Data deletion”, preferably from the email address associated with your account. Specify whether you want to delete the account, particular data or a published study. You may request deletion of data without deleting your entire account.', 'We may ask for information needed to verify your identity and locate the data. Do not send passwords or payment details. We normally respond within one month. If an extension is necessary under the GDPR, we explain why during that first month; the deadline may then be extended by two months.'],
        links: [{ label: 'Send a deletion request', href: 'mailto:stephane@lestudio316.com?subject=Data%20deletion' }],
      },
      {
        id: 'local', title: 'Data on your devices and AI conversations',
        paragraphs: ['Assistant conversations are stored with your account: delete them one by one from its history, or delete the account to remove them all.', 'On mobile and on a computer, system settings let you clear application data or uninstall the application, depending on the platform. Exports and backups you created elsewhere must be deleted separately. Clearing local data does not delete your remote account.', 'Specify in your email if your request also covers messages already sent to the assistant.']
      },
      {
        id: 'limits', title: 'Other data and payments',
        paragraphs: ['Bible Strong cannot remotely erase copies held by other people. Some logs, backups or records may have separate retention periods, including for legal obligations. Requests concerning these records are assessed according to their nature and applicable obligations. If retention remains necessary, we explain the reason.', 'Deleting your account cancels neither a recurring donation nor a Premium subscription. Cancel the subscription first through the relevant store or payment service: in your Apple or Google Play account settings, or from “Manage my subscription” for a subscription taken on the web. Merchants keep the payment records the law requires of them.'],
        links: [{ label: 'Privacy policy and rights', href: '/privacy-policy' }],
      },
    ],
  },
}
