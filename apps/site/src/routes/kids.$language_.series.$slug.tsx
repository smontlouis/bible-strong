import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { loadKidsSeriesPage } from '@/features/kids/kids.functions'
import { buildKidsSeriesHead } from '@/features/kids/kidsHead'
import KidsSeriesPage from '@/features/kids/KidsSeriesPage'
import { parseKidsRoute } from '@/features/kids/kidsRoutes'
import { resourcePageHeaders } from '@/features/resources/pageHeaders'

// `/kids/:language/series/:slug` — a series of stories (ADR-0134).
export const Route = createFileRoute('/kids/$language_/series/$slug')({
  beforeLoad: ({ params }) => {
    const route = parseKidsRoute(params)
    if (!route) throw notFound()
    // Any other spelling of a valid path is redirected to its canonical form.
    if (params.language !== route.language || params.slug !== route.slug) {
      throw redirect({
        to: '/kids/$language/series/$slug',
        params: { language: route.language, slug: route.slug ?? '' },
        statusCode: 301,
      })
    }
  },
  loader: ({ params }) => loadKidsSeriesPage({ data: params }),
  head: ({ loaderData }) => (loaderData ? buildKidsSeriesHead(loaderData) : {}),
  // Only a rendered page is cacheable: a failed load must not be kept by the CDN.
  headers: ({ loaderData }) => resourcePageHeaders(loaderData),
  component: KidsSeriesRoute,
})

function KidsSeriesRoute() {
  return <KidsSeriesPage page={Route.useLoaderData()} />
}
