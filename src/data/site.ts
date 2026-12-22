export const site = {
  name: 'L’École d’Oslo',
  person: 'Pauline Renard',
  role: 'Éducateur & comportementaliste canin',
  city: 'Lyon',
  area: 'Lyon et alentours',
  // zone d'intervention : même formulation partout (pied de page, contact, prestations, accueil, FAQ)
  location: 'Lyon et alentours : Villeurbanne, Caluire-et-Cuire, Tassin-la-Demi-Lune, Meyzieu, Est et Ouest lyonnais',
  // agenda en ligne pour réserver l'appel découverte gratuit (proposé en second, pour ceux qui hésitent)
  bookingUrl: 'https://cal.com/pauline-renard/appel-decouverte-gratuit',
  // appel de suivi pour les clients (bouton « Contactez-moi » de Mon espace) : événement Cal.com « Appel de suivi »
  followUpUrl: 'https://cal.com/pauline-renard/appel-de-suivi',
  instagram:'https://www.instagram.com/pauline_educ_oslo/',
  // lien « Laisser un avis » de la fiche Google Business Profile
  reviewUrl: 'https://g.page/r/CfsPYsFRwWhVECE/review',
  email: 'pauline-rnd@hotmail.fr',
  // Clé publique Web3Forms (https://web3forms.com) : une fois renseignée, le formulaire de contact
  // l'utilise à la place de FormSubmit. Cette clé est faite pour être visible dans le site.
  web3formsKey: '4b7da27c-4422-4523-8705-5aad2cececf9',
  // Serveur Cloudflare qui enregistre chaque demande pour l'application « Mes bilans » (worker/index.js).
  // Adresse fixe : fonctionne que le site soit hébergé sur Netlify ou sur Cloudflare.
  demandesApi: 'https://pauline-renard.pauline-renard.workers.dev/api/demande',
  description:
    "L’École d’Oslo, Pauline Renard, éducateur canin et comportementaliste à Lyon : arrivée d’un chiot ou d’un chien adopté, éducation de base, anxiété de séparation, réactivité. Méthodes bienveillantes, déplacements dans Lyon et alentours.",
};

// Communes desservies (zone d'intervention, affichée sur l'accueil et utilisée pour le SEO local).
export const zones = ['Lyon', 'Villeurbanne', 'Caluire-et-Cuire', 'Tassin-la-Demi-Lune', 'Meyzieu', 'Est lyonnais', 'Ouest lyonnais'];

// Les 3 piliers de l'approche (accueil + page Mon approche).
export const pillars = [
  { icon: 'handheart', title: '100 % bienveillant', text: 'Zéro violence, zéro outil coercitif.' },
  { icon: 'sparkles', title: 'Sur-mesure', text: 'Pas de recette toute faite : je m’adapte au tempérament de votre chien et à votre mode de vie.' },
  { icon: 'key', title: 'Autonomie', text: 'Mon but n’est pas de dresser votre chien à votre place, mais de vous donner les clés pour le guider toute sa vie.' },
];

// Version développée des 3 piliers, avec les titres d'origine (page Mon approche).
export const approachPillars = [
  { icon: 'handheart', title: 'Bienveillance', text: 'Zéro violence, zéro outil coercitif. Respect des émotions du chien, mais aussi de ses maîtres.' },
  { icon: 'ear', title: 'Écoute', text: 'Pas de recette toute faite : je m’adapte au tempérament unique de votre chien, à vos besoins et à votre mode de vie.' },
  { icon: 'list', title: 'Concret', text: 'Des clés de compréhension et des exercices pratiques de terrain pour vous rendre durablement autonomes au quotidien.' },
];

export const nav: { href: string; label: string; also?: string[] }[] = [
  { href: '/prestations/', label: 'Prestations et tarifs' },
  { href: '/mon-approche/', label: 'Approche' },
  // Page Témoignages mise de côté (src/pages/_temoignages.astro) : à remettre quand il y aura assez d’avis.
  // { href: '/temoignages/', label: 'Témoignages' },
  { href: '/ecole-oslo/', label: 'Les conseils d’Oslo', also: ['/races/', '/conseils/'] },
];

// Le bilan complet est l'offre principale du site : bouton principal partout. Il mène au formulaire de contact,
// avec « Bilan complet » déjà choisi dans « Formule envisagée ».
export const bilan = {
  url: '/contact/?offre=Bilan%20complet#ecrire',
  cta: 'Réserver mon bilan complet',
  ctaShort: 'Réserver mon bilan',
  // l'appel découverte, proposé en second, pour ceux qui hésitent
  hesite: 'Vous hésitez ? Appel découverte gratuit de 30 min, sans engagement',
  hesiteShort: 'Vous hésitez ? Appel gratuit de 30 min',
};

