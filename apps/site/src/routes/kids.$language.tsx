import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { loadKidsHomePage } from '@/features/kids/kids.functions'
import { buildKidsHomeHead } from '@/features/kids/kidsHead'
import KidsHomePage from '@/features/kids/KidsHomePage'
import { parseKidsRoute } from '@/features/kids/kidsRoutes'
import { resourcePageHeaders } from '@/features/resources/pageHeaders'

// `/kids/:language` — the children’s stories in a language (ADR-0134).
export const Route = createFileRoute('/kids/$language')({
  beforeLoad: ({ params }) => {
    const route = parseKidsRoute(params)
    if (!route) throw notFound()
    // Any other spelling of a valid path is redirected to its canonical form.
    if (params.language !== route.language) {
      throw redirect({
        to: '/kids/$language',
        params: { language: route.language },
        statusCode: 301,
      })
    }
  },
  loader: ({ params }) => loadKidsHomePage({ data: params }),
  head: ({ loaderData }) => (loaderData ? buildKidsHomeHead(loaderData) : {}),
  // Only a rendered page is cacheable: a failed load must not be kept by the CDN.
  headers: ({ loaderData }) => resourcePageHeaders(loaderData),
  component: KidsHomeRoute,
})

function KidsHomeRoute() {
  return <KidsHomePage page={Route.useLoaderData()} />
}
