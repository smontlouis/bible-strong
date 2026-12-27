import { useLocalSearchParams, usePathname, useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Platform, Pressable, Share, View } from 'react-native'
import { SystemBars } from 'react-native-edge-to-edge'
import type { PanelController } from '~common/ContextualPanel/types'
import PageBar from '~common/PageBar'
import type { PageBarButton } from '~common/PageBar/PageBarRow'
import { useFullScreenBars } from '~common/PageBar/useFullScreenBars'
import Text from '~common/ui/Text'
import { DAILY_STORY_PATH } from '~features/app-switcher/workspaceRoutes'
import { useBackgroundMusicList } from '~features/bible-audio/audioCatalog'
import MusicPanel from '~features/bible-audio/ui/MusicPanel'
import { isCivilDate } from '~features/plans/readingCalendar'
import { resolveMeditationOpening } from '../meditationPassage'
import { useLocalReadingDate, useReadingContent } from '../useDailyMeditation'
import DailyStory, { STORY_NIGHT, storyCards } from './DailyStory'
import { getDailyBlessing } from './dailyBlessings'
import { StoryBarButton, type StoryBarIcon, StoryBarProgress } from './StoryBar'
import { useStoryMusic } from './storyMusic'
import {
  getVerseMeditationsId,
  type DailyCard,
  type DailyEntry,
  type DailyStrongWord,
} from './dailyReadingFormat'
import { useDailyEntry } from './useDailyReadings'
import { useVerseSwap } from './useVerseSwap'
import { VERSE_MEDITATION_VERSIONS } from './useVerseMeditation'
import { useHoverPointer } from '~helpers/useHoverPointer'
import { useScreenReaderEnabled } from '~helpers/useScreenReaderEnabled'
import { useRecordHistory } from '~features/history/useRecordHistory'
import { useSelector } from 'react-redux'
import { selectUserLoginInfo } from '~redux/selectors/user'
import { useAssistantAccessible } from '~features/study-assistant/assistantConfig'
import { requestAssistantConversation } from '~features/study-assistant/assistantLaunch'
import { meditationReadingContext } from './meditationContext'

const TONE = { paper: STORY_NIGHT, ink: '#ffffff', dark: true }

/**
 * `/daily-story?collectionId=…&date=…&entry=…`: the verse meditation of the day (by default, in
 * the reader's language) or the day of a book, as stories. It opens full screen, without the
 * status bar: a tap calls the bar with its buttons, another sends it back.
 */
