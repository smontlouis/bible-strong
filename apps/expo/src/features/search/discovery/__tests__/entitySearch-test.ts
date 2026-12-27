import type { StrongLexiconListedEntity } from '@bible-strong/resource-domain/strong-lexicon'
import { indexEntities, searchEntities } from '../entitySearch'

const entity = (
  uniqueName: string,
  name: string,
  brief: string,
  chapterCount: number,
  category: StrongLexiconListedEntity['category'] = 'person'
): StrongLexiconListedEntity => ({
  uniqueName,
  name,
  brief,
  chapterCount,
  category,
  type: category === 'place' ? 'Place' : 'Male',
})

const index = indexEntities([
  entity('Joshua@1Sa.6.14-', 'Josué', "Propriétaire d'un champ à Beth-Shémesh", 1),
  entity('Joshua@Exo.17.9-Heb', 'Josué', 'Assistant de Moïse qui conduisit Israël en Canaan', 40),
  entity('Jacob@Mat.1.15-', 'Jacob', "Père de Joseph, l'époux de Marie", 1),
  entity('Israel@Gen.25.26-Rev', 'Israël', "Patriarche, fils d'Isaac", 200),
  entity('motherInLaw_of_Peter@Mat.8.14-Luk', 'la belle-mère de Pierre', 'Guérie par Jésus', 3),
  entity('Peter@Mat.4.18-2Pe', 'Pierre', 'Apôtre de Jésus', 60),
  entity('Ben-hadad@1Ki.15.18-', 'Ben-Hadad', 'Roi de Syrie', 5),
  entity('Satan@Deu.13.13-Rev', 'Satan', "L'adversaire", 20, 'supernatural'),
  entity('Jebusites@Gen.10.16-Zec', 'Jébusiens', 'Tribu cananéenne', 20, 'group'),
  entity('Abib@Exo.13.4', 'abib', 'Premier mois', 3, 'other'),
  entity('Ezel_Stone@1Sa.20.19', "pierre d'Ézel", 'Lieu', 1, 'place'),
  entity('Jerusalem@Gen.14.18-Rev', 'Jérusalem', 'La capitale', 300, 'place'),
])

const people = (query: string) => searchEntities(index, 'person', query, 'fr')
const places = (query: string) => searchEntities(index, 'place', query, 'fr')

it('finds a person by name whatever the accents, the best known first', () => {
  const results = people('josue')
  expect(results.map(result => result.id)).toEqual([
    'entity:Joshua@Exo.17.9-Heb',
    'entity:Joshua@1Sa.6.14-',
  ])
  expect(results[0]).toMatchObject({
    type: 'person',
    title: 'Josué',
    match: 'exact',
    route: {
      pathname: '/strong/entity',
      params: { entityKey: 'Joshua@Exo.17.9-Heb', language: 'fr' },
    },
  })
})

it('puts the whole name before the names that contain it, and places apart', () => {
  expect(people('Pierre').map(result => result.title)).toEqual([
    'Pierre',
    'la belle-mère de Pierre',
  ])
  expect(places('Pierre').map(result => result.title)).toEqual(["pierre d'Ézel"])
})

it('knows the other names of the Bible, and says which one was found', () => {
  expect(people('Jacob').map(result => result.title)).toEqual(['Israël', 'Jacob'])
  expect(people('Jacob')[0].subtitle).toBe("Jacob · Patriarche, fils d'Isaac")
  expect(people('Céphas')[0]).toMatchObject({ title: 'Pierre', match: 'exact' })
  expect(places('Sion')[0].title).toBe('Jérusalem')
})

it('finds an English name without repeating it, and a name typed without its hyphen', () => {
  expect(people('Joshua')[0].subtitle).toBe('Assistant de Moïse qui conduisit Israël en Canaan')
  expect(people('ben hadad')[0].match).toBe('exact')
  expect(people('benhadad')[0].match).toBe('exact')
})

it('reads the descriptions only when no name carries the words', () => {
  expect(people('roi de syrie')).toMatchObject([{ title: 'Ben-Hadad', match: 'description' }])
  expect(people('josué moïse')).toHaveLength(1)
  expect(people('moise')).toMatchObject([{ title: 'Josué', match: 'description' }])
  expect(people('xyz')).toEqual([])
  expect(people('...')).toEqual([])
})

it('lists peoples and spiritual beings with the people, and leaves out the rest', () => {
  expect(people('satan')).toHaveLength(1)
  expect(people('jébusiens')).toHaveLength(1)
  expect([...people('abib'), ...places('abib')]).toEqual([])
})

it('lists everyone without a query, the best known first', () => {
  expect(
    people('')
      .slice(0, 2)
      .map(result => result.title)
  ).toEqual(['Israël', 'Pierre'])
})
