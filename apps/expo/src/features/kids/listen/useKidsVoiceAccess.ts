import { useRouter } from 'expo-router'
import { useAtomValue } from 'jotai'

import { premiumStatusAtom } from '~features/premium/premiumStatus'
import { usePremiumOffered } from '~features/premium/premiumVisibility'

import type { KidsStory } from '../kidsCatalog'
import { useKidsVoice } from '../useKidsCatalog'

/**
 * Who may hear a story: the first one of each series for everyone, the others with Premium. Where
 * Premium is not sold yet, these stay silent rather than offer what cannot be had.
 */
export const useKidsVoiceAccess = (story: KidsStory) => {
  const voice = useKidsVoice(story)
  const premium = useAtomValue(premiumStatusAtom).kind === 'active'
  const sold = usePremiumOffered()
  const free = premium || story.episode === 1
  return {
    voice,
    offered: !!voice && (free || sold),
    /** Heard only with Premium, which this reader does not have. */
    locked: !free,
  }
}

/** To what Premium opens, from a button that would have Strobi tell a story. */
export const useListenOffer = () => {
  const router = useRouter()
  return () => router.push({ pathname: '/premium', params: { from: 'kids', door: 'kids_listen' } })
}
