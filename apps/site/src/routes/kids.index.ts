import { createFileRoute } from '@tanstack/react-router'
import { buildKidsPath } from '@/features/kids/kidsRoutes'
import { preferredContentLanguage } from '@/features/resources/contentLanguages'

// `/kids`, as someone types it: the entry of the stories in the reader's language. The answer
// depends on the reader and is never kept.
export const Route = createFileRoute('/kids/')({
  server: {
    handlers: {
      GET: ({ request }) =>
        new Response(null, {
          status: 302,
          headers: {
            Location: buildKidsPath(preferredContentLanguage(request.headers.get('accept-language'))),
            'Cache-Control': 'private, no-store',
            Vary: 'Accept-Language',
          },
        }),
    },
  },
})
