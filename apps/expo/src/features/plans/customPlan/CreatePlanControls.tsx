import type { ComponentProps, ReactNode } from 'react'
import { ScrollView } from 'react-native'
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated'
import Link from '~common/Link'
import Box from '~common/ui/Box'
import { twMerge } from '~common/ui/classNames'
import { FeatherIcon } from '~common/ui/Icon'
import IconTile from '~common/ui/IconTile'
import Text from '~common/ui/Text'

// The onboarding's entrance: a short rise and fade, eased out.
const EASE_OUT = cubicBezier(0.22, 1, 0.36, 1)

/**
 * What comes in on a step: the step itself (`step`), then its options one after the other
 * (`index`). A CSS animation, so that the content keeps its place in the page while it plays.
 * Nothing moves when the system asks for less motion.
 */
export const Rise = ({
  step,
  index = 0,
  className,
  children,
}: {
  step?: boolean
  index?: number
  className?: string
  children: ReactNode
}) => {
  const reducedMotion = useReducedMotion()
  return (
    <Animated.View
      className={className}
      style={
        reducedMotion
          ? undefined
          : {
              animationName: {
                from: { opacity: 0, transform: [{ translateY: step ? 14 : 10 }] },
                to: { opacity: 1, transform: [{ translateY: 0 }] },
              },
              animationDuration: step ? 420 : 360,
              animationDelay: step ? 0 : 60 + index * 45,
              animationTimingFunction: EASE_OUT,
              animationFillMode: 'backwards',
            }
      }
    >
      {children}
    </Animated.View>
  )
}

/**
 * A pill to pick among short answers: durations, days of the week, books. A book carries a round
 * mark before its name, an empty ring that fills with a check once chosen.
 */
export const ChoiceChip = ({
  label,
  selected,
  onPress,
  accessibilityLabel,
  tint,
}: {
  label: string
  selected: boolean
  onPress: () => void
  accessibilityLabel?: string
  /** The colour of a part of the Bible, for a book. */
  tint?: { ground: string; ink: string; accent: string }
}) => (
  <Link
    onPress={onPress}
    accessibilityRole="checkbox"
    accessibilityState={{ checked: selected }}
    accessibilityLabel={accessibilityLabel ?? label}
    // A chip keeps its shape whether chosen or not: only its colour changes. On a page it stands
    // on the canvas (surface); a book stands in a sheet, on the surface, so it takes a grey well.
    className={twMerge(
      'rounded-[12px] border-continuous px-[14px] py-[8px] bg-surface',
      tint && 'flex-row items-center gap-[8px] pl-[10px] bg-light-grey',
      selected && !tint && 'bg-light-primary'
    )}
    style={tint && selected ? { backgroundColor: tint.ground } : undefined}
  >
    {tint && (
      <Box
        className="w-[18px] h-[18px] rounded-full items-center justify-center border-2 border-border"
        style={selected ? { backgroundColor: tint.accent, borderColor: tint.accent } : undefined}
      >
        {selected && <FeatherIcon name="check" size={12} color={tint.ground} />}
      </Box>
    )}
    {/* A book keeps its weight once chosen, so that the names around it never move. */}
    <Text
      className={twMerge('text-[15px] text-default', selected && !tint && 'text-link font-bold')}
      style={tint && selected ? { color: tint.ink } : undefined}
    >
      {label}
    </Text>
  </Link>
)

/**
 * The wizard moves like the onboarding: a round arrow back (surface, primary arrow) and a round
 * arrow forward (primary, white arrow), both 44 points.
 */
export const StepArrow = ({
  direction,
  label,
  disabled,
  onPress,
}: {
  direction: 'back' | 'next'
  label: string
  disabled?: boolean
  onPress: () => void
}) => (
  <Link
    onPress={disabled ? undefined : onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled: Boolean(disabled) }}
    className={twMerge(
      'w-[44px] h-[44px] rounded-full items-center justify-center',
      direction === 'back' ? 'bg-surface' : 'bg-primary',
      disabled && 'opacity-50'
    )}
  >
    <FeatherIcon
      name={direction === 'back' ? 'arrow-left' : 'arrow-right'}
      size={21}
      color={direction === 'back' ? 'primary' : 'white'}
    />
  </Link>
)

