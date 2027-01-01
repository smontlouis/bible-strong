import { showsAskedVersion } from '../tabRoutes'
import type { BibleTab } from '~state/tabs'

const text = (selectedVersion: string, parallelVersions: string[] = []) =>
  ({ selectedVersion, parallelVersions }) as unknown as BibleTab['data']
const asked = (version?: string) => ({ pathname: '/bible-view', params: { version } })

describe('showsAskedVersion', () => {
  it('shows a verse in a text of the version asked, alone or beside others', () => {
    expect(showsAskedVersion(text('LSG'), asked('LSG'))).toBe(true)
    expect(showsAskedVersion(text('BHG', ['LSG']), asked('LSG'))).toBe(true)
  })

  it('leaves a verse of another version to the side panel', () => {
    expect(showsAskedVersion(text('BHG'), asked('LSG'))).toBe(false)
  })

  it('shows a reference that names no version in any text', () => {
    expect(showsAskedVersion(text('BHG'), asked())).toBe(true)
  })
})
