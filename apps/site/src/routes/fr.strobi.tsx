import { createFileRoute } from '@tanstack/react-router'
import { RESOURCE_PAGE_CACHE_CONTROL } from '@/features/resources/publicSite'
import StrobiPage from '@/features/strobi/StrobiPage'
import { strobiPageHead } from '@/features/strobi/strobiRoute'

// `/fr/strobi` — the study assistant, presented in French.
export const Route = createFileRoute('/fr/strobi')({
  headers: () => ({ 'Cache-Control': RESOURCE_PAGE_CACHE_CONTROL }),
  head: () => strobiPageHead('fr'),
  component: StrobiPage,
})
