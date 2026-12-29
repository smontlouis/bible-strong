import { asksForHiddenSetting } from '../hiddenSetting'

describe('asksForHiddenSetting', () => {
  it.each(['côte à c', 'Côte à côte', 'cote a cote', ' COTE A  COTE '])(
    'answers to « %s »',
    query => {
      expect(asksForHiddenSetting(query, 'Côte à côte')).toBe(true)
    }
  )

  it.each(['', 'côte', 'côté du fleuve', 'côte à côte avec'])(
    'leaves « %s » to the search',
    query => {
      expect(asksForHiddenSetting(query, 'Côte à côte')).toBe(false)
    }
  )
})
