import { useRouter } from 'expo-router'
import { useAtomValue } from 'jotai'

import { heldPremiumAtom, isPremiumHere } from '~features/premium/heldPremium'
import { premiumStatusAtom } from '~features/premium/premiumStatus'
import { usePremiumOffered } from '~features/premium/premiumVisibility'
import useLogin from '~helpers/useLogin'
import { useKidsLanguage } from '~state/resourcesLanguage'

import type { KidsStory } from '../kidsCatalog'
import { voicePack } from '../kidsFormat'
import { useKidsVoice } from '../useKidsCatalog'

const useKidsPremium = () => {
  const { isLogged, user } = useLogin()
  return isPremiumHere(
    useAtomValue(premiumStatusAtom),
    useAtomValue(heldPremiumAtom),
    isLogged ? user.id : null
  )
}

/** The voices this reader may keep of a series: all of them with Premium, or the first. */
export const useKeepableVoices = (series: string) => {
  const [language] = useKidsLanguage()
  return voicePack(language, useKidsPremium() ? series : `${series}-1`)
}

/**
 * Who may hear a story: the first one of each series for everyone, the others with Premium. Where
 * Premium is not sold yet, these stay silent rather than offer what cannot be had.
 */
export const useKidsVoiceAccess = (story: KidsStory) => {
  const voice = useKidsVoice(story)
  const premium = useKidsPremium()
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
