import i18n from '~i18n'

import type { PassageExportResult } from './createPassageExport'

export type PassageExportFormat = 'text' | 'csv' | 'pdf'

export const PASSAGE_EXPORT_FILE_TYPES: Record<
  Exclude<PassageExportFormat, 'pdf'>,
  { extension: string; mimeType: string; UTI: string }
> = {
  text: { extension: 'txt', mimeType: 'text/plain', UTI: 'public.plain-text' },
  csv: { extension: 'csv', mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' },
}

/** A CSV field: quoted when it holds a separator, a quote or a line break. */
const csvField = (value: string) =>
  /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value

const csvLine = (fields: string[]) => fields.map(csvField).join(',')

/**
 * One row per item: the verse's text, each note, link and relation, and the verse's tags. The
 * reference and verse key on every row keep the rows sortable and filterable in a spreadsheet.
 * Starts with a byte order mark, so that Excel reads the accents as UTF-8.
 */
export const toPassageExportCsv = (result: PassageExportResult) => {
  const t = (key: string) => i18n.t(key)
  const header = [
    t('passageExport.csv.reference'),
    t('passageExport.csv.verseKey'),
    t('passageExport.csv.type'),
    t('passageExport.csv.title'),
    t('passageExport.csv.content'),
    t('passageExport.csv.url'),
    t('passageExport.csv.tags'),
  ]
  const rows: string[][] = []
  result.verses.forEach(verse => {
    const row = (type: string, title: string, content: string, url = '', tags: string[] = []) =>
      rows.push([verse.reference, verse.verseKey, type, title, content, url, tags.join(', ')])
    if (verse.verseText !== undefined) row(t('passageExport.csv.verseText'), '', verse.verseText)
    verse.notes.forEach(note =>
      row(
        t('passageExport.csv.note'),
        note.title,
        [note.annotation && `« ${note.annotation} »`, note.description].filter(Boolean).join('\n'),
        '',
        note.tags
      )
    )
    verse.links.forEach(link =>
      row(t('passageExport.csv.link'), link.title, '', link.url, link.tags)
    )
    verse.relations.forEach(relation => row(t('passageExport.csv.relation'), '', relation))
    if (verse.tags.length) row(t('passageExport.csv.tagsRow'), '', '', '', verse.tags)
  })
  return `\uFEFF${[header, ...rows].map(csvLine).join('\r\n')}\r\n`
}

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const paragraphs = (value: string) =>
  value
    .split('\n')
    .filter(Boolean)
    .map(line => `<p>${escapeHtml(line)}</p>`)
    .join('')

const tagList = (tags: string[]) =>
  tags.length
    ? `<p class="tags">${tags.map(tag => `<span>${escapeHtml(tag)}</span>`).join(' ')}</p>`
    : ''

/** Only addresses of the web become links in the document. */
const safeUrl = (url: string) => (/^https?:\/\//i.test(url) ? url : '')

/**
 * The export as a printable HTML document, for the PDF: the verses in order, each followed by
 * its notes, links, relations and tags. Every text of the reader's is escaped.
 */
export const toPassageExportHtml = (result: PassageExportResult) => {
  const t = (key: string) => i18n.t(key)
  const section = (title: string, body: string) =>
    body ? `<h3>${escapeHtml(title)}</h3>${body}` : ''
  const verses = result.verses
    .map(verse => {
      const notes = verse.notes
        .map(
          note =>
            `<div class="item">${note.title ? `<p class="item-title">${escapeHtml(note.title)}</p>` : ''}${
              note.annotation ? `<p class="quote">« ${escapeHtml(note.annotation)} »</p>` : ''
            }${paragraphs(note.description)}${tagList(note.tags)}</div>`
        )
        .join('')
      const links = verse.links
        .map(link => {
          const url = safeUrl(link.url)
          const title = escapeHtml(link.title || link.url)
          return `<div class="item"><p class="item-title">${
            url ? `<a href="${escapeHtml(url)}">${title}</a>` : title
          }</p>${link.url && link.url !== link.title ? `<p class="url">${escapeHtml(link.url)}</p>` : ''}${tagList(link.tags)}</div>`
        })
        .join('')
      const relations = verse.relations
        .map(relation => `<div class="item">${paragraphs(relation)}</div>`)
        .join('')
      return `<section class="verse"><h2>${escapeHtml(verse.reference)}</h2>${
        verse.verseText !== undefined
          ? `<blockquote>${escapeHtml(verse.verseText)}</blockquote>`
          : ''
      }${section(t('passageExport.section.notes'), notes)}${section(
        t('passageExport.section.links'),
        links
      )}${section(t('passageExport.section.relations'), relations)}${section(
        t('passageExport.section.tags'),
        tagList(verse.tags)
      )}</section>`
    })
    .join('')

  return `<!DOCTYPE html>
<html lang="${escapeHtml(i18n.language || 'fr')}">
<head>
<meta charset="utf-8">
<title>${escapeHtml(result.title)}</title>
<style>
  @page { margin: 18mm 16mm; }
  body { font-family: Georgia, 'Times New Roman', serif; color: #1a1a1a; font-size: 11pt; line-height: 1.45; margin: 0; }
  h1 { font-size: 18pt; margin: 0 0 18pt; }
  h2 { font-size: 13pt; margin: 0 0 6pt; padding-bottom: 3pt; border-bottom: 0.5pt solid #bbb; }
  h3 { font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; font-size: 8pt; letter-spacing: 0.08em; text-transform: uppercase; color: #666; margin: 10pt 0 4pt; }
  p { margin: 0 0 3pt; }
  blockquote { margin: 0 0 6pt; font-style: italic; }
  .verse { margin-bottom: 16pt; break-inside: avoid-page; }
  .item { margin: 0 0 6pt; padding-left: 8pt; border-left: 1.5pt solid #ddd; break-inside: avoid; }
  .item-title { font-weight: bold; }
  .quote { font-style: italic; }
  .url { font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; font-size: 8.5pt; color: #555; word-break: break-all; }
  .tags span { display: inline-block; font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; font-size: 8.5pt; padding: 0 5pt; margin: 0 3pt 3pt 0; border: 0.5pt solid #bbb; border-radius: 8pt; }
  a { color: inherit; }
</style>
</head>
<body>
<h1>${escapeHtml(result.title)}</h1>
${verses}
</body>
</html>`
}
