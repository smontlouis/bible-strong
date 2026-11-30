import {
  BookIntroductionResponseDto,
  type BookIntroductionDocument,
  type BookIntroductionLanguage,
} from '@bible-strong/resource-domain/contracts/bookIntroductionContract'
import * as Schema from 'effect/Schema'

export type BookIntroductionsAccess = {
  /** The introduction of a book in a language, null when there is none; a failure throws. */
  load: (
    book: number,
    language: BookIntroductionLanguage,
    signal?: AbortSignal
  ) => Promise<BookIntroductionDocument | null>
}

const decode = Schema.decodeUnknownSync(BookIntroductionResponseDto)

export const createHttpBookIntroductionsAccess = ({
  baseUrl,
  fetcher = fetch,
}: {
  baseUrl: string
  fetcher?: typeof fetch
}): BookIntroductionsAccess => ({
  load: async (book, language, signal) => {
    const response = await fetcher(
      `${baseUrl.replace(/\/$/, '')}/v1/book-introductions/${language}/${book}`,
      { headers: { accept: 'application/json' }, signal }
    )
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`BOOK_INTRODUCTION_UNAVAILABLE:${response.status}`)
    return decode(await response.json()).introduction
  },
})

export const unavailableBookIntroductionsAccess: BookIntroductionsAccess = {
  load: async () => {
    throw new Error('BOOK_INTRODUCTION_UNAVAILABLE')
  },
}

/** An installed copy is read first, even online (ADR-0005); a copy that fails gives way to the API. */
export const createHybridBookIntroductionsAccess = ({
  offline,
  online,
  isInstalled,
}: {
  offline: BookIntroductionsAccess
  online: BookIntroductionsAccess
  isInstalled: () => Promise<boolean>
}): BookIntroductionsAccess => ({
  load: async (book, language, signal) => {
    if (await isInstalled()) {
      try {
        return await offline.load(book, language, signal)
      } catch {
        return online.load(book, language, signal)
      }
    }
    return online.load(book, language, signal)
  },
})