// Appel découverte gratuit : 30 min par téléphone, réservé dans l'agenda en ligne (site.bookingUrl). Pauline rappelle le client.
// Proposé en option, sans engagement, pour ceux qui hésitent (le bilan complet reste l'offre principale).
export const freeCall = {
  name: 'Appel découverte gratuit',
  duration: '30 min',
  where: 'par téléphone',
  pitch: 'Vous hésitez encore ? Un appel découverte gratuit, sans engagement.',
  // libellé du bouton principal
  cta: 'Réserver mon appel découverte gratuit (30 min)',
  // libellé court, quand le bloc parle déjà de l'appel découverte gratuit (évite les répétitions)
  ctaShort: 'Réserver mon appel',
  features: [
    'Vous m’exposez votre situation, vos questions ou ce qui vous gêne au quotidien',
    'Je vous donne mon regard de professionnelle sur la situation',
    'Je vous indique les points que nous aurions à travailler ensemble',
    'Je vous propose un échéancier de séances adapté',
  ],
  note: 'Sans engagement : vous décidez ensuite, tranquillement, si vous souhaitez aller plus loin.',
};

// Pourquoi le bilan complet est indispensable.
export const bilanWhy = 'Pour construire un travail sérieux, j’ai besoin de connaître votre chien en profondeur : son histoire, sa santé, son quotidien, son environnement, et de l’observer chez vous. C’est le rôle du bilan complet, indispensable avant de commencer les séances.';

export const prices = [
  {
    name: 'Bilan complet',
    price: 40,
    unit: 'la séance · 1h30 à 2h chez vous',
    pitch: 'Indispensable avant de commencer le travail.',
    features: [
      'Observation de votre chien dans son environnement',
      'Histoire, santé, quotidien : tout ce qui compte pour comprendre',
      'Analyse de l’origine des comportements gênants',
      'Plan de travail détaillé et personnalisé',
      'Un espace personnel pour consulter vos bilans, votre progression et vos exercices',
    ],
    featured: false,
  },
  {
    name: 'Séance individuelle',
    price: 45,
    unit: 'la séance · environ 1h',
    pitch: 'Une séance ciblée sur un objectif précis.',
    features: [
      'Travail à domicile ou en extérieur',
      'Exercices adaptés à votre chien',
      'Exercices et suivi dans votre accès privé',
      'Idéal pour un point d’étape',
    ],
    featured: false,
  },
  {
    name: 'Forfait 3 séances',
    price: 160,
    unit: 'bilan complet + 3 séances d’éducation d’environ 1h',
    pitch: 'Pour poser des bases solides.',
    features: [
      'Progression construite séance après séance',
      'Idéal pour l’éducation de base ou un chiot',
      'Suivi et exercices dans votre accès privé',
      'Soit 15 € d’économie',
    ],
    featured: true,
  },
  {
    name: 'Forfait 5 séances',
    price: 230,
    unit: 'bilan complet + 5 séances d’éducation d’environ 1h',
    pitch: 'Pour les problématiques de comportement.',
    features: [
      'Accompagnement dans la durée',
      'Suivi et exercices dans votre accès privé',
      'Réactivité, anxiété, protection de ressources…',
      'Généralisation dans différents lieux',
      'Soit 35 € d’économie',
    ],
    featured: false,
  },
];

export const formats = [
  {
    icon: 'home',
    title: 'À domicile',
    text: 'Je viens chez vous pour travailler là où tout se joue : arrivées, départs, visites, routines du quotidien.',
  },
  {
    icon: 'tree',
    title: 'En extérieur',
    text: 'Parcs, quais, rues animées : on travaille la marche en laisse, le rappel et la gestion des croisements en situation réelle.',
  },
  {
    icon: 'paw',
    title: 'Avec Oslo',
    text: 'Pour les chiens qui ont besoin d’apprendre les bons codes, Oslo, mon chien régulateur, peut participer à certaines séances.',
  },
  {
    icon: 'chat',
    title: 'Suivi entre les séances',
    text: 'Une question, un doute, une petite victoire ? Vous pouvez me donner des nouvelles entre deux rendez-vous.',
  },
];

