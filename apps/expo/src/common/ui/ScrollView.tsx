import type { ComponentPropsWithRef as UIComponentProps } from 'react'
import { useTopBarArea } from '~helpers/useTopBarArea'
import React from 'react'
import {
  ScrollViewProps,
  StyleProp,
  StyleSheet,
  ViewStyle,
  ScrollView as NativeScrollView,
} from 'react-native'
import { twMerge } from '~common/ui/classNames'

import type { Theme as AppTheme } from '~themes'
import { useTheme as useAppTheme, useTheme } from '~themes/ThemeProvider'
import { usePageBottomInset } from './Box'
import { pageContentStyle } from './PageContent'

import { useSafeAreaInsets } from 'react-native-safe-area-context'
import useDeviceOrientation, { Orientation } from '~helpers/useDeviceOrientation'

type StyledScrollViewProps = {
  orientation: Orientation
  backgroundColor?: string
}

const ScrollView = (
  componentProps: Omit<
    UIComponentProps<typeof NativeScrollView>,
    keyof StyledScrollViewProps | 'theme'
  > &
    Omit<StyledScrollViewProps, 'theme'> & { theme?: AppTheme; className?: string }
) => {
  const contextTheme = useAppTheme()
  const { theme: themeOverride, className, ...props } = componentProps
  const theme = themeOverride ?? contextTheme
  const { orientation, backgroundColor } = props
  const resolvedClassName = twMerge('ml-auto mr-auto w-[100%]', className)
  return (
    <NativeScrollView
      {...props}
      className={resolvedClassName}
      style={
        [
          {
            backgroundColor: backgroundColor
              ? theme.colors[backgroundColor as keyof typeof theme.colors] || backgroundColor
              : theme.colors.reverse,
            ...(orientation.tablet && {
              marginTop: 20,
              marginBottom: 50,
              borderBottomLeftRadius: 24,
              borderBottomRightRadius: 24,
            }),
          },
          props.style,
        ] as UIComponentProps<typeof NativeScrollView>['style']
      }
    />
  )
}

type HomeScrollViewProps = ScrollViewProps & {
  children: React.ReactNode
  showsVerticalScrollIndicator: boolean
  contentContainerStyle?: StyleProp<ViewStyle>
}

export const HomeScrollView = ({
  children,
  showsVerticalScrollIndicator,
  contentContainerStyle,
  ...props
}: HomeScrollViewProps) => {
  const orientation = useDeviceOrientation()
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const topBar = useTopBarArea()
  return (
    <ScrollView
      {...props}
      orientation={orientation}
      backgroundColor="canvas"
      showsVerticalScrollIndicator={showsVerticalScrollIndicator}
      contentContainerStyle={{
        ...(!props.horizontal && pageContentStyle),
        backgroundColor: theme.colors.canvas,
        paddingTop: topBar.top,
        paddingBottom: insets.bottom,
        ...StyleSheet.flatten(contentContainerStyle),
      }}
    >
      {children}
    </ScrollView>
  )
}

type AppScrollViewProps = ScrollViewProps & {
  children: React.ReactNode
  backgroundColor?: string
  contentContainerStyle?: StyleProp<ViewStyle>
  ref?: React.Ref<React.ComponentRef<typeof ScrollView>>
}

const AppScrollView = ({
  children,
  contentContainerStyle = {},
  ref,
  ...props
}: AppScrollViewProps) => {
  const orientation = useDeviceOrientation()
  const bottomInset = usePageBottomInset()

  return (
    <ScrollView
      ref={ref}
      {...props}
      orientation={orientation}
      contentContainerStyle={{
        ...(!props.horizontal && pageContentStyle),
        paddingTop: 20,
        paddingBottom: 10 + bottomInset,
        ...StyleSheet.flatten(contentContainerStyle),
      }}
    >
      {children}
    </ScrollView>
  )
}

export default AppScrollView
