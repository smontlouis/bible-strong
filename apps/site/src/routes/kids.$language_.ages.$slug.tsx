import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { loadKidsAgePage } from '@/features/kids/kids.functions'
import { buildKidsAgeHead } from '@/features/kids/kidsHead'
import KidsAgePage from '@/features/kids/KidsAgePage'
import { parseKidsRoute } from '@/features/kids/kidsRoutes'
import { resourcePageHeaders } from '@/features/resources/pageHeaders'

// `/kids/:language/ages/:slug` — the stories told from an age (ADR-0134).
export const Route = createFileRoute('/kids/$language_/ages/$slug')({
  beforeLoad: ({ params }) => {
    const route = parseKidsRoute(params)
    if (!route) throw notFound()
    // Any other spelling of a valid path is redirected to its canonical form.
    if (params.language !== route.language || params.slug !== route.slug) {
      throw redirect({
        to: '/kids/$language/ages/$slug',
        params: { language: route.language, slug: route.slug ?? '' },
        statusCode: 301,
      })
    }
  },
  loader: ({ params }) => loadKidsAgePage({ data: params }),
  head: ({ loaderData }) => (loaderData ? buildKidsAgeHead(loaderData) : {}),
  // Only a rendered page is cacheable: a failed load must not be kept by the CDN.
  headers: ({ loaderData }) => resourcePageHeaders(loaderData),
  component: KidsAgeRoute,
})

function KidsAgeRoute() {
  return <KidsAgePage page={Route.useLoaderData()} />
}
