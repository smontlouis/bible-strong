import { usePathname } from 'expo-router'
import { useSetAtom, useStore } from 'jotai'
import { useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'

import { closeMusic } from '~features/bible-audio/backgroundMusic'
import { interruptBibleAudio } from '~features/bible-audio/bibleAudioPlayer'
import { trackAnalyticsEvent } from '~helpers/analytics'
import { useKidsLanguage } from '~state/resourcesLanguage'

import { sentenceStarts, type KidsStory } from '../kidsCatalog'
import { KIDS_READER_PATH, kidsMedia } from '../kidsConfig'
import { soundKey, wordTimes } from '../kidsFormat'
import { useKidsReading } from '../kidsReading'
import { useKidsSpokenWords } from '../useKidsCatalog'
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
import { sentencesAtom, toldAtom, toldWordsAtom } from './telling'
import { useKidsVoiceAccess } from './useKidsVoiceAccess'
import { useKidsVolumes, volumesOf, type VolumeSettings } from './volumes'

/** Strobi tells a story. */
export const useKidsListening = (story: KidsStory, texts: string[]) => {
  const { voice, offered, locked } = useKidsVoiceAccess(story)
  const [language] = useKidsLanguage()
  const { settings } = useKidsReading()
  const [status, setStatus] = useState<ListeningStatus>('idle')
  const [page, setPage] = useState<number>()
  const player = useRef<Listening | undefined>(undefined)
  /** Has the pages about to be told made, when they are made as they are listened to. */
  const need = useRef<(page: number) => void>(undefined)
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

  const close = () => {
    player.current?.close()
    player.current = undefined
    need.current = undefined
    setStatus('idle')
    setPage(undefined)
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
    offered,
    locked,
    status,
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
      else listening.goToPage(next)
      setPage(next)
    },
  }
}