export const programs = [
  {
    slug: 'chiot',
    emoji: '🐶',
    title: 'Chiot & nouvel arrivant',
    lead: 'Les premiers mois sont décisifs. On construit ensemble de bonnes habitudes dès l’arrivée à la maison.',
    items: [
      'Propreté et rythme de la journée',
      'Socialisation en douceur',
      'Apprendre la solitude progressivement',
      'Mordillements et jeux',
      'Manipulations et soins',
      'Chien adopté adulte ou en refuge',
    ],
    suggested: 'Forfait 3 séances',
    oslo: 'Les chiots, je les adore ! Je leur apprends les bonnes manières entre chiens, en douceur. Et n’oubliez pas : un chiot a besoin de dormir énormément.',
  },
  {
    slug: 'education',
    emoji: '🎾',
    title: 'Éducation de base',
    lead: 'Des bases claires pour un quotidien fluide et un chien qui comprend ce qu’on attend de lui.',
    items: [
      'Rappel',
      'Assis, couché, pas bouger',
      'Marche en laisse',
      'Bonnes habitudes au quotidien',
      'Port de la muselière',
      'Apprentissage des autocontrôles',
    ],
    suggested: 'Forfait 3 séances',
    oslo: 'Astuce de pro : un exercice réussi trois fois de suite ? On arrête et on joue ! Mieux vaut finir sur une victoire.',
  },
  {
    slug: 'comportement',
    emoji: '💛',
    title: 'Comportements problématiques',
    lead: 'Comprendre l’origine du comportement pour agir durablement, sans brusquer votre chien.',
    items: [
      'Anxiété de séparation',
      'Réactivité envers les humains',
      'Réactivité envers les congénères',
      'Gestion de la protection de ressources',
      'Fugues',
      'Aboiements, destructions',
    ],
    suggested: 'Forfait 5 séances',
    oslo: 'Pour les chiens qui ont peur de leurs congénères, je peux venir en séance. Je reste calme, je regarde ailleurs… et petit à petit, la confiance revient.',
  },
  {
    slug: 'changements',
    emoji: '🏡',
    title: 'Changements de vie',
    lead: 'Déménagement, arrivée d’un bébé, d’un autre animal : on prépare votre chien en amont.',
    items: [
      'Préparation à l’arrivée d’un bébé',
      'Cohabitation avec un autre animal',
      'Déménagement et nouvel environnement',
      'Évolution du rythme de vie',
    ],
    suggested: 'Bilan complet + séances individuelles',
    oslo: 'Un bébé arrive ? Préparez votre chien quelques semaines avant : nouveaux bruits, nouvelles odeurs, nouvelles pièces interdites. Les surprises, on n’aime pas trop.',
  },
];

export const steps = [
  { n: '01', title: 'On fait connaissance', text: 'Lors du bilan complet, j’observe votre chien et j’écoute votre quotidien, vos questions, vos difficultés et vos envies.' },
  { n: '02', title: 'On comprend', text: 'Ensemble, on identifie ses besoins et ce qui explique ses comportements : émotion, environnement, apprentissage.' },
  { n: '03', title: 'On avance pas à pas', text: 'Je vous transmets des outils simples et concrets, adaptés à votre chien et à votre rythme.' },
  { n: '04', title: 'On ancre durablement', text: 'On généralise les acquis dans différents lieux pour un changement qui tient dans le temps.' },
];

// Conditions pratiques (page Prestations + FAQ). Textes validés par Pauline.
export const conditions = {
  deplacement: 'Frais de déplacement compris dans les prix affichés',
  paiement: 'Par carte bancaire ou en espèces le jour même, ou par virement au plus tard la veille de la séance. Les forfaits peuvent être réglés en 3 fois : la totalité doit être payée au plus tard la veille de la dernière séance par virement, ou le jour même par carte ou en espèces.',
  annulation: 'Une séance peut être annulée ou reportée gratuitement jusqu’à 12 heures avant. En deçà, elle est déduite du forfait ou facturée pour une séance individuelle, sauf cas de force majeure (maladie, accident).',
};

// FAQ courte (7 questions) : page Prestations (avec balisage FAQPage) et page Contact.
export const faq = [
  {
    q: 'Où intervenez-vous ? Y a-t-il des frais de déplacement ?',
    a: `Je me déplace à ${site.location}. Les frais de déplacement sont compris dans les prix affichés. Selon l’objectif, on travaille à votre domicile ou en extérieur (parc, quais, rue).`,
  },
  {
    q: 'Combien de temps dure une séance ?',
    a: 'Une séance d’éducation dure environ 1 heure, qu’elle soit à l’unité ou comprise dans un forfait. Le bilan complet dure de 1h30 à 2h, chez vous. Les balades collectives durent entre 1h et 2h.',
  },
  {
    q: 'Vous accompagnez les chiots ou les chiens adultes ?',
    a: 'Les deux. Il n’y a pas d’âge minimum : on peut commencer dès l’arrivée du chiot à la maison. Et un chien adulte apprend à tout âge : les habitudes installées demandent parfois un peu plus de patience, mais les progrès sont tout à fait possibles.',
  },
  {
    q: 'Combien de séances faut-il prévoir ?',
    a: 'Cela dépend de votre chien et de votre objectif. Pour l’éducation de base, 3 séances suffisent souvent à poser des bases solides. Pour un trouble du comportement, un accompagnement de 5 séances est généralement plus adapté.',
  },
  {
    q: 'Comment se passe l’appel découverte gratuit ?',
    a: 'Vous réservez un créneau de 30 minutes dans mon agenda en ligne, et je vous appelle à l’heure choisie. Vous m’exposez la situation, je vous donne mon regard de professionnelle, je vous indique les points à travailler et je vous propose un échéancier de séances. Sans engagement. Pour commencer le travail, le bilan complet (40 €, 1h30 à 2h chez vous) reste ensuite indispensable.',
  },
  {
    q: 'Comment régler les séances ?',
    a: conditions.paiement,
  },
  {
    q: 'Et si je dois annuler une séance ?',
    a: conditions.annulation,
  },
];
