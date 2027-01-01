import { useAtomValue } from 'jotai/react'
import { chaptersOnScreenAtom } from '~state/tabs'

/** Whether a Bible beside already shows a verse (`43-6-5`), in the same version. */
export const useIsVerseOnScreen = (verse: string, version: string) => {
  const [book, chapter] = verse.split('-')
  return useAtomValue(chaptersOnScreenAtom).includes(`${book}-${chapter}-${version}`)
}
