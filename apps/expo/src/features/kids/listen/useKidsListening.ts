import { usePathname } from 'expo-router'
import { useAtomValue, useSetAtom } from 'jotai'
import { useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'

import { closeMusic } from '~features/bible-audio/backgroundMusic'
import { interruptBibleAudio } from '~features/bible-audio/bibleAudioPlayer'
import { premiumStatusAtom } from '~features/premium/premiumStatus'
import { usePremiumOffered } from '~features/premium/premiumVisibility'
import { trackAnalyticsEvent } from '~helpers/analytics'
import { useKidsLanguage } from '~state/resourcesLanguage'

import type { KidsStory } from '../kidsCatalog'
import { KIDS_READER_PATH, kidsMedia } from '../kidsConfig'
import { soundKey, wordTimes } from '../kidsFormat'
import { useKidsReading } from '../kidsReading'
import { useKidsSpokenWords, useKidsVoice } from '../useKidsCatalog'
import {
  joinPages,
  openPages,
  pageStarts,
  pageWords,
  type PageVoice,
  type PlannedPage,
} from './pages'
import { loadPageVoice } from './pageVoice'
import { createListening, type Listening, type ListeningStatus } from './player'
import { perform, type Recording } from './score'
import { openSound, openVoice, takeSound } from './sound'
import { toldAtom, toldWordsAtom } from './telling'

/**
 * Strobi tells a story: the first one of each series for everyone, the others with Premium. Where
 * Premium is not sold yet, these stay silent rather than offer what cannot be had.
 */
export const useKidsListening = (story: KidsStory) => {
  const voice = useKidsVoice(story)
  const [language] = useKidsLanguage()
  const { settings } = useKidsReading()
  const premium = useAtomValue(premiumStatusAtom).kind === 'active'
  const sold = usePremiumOffered()
  const free = premium || story.episode === 1
  const [status, setStatus] = useState<ListeningStatus>('idle')
  const [page, setPage] = useState<number>()
  const player = useRef<Listening | undefined>(undefined)
  /** Has the pages about to be told made, when they are made as they are listened to. */
  const need = useRef<(page: number) => void>(undefined)
  const here = usePathname() === KIDS_READER_PATH
  const setTold = useSetAtom(toldAtom)
  const setToldWords = useSetAtom(toldWordsAtom)
  const spoken = useKidsSpokenWords(story, status === 'idle' ? undefined : voice?.words)
  useEffect(() => {
    if (spoken) setToldWords(wordTimes(spoken))
  }, [spoken, setToldWords])

  const close = () => {
    player.current?.close()
    player.current = undefined
    need.current = undefined
    setStatus('idle')
    setPage(undefined)
    setTold(undefined)
    setToldWords(undefined)
  }
  const withoutHard = !!settings.hideSensitive
  // Another choice of the hard sentences is another telling, and so is another language.
  useEffect(() => close, [withoutHard, language])
  // It stops as soon as another page comes, before this one has shrunk away. In a pocket too.
  useEffect(() => {
    if (!here) player.current?.pause()
  }, [here])
  useEffect(() => {
    const away = AppState.addEventListener('change', state => {
      if (state === 'background') player.current?.pause()
    })
    return () => away.remove()
  }, [])

  const play = (from: number) => {
    if (!voice) return
    interruptBibleAudio()
    closeMusic()
    void takeSound()
    if (!player.current) {
      const { score, sounds, voice: told } = voice
      const laid = (recording: Recording) => perform(score, recording, sounds, { withoutHard })
      const uriOf = (name: string, file: [string, number]) =>
        kidsMedia(soundKey(`l/${language}/${name}`, file))
      const pages: (PlannedPage | PageVoice)[] = 'planned' in told ? [...told.planned] : []
      const made: Listening = createListening({
        performance: laid('planned' in told ? joinPages(pages) : told),
        soundUri: sound => kidsMedia(soundKey(`s/${sound}`, sounds[sound].file)),
        open: openSound,
        openVoice: () =>
          'planned' in told
            ? openPages({
                pages: () => pages,
                uriOf: (page, { file }) => uriOf(`${story.id}-${page + 1}`, file),
                open: openSound,
              })
            : openVoice(uriOf(story.id, told.file)),
        onStatus: next => {
          setStatus(next)
          if (next === 'loading') need.current?.(player.current!.page())
        },
        onPage: next => {
          setPage(next)
          need.current?.(next)
        },
        onTold: setTold,
      })
      player.current = made
      if ('planned' in told) {
        const asked = new Set<number>()
        const ask = async (page: number) => {
          if (page >= pages.length || asked.has(page)) return
          asked.add(page)
          try {
            const voiced = await loadPageVoice(language, story.id, page)
            if (player.current !== made) return
            pages[page] = voiced
            made.update(laid(joinPages(pages)))
            setToldWords(pageWords(pages))
          } catch (error) {
            asked.delete(page)
            console.warn('[Kids] A page could not be told:', error)
            const from = pageStarts(pages)[page]
            if (player.current === made) made.giveUp(from, from + pages[page].seconds)
          }
        }
        // One ahead: a story left in its middle has not been made to its end for nothing.
        need.current = page => void Promise.all([ask(page), ask(page + 1)])
      }
      void trackAnalyticsEvent('kids_story_listened', {
        story: story.id,
        series: story.series.key,
      })
    }
    if (from !== player.current.page()) player.current.goToPage(from)
    setPage(from)
    player.current.play()
  }

  return {
    offered: !!voice && (free || sold),
    /** Heard only with Premium, which this reader does not have. */
    locked: !free,
    status,
    /** The page the voice is on, once it has spoken. */
    page,
    play,
    pause: () => player.current?.pause(),
    /** A page was turned: by the voice, or by the reader, whom the voice then follows. */
    turned: (next: number) => {
      const listening = player.current
      if (!listening || next === listening.page()) return
      if (next >= story.pages) listening.pause()
      else listening.goToPage(next)
      setPage(next)
    },
  }
}
