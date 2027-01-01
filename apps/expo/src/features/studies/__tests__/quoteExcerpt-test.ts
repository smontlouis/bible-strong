/** @jest-environment jsdom */
import { getExcerpt } from '../drag/quoteExcerpt'

const TEXT =
  '<p>Pierre, Jacques et <a>Jean</a>.</p><p>Il dit à <i>Pierre</i> de se consacrer.</p><p>Un.<br>Deux trois.</p><p>Quatre\ncinq.</p><p style="white-space: pre-wrap">Six\nsept.</p>'

const quote = (start: string, end: string) => {
  document.body.innerHTML = `<div id="host">${TEXT}</div>`
  const host = document.querySelector('#host')!
  const find = (words: string) => {
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const at = (node as Text).data.indexOf(words)
      if (at >= 0) return { node, at }
    }
    throw new Error(words)
  }
  const range = document.createRange()
  const from = find(start)
  const to = find(end)
  range.setStart(from.node, from.at)
  range.setEnd(to.node, to.at + end.length)
  return { range, host, text: () => getExcerpt(range, range.toString().trim(), host) }
}

describe('getExcerpt', () => {
  it('puts dots on the side where the paragraph goes on', () => {
    expect(quote('Jacques', 'et').text()).toBe('… Jacques et …')
    expect(quote('Pierre, ', 'Jacques').text()).toBe('Pierre, Jacques …')
    expect(quote('Pierre', 'consacrer').text()).toBe(
      'Pierre, Jacques et Jean.Il dit à Pierre de se consacrer'
    )
    expect(quote(' de se', 'consacrer').text()).toBe('… de se consacrer')
  })

  it('takes whole the words the selection cuts', () => {
    expect(quote('cques', ' e').text()).toBe('… Jacques et …')
    expect(quote('dit', 'consac').text()).toBe('… dit à Pierre de se consacrer')
  })

  it('adds none to a whole paragraph, or to a whole line', () => {
    expect(quote('Il dit', 'consacrer.').text()).toBe('Il dit à Pierre de se consacrer.')
    expect(quote('Deux', 'trois').text()).toBe('Deux trois')
    expect(quote('sept', 'sept').text()).toBe('sept')
    expect(quote('cinq', 'cinq').text()).toBe('… cinq')
  })

  it('does not count the paragraph three presses reach without taking any of it', () => {
    const { range, host } = quote('Il dit', 'consacrer.')
    range.setEnd(host.querySelectorAll('p')[2], 0)
    expect(getExcerpt(range, 'Il dit à Pierre de se consacrer.', host)).toBe(
      'Il dit à Pierre de se consacrer.'
    )
  })
})
