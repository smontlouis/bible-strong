import type { KidsLanguage } from './kidsLanguages'

type Count = readonly [one: string, other: string]

export type KidsMessages = {
  // Titles and descriptions, written with the words parents search with.
  homeHeadTitle: string
  homeDescription: string
  seriesHeadTitle: string
  seriesDescription: string
  ageHeadTitle: string
  ageDescription: string
  storyHeadTitle: string
  storyDescription: string
  personHeadTitle: string
  personDescription: string
  // The entry page.
  homeTitle: string
  homeLead: string
  search: string
  searchPlaceholder: string
  noResults: string
  bestKnown: string
  byAge: string
  byAgeLead: string
  allStories: string
  allStoriesLead: string
  people: string
  peopleLead: string
  parents: string
  questions: readonly (readonly [question: string, answer: string])[]
  // Cards and facts.
  fromAge: string
  minutes: string
  stories: Count
  // Lists.
  ageTitle: string
  ageLead: string
  otherAges: string
  seriesPeople: string
  // A story.
  pictureAlt: string
  coverAlt: string
  portraitAlt: string
  storyPosition: string
  warning: string
  hideHard: string
  talk: string
  storyPeople: string
  next: string
  previous: string
  seeSeries: string
  readInApp: string
  // A person.
  curiosity: string
  personStories: string
  atlas: string
  // The frame of every page.
  openApp: string
  inviteTitle: string
  inviteBody: string
  siteHome: string
  breadcrumbs: string
  languages: string
  theme: Record<'label' | 'auto' | 'light' | 'dark', string>
  footer: string
}

