import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { loadDoctrinePage } from '@/features/confessions/confessions.functions'
import { buildDoctrineHead } from '@/features/confessions/confessionsHead'
import { parseConfessionsRoute } from '@/features/confessions/confessionsRoutes'
import DoctrinePage from '@/features/confessions/DoctrinePage'
import { resourcePageHeaders } from '@/features/resources/pageHeaders'

// `/traditions/:language/doctrines/:slug` — a doctrine and its positions (ADR-0136).
export const Route = createFileRoute('/traditions/$language_/doctrines/$slug')({
  beforeLoad: ({ params }) => {
    const route = parseConfessionsRoute(params)
    if (!route) throw notFound()
    // Any other spelling of a valid path is redirected to its canonical form.
    if (params.language !== route.language || params.slug !== route.slug) {
      throw redirect({
        to: '/traditions/$language/doctrines/$slug',
        params: { language: route.language, slug: route.slug ?? '' },
        statusCode: 301,
      })
    }
  },
  loader: ({ params }) => loadDoctrinePage({ data: params }),
  head: ({ loaderData }) => (loaderData ? buildDoctrineHead(loaderData) : {}),
  // Only a rendered page is cacheable: a failed load must not be kept by the CDN.
  headers: ({ loaderData }) => resourcePageHeaders(loaderData),
  component: DoctrineRoute,
})

function DoctrineRoute() {
  return <DoctrinePage page={Route.useLoaderData()} />
}
