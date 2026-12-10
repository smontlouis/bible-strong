/** @jest-environment jsdom */

import {
  applyReadableStudyColors,
  STUDY_HIGHLIGHT_PROPERTY,
  STUDY_TEXT_COLOR_PROPERTY,
} from '../StudiesDOM/applyReadableStudyColors'
import {
  contrastRatio,
  MIN_STUDY_TEXT_CONTRAST,
  parseCssColor,
  REPLACED_STUDY_TEXT_CONTRAST,
  readableStudyHighlight,
  readableStudyTextColor,
} from '../StudiesDOM/readableStudyColors'

// The « Sombre » theme's text and page.
const dark = { text: '#d6deeb', background: '#0e1521' }

const contrast = (a: string, b: string) => contrastRatio(parseCssColor(a)!, parseCssColor(b)!)

describe('readable Study colors on a dark theme', () => {
  it('reads hex and rgb colors, and leaves see-through ones alone', () => {
    expect(parseCssColor('#ff0')).toEqual({ r: 255, g: 255, b: 0 })
    expect(parseCssColor('rgb(230, 0, 0)')).toEqual({ r: 230, g: 0, b: 0 })
    expect(parseCssColor('rgba(230, 0, 0, 0.3)')).toBeNull()
    expect(parseCssColor('red')).toBeNull()
  })

  it('darkens a light highlight until the theme text reads on it, keeping its hue', () => {
    const yellow = readableStudyHighlight('#ffff00', dark)!
    expect(contrast(yellow, dark.text)).toBeGreaterThanOrEqual(MIN_STUDY_TEXT_CONTRAST)
    const { r, g, b } = parseCssColor(yellow)!
    expect(r).toBe(g)
    expect(b).toBe(0)

    const white = readableStudyHighlight('#ffffff', dark)!
    expect(contrast(white, dark.text)).toBeGreaterThanOrEqual(MIN_STUDY_TEXT_CONTRAST)
  })

  it('keeps a highlight that already reads', () => {
    expect(readableStudyHighlight('#1e3a8a', dark)).toBeNull()
  })

  it('lightens a font color that does not stand out from the page', () => {
    const black = readableStudyTextColor('#000000', dark)!
    expect(contrast(black, dark.background)).toBeGreaterThanOrEqual(REPLACED_STUDY_TEXT_CONTRAST)

    const red = readableStudyTextColor('rgb(230, 0, 0)', dark)!
    expect(contrast(red, dark.background)).toBeGreaterThanOrEqual(REPLACED_STUDY_TEXT_CONTRAST)
    const { r, g, b } = parseCssColor(red)!
    expect(r).toBeGreaterThan(g)
    expect(g).toBe(b)

    expect(readableStudyTextColor('#ffff00', dark)).toBeNull()
  })

  it('makes a font color read on its own highlight', () => {
    const highlight = readableStudyHighlight('#ffff00', dark)!
    const black = readableStudyTextColor('#000000', dark, highlight)!
    // White is as far as it goes on a darkened highlight.
    expect(black).toBe('#ffffff')
    expect(contrast(black, highlight)).toBeGreaterThanOrEqual(MIN_STUDY_TEXT_CONTRAST)
  })
})

describe('applyReadableStudyColors', () => {
  const render = (html: string) => {
    document.body.innerHTML = `<div class="ql-editor">${html}</div>`
    return document.querySelector<HTMLElement>('.ql-editor')!
  }

  it('shows stand-ins beside the stored colors on a dark theme', () => {
    const root = render(
      '<p><span id="hl" style="background-color: rgb(255, 255, 0);">a</span>' +
        '<span id="fg" style="color: rgb(0, 0, 0);">b</span>' +
        '<span id="ok" style="background-color: rgb(30, 58, 138);">c</span></p>'
    )
    applyReadableStudyColors(root, dark)

    const hl = document.getElementById('hl')!
    expect(hl.style.backgroundColor).toBe('rgb(255, 255, 0)')
    expect(hl.style.getPropertyValue(STUDY_HIGHLIGHT_PROPERTY)).toBe(
      readableStudyHighlight('#ffff00', dark)
    )
    const fg = document.getElementById('fg')!
    expect(fg.style.color).toBe('rgb(0, 0, 0)')
    expect(fg.style.getPropertyValue(STUDY_TEXT_COLOR_PROPERTY)).toBe(
      readableStudyTextColor('#000000', dark)
    )
    expect(document.getElementById('ok')!.style.getPropertyValue(STUDY_HIGHLIGHT_PROPERTY)).toBe('')
  })

  it('reads a font color against the highlight around it', () => {
    const root = render(
      '<p><span style="background-color: rgb(255, 255, 0);"><strong id="fg" style="color: rgb(0, 0, 0);">a</strong></span></p>'
    )
    applyReadableStudyColors(root, dark)
    const shownHighlight = readableStudyHighlight('#ffff00', dark)
    expect(document.getElementById('fg')!.style.getPropertyValue(STUDY_TEXT_COLOR_PROPERTY)).toBe(
      readableStudyTextColor('#000000', dark, shownHighlight)
    )
  })

  it('leaves colors inside block embeds as stored', () => {
    const root = render(
      '<p><span class="block-verse"><span id="in" style="background-color: rgb(255, 255, 0);">a</span></span></p>'
    )
    applyReadableStudyColors(root, dark)
    expect(document.getElementById('in')!.style.getPropertyValue(STUDY_HIGHLIGHT_PROPERTY)).toBe('')
  })

  it('makes a verse link read on a highlight', () => {
    const root = render(
      '<p><span style="background-color: rgb(255, 255, 0);"><span id="link" class="inline-verse">Jean 3:16</span></span>' +
        '<span id="plain" class="inline-verse">Jean 3:17</span></p>'
    )
    const ground = { ...dark, link: '#7e9cf2' }
    applyReadableStudyColors(root, ground)
    const shown = document.getElementById('link')!.style.getPropertyValue(STUDY_TEXT_COLOR_PROPERTY)
    expect(shown).toBe(
      readableStudyTextColor('#7e9cf2', ground, readableStudyHighlight('#ffff00', ground))
    )
    expect(shown).not.toBe('')
    expect(
      document.getElementById('plain')!.style.getPropertyValue(STUDY_TEXT_COLOR_PROPERTY)
    ).toBe('')
  })

  it('clears the stand-ins on a light theme', () => {
    const root = render('<p><span id="hl" style="background-color: rgb(255, 255, 0);">a</span></p>')
    applyReadableStudyColors(root, dark)
    applyReadableStudyColors(root, null)
    const hl = document.getElementById('hl')!
    expect(hl.style.getPropertyValue(STUDY_HIGHLIGHT_PROPERTY)).toBe('')
    expect(hl.style.backgroundColor).toBe('rgb(255, 255, 0)')
  })
})
