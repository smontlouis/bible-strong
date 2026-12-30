import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { loadConfessionsHomePage } from '@/features/confessions/confessions.functions'
import { buildConfessionsHomeHead } from '@/features/confessions/confessionsHead'
import { parseConfessionsRoute } from '@/features/confessions/confessionsRoutes'
import ConfessionsHomePage from '@/features/confessions/ConfessionsHomePage'
import { resourcePageHeaders } from '@/features/resources/pageHeaders'

// `/traditions/:language` — what each Christian tradition believes, in a language (ADR-0136).
export const Route = createFileRoute('/traditions/$language')({
  beforeLoad: ({ params }) => {
    const route = parseConfessionsRoute(params)
    if (!route) throw notFound()
    // Any other spelling of a valid path is redirected to its canonical form.
    if (params.language !== route.language) {
      throw redirect({
        to: '/traditions/$language',
        params: { language: route.language },
        statusCode: 301,
      })
    }
  },
  loader: ({ params }) => loadConfessionsHomePage({ data: params }),
  head: ({ loaderData }) => (loaderData ? buildConfessionsHomeHead(loaderData) : {}),
  // Only a rendered page is cacheable: a failed load must not be kept by the CDN.
  headers: ({ loaderData }) => resourcePageHeaders(loaderData),
  component: ConfessionsHomeRoute,
})

function ConfessionsHomeRoute() {
  return <ConfessionsHomePage page={Route.useLoaderData()} />
}
