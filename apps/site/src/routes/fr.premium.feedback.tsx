import { createFileRoute } from '@tanstack/react-router'
import PremiumFeedbackPage from '@/features/premium-feedback/PremiumFeedbackPage'

// `/fr/premium/feedback?id=…` — pourquoi un lecteur a arrêté Premium (ADR-0124). Jamais en cache,
// jamais indexée.
export const Route = createFileRoute('/fr/premium/feedback')({
  headers: () => ({ 'Cache-Control': 'no-store' }),
  head: () => ({
    meta: [{ title: 'Premium – Bible Strong' }, { name: 'robots', content: 'noindex, nofollow' }],
  }),
  component: () => <PremiumFeedbackPage locale="fr" />,
})
