import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { loadKidsStoryPage } from '@/features/kids/kids.functions'
import { buildKidsStoryHead } from '@/features/kids/kidsHead'
import KidsStoryPage from '@/features/kids/KidsStoryPage'
import { parseKidsRoute } from '@/features/kids/kidsRoutes'
import { resourcePageHeaders } from '@/features/resources/pageHeaders'

// `/kids/:language/:slug` — a story (ADR-0134).
export const Route = createFileRoute('/kids/$language_/$slug')({
  beforeLoad: ({ params }) => {
    const route = parseKidsRoute(params)
    if (!route) throw notFound()
    // Any other spelling of a valid path is redirected to its canonical form.
    if (params.language !== route.language || params.slug !== route.slug) {
      throw redirect({
        to: '/kids/$language/$slug',
        params: { language: route.language, slug: route.slug ?? '' },
        statusCode: 301,
      })
    }
  },
  loader: ({ params }) => loadKidsStoryPage({ data: params }),
  head: ({ loaderData }) => (loaderData ? buildKidsStoryHead(loaderData) : {}),
  // Only a rendered page is cacheable: a failed load must not be kept by the CDN.
  headers: ({ loaderData }) => resourcePageHeaders(loaderData),
  component: KidsStoryRoute,
})

function KidsStoryRoute() {
  return <KidsStoryPage page={Route.useLoaderData()} />
}
