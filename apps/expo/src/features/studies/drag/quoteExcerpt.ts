const hasWords = (text: string) => /[\p{L}\p{N}]/u.test(text)

/** The letters a text begins or ends with: the rest of a word the selection cuts. */
const WORD_START = /^[\p{L}\p{M}\p{N}]+/u
const WORD_END = /[\p{L}\p{M}\p{N}]+$/u

/** The paragraph a text is read in: the nearest element laid out as a block. */
const getParagraph = (node: Node, host: Element) => {
  let element = node.parentElement
  while (
    element &&
    element !== host &&
    /^(inline|contents)/.test(getComputedStyle(element).display)
  )
    element = element.parentElement
  return element ?? host
}

/** The lines of a part of a paragraph: a new line in the source is one only where it is shown. */
const getLines = (range: Range, paragraph: Element) => {
  const content = range.cloneContents()
  for (const style of content.querySelectorAll('style')) style.remove()
  for (const lineBreak of content.querySelectorAll('br')) lineBreak.replaceWith('\u2028')
  const showsNewLines = getComputedStyle(paragraph).whiteSpace.startsWith('pre')
  return (content.textContent ?? '').split(showsNewLines ? /[\n\u2028]/ : '\u2028')
}

/** The texts of a selection that hold words, with what is selected of each. */
const getSelectedTexts = (range: Range) => {
  const root = range.commonAncestorContainer
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const texts: { node: Text; start: number; end: number }[] = []
  for (
    let node = root.nodeType === Node.TEXT_NODE ? root : walker.nextNode();
    node;
    node = walker.nextNode()
  ) {
    if (!range.intersectsNode(node)) continue
    const { data } = node as Text
    const start = node === range.startContainer ? range.startOffset : 0
    const end = node === range.endContainer ? range.endOffset : data.length
    if (hasWords(data.slice(start, end))) texts.push({ node: node as Text, start, end })
  }
  return texts
}

/** The words selected as a Study quotes them, none cut: dots stand for the rest of their paragraphs. */
export const getExcerpt = (range: Range, text: string, host: Element) => {
  const texts = getSelectedTexts(range)
  const first = texts[0]
  const last = texts.at(-1)
  if (!first || !last) return text

  const wordStart = first.node.data.slice(0, first.start).match(WORD_END)?.[0] ?? ''
  const wordEnd = last.node.data.slice(last.end).match(WORD_START)?.[0] ?? ''
  const startsInWord = WORD_START.test(first.node.data.slice(first.start))
  const endsInWord = WORD_END.test(last.node.data.slice(0, last.end))
  const head = startsInWord ? wordStart : ''
  const tail = endsInWord ? wordEnd : ''

  const firstParagraph = getParagraph(first.node, host)
  const before = document.createRange()
  before.setStart(firstParagraph, 0)
  before.setEnd(first.node, first.start - head.length)
  const lastParagraph = getParagraph(last.node, host)
  const after = document.createRange()
  after.setStart(last.node, last.end + tail.length)
  after.setEnd(lastParagraph, lastParagraph.childNodes.length)

  const isCutBefore = hasWords(getLines(before, firstParagraph).at(-1)!) && !text.startsWith('…')
  const isCutAfter = hasWords(getLines(after, lastParagraph)[0]) && !text.endsWith('…')
  return `${isCutBefore ? '… ' : ''}${head}${text}${tail}${isCutAfter ? ' …' : ''}`
}
