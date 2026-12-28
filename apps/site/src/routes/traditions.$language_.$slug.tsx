import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { loadTraditionPage } from '@/features/confessions/confessions.functions'
import { buildTraditionHead } from '@/features/confessions/confessionsHead'
import { parseConfessionsRoute } from '@/features/confessions/confessionsRoutes'
import TraditionPage from '@/features/confessions/TraditionPage'
import { resourcePageHeaders } from '@/features/resources/pageHeaders'

// `/traditions/:language/:slug` — a tradition and what it holds (ADR-0136).
export const Route = createFileRoute('/traditions/$language_/$slug')({
  beforeLoad: ({ params }) => {
    const route = parseConfessionsRoute(params)
    if (!route) throw notFound()
    // Any other spelling of a valid path is redirected to its canonical form.
    if (params.language !== route.language || params.slug !== route.slug) {
      throw redirect({
        to: '/traditions/$language/$slug',
        params: { language: route.language, slug: route.slug ?? '' },
        statusCode: 301,
      })
    }
  },
  loader: ({ params }) => loadTraditionPage({ data: params }),
  head: ({ loaderData }) => (loaderData ? buildTraditionHead(loaderData) : {}),
  // Only a rendered page is cacheable: a failed load must not be kept by the CDN.
  headers: ({ loaderData }) => resourcePageHeaders(loaderData),
  component: TraditionRoute,
})

function TraditionRoute() {
  return <TraditionPage page={Route.useLoaderData()} />
}