const DailyStoryScreen = () => {
  const params = useLocalSearchParams<{ collectionId?: string; date?: string; entry?: string }>()
  const { t, i18n } = useTranslation()
  const router = useRouter()
  const today = useLocalReadingDate()
  const date = params.date && isCivilDate(params.date) ? params.date : today
  const collectionId = params.collectionId || getVerseMeditationsId(i18n.language)
  const version = VERSE_MEDITATION_VERSIONS[collectionId]
  const isVerse = Boolean(version)
  const first = useDailyEntry(collectionId, date)
  const swap = useVerseSwap(isVerse ? first.collection : undefined, date)
  const chosen = params.entry ?? (isVerse ? swap.swappedKey : undefined)
  const { collection, key, entry, isError, retry } = useDailyEntry(collectionId, date, chosen)
  // A book's day read as stories enters the history like its page: « Reprendre » finds it.
  const book = useReadingContent(isVerse ? '' : collectionId).collection
  useRecordHistory(
    !isVerse && book && key && entry?.title
      ? {
          type: 'meditation',
          collectionId,
          readingId: key,
          title: entry.title,
          collectionTitle: book.title,
          readingDate: date,
        }
      : null
  )

  useStoryMusic()
  // A question at the end of a verse meditation opens Strobi on it, for a reader it is open to.
  const { id: uid } = useSelector(selectUserLoginInfo)
  const strobiOpen = useAssistantAccessible(uid) && Boolean(uid)

  useEffect(() => {
    if (Platform.OS === 'web') return
    const bars = SystemBars.pushStackEntry({ style: 'light' })
    return () => SystemBars.popStackEntry(bars)
  }, [])

  // The card on show: another verse or another day starts again on its first one.
  const [place, setPlace] = useState<{ entry?: DailyEntry; index: number }>({ index: 0 })
  const index = place.entry === entry ? place.index : 0
  const [called, setCalled] = useState(false)
  // A mouse keeps the buttons in view, and so does a screen reader, which finds none it cannot
  // see. (A browser never tells.)
  const mouse = useHoverPointer()
  const screenReader = useScreenReaderEnabled() && Platform.OS !== 'web'
  const pinned = mouse || screenReader
  const reading = Boolean(entry && key)
  const controls = called || pinned
  // The status bar comes back as soon as another page covers this one, or it starts to close.
  const here = usePathname() === DAILY_STORY_PATH
  useFullScreenBars(here && reading && !controls)
  const music = useRef<PanelController>(null)
  const hasMusic = useBackgroundMusicList().length > 0

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'))
  const verse = entry?.cards.find(
    (card): card is Extract<DailyCard, { type: 'verse' }> => card.type === 'verse'
  )
  const opening = entry?.cards.find(
    (card): card is Extract<DailyCard, { type: 'opening' }> => card.type === 'opening'
  )
  // The verse of a meditation, or the opening of a book's day with the day's title.
  const shareMessage = verse
    ? `${verse.text}\n${verse.label}${version ? ` (${version})` : ''}`
    : opening
      ? [opening.text, entry?.title].filter(Boolean).join('\n')
      : undefined
  const share = shareMessage
    ? () => {
        void Share.share({ message: shareMessage })
      }
    : undefined
  const openStrong = (word: DailyStrongWord) => {
    const match = /^([HG])0*(\d+)/.exec(word.code)
    if (!match) return
    router.push({
      pathname: '/strong',
      params: { book: match[1] === 'G' ? '40' : '1', reference: match[2] },
    })
  }
  const language = collection?.language === 'en' ? 'en' : 'fr'
  const splitOpening = (text: string) => {
    const opening = resolveMeditationOpening(
      { slices: [{ id: '0', type: 'Text', subType: 'devotional', description: text }] },
      language
    )
    return { quote: opening?.quote ?? text, reference: opening?.reference }
  }

  const askStrobi =
    isVerse && strobiOpen && collection && key && entry && verse && version
      ? (question: string) => {
          const context = meditationReadingContext({
            collection,
            entryKey: key,
            entry,
            question,
            version,
            label: t('dailyReading.strobiTitle', { reference: verse.label }),
          })
          if (!context) return
          // The meditation closes; Strobi opens once it has gone back to its card.
          requestAssistantConversation(context, context.label)
          close()
        }
      : undefined

  const openPage = () =>
    router.replace({
      pathname: '/meditation',
      params: { collectionId, date, ...(params.entry ? { readingId: key } : {}) },
    })
  const count = entry ? storyCards(entry).length : 0
  const step = (by: number) => {
    if (entry) setPlace({ entry, index: Math.max(0, Math.min(count - 1, index + by)) })
  }
  const right: PageBarButton<StoryBarIcon>[] = [
    ...(hasMusic
      ? [
          {
            icon: 'music' as const,
            label: t('bibleAudio.music.panelTitle'),
            onPress: () => music.current?.present(),
          },
        ]
      : []),
    // A verse is shared from any card; a book's day opens as a page instead.
    ...(isVerse
      ? share
        ? [{ icon: 'share' as const, label: t('Partager'), onPress: share }]
        : []
      : [{ icon: 'page' as const, label: t('dailyReading.readAsPage'), onPress: openPage }]),
  ]

  return (
    <PageBar
      shown={here && (!reading || controls)}
      tone={TONE}
      left={{ icon: 'close', label: t('Fermer'), onPress: close }}
      right={reading ? right : undefined}
      center={
        entry && (
          <StoryBarProgress
            kicker={isVerse ? t('dailyReading.title') : (entry.title ?? '')}
            index={index}
            count={count}
            onStep={step}
          />
        )
      }
      renderButton={button => <StoryBarButton {...button} />}
    >
      {!entry || !key ? (
        <StoryPlaceholder failed={isError || Boolean(collection)} onRetry={retry} />
      ) : (
        <DailyStory
          kind={isVerse ? 'verse' : 'book'}
          entry={entry}
          index={index}
          onIndex={next => setPlace({ entry, index: next })}
          controls={controls}
          onControls={setCalled}
          pinned={pinned}
          blessing={getDailyBlessing(date, collection?.language ?? i18n.language)}
          version={version}
          splitOpening={isVerse ? undefined : splitOpening}
          onClose={close}
          onChangeVerse={isVerse && collection?.reserve.length ? () => swap.change(key) : undefined}
          onShare={share}
          onOpenStrong={openStrong}
          onAskQuestion={askStrobi}
        />
      )}
      {/* Elsewhere the panel opens from its own button (StoryBarButton). */}
      {Platform.OS === 'ios' && <MusicPanel trigger={null} controllerRef={music} />}
    </PageBar>
  )
}

const StoryPlaceholder = ({ failed, onRetry }: { failed: boolean; onRetry: () => void }) => {
  const { t } = useTranslation()
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: STORY_NIGHT,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 32,
      }}
    >
      {failed ? (
        <>
          <Text className="text-center text-[16px]" style={{ color: '#ffffff' }}>
            {t('dailyReading.storyUnavailable')}
          </Text>
          <Pressable
            onPress={onRetry}
            accessibilityRole="button"
            className="mt-[16px] min-h-[44px] justify-center"
          >
            <Text className="text-[15px] font-medium" style={{ color: '#ffffff' }}>
              {t('dailyReading.retry')}
            </Text>
          </Pressable>
        </>
      ) : (
        <ActivityIndicator color="#ffffff" accessibilityLabel={t('Chargement...')} />
      )}
    </View>
  )
}

export default DailyStoryScreen
