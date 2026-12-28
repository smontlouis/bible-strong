import { createFileRoute } from '@tanstack/react-router'
import { buildConfessionsPath } from '@/features/confessions/confessionsRoutes'
import { preferredContentLanguage } from '@/features/resources/contentLanguages'

// `/traditions`, as someone types it: the entry of the section in the reader's language. The answer
// depends on the reader and is never kept.
export const Route = createFileRoute('/traditions/')({
  server: {
    handlers: {
      GET: ({ request }) =>
        new Response(null, {
          status: 302,
          headers: {
            Location: buildConfessionsPath(preferredContentLanguage(request.headers.get('accept-language'))),
            'Cache-Control': 'private, no-store',
            Vary: 'Accept-Language',
          },
        }),
    },
  },
})
