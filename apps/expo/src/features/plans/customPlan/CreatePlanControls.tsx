import type { ReactNode } from 'react'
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

/** One choice of a step: an icon tile, a title, a line, and its mark when chosen. */
export const OptionCard = ({
  icon,
  tint = 'primary',
  title,
  description,
  selected,
  disabled,
  multiple,
  index,
  onPress,
}: {
  icon: string
  tint?: string
  title: string
  description?: string
  selected: boolean
  disabled?: boolean
  /** A switch among others (checkbox) rather than one choice among several (radio). */
  multiple?: boolean
  index: number
  onPress: () => void
}) => (
  <Rise index={index}>
    <Link
      onPress={disabled ? undefined : onPress}
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: selected, disabled: Boolean(disabled) }}
      accessibilityLabel={description ? `${title}, ${description}` : title}
      className={twMerge(
        'flex-row items-center gap-[14px] rounded-[16px] border-continuous bg-surface px-[16px] py-[14px] border-2 border-transparent',
        selected && 'border-primary',
        disabled && 'opacity-50'
      )}
    >
      <IconTile tint={tint} size={40}>
        <FeatherIcon name={icon as never} size={20} color={tint} />
      </IconTile>
      <Box className="flex-1 gap-[2px]">
        <Text className="text-default font-bold text-[16px]">{title}</Text>
        {!!description && <Text className="text-grey text-[14px]">{description}</Text>}
      </Box>
      <Box
        className={twMerge(
          'w-[24px] h-[24px] rounded-full items-center justify-center border-2 border-border',
          multiple && 'rounded-[8px]',
          selected && 'bg-primary border-primary'
        )}
      >
        {selected && <FeatherIcon name="check" size={14} color="white" />}
      </Box>
    </Link>
  </Rise>
)

/** A pill to pick among short answers: durations, days of the week, books. */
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
    className={twMerge(
      'rounded-full px-[14px] py-[8px] bg-surface border-2 border-transparent',
      selected && !tint && 'bg-light-primary'
    )}
    style={
      tint
        ? {
            backgroundColor: selected ? tint.ground : undefined,
            borderColor: selected ? tint.accent : 'transparent',
          }
        : undefined
    }
  >
    <Text
      className={twMerge('text-[15px] text-default', selected && !tint && 'text-link font-bold')}
      style={tint && selected ? { color: tint.ink, fontWeight: 'bold' } : undefined}
    >
      {label}
    </Text>
  </Link>
)

export const ChipRow = ({ children }: { children: ReactNode }) => (
  <Box className="flex-row flex-wrap gap-[8px]">{children}</Box>
)

/** The question of a step, above its answers. */
export const StepHeading = ({
  eyebrow,
  title,
  lead,
}: {
  eyebrow: string
  title: string
  lead?: string
}) => (
  <Box className="gap-[8px] mb-[24px]">
    <Text className="text-grey text-[12px] font-bold uppercase tracking-[1px]">{eyebrow}</Text>
    <Text accessibilityRole="header" className="text-default font-bold text-[30px] leading-[36px]">
      {title}
    </Text>
    {!!lead && <Text className="text-grey text-[16px] leading-[23px]">{lead}</Text>}
  </Box>
)