/**
 * How far the wizard has come, between its arrows: the onboarding's rounded bar, a light primary
 * track filled with primary. It takes the room the arrows leave, up to a width that suits a
 * desktop window.
 */
export const StepProgress = ({ step, total }: { step: number; total: number }) => (
  <Box className="flex-1 items-center">
    <Box
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: step }}
      className="w-full max-w-[240px] h-[6px] rounded-full bg-light-primary overflow-hidden"
    >
      <Animated.View
        className="h-full rounded-full bg-primary"
        style={{
          width: `${(step / total) * 100}%`,
          transitionProperty: 'width',
          transitionDuration: 420,
          transitionTimingFunction: 'ease-in-out',
        }}
      />
    </Box>
  </Box>
)

/** The last steps name what they do, as the onboarding's « Commencer »: a labelled arrow, 44 high. */
export const StepAction = ({
  label,
  disabled,
  onPress,
}: {
  label: string
  disabled?: boolean
  onPress: () => void
}) => (
  <Link
    onPress={disabled ? undefined : onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled: Boolean(disabled) }}
    className={twMerge(
      'h-[44px] rounded-full bg-primary flex-row items-center gap-[10px] pl-[20px] pr-[16px]',
      disabled && 'opacity-50'
    )}
  >
    <Text className="text-white font-bold text-[16px]">{label}</Text>
    <FeatherIcon name="arrow-right" size={21} color="white" />
  </Link>
)

/**
 * A way in that is not a ready-made set: an icon, its name, an example under it. Dashed until the
 * reader takes it, then outlined and checked like a tile.
 */
export const OptionRow = ({
  icon,
  title,
  detail,
  hint,
  selected,
  checked,
  onPress,
}: {
  icon: ComponentProps<typeof FeatherIcon>['name']
  title: string
  detail: string
  hint?: string
  selected?: boolean
  /** Taken and filled in: the check replaces the chevron. */
  checked?: boolean
  onPress: () => void
}) => (
  <Link
    onPress={onPress}
    accessibilityRole="button"
    accessibilityState={{ selected: Boolean(selected) }}
    accessibilityLabel={title}
    accessibilityHint={hint ?? detail}
    className={twMerge(
      'flex-row items-center gap-[10px] rounded-[18px] border-continuous px-[14px] py-[16px] border-[1.5px] border-dashed border-border',
      selected && 'border-2 border-solid border-primary bg-surface'
    )}
  >
    <IconTile tint="primary" size={40}>
      <FeatherIcon name={icon} size={20} color="primary" />
    </IconTile>
    <Box className="flex-1 gap-[2px]">
      <Text className="text-default font-bold text-[16px]">{title}</Text>
      <Text className="text-grey text-[13px]" numberOfLines={1}>
        {detail}
      </Text>
    </Box>
    {checked ? (
      <Box className="w-[22px] h-[22px] rounded-full bg-primary items-center justify-center">
        <FeatherIcon name="check" size={14} color="white" />
      </Box>
    ) : (
      <FeatherIcon name="chevron-right" size={20} color="default" />
    )}
  </Link>
)

/** Chips on one line that scrolls sideways, past the edges of the page. */
export const ChipLine = ({ children }: { children: ReactNode }) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    className="-mx-[20px] grow-0"
    contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
  >
    {children}
  </ScrollView>
)

export const ChipRow = ({ children }: { children: ReactNode }) => (
  <Box className="flex-row flex-wrap gap-[8px]">{children}</Box>
)

/** The question of a step, above its answers. */
export const StepHeading = ({ eyebrow, title }: { eyebrow: ReactNode; title: string }) => (
  <Box className="gap-[8px] mb-[24px] items-center">
    {eyebrow}
    <Text
      accessibilityRole="header"
      className="text-default font-bold text-[30px] leading-[36px] text-center"
    >
      {title}
    </Text>
  </Box>
)
