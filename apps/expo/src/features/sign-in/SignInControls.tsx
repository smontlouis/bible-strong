import { useEffect, useState, type ReactNode, type Ref } from 'react'
import {
  ActivityIndicator,
  Pressable,
  type TextInput as NativeTextInput,
  type TextInputProps,
} from 'react-native'
import Animated from 'react-native-reanimated'
import Box, { HStack } from '~common/ui/Box'
import { TextInput } from '~common/ui/InterfaceTextInput'
import Text, { AnimatedText } from '~common/ui/Text'
import { twMerge } from '~common/ui/classNames'
import { useTheme } from '~themes/ThemeProvider'
import { useSignInMotion } from './signInMotion'
import { useSignInPalette } from './signInPalette'

type Tone = 'accent' | 'apple' | 'outline' | 'quiet'

/** A full-width pill of the page: it gives a little under the finger. */
export const PillButton = ({
  label,
  tone,
  icon,
  badge,
  busy = false,
  disabled = false,
  height = 52,
  role = 'button',
  onPress,
}: {
  label: string
  tone: Tone
  icon?: (color: string) => ReactNode
  /** A short mark on the pill's edge (« Dernière fois »). */
  badge?: string
  busy?: boolean
  disabled?: boolean
  height?: number
  role?: 'button' | 'link'
  onPress: () => void
}) => {
  const theme = useTheme()
  const { dark, tint } = useSignInPalette()
  const { move } = useSignInMotion()
  const [pressed, setPressed] = useState(false)
  // Apple draws its button in black on a light page, in white on a dark one.
  const looks = {
    accent: { ground: theme.colors.link, ink: theme.colors.reverse },
    apple: dark ? { ground: '#ffffff', ink: '#000000' } : { ground: '#000000', ink: '#ffffff' },
    outline: { ground: theme.colors.surface, ink: theme.colors.default },
    quiet: { ground: theme.colors.opacity5, ink: theme.colors.default },
  }[tone]
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={badge ? `${label} (${badge})` : label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
    >
      <Animated.View
        className={twMerge(
          'w-full rounded-full flex-row items-center justify-center gap-[10px] px-[20px]',
          tone === 'outline' && 'border border-separator'
        )}
        style={{
          minHeight: height,
          backgroundColor: looks.ground,
          opacity: disabled && !busy ? 0.5 : 1,
          transform: [{ scale: pressed ? 0.975 : 1 }],
          ...move(['transform', 'opacity'], 160),
        }}
      >
        {busy ? <ActivityIndicator color={looks.ink} /> : icon?.(looks.ink)}
        <Text className="shrink text-center font-semibold" style={{ color: looks.ink }}>
          {label}
        </Text>
        {badge ? (
          <Box
            className="absolute right-[18px] top-[-10px] rounded-full px-[9px] py-[2px]"
            style={{ backgroundColor: tint }}
          >
            <Text className="text-link text-[12px] leading-[16px] font-medium">{badge}</Text>
          </Box>
        ) : null}
      </Animated.View>
    </Pressable>
  )
}

export const TextLink = ({
  label,
  disabled = false,
  onPress,
}: {
  label: string
  disabled?: boolean
  onPress: () => void
}) => (
  <Pressable
    accessibilityRole="button"
    disabled={disabled}
    onPress={onPress}
    className="self-center min-h-[44px] justify-center px-[12px] active:opacity-60"
  >
    <Text className="text-link text-center text-[15px] font-medium">{label}</Text>
  </Pressable>
)

const REVEAL_MS = 320

/**
 * Unfolds what it holds, and folds it away before leaving it out: a hidden field is neither
 * reached by the keyboard nor read aloud.
 */
