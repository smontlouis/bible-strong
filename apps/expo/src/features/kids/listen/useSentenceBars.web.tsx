import { useLayoutEffect, useState, type ReactNode } from 'react'
import type { TextLayoutEvent } from 'react-native'

import type { Bar } from './sentenceBars'
import type { SentenceBarsProps } from './useSentenceBars'

/** The place of a character in the words of an element. */
const placeIn = (element: Node, at: number): [node: Node, offset: number] | undefined => {
  const nodes = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  let left = at
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    const length = node.textContent?.length ?? 0
    if (left <= length) return [node, left]
    left -= length
  }
}

/** Where a sentence lies in its page: the browser knows. */
export const useSentenceBars = ({ words, sentence, size, line }: SentenceBarsProps) => {
  const [from, to] = sentence
  const [bars, setBars] = useState<Bar[]>([])
  useLayoutEffect(() => {
    const element = words.current as unknown as HTMLElement | null
    if (!element) return
    const measure = () => {
      // Word by word: the space a line is broken at would make it longer.
      const said = (element.textContent ?? '').slice(from, to)
      const rects = [...said.matchAll(/\S+/g)].flatMap(({ 0: word, index }) => {
        const start = placeIn(element, from + index)
        const end = placeIn(element, from + index + word.length)
        if (!start || !end) return []
        const range = document.createRange()
        range.setStart(...start)
        range.setEnd(...end)
        return [...range.getClientRects()]
      })
      const all = element.getBoundingClientRect()
      // The page may be growing out of its picture.
      const scale = all.width / element.offsetWidth || 1
      const height = size * line
      const rows: Bar[] = []
      for (const rect of rects) {
        if (rect.width < 1) continue
        const left = (rect.left - all.left) / scale
        const top = (rect.top + rect.height / 2 - all.top) / scale - height / 2
        const right = left + rect.width / scale
        const row = rows.find(row => Math.abs(row.top - top) < height / 2)
        if (row) {
          const end = Math.max(row.left + row.width, right)
          row.left = Math.min(row.left, left)
          row.width = end - row.left
        } else rows.push({ left, top, width: right - left, height })
      }
      setBars(known => (JSON.stringify(known) === JSON.stringify(rows) ? known : rows))
    }
    measure()
    if (from >= to) return
    const resized = new ResizeObserver(measure)
    resized.observe(element)
    return () => resized.disconnect()
  }, [words, from, to, size, line])
  return {
    bars,
    onTextLayout: undefined as ((event: TextLayoutEvent) => void) | undefined,
    probes: null as ReactNode,
  }
}
