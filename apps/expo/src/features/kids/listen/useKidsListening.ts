import { usePathname } from 'expo-router'
import { useSetAtom, useStore } from 'jotai'
import { useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'

import { closeMusic } from '~features/bible-audio/backgroundMusic'
import { interruptBibleAudio } from '~features/bible-audio/bibleAudioPlayer'
import { trackAnalyticsEvent } from '~helpers/analytics'
import { isLikelyOfflineAfterFailure, useConnectionStatus } from '~helpers/useConnection'
import { useKidsLanguage } from '~state/resourcesLanguage'

import { sentenceStarts, type KidsStory } from '../kidsCatalog'
import { KIDS_READER_PATH } from '../kidsConfig'
import { soundSource } from '../kidsFiles'
import { wordTimes } from '../kidsFormat'
import { useKidsReading } from '../kidsReading'
import { useKidsSpokenWords } from '../useKidsCatalog'
import { openLate } from './late'
import {
  joinPages,
  openPages,
  pageStarts,
  pageWords,
  type PageVoice,
  type PlannedPage,
} from './pages'
import { loadPageVoice, PageVoiceError } from './pageVoice'
import { createListening, type Listening, type ListeningStatus } from './player'
import { perform, type Recording } from './score'
import { openSound, openVoice, takeSound } from './sound'
import { isOffline, isSlow, madeWait, watchNetwork } from './speed'
import { sentencesAtom, toldAtom, toldWordsAtom } from './telling'
import { useKidsVoiceAccess } from './useKidsVoiceAccess'
import { useKidsVolumes, volumesOf, type VolumeSettings } from './volumes'

/** Why the voice did not come, as far as the reader is concerned. */
export type ListeningTrouble = 'offline' | 'limit' | 'other'
const troubleOf = async (reason: unknown): Promise<ListeningTrouble> => {
  // The service has made all the pages it may in a day.
  if (reason instanceof PageVoiceError) return reason.status === 503 ? 'limit' : 'other'
  return (await isLikelyOfflineAfterFailure()) ? 'offline' : 'other'
}
/** A reader leafing through the story has not chosen a page yet: none is made for nothing. */
const LEAFING = 700
/** A network back this soon finds the reader still waiting: the story goes on by itself. */
const STILL_WAITING = 60_000

/** From this device, or from the media host. */
const openSource = (source: string | Promise<string>) =>
  typeof source === 'string' ? openSound(source) : openLate(source, openSound)

/** Strobi tells a story. */
export const useKidsListening = (story: KidsStory, texts: string[]) => {
  const { voice, offered, locked } = useKidsVoiceAccess(story)
  const [language] = useKidsLanguage()
  const { settings } = useKidsReading()
  const [status, setStatus] = useState<ListeningStatus>('idle')
  const [page, setPage] = useState<number>()
  const [trouble, setTrouble] = useState<ListeningTrouble>()
  const failedAt = useRef(0)
  const player = useRef<Listening | undefined>(undefined)
  /** Has the pages about to be told made, when they are made as they are listened to. */
  const need = useRef<(page: number) => void>(undefined)
  const leafing = useRef<ReturnType<typeof setTimeout>>(undefined)
  const here = usePathname() === KIDS_READER_PATH
  const setTold = useSetAtom(toldAtom)
  const setToldWords = useSetAtom(toldWordsAtom)
  const spoken = useKidsSpokenWords(story, status === 'idle' ? undefined : voice?.words)
  const store = useStore()
  const [volumes, setVolumes] = useKidsVolumes()
  useEffect(() => player.current?.setVolumes(volumesOf(volumes)), [volumes])

  /** The seconds the words begin at have come: the sentences have their places too. */
  const learn = (words: number[][]) => {
    setToldWords(words)
    store.set(
      sentencesAtom,
      words.map((starts, page) =>
        sentenceStarts(texts[page] ?? '').flatMap((word, index) => {
          if (index === 0) return [0]
          const place =
            starts[word] === undefined ? undefined : player.current?.placeOf(starts[word])
          return place?.page === page ? [place.progress] : []
        })
      )
    )
  }
  useEffect(() => {
    if (spoken) learn(wordTimes(spoken))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spoken])

  useEffect(watchNetwork, [])
  const connection = useConnectionStatus()
  const wasOffline = useRef(false)
  useEffect(() => {
    if (connection === 'offline') wasOffline.current = true
    if (connection !== 'internet' || !wasOffline.current) return
    wasOffline.current = false
    if (trouble !== 'offline') return
    setTrouble(undefined)
    if (here && Date.now() - failedAt.current < STILL_WAITING) player.current?.play()
    // Only the network's return counts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connection])

  const close = () => {
    player.current?.close()
    player.current = undefined
    need.current = undefined
    clearTimeout(leafing.current)
    leafing.current = undefined
    setStatus('idle')
    setPage(undefined)
    setTrouble(undefined)
    setTold(undefined)
    setToldWords(undefined)
    store.set(sentencesAtom, [])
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
      const canLighten = 'planned' in told || !!told.light
      let isLight = false
      const pages: (PlannedPage | PageVoice)[] = 'planned' in told ? [...told.planned] : []
      const made: Listening = createListening({
        performance: laid('planned' in told ? joinPages(pages) : told),
        open: (sound, again) => openSource(soundSource(`s/${sound}`, sounds[sound], { again })),
        isSlow,
        isOffline,
        hurry: () => {
          if (isLight || !canLighten || isOffline()) return false
          madeWait()
          return true
        },
        openVoice: again => {
          isLight = isSlow()
          const voiceOf = `l/${language}/${story.id}`
          if ('planned' in told) {
            let broken = again ? made.page() : undefined
            return openPages({
              pages: () => pages,
              open: (page, versions) => {
                const lost = page === broken
                if (lost) broken = undefined
                return openSource(soundSource(`${voiceOf}-${page + 1}`, versions, { again: lost }))
              },
            })
          }
          // Streamed, it is always an address.
          return openVoice(soundSource(voiceOf, told, { streamed: true, again }) as string)
        },
        volumes: volumesOf(volumes),
        onStatus: next => {
          setStatus(next)
          if (next === 'loading') need.current?.(player.current!.page())
        },
        onPage: next => {
          setPage(next)
          need.current?.(next)
        },
        onTold: setTold,
        onFail: reason => {
          failedAt.current = Date.now()
          void troubleOf(reason).then(why => {
            if (player.current === made) setTrouble(why)
            void trackAnalyticsEvent('kids_listening_failed', {
              story: story.id,
              language,
              reason: why,
            })
          })
        },
      })
      player.current = made
      // Already here when a story was told before; otherwise they come in a moment.
      if (spoken) learn(wordTimes(spoken))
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
            learn(pageWords(pages))
          } catch (error) {
            asked.delete(page)
            console.warn('[Kids] A page could not be told:', error)
            const from = pageStarts(pages)[page]
            if (player.current === made) made.giveUp(from, from + pages[page].seconds, error)
          }
        }
        // One ahead: a story left in its middle has not been made to its end for nothing.
        need.current = page => {
          if (!leafing.current) void Promise.all([ask(page), ask(page + 1)])
        }
      }
      void trackAnalyticsEvent('kids_story_listened', {
        story: story.id,
        series: story.series.key,
      })
    }
    if (from !== player.current.page()) player.current.goToPage(from)
    setPage(from)
    setTrouble(undefined)
    player.current.play()
  }

  return {
    offered,
    locked,
    status,
    /** Why it failed, once it is known. */
    trouble: status === 'failed' ? trouble : undefined,
    /** The moods it is told in, once it is. */
    moods: status === 'idle' ? undefined : voice?.moods,
    /** The page the voice is on, once it has spoken. */
    page,
    play,
    pause: () => player.current?.pause(),
    close,
    /** To the next sentence, or back to the beginning of this one, then to the one before. */
    skip: (step: 1 | -1) => {
      const known = store.get(sentencesAtom)
      player.current?.skip(
        step,
        texts.flatMap((_, page) =>
          (known[page]?.length ? known[page] : [0]).map(progress => ({ page, progress }))
        )
      )
    },
    /** To a place of the page the voice is on, from 0 to 1. */
    seek: (progress: number) => {
      const listening = player.current
      listening?.seek(listening.page(), Math.max(0, Math.min(0.99, progress)))
    },
    volumes,
    setVolumes,
    /** Heard at once, while a finger is still choosing. */
    tryVolumes: (next: VolumeSettings) => player.current?.setVolumes(volumesOf(next)),
    /** A page was turned: by the voice, or by the reader, whom the voice then follows. */
    turned: (next: number) => {
      const listening = player.current
      if (!listening || next === listening.page()) return
      if (next >= story.pages) listening.pause()
      else {
        clearTimeout(leafing.current)
        leafing.current = undefined
        if (status === 'playing' || status === 'loading')
          leafing.current = setTimeout(() => {
            leafing.current = undefined
            need.current?.(listening.page())
          }, LEAFING)
        listening.goToPage(next)
      }
      setPage(next)
    },
  }
}