export const Reveal = ({ open, children }: { open: boolean; children: ReactNode }) => {
  const { move, reduced } = useSignInMotion()
  const [mounted, setMounted] = useState(open)
  const [height, setHeight] = useState<number>()
  // Open from the start, it takes its height at once.
  const [startsOpen] = useState(open)
  if (open && !mounted) setMounted(true)
  useEffect(() => {
    if (open) return
    const timer = setTimeout(
      () => {
        setMounted(false)
        setHeight(undefined)
      },
      reduced ? 0 : REVEAL_MS
    )
    return () => clearTimeout(timer)
  }, [open, reduced])
  if (!mounted) return null
  const unfolded = open && height !== undefined
  const free = open && startsOpen && height === undefined
  return (
    <Animated.View
      className="overflow-hidden mx-[-5px] px-[5px]"
      style={
        free
          ? undefined
          : {
              height: unfolded ? height : 0,
              opacity: unfolded ? 1 : 0,
              ...move(['height', 'opacity'], REVEAL_MS),
            }
      }
    >
      <Box
        className={free ? undefined : 'absolute left-[5px] right-[5px] top-0'}
        onLayout={event => setHeight(Math.ceil(event.nativeEvent.layout.height))}
      >
        {children}
      </Box>
    </Animated.View>
  )
}

/** A field with its name above it and, once checked, what is wrong with it below. */
export const FormField = ({
  label,
  error,
  trailing,
  inputRef,
  onFocus,
  onBlur,
  ...input
}: Omit<TextInputProps, 'style'> & {
  label: string
  error?: string
  /** Set at the field's end, inside its frame (« Voir »). */
  trailing?: ReactNode
  inputRef?: Ref<NativeTextInput>
}) => {
  const theme = useTheme()
  const { danger } = useSignInPalette()
  const { move } = useSignInMotion()
  const [focused, setFocused] = useState(false)
  // Kept while the line folds away, so that it does not empty first.
  const [shownError, setShownError] = useState(error)
  if (error && error !== shownError) setShownError(error)
  return (
    <Box className="pb-[14px]">
      <Text className="mb-[6px] text-[14px] leading-[18px] font-medium" aria-hidden>
        {label}
      </Text>
      {/* On the web, the frame shows the focus in place of the input inside it. */}
      <Box className="rounded-[12px]" dataSet={{ focusGroup: 'true' }}>
        <Animated.View
          className="h-[50px] flex-row items-center rounded-[12px] border-continuous bg-surface"
          style={{
            borderWidth: 1.5,
            borderColor: error ? danger : focused ? theme.colors.primary : theme.colors.separator,
            ...move('borderColor', 180),
          }}
        >
          <TextInput
            {...input}
            ref={inputRef}
            accessibilityLabel={label}
            accessibilityHint={error}
            aria-invalid={Boolean(error)}
            placeholderTextColor={theme.colors.darkGrey}
            onFocus={event => {
              setFocused(true)
              onFocus?.(event)
            }}
            onBlur={event => {
              setFocused(false)
              onBlur?.(event)
            }}
            className="h-full min-w-0 flex-1 px-[14px] text-[16px] text-default"
          />
          {trailing}
        </Animated.View>
      </Box>
      <Reveal open={Boolean(error)}>
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="pt-[6px] text-[14px] leading-[18px]"
          style={{ color: danger }}
        >
          {shownError}
        </Text>
      </Reveal>
    </Box>
  )
}

/** Two choices under one thumb that slides from one to the other. */
export const SlidingSwitch = <T extends string>({
  options,
  value,
  disabled = false,
  onChange,
}: {
  options: readonly [{ value: T; label: string }, { value: T; label: string }]
  value: T
  disabled?: boolean
  onChange: (value: T) => void
}) => {
  const theme = useTheme()
  const { move } = useSignInMotion()
  const second = options[1].value === value
  return (
    <HStack className="rounded-full bg-opacity5 p-[4px]" accessibilityRole="tablist">
      <Box className="absolute inset-[4px]" pointerEvents="none">
        <Animated.View
          className="absolute top-0 bottom-0 w-[50%] rounded-full bg-surface-raised"
          style={{ left: second ? '50%' : '0%', ...move('left', 280) }}
        />
      </Box>
      {options.map(option => {
        const selected = option.value === value
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            className="min-h-[44px] flex-1 items-center justify-center px-[8px]"
          >
            <AnimatedText
              numberOfLines={1}
              adjustsFontSizeToFit
              className="text-[15px] font-semibold"
              style={{
                color: selected ? theme.colors.default : theme.colors.grey,
                ...move('color', 200),
              }}
            >
              {option.label}
            </AnimatedText>
          </Pressable>
        )
      })}
    </HStack>
  )
}
