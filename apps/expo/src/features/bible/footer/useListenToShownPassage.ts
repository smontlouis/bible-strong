import { useAtomValue, useStore } from 'jotai/react'
import type { PrimitiveAtom } from 'jotai/vanilla'
import type { Book } from '~assets/bible_versions/books-desc'
import {
  bibleAudioFollowingTabIdAtom,
  bibleAudioSourceTabIdAtom,
  bibleAudioStateAtom,
} from '~features/bible-audio/atoms'
import { listenToPassage, openBibleAudioPlayer, play } from '~features/bible-audio/bibleAudioPlayer'
import { isSamePassage } from '~features/bible-audio/samePassage'
import {
  bibleAudioCatalogAtom,
  bibleAudioChoiceByVersionAtom,
  resolveBibleAudio,
} from '~features/bible-audio/audioCatalog'
import type { BibleTab, VersionCode } from '~state/tabs'

/**
 * The reader's way into the audio player, for the footer's play button and reading mode's: it
 * plays the passage shown, or opens the player on it once it is the one heard. The player belongs
 * to the app, not to the tab (ADR-0116).
 */
export const useListenToShownPassage = ({
  bibleAtom,
  book,
  chapter,
  version,
  isInTab = true,
  opensPlayer = true,
}: {
  bibleAtom: PrimitiveAtom<BibleTab>
  book: Book
  chapter: number
  version: VersionCode
  isInTab?: boolean
  /**
   * The first press opens the large player too. Reading mode leaves it closed: the small player
   * floats over the fold, and the pages turn with the voice.
   */
  opensPlayer?: boolean
}) => {
  const store = useStore()
  const bibleTab = useAtomValue(bibleAtom)
  const { passage, source, status } = useAtomValue(bibleAudioStateAtom)
  // Read so that the button follows a change of choice or of catalog.
  useAtomValue(bibleAudioChoiceByVersionAtom)
  useAtomValue(bibleAudioCatalogAtom)

  const shown = { version, book, chapter }
  const isShownPassage = !!passage && isSamePassage(passage, shown)
  const isPlaying = isShownPassage && status === 'playing'
  const isLoading = isShownPassage && status === 'loading'
  const tabId = isInTab ? bibleTab.id : undefined
  // What the button plays: the voice heard for the passage shown, else the reader's choice for it.
  const heardWith = isShownPassage ? source : resolveBibleAudio(shown).source

  const onPlay = () => {
    if (!isShownPassage) {
      listenToPassage(shown, opensPlayer ? { tabId } : { tabId, open: false })
      return
    }
    // The passage shown is the one heard: the button opens the player, which holds its controls,
    // and ties the tab back to the audio; a paused passage plays again.
    if (tabId) {
      store.set(bibleAudioSourceTabIdAtom, tabId)
      store.set(bibleAudioFollowingTabIdAtom, tabId)
    }
    if (!isPlaying && !isLoading) void play()
    openBibleAudioPlayer()
  }

  return {
    onPlay,
    isPlaying,
    isLoading,
    hasError: isShownPassage && status === 'error',
    heardWith,
  }
}
