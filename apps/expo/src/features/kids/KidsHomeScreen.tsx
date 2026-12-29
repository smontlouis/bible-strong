// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, type TextInput, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Transition from 'react-native-screen-transitions'

import Box from '~common/ui/Box'
import { goBackOrHome } from '~navigation/goBackOrHome'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { useKidsLanguage } from '~state/resourcesLanguage'

import KidsBar from './KidsBar'
import type { KidsCatalog } from './kidsCatalog'
import { coverPicture, KIDS_READER_PATH, KIDS_SERIES_PATH } from './kidsConfig'
import KidsList from './KidsList'
import KidsPath, { type KidsPathHandle } from './KidsPath'
import { useKidsProgress } from './kidsProgress'
import { useKidsSheet, useLanguageButton } from './KidsSheet'
import { PAGE_BAR_BUTTON } from '~common/PageBar/usePageBarRoom'
import KidsWaiting, { ChangingLanguage } from './KidsWaiting'
import { cardShadow, KIDS } from './kidsTheme'
import { storyBoundary } from './kidsTransition'
import { KidsPicture, KidsText, RoundButton } from './KidsUi'
import { useKidsCatalog, warmKidsWords } from './useKidsCatalog'

type KidsView = 'path' | 'list'

const ViewSwitch = ({ view, onChange }: { view: KidsView; onChange: (view: KidsView) => void }) => {
  const { t } = useTranslation()
  // On a narrow phone the three buttons beside it leave less room.
  const { width } = useWindowDimensions()
  const paddingHorizontal = Math.max(8, Math.min(16, (width - 310) / 4))
  return (
    <Box
      className="flex-row rounded-full p-[3px]"
      style={{ height: PAGE_BAR_BUTTON, backgroundColor: KIDS.paper, boxShadow: cardShadow }}
    >
      {(['path', 'list'] as const).map(name => {
        const selected = name === view
        return (
          <Pressable
            key={name}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(name)}
            hitSlop={{ top: 10, bottom: 10 }}
            className="rounded-full justify-center"
            style={{ paddingHorizontal, backgroundColor: selected ? KIDS.ink : 'transparent' }}
          >
            <KidsText face="title" size={15} color={selected ? KIDS.white : KIDS.ink}>
              {t(`kids.view.${name}`)}
            </KidsText>
          </Pressable>
        )
      })}
    </Box>
  )
}

const KidsHome = ({
  catalog,
  changing,
}: {
  catalog: KidsCatalog
  /** Its titles are on their way in another language. */
  changing: boolean
}) => {
  const { t } = useTranslation()
  const router = useRouter()
  const push = usePushRouteOnce()
  const insets = useSafeAreaInsets()
  const params = useLocalSearchParams<{ view?: string; search?: string }>()
  const [view, setView] = useState<KidsView>(params.view === 'list' ? 'list' : 'path')
  const [box, setBox] = useState({ width: 0, height: 0 })
  const { isRead, readCount, nextStory } = useKidsProgress()
  const sheet = useKidsSheet()
  const language = useLanguageButton()
  const path = useRef<KidsPathHandle>(null)
  const search = useRef<TextInput>(null)
  const next = nextStory(catalog)
  const client = useQueryClient()
  const [told] = useKidsLanguage()
  // Once the page has opened, every story's words, so they are here when the network is not.
  useEffect(() => {
    const timer = setTimeout(() => void warmKidsWords(client), 1200)
    return () => clearTimeout(timer)
  }, [client, told])

  return (
    <KidsBar
      left={{ icon: 'back', label: t('kids.back'), onPress: () => goBackOrHome(router) }}
      center={<ViewSwitch view={view} onChange={setView} />}
      right={[
        language,
        {
          icon: 'search',
          label: t('kids.search'),
          onPress: () => {
            setView('list')
            setTimeout(() => search.current?.focus(), 80)
          },
        },
      ]}
    >
      <View
        style={{ flex: 1, backgroundColor: view === 'path' ? catalog.series[0].color : KIDS.paper }}
        onLayout={({ nativeEvent: { layout } }) =>
          setBox({ width: layout.width, height: layout.height })
        }
      >
        {box.width > 0 &&
          (view === 'path' ? (
            <KidsPath
              ref={path}
              catalog={catalog}
              pageWidth={box.width}
              viewport={box.height}
              isRead={isRead}
              readCount={readCount}
              current={next.series}
              onOpenSeries={({ key }) => push({ pathname: KIDS_SERIES_PATH, params: { key } })}
            />
          ) : (
            <KidsList
              catalog={catalog}
              pageWidth={box.width}
              initialSearch={params.search}
              inputRef={search}
            />
          ))}
        {view === 'path' && (
          <Box
            pointerEvents="box-none"
            className="absolute left-[14px] right-[14px] flex-row items-center gap-[10px] self-center"
            style={{ bottom: insets.bottom + 10, maxWidth: 520, marginHorizontal: 'auto' }}
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => push({ pathname: KIDS_READER_PATH, params: { id: next.id } })}
              className="flex-1 flex-row items-center gap-[12px] rounded-[24px] p-[7px] pr-[14px]"
              style={{
                backgroundColor: KIDS.paper,
                boxShadow: '0px 4px 16px rgba(58, 35, 11, 0.27)',
              }}
            >
              <Transition.Boundary
                key={next.id}
                id={storyBoundary(next)}
                style={{ borderRadius: 18 }}
              >
                <KidsPicture
                  name={coverPicture(next.id)}
                  style={{ width: 46, height: 46, borderRadius: 18 }}
                />
              </Transition.Boundary>
              <Box className="flex-1">
                <KidsText size={13} line={1.25} color={KIDS.soft} numberOfLines={1}>
                  {t('kids.continueWith', { series: next.series.title })}
                </KidsText>
                <KidsText face="title" numberOfLines={1}>
                  {next.title}
                </KidsText>
              </Box>
            </Pressable>
            <RoundButton
              icon="map"
              size={60}
              label={t('kids.goToPeriod')}
              style={{ borderRadius: 24 }}
              onPress={() =>
                sheet.open({ type: 'periods', onSelect: index => path.current?.goToPeriod(index) })
              }
            />
          </Box>
        )}
        {changing && <ChangingLanguage />}
      </View>
    </KidsBar>
  )
}

const KidsHomeScreen = () => {
  const { data: catalog, isError, isPlaceholderData, refetch } = useKidsCatalog()
  if (!catalog) return <KidsWaiting failed={isError} onRetry={refetch} />
  return <KidsHome catalog={catalog} changing={isPlaceholderData} />
}

export default KidsHomeScreen
