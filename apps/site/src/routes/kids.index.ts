import { createFileRoute } from '@tanstack/react-router'
import { isKidsLanguage } from '@/features/kids/kidsLanguages'
import { buildKidsPath } from '@/features/kids/kidsRoutes'

/** The first language of the browser the stories exist in. */
const preferredLanguage = (header: string | null) =>
  (header ?? '')
    .split(',')
    .map(part => part.trim().slice(0, 2).toLowerCase())
    .find(isKidsLanguage) ?? 'en'

// `/kids`, as someone types it: the entry of the stories in the reader's language. The answer
// depends on the reader and is never kept.
export const Route = createFileRoute('/kids/')({
  server: {
    handlers: {
      GET: ({ request }) =>
        new Response(null, {
          status: 302,
          headers: {
            Location: buildKidsPath(preferredLanguage(request.headers.get('accept-language'))),
            'Cache-Control': 'private, no-store',
            Vary: 'Accept-Language',
          },
        }),
    },
  },
})