export const KIDS_MESSAGES: Record<KidsLanguage, KidsMessages> = {
  fr: {
    homeHeadTitle: 'Histoires de la Bible pour enfants, illustrées | Bible Strong Kids',
    homeDescription:
      '{count} histoires de la Bible racontées aux enfants dès 4 ans : l’arche de Noé, David et Goliath, Jonas, Noël… Gratuites, illustrées, à lire en 2 à 8 minutes.',
    seriesHeadTitle: '{title} : {stories} de la Bible pour enfants',
    seriesDescription:
      '{title} : {stories} de la Bible racontées aux enfants, illustrées et gratuites. {titles}.',
    ageHeadTitle: 'Histoires de la Bible pour enfants dès {age} ans | Bible Strong Kids',
    ageDescription:
      '{count} histoires de la Bible à lire avec un enfant dès {age} ans, illustrées et gratuites. {titles}.',
    storyHeadTitle: '{title} : histoire de la Bible pour enfants',
    storyDescription: '« {title} », raconté aux enfants dès {age} ans, en {minutes} minutes.',
    personHeadTitle: '{name} : son histoire racontée aux enfants',
    personDescription: '{name} raconté aux enfants, en {stories} de la Bible.',
    homeTitle: 'Les histoires de la Bible pour enfants',
    homeLead:
      '{count} histoires illustrées, de la création du monde aux premiers chrétiens. À lire ensemble, le soir ou en voiture, gratuitement.',
    search: 'Chercher une histoire',
    searchPlaceholder: 'Noé, David, Noël…',
    noResults: 'Aucune histoire ne porte ce nom.',
    bestKnown: 'Les plus connues',
    byAge: 'Choisir selon l’âge',
    byAgeLead: 'Chaque histoire dit à partir de quel âge elle se raconte.',
    allStories: 'Toutes les histoires',
    allStoriesLead: 'Dans l’ordre de la Bible, série par série.',
    people: 'Les personnages',
    peopleLead: 'Qui sont-ils, et dans quelles histoires les retrouver ?',
    parents: 'Pour les parents',
    questions: [
      [
        'À partir de quel âge ?',
        'Les premières histoires se racontent dès 4 ans, d’autres dès 6 ou 8 ans. L’âge est écrit sur chacune, avec le temps de lecture à voix haute.',
      ],
      [
        'Sont-elles fidèles à la Bible ?',
        'Chaque histoire suit le récit biblique, avec des mots simples. Sa référence est écrite sous le titre et ouvre le passage, pour lire l’original.',
      ],
      [
        'Et les passages difficiles ?',
        'Rien n’est retiré du récit. Quand une histoire contient quelque chose de dur, un mot vous prévient avant la lecture et vous pouvez masquer les phrases concernées.',
      ],
    ],
    fromAge: 'Dès {age} ans',
    minutes: '{minutes} min',
    stories: ['{count} histoire', '{count} histoires'],
    ageTitle: 'Histoires de la Bible dès {age} ans',
    ageLead: '{count} histoires illustrées à lire avec un enfant de {age} ans ou plus.',
    otherAges: 'Un autre âge',
    seriesPeople: 'Ils sont dans ces histoires',
    pictureAlt: '{title}, image {n} sur {total}',
    coverAlt: 'Illustration de l’histoire « {title} »',
    portraitAlt: 'Portrait de {name}',
    storyPosition: 'Histoire {n} sur {total}',
    warning: 'Un mot pour les parents',
    hideHard: 'Masquer les phrases difficiles',
    talk: 'Pour en parler ensemble',
    storyPeople: 'Dans cette histoire',
    next: 'Histoire suivante',
    previous: 'Histoire précédente',
    seeSeries: 'Toute la série',
    readInApp: 'Lire comme un livre',
    curiosity: 'Le savais-tu ?',
    personStories: 'Ses histoires',
    atlas: 'Sa fiche complète dans l’Atlas',
    openApp: 'Ouvrir Kids',
    inviteTitle: 'Les mêmes histoires, comme un livre',
    inviteBody:
      'Dans Bible Strong Kids, votre enfant suit un chemin illustré, tourne les pages et retrouve les histoires déjà lues. C’est gratuit et sans inscription.',
    siteHome: 'Accueil Bible Strong',
    breadcrumbs: 'Fil d’Ariane',
    languages: 'Changer de langue',
    theme: { label: 'Thème', auto: 'Auto', light: 'Clair', dark: 'Sombre' },
    footer: 'Bible Strong Kids, les histoires de la Bible racontées aux enfants.',
  },
  en: {
    homeHeadTitle: 'Bible Stories for Kids, Free and Illustrated | Bible Strong Kids',
    homeDescription:
      '{count} Bible stories told to children from age 4: Noah’s ark, David and Goliath, Jonah, Christmas… Free, illustrated, 2 to 8 minutes each.',
    seriesHeadTitle: '{title}: {stories} from the Bible for kids',
    seriesDescription:
      '{title}: {stories} from the Bible told to children, illustrated and free. {titles}.',
    ageHeadTitle: 'Bible Stories for {age} Year Olds and Up | Bible Strong Kids',
    ageDescription:
      '{count} Bible stories to read with a child aged {age} or more, illustrated and free. {titles}.',
    storyHeadTitle: '{title}: Bible story for kids',
    storyDescription: '“{title}”, told to children from age {age}, in {minutes} minutes.',
    personHeadTitle: '{name} for kids: the Bible story',
    personDescription: '{name} told to children, in {stories} from the Bible.',
    homeTitle: 'Bible stories for kids',
    homeLead:
      '{count} illustrated stories, from the making of the world to the first Christians. To read together, at bedtime or on the road, for free.',
    search: 'Find a story',
    searchPlaceholder: 'Noah, David, Christmas…',
    noResults: 'No story goes by that name.',
    bestKnown: 'The best known',
    byAge: 'Choose by age',
    byAgeLead: 'Every story says from what age it is told.',
    allStories: 'All the stories',
    allStoriesLead: 'In the order of the Bible, series by series.',
    people: 'The people',
    peopleLead: 'Who are they, and which stories are they in?',
    parents: 'For parents',
    questions: [
      [
        'From what age?',
        'The first stories are told from age 4, others from 6 or 8. The age is written on each one, with the time it takes to read aloud.',
      ],
      [
        'Are they faithful to the Bible?',
        'Every story follows the Bible’s account, in simple words. Its reference is written under the title and opens the passage, to read the original.',
      ],
      [
        'What about the hard parts?',
        'Nothing is taken out of the account. When a story holds something hard, a note tells you before you read, and you can hide the sentences in question.',
      ],
    ],
    fromAge: 'Age {age}+',
    minutes: '{minutes} min',
    stories: ['{count} story', '{count} stories'],
    ageTitle: 'Bible stories from age {age}',
    ageLead: '{count} illustrated stories to read with a child aged {age} or more.',
    otherAges: 'Another age',
    seriesPeople: 'They are in these stories',
    pictureAlt: '{title}, picture {n} of {total}',
    coverAlt: 'Illustration of the story “{title}”',
    portraitAlt: 'Portrait of {name}',
    storyPosition: 'Story {n} of {total}',
    warning: 'A word for parents',
    hideHard: 'Hide the hard sentences',
    talk: 'Talk about it together',
    storyPeople: 'In this story',
    next: 'Next story',
    previous: 'Previous story',
    seeSeries: 'The whole series',
    readInApp: 'Read it like a book',
    curiosity: 'Did you know?',
    personStories: 'Their stories',
    atlas: 'Their full page in the Atlas',
    openApp: 'Open Kids',
    inviteTitle: 'The same stories, like a book',
    inviteBody:
      'In Bible Strong Kids, your child follows a painted path, turns the pages and finds the stories already read. It is free and needs no account.',
    siteHome: 'Bible Strong home',
    breadcrumbs: 'Breadcrumb',
    languages: 'Change language',
    theme: { label: 'Theme', auto: 'Auto', light: 'Light', dark: 'Dark' },
    footer: 'Bible Strong Kids, the stories of the Bible told to children.',
  },
  es: {
    homeHeadTitle: 'Historias de la Biblia para niños, ilustradas | Bible Strong Kids',
    homeDescription:
      '{count} historias de la Biblia contadas a los niños desde los 4 años: el arca de Noé, David y Goliat, Jonás, la Navidad… Gratis, ilustradas, de 2 a 8 minutos.',
    seriesHeadTitle: '{title}: {stories} de la Biblia para niños',
    seriesDescription:
      '{title}: {stories} de la Biblia contadas a los niños, ilustradas y gratis. {titles}.',
    ageHeadTitle: 'Historias de la Biblia para niños desde {age} años | Bible Strong Kids',
    ageDescription:
      '{count} historias de la Biblia para leer con un niño desde los {age} años, ilustradas y gratis. {titles}.',
    storyHeadTitle: '{title}: historia de la Biblia para niños',
    storyDescription: '«{title}», contada a los niños desde los {age} años, en {minutes} minutos.',
    personHeadTitle: '{name}: su historia contada a los niños',
    personDescription: '{name} para niños, en {stories} de la Biblia.',
    homeTitle: 'Las historias de la Biblia para niños',
    homeLead:
      '{count} historias ilustradas, desde la creación del mundo hasta los primeros cristianos. Para leer juntos, por la noche o de viaje, gratis.',
    search: 'Buscar una historia',
    searchPlaceholder: 'Noé, David, Navidad…',
    noResults: 'Ninguna historia lleva ese nombre.',
    bestKnown: 'Las más conocidas',
    byAge: 'Elegir por edad',
    byAgeLead: 'Cada historia dice desde qué edad se cuenta.',
    allStories: 'Todas las historias',
    allStoriesLead: 'En el orden de la Biblia, serie por serie.',
    people: 'Los personajes',
    peopleLead: '¿Quiénes son y en qué historias aparecen?',
    parents: 'Para los padres',
    questions: [
      [
        '¿Desde qué edad?',
        'Las primeras historias se cuentan desde los 4 años, otras desde los 6 o los 8. La edad está escrita en cada una, con el tiempo de lectura en voz alta.',
      ],
      [
        '¿Son fieles a la Biblia?',
        'Cada historia sigue el relato bíblico con palabras sencillas. Su referencia está escrita bajo el título y abre el pasaje, para leer el original.',
      ],
      [
        '¿Y las partes difíciles?',
        'No se quita nada del relato. Cuando una historia contiene algo duro, una nota le avisa antes de leer y puede ocultar las frases en cuestión.',
      ],
    ],
    fromAge: 'Desde {age} años',
    minutes: '{minutes} min',
    stories: ['{count} historia', '{count} historias'],
    ageTitle: 'Historias de la Biblia desde los {age} años',
    ageLead: '{count} historias ilustradas para leer con un niño de {age} años o más.',
    otherAges: 'Otra edad',
    seriesPeople: 'Aparecen en estas historias',
    pictureAlt: '{title}, imagen {n} de {total}',
    coverAlt: 'Ilustración de la historia «{title}»',
    portraitAlt: 'Retrato de {name}',
    storyPosition: 'Historia {n} de {total}',
    warning: 'Unas palabras para los padres',
    hideHard: 'Ocultar las frases difíciles',
    talk: 'Para hablarlo juntos',
    storyPeople: 'En esta historia',
    next: 'Historia siguiente',
    previous: 'Historia anterior',
    seeSeries: 'Toda la serie',
    readInApp: 'Leer como un libro',
    curiosity: '¿Lo sabías?',
    personStories: 'Sus historias',
    atlas: 'Su ficha completa en el Atlas',
    openApp: 'Abrir Kids',
    inviteTitle: 'Las mismas historias, como un libro',
    inviteBody:
      'En Bible Strong Kids, su hijo sigue un camino ilustrado, pasa las páginas y vuelve a encontrar las historias ya leídas. Es gratis y sin registro.',
    siteHome: 'Inicio de Bible Strong',
    breadcrumbs: 'Ruta de navegación',
    languages: 'Cambiar de idioma',
    theme: { label: 'Tema', auto: 'Auto', light: 'Claro', dark: 'Oscuro' },
    footer: 'Bible Strong Kids, las historias de la Biblia contadas a los niños.',
  },
  pt: {
    homeHeadTitle: 'Histórias da Bíblia para crianças, ilustradas | Bible Strong Kids',
    homeDescription:
      '{count} histórias da Bíblia contadas às crianças a partir dos 4 anos: a arca de Noé, Davi e Golias, Jonas, o Natal… Grátis, ilustradas, de 2 a 8 minutos.',
    seriesHeadTitle: '{title}: {stories} da Bíblia para crianças',
    seriesDescription:
      '{title}: {stories} da Bíblia contadas às crianças, ilustradas e grátis. {titles}.',
    ageHeadTitle: 'Histórias da Bíblia para crianças a partir de {age} anos | Bible Strong Kids',
    ageDescription:
      '{count} histórias da Bíblia para ler com uma criança a partir dos {age} anos, ilustradas e grátis. {titles}.',
    storyHeadTitle: '{title}: história da Bíblia para crianças',
    storyDescription:
      '“{title}”, contada às crianças a partir dos {age} anos, em {minutes} minutos.',
    personHeadTitle: '{name}: a sua história contada às crianças',
    personDescription: '{name} para crianças, em {stories} da Bíblia.',
    homeTitle: 'As histórias da Bíblia para crianças',
    homeLead:
      '{count} histórias ilustradas, da criação do mundo aos primeiros cristãos. Para ler juntos, à noite ou em viagem, de graça.',
    search: 'Procurar uma história',
    searchPlaceholder: 'Noé, Davi, Natal…',
    noResults: 'Nenhuma história tem esse nome.',
    bestKnown: 'As mais conhecidas',
    byAge: 'Escolher pela idade',
    byAgeLead: 'Cada história diz a partir de que idade se conta.',
    allStories: 'Todas as histórias',
    allStoriesLead: 'Na ordem da Bíblia, série por série.',
    people: 'Os personagens',
    peopleLead: 'Quem são eles e em que histórias aparecem?',
    parents: 'Para os pais',
    questions: [
      [
        'A partir de que idade?',
        'As primeiras histórias contam-se a partir dos 4 anos, outras a partir dos 6 ou dos 8. A idade está escrita em cada uma, com o tempo de leitura em voz alta.',
      ],
      [
        'São fiéis à Bíblia?',
        'Cada história segue o relato bíblico com palavras simples. A referência está escrita sob o título e abre a passagem, para ler o original.',
      ],
      [
        'E as partes difíceis?',
        'Nada é retirado do relato. Quando uma história contém algo duro, uma nota avisa antes da leitura e é possível ocultar as frases em questão.',
      ],
    ],
    fromAge: 'A partir de {age} anos',
    minutes: '{minutes} min',
    stories: ['{count} história', '{count} histórias'],
    ageTitle: 'Histórias da Bíblia a partir dos {age} anos',
    ageLead: '{count} histórias ilustradas para ler com uma criança de {age} anos ou mais.',
    otherAges: 'Outra idade',
    seriesPeople: 'Eles estão nestas histórias',
    pictureAlt: '{title}, imagem {n} de {total}',
    coverAlt: 'Ilustração da história “{title}”',
    portraitAlt: 'Retrato de {name}',
    storyPosition: 'História {n} de {total}',
    warning: 'Uma palavra para os pais',
    hideHard: 'Ocultar as frases difíceis',
    talk: 'Para conversar juntos',
    storyPeople: 'Nesta história',
    next: 'Próxima história',
    previous: 'História anterior',
    seeSeries: 'Toda a série',
    readInApp: 'Ler como um livro',
    curiosity: 'Você sabia?',
    personStories: 'As suas histórias',
    atlas: 'A sua ficha completa no Atlas',
    openApp: 'Abrir Kids',
    inviteTitle: 'As mesmas histórias, como um livro',
    inviteBody:
      'No Bible Strong Kids, a criança segue um caminho ilustrado, vira as páginas e reencontra as histórias já lidas. É grátis e sem cadastro.',
    siteHome: 'Início do Bible Strong',
    breadcrumbs: 'Caminho de navegação',
    languages: 'Mudar de idioma',
    theme: { label: 'Tema', auto: 'Auto', light: 'Claro', dark: 'Escuro' },
    footer: 'Bible Strong Kids, as histórias da Bíblia contadas às crianças.',
  },
  de: {
    homeHeadTitle: 'Bibelgeschichten für Kinder, illustriert | Bible Strong Kids',
    homeDescription:
      '{count} Bibelgeschichten für Kinder ab 4 Jahren: die Arche Noah, David und Goliat, Jona, Weihnachten… Kostenlos, illustriert, 2 bis 8 Minuten lang.',
    seriesHeadTitle: '{title}: {stories} aus der Bibel für Kinder',
    seriesDescription:
      '{title}: {stories} aus der Bibel für Kinder erzählt, illustriert und kostenlos. {titles}.',
    ageHeadTitle: 'Bibelgeschichten für Kinder ab {age} Jahren | Bible Strong Kids',
    ageDescription:
      '{count} Bibelgeschichten zum Vorlesen für Kinder ab {age} Jahren, illustriert und kostenlos. {titles}.',
    storyHeadTitle: '{title}: Bibelgeschichte für Kinder',
    storyDescription: '„{title}“, für Kinder ab {age} Jahren erzählt, in {minutes} Minuten.',
    personHeadTitle: '{name}: die Geschichte für Kinder erzählt',
    personDescription: '{name} für Kinder, in {stories} aus der Bibel.',
    homeTitle: 'Bibelgeschichten für Kinder',
    homeLead:
      '{count} illustrierte Geschichten, von der Erschaffung der Welt bis zu den ersten Christen. Zum gemeinsamen Lesen, am Abend oder unterwegs, kostenlos.',
    search: 'Eine Geschichte suchen',
    searchPlaceholder: 'Noah, David, Weihnachten…',
    noResults: 'Keine Geschichte trägt diesen Namen.',
    bestKnown: 'Die bekanntesten',
    byAge: 'Nach Alter wählen',
    byAgeLead: 'Bei jeder Geschichte steht, ab welchem Alter man sie erzählt.',
    allStories: 'Alle Geschichten',
    allStoriesLead: 'In der Reihenfolge der Bibel, Serie für Serie.',
    people: 'Die Personen',
    peopleLead: 'Wer sind sie, und in welchen Geschichten kommen sie vor?',
    parents: 'Für Eltern',
    questions: [
      [
        'Ab welchem Alter?',
        'Die ersten Geschichten erzählt man ab 4 Jahren, andere ab 6 oder 8. Das Alter steht bei jeder Geschichte, zusammen mit der Vorlesezeit.',
      ],
      [
        'Sind sie der Bibel treu?',
        'Jede Geschichte folgt dem biblischen Bericht mit einfachen Worten. Die Bibelstelle steht unter dem Titel und öffnet den Text, um das Original zu lesen.',
      ],
      [
        'Und die schweren Stellen?',
        'Nichts wird weggelassen. Enthält eine Geschichte etwas Schweres, sagt es Ihnen ein Hinweis vor dem Lesen, und Sie können die betreffenden Sätze ausblenden.',
      ],
    ],
    fromAge: 'Ab {age} Jahren',
    minutes: '{minutes} Min.',
    stories: ['{count} Geschichte', '{count} Geschichten'],
    ageTitle: 'Bibelgeschichten ab {age} Jahren',
    ageLead: '{count} illustrierte Geschichten zum Vorlesen für Kinder ab {age} Jahren.',
    otherAges: 'Ein anderes Alter',
    seriesPeople: 'Sie kommen in diesen Geschichten vor',
    pictureAlt: '{title}, Bild {n} von {total}',
    coverAlt: 'Illustration der Geschichte „{title}“',
    portraitAlt: 'Porträt von {name}',
    storyPosition: 'Geschichte {n} von {total}',
    warning: 'Ein Wort für Eltern',
    hideHard: 'Schwere Sätze ausblenden',
    talk: 'Gemeinsam darüber sprechen',
    storyPeople: 'In dieser Geschichte',
    next: 'Nächste Geschichte',
    previous: 'Vorherige Geschichte',
    seeSeries: 'Die ganze Serie',
    readInApp: 'Wie ein Buch lesen',
    curiosity: 'Wusstest du das?',
    personStories: 'Die Geschichten dazu',
    atlas: 'Die ganze Seite im Atlas',
    openApp: 'Kids öffnen',
    inviteTitle: 'Dieselben Geschichten, wie ein Buch',
    inviteBody:
      'In Bible Strong Kids folgt Ihr Kind einem gemalten Weg, blättert die Seiten um und findet gelesene Geschichten wieder. Kostenlos und ohne Anmeldung.',
    siteHome: 'Startseite von Bible Strong',
    breadcrumbs: 'Brotkrumennavigation',
    languages: 'Sprache wechseln',
    theme: { label: 'Design', auto: 'Auto', light: 'Hell', dark: 'Dunkel' },
    footer: 'Bible Strong Kids, die Geschichten der Bibel für Kinder erzählt.',
  },
  it: {
    homeHeadTitle: 'Storie della Bibbia per bambini, illustrate | Bible Strong Kids',
    homeDescription:
      '{count} storie della Bibbia raccontate ai bambini dai 4 anni: l’arca di Noè, Davide e Golia, Giona, il Natale… Gratis, illustrate, da 2 a 8 minuti.',
    seriesHeadTitle: '{title}: {stories} della Bibbia per bambini',
    seriesDescription:
      '{title}: {stories} della Bibbia raccontate ai bambini, illustrate e gratis. {titles}.',
    ageHeadTitle: 'Storie della Bibbia per bambini dai {age} anni | Bible Strong Kids',
    ageDescription:
      '{count} storie della Bibbia da leggere con un bambino dai {age} anni, illustrate e gratis. {titles}.',
    storyHeadTitle: '{title}: storia della Bibbia per bambini',
    storyDescription: '«{title}», raccontata ai bambini dai {age} anni, in {minutes} minuti.',
    personHeadTitle: '{name}: la sua storia raccontata ai bambini',
    personDescription: '{name} per bambini, in {stories} della Bibbia.',
    homeTitle: 'Le storie della Bibbia per bambini',
    homeLead:
      '{count} storie illustrate, dalla creazione del mondo ai primi cristiani. Da leggere insieme, la sera o in viaggio, gratis.',
    search: 'Cercare una storia',
    searchPlaceholder: 'Noè, Davide, Natale…',
    noResults: 'Nessuna storia ha questo nome.',
    bestKnown: 'Le più conosciute',
    byAge: 'Scegliere in base all’età',
    byAgeLead: 'Ogni storia dice da che età si racconta.',
    allStories: 'Tutte le storie',
    allStoriesLead: 'Nell’ordine della Bibbia, serie per serie.',
    people: 'I personaggi',
    peopleLead: 'Chi sono, e in quali storie si trovano?',
    parents: 'Per i genitori',
    questions: [
      [
        'Da che età?',
        'Le prime storie si raccontano dai 4 anni, altre dai 6 o dagli 8. L’età è scritta su ognuna, con il tempo di lettura ad alta voce.',
      ],
      [
        'Sono fedeli alla Bibbia?',
        'Ogni storia segue il racconto biblico con parole semplici. Il riferimento è scritto sotto il titolo e apre il passo, per leggere l’originale.',
      ],
      [
        'E le parti difficili?',
        'Nulla viene tolto dal racconto. Quando una storia contiene qualcosa di duro, una nota vi avvisa prima della lettura e potete nascondere le frasi in questione.',
      ],
    ],
    fromAge: 'Dai {age} anni',
    minutes: '{minutes} min',
    stories: ['{count} storia', '{count} storie'],
    ageTitle: 'Storie della Bibbia dai {age} anni',
    ageLead: '{count} storie illustrate da leggere con un bambino di {age} anni o più.',
    otherAges: 'Un’altra età',
    seriesPeople: 'Sono in queste storie',
    pictureAlt: '{title}, immagine {n} di {total}',
    coverAlt: 'Illustrazione della storia «{title}»',
    portraitAlt: 'Ritratto di {name}',
    storyPosition: 'Storia {n} di {total}',
    warning: 'Una parola per i genitori',
    hideHard: 'Nascondere le frasi difficili',
    talk: 'Per parlarne insieme',
    storyPeople: 'In questa storia',
    next: 'Storia successiva',
    previous: 'Storia precedente',
    seeSeries: 'Tutta la serie',
    readInApp: 'Leggere come un libro',
    curiosity: 'Lo sapevi?',
    personStories: 'Le sue storie',
    atlas: 'La scheda completa nell’Atlante',
    openApp: 'Apri Kids',
    inviteTitle: 'Le stesse storie, come un libro',
    inviteBody:
      'In Bible Strong Kids il bambino segue un sentiero illustrato, gira le pagine e ritrova le storie già lette. È gratis e senza registrazione.',
    siteHome: 'Home di Bible Strong',
    breadcrumbs: 'Percorso di navigazione',
    languages: 'Cambiare lingua',
    theme: { label: 'Tema', auto: 'Auto', light: 'Chiaro', dark: 'Scuro' },
    footer: 'Bible Strong Kids, le storie della Bibbia raccontate ai bambini.',
  },
  nl: {
    homeHeadTitle: 'Bijbelverhalen voor kinderen, geïllustreerd | Bible Strong Kids',
    homeDescription:
      '{count} Bijbelverhalen verteld aan kinderen vanaf 4 jaar: de ark van Noach, David en Goliat, Jona, Kerst… Gratis, geïllustreerd, 2 tot 8 minuten per verhaal.',
    seriesHeadTitle: '{title}: {stories} uit de Bijbel voor kinderen',
    seriesDescription:
      '{title}: {stories} uit de Bijbel verteld aan kinderen, geïllustreerd en gratis. {titles}.',
    ageHeadTitle: 'Bijbelverhalen voor kinderen vanaf {age} jaar | Bible Strong Kids',
    ageDescription:
      '{count} Bijbelverhalen om te lezen met een kind vanaf {age} jaar, geïllustreerd en gratis. {titles}.',
    storyHeadTitle: '{title}: Bijbelverhaal voor kinderen',
    storyDescription: '“{title}”, verteld aan kinderen vanaf {age} jaar, in {minutes} minuten.',
    personHeadTitle: '{name}: het verhaal verteld aan kinderen',
    personDescription: '{name} voor kinderen, in {stories} uit de Bijbel.',
    homeTitle: 'Bijbelverhalen voor kinderen',
    homeLead:
      '{count} geïllustreerde verhalen, van de schepping van de wereld tot de eerste christenen. Om samen te lezen, ’s avonds of onderweg, gratis.',
    search: 'Een verhaal zoeken',
    searchPlaceholder: 'Noach, David, Kerst…',
    noResults: 'Geen verhaal met die naam.',
    bestKnown: 'De bekendste',
    byAge: 'Kiezen op leeftijd',
    byAgeLead: 'Bij elk verhaal staat vanaf welke leeftijd je het vertelt.',
    allStories: 'Alle verhalen',
    allStoriesLead: 'In de volgorde van de Bijbel, serie voor serie.',
    people: 'De personen',
    peopleLead: 'Wie zijn ze, en in welke verhalen komen ze voor?',
    parents: 'Voor ouders',
    questions: [
      [
        'Vanaf welke leeftijd?',
        'De eerste verhalen vertel je vanaf 4 jaar, andere vanaf 6 of 8. De leeftijd staat bij elk verhaal, met de tijd om het voor te lezen.',
      ],
      [
        'Zijn ze trouw aan de Bijbel?',
        'Elk verhaal volgt het Bijbelse verslag in eenvoudige woorden. De verwijzing staat onder de titel en opent het gedeelte, om het origineel te lezen.',
      ],
      [
        'En de moeilijke stukken?',
        'Er wordt niets weggelaten. Als een verhaal iets zwaars bevat, waarschuwt een notitie u vóór het lezen en kunt u de zinnen in kwestie verbergen.',
      ],
    ],
    fromAge: 'Vanaf {age} jaar',
    minutes: '{minutes} min',
    stories: ['{count} verhaal', '{count} verhalen'],
    ageTitle: 'Bijbelverhalen vanaf {age} jaar',
    ageLead: '{count} geïllustreerde verhalen om te lezen met een kind van {age} jaar of ouder.',
    otherAges: 'Een andere leeftijd',
    seriesPeople: 'Zij komen in deze verhalen voor',
    pictureAlt: '{title}, afbeelding {n} van {total}',
    coverAlt: 'Illustratie bij het verhaal “{title}”',
    portraitAlt: 'Portret van {name}',
    storyPosition: 'Verhaal {n} van {total}',
    warning: 'Een woord voor ouders',
    hideHard: 'Moeilijke zinnen verbergen',
    talk: 'Om samen over te praten',
    storyPeople: 'In dit verhaal',
    next: 'Volgend verhaal',
    previous: 'Vorig verhaal',
    seeSeries: 'De hele serie',
    readInApp: 'Lezen als een boek',
    curiosity: 'Wist je dat?',
    personStories: 'De verhalen',
    atlas: 'De volledige pagina in de Atlas',
    openApp: 'Kids openen',
    inviteTitle: 'Dezelfde verhalen, als een boek',
    inviteBody:
      'In Bible Strong Kids volgt je kind een geschilderd pad, slaat het de bladzijden om en vindt het de gelezen verhalen terug. Gratis en zonder account.',
    siteHome: 'Startpagina van Bible Strong',
    breadcrumbs: 'Kruimelpad',
    languages: 'Taal wijzigen',
    theme: { label: 'Thema', auto: 'Auto', light: 'Licht', dark: 'Donker' },
    footer: 'Bible Strong Kids, de verhalen van de Bijbel verteld aan kinderen.',
  },
}

/** A sentence with its values in place. */
export const fillKids = (sentence: string, values: Record<string, string | number>): string =>
  sentence.replace(/\{(\w+)\}/gu, (mark, name: string) => String(values[name] ?? mark))

/** « 12 histoires », in a language of the section. */
export const countKidsStories = (language: KidsLanguage, count: number): string =>
  fillKids(KIDS_MESSAGES[language].stories[count === 1 ? 0 : 1], { count })
