import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import BibleIntroductionPage from '@/features/bible/BibleIntroductionPage'
import BiblePage from '@/features/bible/BiblePage'
import { loadBiblePage } from '@/features/bible/bible.functions'
import { loadBibleIntroductionPage } from '@/features/bible/bibleIntroduction.functions'
import { buildBibleIntroductionHead } from '@/features/bible/bibleIntroductionHead'
import { resourcePageHeaders } from '@/features/resources/pageHeaders'
import { validateBibleSearch } from '@/features/bible/bibleCommentaries'
import { buildBibleHead } from '@/features/bible/bibleHead'
import {
  bibleIntroductionGloss,
  buildBibleIntroductionPath,
  buildBiblePath,
  parseBibleIntroductionRoute,
  parseBibleRoute,
} from '@/features/bible/bibleRoutes'

// `/bible/:version[/:presentation[/:language]]/:book/:chapter[/:passage]`, the grammar of ADR-0053,
// and `/bible/:version/:book/introduction`, the introduction of a book (ADR-0121).
export const Route = createFileRoute('/bible/$')({
  // `?commentary=barnes.mhy-fr`: the commentaries the reader shows in the text.
  validateSearch: validateBibleSearch,
  beforeLoad: ({ params, search }) => {
    const introduction = parseBibleIntroductionRoute(params._splat)
    // A book without a chapter opens on its first chapter.
    const route = introduction
      ? undefined
      : (parseBibleRoute(params._splat) ?? parseBibleRoute(`${params._splat}/1`))
    if (!introduction && !route) throw notFound()
    // Any other spelling of a valid passage is redirected to its canonical path. An introduction
    // is the same in every reading mode: its address is the one read as text.
    const canonical = introduction
      ? buildBibleIntroductionPath({
          versionId: introduction.version.id,
          book: introduction.book,
          gloss: bibleIntroductionGloss(introduction),
        })
      : buildBiblePath({ ...route!, versionId: route!.version.id })
    if (`/bible/${params._splat}` !== canonical) {
      throw redirect({
        to: '/bible/$',
        params: { _splat: canonical.slice('/bible/'.length) },
        search,
        statusCode: 301,
      })
    }
  },
  loaderDeps: ({ search }) => search,
  loader: ({ params, deps }) =>
    parseBibleIntroductionRoute(params._splat)
      ? loadBibleIntroductionPage({ data: { path: params._splat ?? '' } })
      : loadBiblePage({ data: { path: params._splat ?? '', commentary: deps.commentary } }),
  head: ({ loaderData }) =>
    !loaderData
      ? {}
      : 'kind' in loaderData
        ? buildBibleIntroductionHead(loaderData)
        : buildBibleHead(loaderData),
  // Only a whole rendered passage is kept for long: a page missing a part it could not read
  // is kept a minute, a failed load not at all.
  headers: ({ loaderData }) => resourcePageHeaders(loaderData),
  component: BibleRoute,
})

function BibleRoute() {
  const page = Route.useLoaderData()
  return 'kind' in page ? <BibleIntroductionPage page={page} /> : <BiblePage page={page} />
}
