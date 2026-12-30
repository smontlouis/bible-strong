import { spokenWords } from '../kidsCatalog'
import { faceOf } from './faces'
import { lipsOf, type Lips } from './lips'

/** What she does through a story: her mouth, and the seconds her face changes at. */
export type TellerLine = Lips & { faceAt: number[]; face: number[] }
export const NO_LINE: TellerLine = { at: [], shape: [], faceAt: [], face: [] }

/** Her mouth and her faces for a whole story, from the words, their seconds and their moods. */
export const tellerLine = (
  texts: string[],
  starts: number[][],
  moods: { names: string[]; pages: number[][] } | undefined,
  language: string
): TellerLine => {
  const line: TellerLine = { at: [], shape: [], faceAt: [], face: [] }
  texts.forEach((text, page) => {
    const seconds = starts[page] ?? []
    if (!seconds.length) return
    const { at, shape } = lipsOf(spokenWords(text), seconds, language)
    line.at.push(...at)
    line.shape.push(...shape)
    const changes = moods?.pages[page] ?? []
    for (let index = 0; index + 1 < changes.length; index += 2) {
      const second = seconds[changes[index]]
      if (second === undefined) continue
      line.faceAt.push(second)
      line.face.push(faceOf(moods!.names[changes[index + 1]]))
    }
  })
  return line
}
