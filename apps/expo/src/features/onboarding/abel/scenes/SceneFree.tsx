import { Feather } from '@expo/vector-icons'
import type { TFunction } from 'i18next'
import Box, { HStack, VStack } from '~common/ui/Box'
import { floatingShadow } from '~common/ui/surfaces'
import Text from '~common/ui/Text'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme as useStylingTheme } from '~themes/ThemeProvider'
import type { OnboardingStageMetrics } from '../OnboardingStage'
import SceneBackgroundShape from '../SceneBackgroundShape'
import { Scene } from '../SceneGraph'

/** Strobi's place in this scene: above the two cards, proud of what the reader has seen. */
export const SCENE_FREE_STROBI = { x: 175, y: 56, size: 84 }

/** What the app gives everyone, one short row each (2026-12-01). */
const FREE_ROWS = [
  { icon: 'book-open', key: 'onboarding.free.rowBibles' },
  { icon: 'edit-3', key: 'onboarding.free.rowNotes' },
  { icon: 'sun', key: 'onboarding.free.rowPlans' },
  { icon: 'download', key: 'onboarding.free.rowOffline' },
] as const

const FreeCard = ({ metrics, t }: { metrics: OnboardingStageMetrics; t: TFunction }) => {
  const theme = useStylingTheme()
  const s = metrics.s
  return (
    <VStack
      className="border-continuous overflow-visible flex-[1]"
      style={{
        gap: s(10),
        padding: s(16),
        borderRadius: s(18),
        backgroundColor: theme.colors.reverse,
        ...floatingShadow,
      }}
    >
      <HStack className="items-center justify-between" style={{ gap: s(8) }}>
        <Text
          className="text-default"
          style={{ fontSize: s(17) || 18, fontFamily: 'Literata Book' }}
        >
          Bible Strong
        </Text>
        <Box
          className="rounded-full"
          style={{
            paddingHorizontal: s(9),
            paddingVertical: s(3),
            backgroundColor: colorWithOpacity(theme.colors.primary, 0.12),
          }}
        >
          <Text className="text-link font-bold" style={{ fontSize: s(10) || 12 }}>
            {t('onboarding.free.badge')}
          </Text>
        </Box>
      </HStack>
      {FREE_ROWS.map(row => (
        <HStack key={row.key} className="items-center" style={{ gap: s(10) }}>
          <Feather name={row.icon} size={s(15) || 16} color={theme.colors.primary} />
          <Text className="text-default flex-[1]" style={{ fontSize: s(13) || 15 }}>
            {t(row.key)}
          </Text>
        </HStack>
      ))}
    </VStack>
  )
}

const StrobiCard = ({ metrics, t }: { metrics: OnboardingStageMetrics; t: TFunction }) => {
  const theme = useStylingTheme()
  const s = metrics.s
  return (
    <VStack
      className="border-continuous overflow-visible flex-[1]"
      style={{
        gap: s(6),
        padding: s(16),
        borderRadius: s(18),
        backgroundColor: colorWithOpacity(theme.colors.primary, 0.1),
      }}
    >
      <HStack className="items-center justify-between" style={{ gap: s(8) }}>
        <Text
          className="text-default"
          style={{ fontSize: s(17) || 18, fontFamily: 'Literata Book' }}
        >
          Strobi
        </Text>
        <Text className="text-grey" style={{ fontSize: s(11) || 12 }}>
          {t('onboarding.free.strobiBadge')}
        </Text>
      </HStack>
      <Text className="text-default" style={{ fontSize: s(13) || 15, lineHeight: s(18) || 20 }}>
        {t('onboarding.free.strobiText')}
      </Text>
      <Text className="text-grey" style={{ fontSize: s(11) || 12, lineHeight: s(15) || 16 }}>
        {t('onboarding.free.strobiOffer')}
      </Text>
    </VStack>
  )
}

type SceneFreeProps = {
  metrics: OnboardingStageMetrics
  reduceMotion: boolean
  /** Strobi's card shows where the assistant is offered. */
  showStrobi: boolean
  t: TFunction
}

/**
 * The last scene of the tour: everything the reader has just seen is free, for good, and Strobi
 * comes on top for whoever wants it. Nothing is sold here; the reader meets Premium where Strobi
 * stops. The scene's « Commencer » leads to the choice of reading online or offline.
 */
export const createSceneFree = ({ metrics, reduceMotion, showStrobi, t }: SceneFreeProps) => (
  <Scene id="scene-free">
    <Scene.Node
      id="scene-background"
      layout="resize"
      frame={{ x: 25, y: 0, width: 300, height: 300, opacity: 0.6, zIndex: 0 }}
      pointerEvents="none"
    >
      <SceneBackgroundShape borderRadius={metrics.s(150)} reduceMotion={reduceMotion} />
    </Scene.Node>

    <Scene.Node
      id="free-card"
      frame={{ x: 18, y: showStrobi ? 132 : 170, width: 314, height: 152, zIndex: 7 }}
      enterDelay={250}
      enterFrom={{ y: 18, scale: 0.94 }}
      accessibilityLabel={[t('onboarding.free.badge'), ...FREE_ROWS.map(row => t(row.key))].join(
        '. '
      )}
    >
      <FreeCard metrics={metrics} t={t} />
    </Scene.Node>

    {showStrobi && (
      <Scene.Node
        id="free-strobi"
        frame={{ x: 18, y: 298, width: 314, height: 118, zIndex: 7 }}
        enterDelay={450}
        enterFrom={{ y: 18, scale: 0.94 }}
        accessibilityLabel={[
          t('onboarding.free.strobiBadge'),
          t('onboarding.free.strobiText'),
          t('onboarding.free.strobiOffer'),
        ].join(' ')}
      >
        <StrobiCard metrics={metrics} t={t} />
      </Scene.Node>
    )}
  </Scene>
)

export default createSceneFree
