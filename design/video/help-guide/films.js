/**
 * The seven films. Each opens on a question, shows three things on the app's own screen, and ends
 * on where to find them. A line between asterisks is highlighted. `shots` are filmed by
 * `shots/<id>.mjs`; `zoom`, `x` and `y` bring a computer's shot closer to a point of the app, and
 * `keys` are drawn under it.
 */
const film = (music, bg, device, fr, en, shots = [{}, {}, {}]) => ({ music, bg, device, fr, en, shots })

window.FILMS = {
  'verse-study': film(
    'kids',
    ['#f4f7ff', '#dfe9ff', '#fff0c8', '#d9f1eb'],
    'phone',
    {
      titles: [['Que dit vraiment', '*ce verset ?*'], ['Un verset,', '*rien que lui*'], ['Tout ce qui', '*l’éclaire*'], ['Et le mot', '*d’origine*']],
      where: ['Un verset', 'Approfondir'],
    },
    {
      titles: [['What does this verse', '*really say?*'], ['One verse,', '*on its own*'], ['Everything that', '*sheds light on it*'], ['And the', '*original word*']],
      where: ['A verse', 'Go deeper'],
    }
  ),
  search: film(
    'plan',
    ['#f4f7ff', '#fff0c8', '#dfe9ff', '#e9dffc'],
    'phone',
    {
      titles: [['Vous cherchez', '*un passage ?*'], ['Une', '*référence*'], ['Un mot,', '*un nom*'], ['Ou ce que', '*vous ressentez*']],
      where: ['Accueil', 'Rechercher'],
    },
    {
      titles: [['Looking for', '*a passage?*'], ['A', '*reference*'], ['A word,', '*a name*'], ['Or what', '*you feel*']],
      where: ['Home', 'Search'],
    }
  ),
  meditation: film(
    'kids',
    ['#f4f7ff', '#ffe0dd', '#fff0c8', '#e9dffc'],
    'phone',
    {
      titles: [['Quelques minutes,', '*chaque jour*'], ['La méditation', '*du jour*'], ['Avancez', '*d’un toucher*'], ['Et finissez', '*par une prière*']],
      where: ['Accueil', 'Méditation'],
    },
    {
      titles: [['A few minutes,', '*every day*'], ['The meditation', '*of the day*'], ['Move on', '*with a tap*'], ['And end', '*with a prayer*']],
      where: ['Home', 'Meditation'],
    }
  ),
  timeline: film(
    'plan',
    ['#f4f7ff', '#fff0c8', '#d9f1eb', '#dfe9ff'],
    'phone',
    {
      titles: [['Quand cela', '*s’est-il passé ?*'], ['De la Création', '*à l’Apocalypse*'], ['Période', '*par période*'], ['Chaque événement,', '*son récit*']],
      where: ['Explorer', 'Chronologie'],
    },
    {
      titles: [['When did it', '*all happen?*'], ['From Creation', '*to Revelation*'], ['Period', '*by period*'], ['Every event,', '*its story*']],
      where: ['Explore', 'Timeline'],
    }
  ),
  keyboard: film(
    'kids',
    ['#f4f7ff', '#e9dffc', '#dfe9ff', '#d9f1eb'],
    'laptop',
    {
      titles: [['Et si vous lâchiez', '*la souris ?*'], ['Allez partout', '*en deux touches*'], ['Une lettre,', '*une action*'], ['Tous les raccourcis', '*sous la main*']],
      where: ['Web et ordinateur'],
    },
    {
      titles: [['What if you let go', '*of the mouse?*'], ['Go anywhere', '*in two keys*'], ['One letter,', '*one action*'], ['Every shortcut', '*at hand*']],
      where: ['Web and desktop'],
    },
    [
      { keys: ['⌘', 'K'], zoom: 1.6, x: 640, y: 270 },
      { keys: ['N'], zoom: 1.5, x: 860, y: 250 },
      { keys: ['?'], zoom: 1.6, x: 640, y: 300 },
    ]
  ),
  'reading-map': film(
    'plan',
    ['#f4f7ff', '#dfe9ff', '#fff0c8', '#ffe0dd'],
    'phone',
    {
      titles: [['Où en êtes-vous', '*dans la Bible ?*'], ['Les 66 livres', '*d’un coup d’œil*'], ['Votre lampe', '*reste allumée*'], ['Et des badges', '*en chemin*']],
      where: ['Accueil', 'Mon parcours'],
    },
    {
      titles: [['How far', '*have you read?*'], ['All 66 books', '*at a glance*'], ['Your lamp', '*keeps burning*'], ['And badges', '*on the way*']],
      where: ['Home', 'My journey'],
    }
  ),
  'strobi-ask': film(
    'kids',
    ['#f4f7ff', '#dfe9ff', '#e9dffc', '#d9f1eb'],
    'phone',
    {
      titles: [['Une question', '*sur la Bible ?*'], ['Posez-la', '*à Strobi*'], ['Il cherche', '*dans les textes*'], ['Et montre', '*ses sources*']],
      where: ['Touchez', 'Strobi'],
    },
    {
      titles: [['A question', '*about the Bible?*'], ['Ask', '*Strobi*'], ['He searches', '*the texts*'], ['And shows', '*his sources*']],
      where: ['Tap', 'Strobi'],
    }
  ),
}
