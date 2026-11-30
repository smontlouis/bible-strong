import { createFileRoute } from '@tanstack/react-router'
import { RESOURCE_PAGE_CACHE_CONTROL } from '@/features/resources/publicSite'
import StrobiPage from '@/features/strobi/StrobiPage'
import { strobiPageHead } from '@/features/strobi/strobiRoute'

// `/strobi` — the study assistant, presented.
export const Route = createFileRoute('/strobi')({
  headers: () => ({ 'Cache-Control': RESOURCE_PAGE_CACHE_CONTROL }),
  head: () => strobiPageHead('en'),
  component: StrobiPage,
})
