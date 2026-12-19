import { requireOptionalNativeModule } from 'expo-modules-core'
import * as FileSystem from 'expo-file-system/legacy'
import * as Sharing from 'expo-sharing'

import type { PassageExportResult } from './createPassageExport'
import {
  PASSAGE_EXPORT_FILE_TYPES,
  toPassageExportCsv,
  toPassageExportHtml,
  type PassageExportFormat,
} from './passageExportFormats'

type ExpoPrint = {
  printToFileAsync: (options: {
    html: string
    margins?: { top: number; right: number; bottom: number; left: number }
  }) => Promise<{ uri: string }>
}

// Binaries built before expo-print joined the app have no ExpoPrint: an OTA update must not
// offer them the PDF.
const printModule = () => requireOptionalNativeModule<ExpoPrint>('ExpoPrint')

export const canExportPdf = () => Boolean(printModule())

export class SharingUnavailableError extends Error {}

/** Writes the export in its format and hands it to the system's share sheet. */
export const savePassageExport = async (
  result: PassageExportResult,
  format: PassageExportFormat,
  filename: string,
  dialogTitle: string
) => {
  if (!(await Sharing.isAvailableAsync())) throw new SharingUnavailableError()
  let fileUri: string | undefined
  try {
    if (format === 'pdf') {
      const print = printModule()
      if (!print) throw new Error('PDF export unavailable')
      const { uri } = await print.printToFileAsync({
        html: toPassageExportHtml(result),
        // iOS ignores the margins of the document's `@page` (18 mm by 16 mm, in points here).
        margins: { top: 51, right: 45, bottom: 51, left: 45 },
      })
      // The printed file has a random name: give it the export's.
      fileUri = `${FileSystem.cacheDirectory}${filename}.pdf`
      await FileSystem.moveAsync({ from: uri, to: fileUri })
      await Sharing.shareAsync(fileUri, {
        dialogTitle,
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
      })
      return
    }
    const type = PASSAGE_EXPORT_FILE_TYPES[format]
    fileUri = `${FileSystem.cacheDirectory}${filename}.${type.extension}`
    await FileSystem.writeAsStringAsync(
      fileUri,
      format === 'csv' ? toPassageExportCsv(result) : result.text,
      { encoding: FileSystem.EncodingType.UTF8 }
    )
    await Sharing.shareAsync(fileUri, { dialogTitle, mimeType: type.mimeType, UTI: type.UTI })
  } finally {
    if (fileUri) {
      try {
        await FileSystem.deleteAsync(fileUri, { idempotent: true })
      } catch {
        // Cache cleanup must not turn a successful share into an export error.
      }
    }
  }
}
