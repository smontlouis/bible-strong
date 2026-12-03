import { createFileRoute } from '@tanstack/react-router'
import PremiumFeedbackPage from '@/features/premium-feedback/PremiumFeedbackPage'

// `/premium/feedback?id=…` — why a reader stopped Premium (ADR-0124). Each reader's answer: never
// cached, never indexed.
export const Route = createFileRoute('/premium/feedback')({
  headers: () => ({ 'Cache-Control': 'no-store' }),
  head: () => ({
    meta: [{ title: 'Premium – Bible Strong' }, { name: 'robots', content: 'noindex, nofollow' }],
  }),
  component: () => <PremiumFeedbackPage locale="en" />,
})
