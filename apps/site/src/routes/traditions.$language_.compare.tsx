import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import ComparePage from '@/features/confessions/ComparePage'
import { loadComparePage } from '@/features/confessions/confessions.functions'
import { buildCompareHead } from '@/features/confessions/confessionsHead'
import {
  parseConfessionsRoute,
  validateCompareSearch,
} from '@/features/confessions/confessionsRoutes'
import { resourcePageHeaders } from '@/features/resources/pageHeaders'

// `/traditions/:language/compare?a=…&b=…` — two traditions side by side (ADR-0136).
export const Route = createFileRoute('/traditions/$language_/compare')({
  validateSearch: validateCompareSearch,
  beforeLoad: ({ params, search }) => {
    const route = parseConfessionsRoute(params)
    if (!route) throw notFound()
    // Any other spelling of a valid path is redirected to its canonical form.
    if (params.language !== route.language) {
      throw redirect({
        to: '/traditions/$language/compare',
        params: { language: route.language },
        search,
        statusCode: 301,
      })
    }
  },
  loaderDeps: ({ search }) => search,
  loader: ({ params, deps }) => loadComparePage({ data: { ...params, ...deps } }),
  head: ({ loaderData }) => (loaderData ? buildCompareHead(loaderData) : {}),
  // Only a rendered page is cacheable: a failed load must not be kept by the CDN.
  headers: ({ loaderData }) => resourcePageHeaders(loaderData),
  component: CompareRoute,
})

function CompareRoute() {
  return <ComparePage page={Route.useLoaderData()} />
}
