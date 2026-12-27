import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { loadKidsPersonPage } from '@/features/kids/kids.functions'
import { buildKidsPersonHead } from '@/features/kids/kidsHead'
import KidsPersonPage from '@/features/kids/KidsPersonPage'
import { parseKidsRoute } from '@/features/kids/kidsRoutes'
import { resourcePageHeaders } from '@/features/resources/pageHeaders'

// `/kids/:language/people/:slug` — someone met in the stories (ADR-0134).
export const Route = createFileRoute('/kids/$language_/people/$slug')({
  beforeLoad: ({ params }) => {
    const route = parseKidsRoute(params)
    if (!route) throw notFound()
    // Any other spelling of a valid path is redirected to its canonical form.
    if (params.language !== route.language || params.slug !== route.slug) {
      throw redirect({
        to: '/kids/$language/people/$slug',
        params: { language: route.language, slug: route.slug ?? '' },
        statusCode: 301,
      })
    }
  },
  loader: ({ params }) => loadKidsPersonPage({ data: params }),
  head: ({ loaderData }) => (loaderData ? buildKidsPersonHead(loaderData) : {}),
  // Only a rendered page is cacheable: a failed load must not be kept by the CDN.
  headers: ({ loaderData }) => resourcePageHeaders(loaderData),
  component: KidsPersonRoute,
})

function KidsPersonRoute() {
  return <KidsPersonPage page={Route.useLoaderData()} />
}
