import { IS_DESKTOP } from '~desktop/isDesktopBuild'

import type { PassageExportResult } from './createPassageExport'
import {
  PASSAGE_EXPORT_FILE_TYPES,
  toPassageExportCsv,
  toPassageExportHtml,
  type PassageExportFormat,
} from './passageExportFormats'

// The browser has no share sheet for files: the text and the CSV download, the PDF goes through
// the browser's print dialog (« Save as PDF »), with the export as its own document. The desktop
// app prints only its window (`webview_print`), so it offers no PDF here: File › Print prints
// the passage.
export const canExportPdf = () => !IS_DESKTOP

export class SharingUnavailableError extends Error {}

const download = (content: string, filename: string, mimeType: string) => {
  const url = URL.createObjectURL(new Blob([content], { type: `${mimeType};charset=utf-8` }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

const printDocument = (html: string) =>
  new Promise<void>((resolve, reject) => {
    const frame = document.createElement('iframe')
    frame.setAttribute('aria-hidden', 'true')
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;'
    frame.srcdoc = html
    frame.addEventListener('load', () => {
      const view = frame.contentWindow
      if (!view) {
        frame.remove()
        reject(new Error('Print frame unavailable'))
        return
      }
      view.addEventListener('afterprint', () => setTimeout(() => frame.remove(), 0))
      view.focus()
      view.print()
      resolve()
    })
    document.body.appendChild(frame)
  })

export const savePassageExport = async (
  result: PassageExportResult,
  format: PassageExportFormat,
  filename: string,
  _dialogTitle: string
) => {
  if (format === 'pdf') return printDocument(toPassageExportHtml(result))
  const type = PASSAGE_EXPORT_FILE_TYPES[format]
  download(
    format === 'csv' ? toPassageExportCsv(result) : result.text,
    `${filename}.${type.extension}`,
    type.mimeType
  )
}
