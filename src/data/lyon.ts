// Pages « un besoin, à Lyon » : elles répondent directement aux questions que les gens posent à Google et aux IA.
// Uniquement des informations déjà validées ailleurs sur le site (prestations, FAQ, conseils) : pas de promesse de résultat.
import type { ImageMetadata } from 'astro';
import type { OsloMood } from '../components/OsloAvatar.astro';
import chiot from '../assets/conseils/accueillir-un-chiot.jpg';
import reactif from '../assets/photos/pauline-deux-chiens.jpg';
import maison from '../assets/photos/a-la-maison.jpg';

export interface PageLyon {
  slug: string; label: string; mood: OsloMood; nav: string; service: string;
  title: string; h1: string; description: string; lead: string; image: ImageMetadata; alt: string; cadrage?: string;
  signesTitre: string; signes: string[]; signesNote: string;
  travailTitre: string; travail: { t: string; p: string }[];
  formule: 'Forfait 3 séances' | 'Forfait 5 séances'; formulePourquoi: string;
  motif: string; conseil: { href: string; label: string }; faq: { q: string; a: string }[];
}

export const pagesLyon: PageLyon[] = [
  {
    slug: 'education-chiot-lyon', label: 'Les premiers mois', mood: 'chiot', nav: 'Éducation du chiot à Lyon', service: 'Éducation du chiot à domicile',
    title: 'Éducation du chiot à Lyon, à domicile',
    h1: 'Éducation du chiot <em>à Lyon</em>, chez vous.',
    description: 'Éducatrice canine à Lyon, j’accompagne votre chiot à domicile dès son arrivée : propreté, solitude, socialisation, mordillements. Bilan complet à 40 €, déplacement compris.',
    lead: 'Je me déplace chez vous, à Lyon et alentours, pour vous aider à bien démarrer avec votre chiot : propreté, sommeil, solitude, mordillements, socialisation. Il n’y a pas d’âge minimum : on peut commencer dès son arrivée à la maison.',
    image: chiot, alt: 'Un chiot cocker couché dans un panier en osier garni d’une couverture', cadrage: '78% 50%',
    signesTitre: 'Ce que l’on met en place <em>ensemble</em>.',
    signes: ['La propreté et le rythme de la journée', 'Le sommeil : un chiot dort entre 16 et 20 heures par jour', 'La solitude, apprise progressivement', 'La socialisation en douceur', 'Les mordillements et les jeux', 'Les manipulations et les soins'],
    signesNote: 'Vous avez adopté un chien adulte ou un chien de refuge ? L’accompagnement est le même dans l’esprit, adapté à son histoire.',
    travailTitre: 'Pourquoi commencer <em>dès l’arrivée</em> ?',
    travail: [
      { t: 'Une période d’ouverture', p: 'Avant environ 3 à 4 mois, le chiot est particulièrement ouvert à la découverte. C’est la qualité des rencontres qui compte, pas leur nombre.' },
      { t: 'Des habitudes saines', p: 'Un accompagnement dès les premières semaines évite que de petites habitudes deviennent de vrais problèmes.' },
      { t: 'Les codes entre chiens', p: 'Selon les situations, Oslo, mon chien régulateur, calme et bien codé, peut aider votre chiot à apprendre la communication canine.' },
    ],
    formule: 'Forfait 3 séances', formulePourquoi: 'Pour un chiot, 3 séances suffisent souvent à poser des bases solides.',
    motif: 'Chiot & nouvel arrivant', conseil: { href: '/conseils/accueillir-un-chiot/', label: 'Accueillir un chiot : les premières semaines' },
    faq: [
      { q: 'À partir de quel âge éduquer un chiot ?', a: 'Dès son arrivée à la maison. Il n’y a pas d’âge minimum pour commencer : on travaille d’abord le rythme de la journée, la propreté, la solitude et la découverte en douceur.' },
      { q: 'Combien coûte l’éducation d’un chiot à Lyon ?', a: 'Avec L’École d’Oslo, le bilan complet coûte 40 € (1h30 à 2h chez vous) et la séance individuelle 45 € (environ 1h). Le forfait bilan complet + 3 séances est à 160 €. Le déplacement est compris.' },
      { q: 'Où se passent les séances ?', a: 'À votre domicile ou en extérieur, à Lyon et alentours : Villeurbanne, Caluire-et-Cuire, Tassin-la-Demi-Lune, Meyzieu, Est et Ouest lyonnais.' },
    ],
  },
  {
    slug: 'chien-reactif-lyon', label: 'Des balades plus calmes', mood: 'fier', nav: 'Chien réactif à Lyon', service: 'Accompagnement du chien réactif',
    title: 'Chien réactif en laisse à Lyon : comportementaliste',
    h1: 'Chien réactif en laisse <em>à Lyon</em>.',
    description: 'Votre chien aboie ou se jette au bout de la laisse ? Comportementaliste canin à Lyon, je vous aide à comprendre ses réactions, sans méthode coercitive. Bilan à domicile : 40 €.',
    lead: 'Votre chien aboie, grogne ou se jette au bout de la laisse quand il croise un chien, un vélo ou un passant ? Comportementaliste canin à Lyon, je vous aide à comprendre ce qui se joue et à retrouver des balades plus sereines, sans outil coercitif.',
    image: reactif, alt: 'Pauline Renard avec un chien qui rencontre Oslo au bord d’un champ',
    signesTitre: 'Vous vous <em>reconnaissez</em> ?',
    signes: ['Il aboie ou grogne à la vue d’un autre chien', 'Il tire ou se jette au bout de la laisse', 'Il réagit aux passants ou aux vélos', 'Il ne vous entend plus quand il est submergé', 'Vous changez de trottoir dès que quelqu’un approche', 'Les balades sont devenues une source de stress'],
    signesNote: 'Derrière ces réactions se cache très souvent une émotion : la peur, la frustration, ou un mélange des deux. Votre chien ne fait pas exprès.',
    travailTitre: 'Sur quoi <em>on travaille</em>.',
    travail: [
      { t: 'Lire les premiers signaux', p: 'Vous apprenez à repérer les signes précoces, avant que votre chien ne soit dépassé et ne puisse plus rien apprendre.' },
      { t: 'Gérer l’environnement', p: 'On évite qu’il revive sans cesse des situations difficiles, le temps de reconstruire sa confiance.' },
      { t: 'Changer l’émotion', p: 'Petit à petit, on change ce que le déclencheur signifie pour lui. Selon les cas, Oslo peut intervenir comme chien régulateur.' },
    ],
    formule: 'Forfait 5 séances', formulePourquoi: 'Pour un trouble du comportement, un accompagnement de 5 séances est généralement plus adapté.',
    motif: 'Comportements problématiques', conseil: { href: '/conseils/reactivite-en-balade/', label: 'Réactivité en balade : comprendre avant d’agir' },
    faq: [
      { q: 'Pourquoi mon chien aboie-t-il sur les autres chiens en laisse ?', a: 'Le plus souvent par peur, par frustration (il veut aller voir et ne peut pas), ou par un mélange des deux. Le bilan complet sert à comprendre ce qu’il en est pour votre chien.' },
      { q: 'Faut-il le gronder quand il réagit ?', a: 'Non. Gronder ou tirer sur la laisse associe encore plus le déclencheur à quelque chose de désagréable. Forcer le contact « pour qu’il s’habitue » aggrave aussi les choses.' },
      { q: 'Combien coûte l’accompagnement d’un chien réactif à Lyon ?', a: 'Avec L’École d’Oslo, le bilan complet coûte 40 € (1h30 à 2h chez vous). Le forfait bilan complet + 5 séances d’environ 1h est à 230 €, et la séance à l’unité à 45 €. Le déplacement est compris.' },
    ],
  },
  {
    slug: 'anxiete-de-separation-lyon', label: 'Apprendre la solitude', mood: 'triste', nav: 'Anxiété de séparation à Lyon', service: 'Accompagnement de l’anxiété de séparation du chien',
    title: 'Anxiété de séparation du chien à Lyon : aide à domicile',
    h1: 'Votre chien ne supporte pas <em>de rester seul</em> ?',
    description: 'Aboiements, destructions, malpropreté en votre absence ? Comportementaliste canin à Lyon, je vous accompagne à domicile face à l’anxiété de séparation. Bilan complet : 40 €.',
    lead: 'Aboiements, destructions ou malpropreté quand vous partez : votre chien n’agit pas par vengeance, il exprime une vraie détresse. Je me déplace chez vous, à Lyon et alentours, pour comprendre ce qu’il vit et construire un apprentissage progressif de la solitude.',
    image: maison, alt: 'Oslo et un petit chien assis au calme à la maison',
    signesTitre: 'Les signes <em>qui doivent alerter</em>.',
    signes: ['Aboiements, hurlements ou gémissements après votre départ', 'Destructions, souvent près des portes et des fenêtres', 'Malpropreté alors qu’il est propre en votre présence', 'Agitation intense quand vous vous préparez à partir', 'Accueil très excessif à votre retour', 'Salivation, halètement, refus de manger en votre absence'],
    signesNote: 'Pour savoir ce qui se passe, filmez votre chien quand vous partez : ces images seront très précieuses lors du bilan.',
    travailTitre: 'Sur quoi <em>on travaille</em>.',
    travail: [
      { t: 'Vos départs et vos retours', p: 'La façon dont ils se passent, et les signaux qui annoncent votre absence à votre chien.' },
      { t: 'La solitude, pas à pas', p: 'Un apprentissage progressif, au rythme de votre chien : aller trop vite peut aggraver la situation.' },
      { t: 'Ses besoins au quotidien', p: 'L’anxiété de séparation a souvent plusieurs causes : on regarde l’ensemble de sa vie, pas seulement vos absences.' },
    ],
    formule: 'Forfait 5 séances', formulePourquoi: 'Pour un trouble du comportement, un accompagnement de 5 séances est généralement plus adapté.',
    motif: 'Comportements problématiques', conseil: { href: '/conseils/anxiete-de-separation/', label: 'Anxiété de séparation : reconnaître et agir' },
    faq: [
      { q: 'Faut-il punir un chien qui a détruit en notre absence ?', a: 'Non, jamais. Votre chien ne fait pas le lien avec ce qu’il a fait plus tôt : la punition augmente son anxiété, et donc le problème.' },
      { q: 'Peut-il s’habituer tout seul à la solitude ?', a: 'Le laisser seul « pour qu’il s’habitue » est à éviter : sans préparation, chaque absence difficile renforce son angoisse. La solitude s’apprend progressivement.' },
      { q: 'Combien coûte l’accompagnement à Lyon ?', a: 'Avec L’École d’Oslo, le bilan complet coûte 40 € (1h30 à 2h chez vous). Le forfait bilan complet + 5 séances d’environ 1h est à 230 €, et la séance à l’unité à 45 €. Le déplacement est compris.' },
    ],
  },
];
