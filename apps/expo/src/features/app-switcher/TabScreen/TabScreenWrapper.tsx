import React, { ComponentProps, ComponentType, Ref } from 'react'
import { View, ViewStyle } from 'react-native'
import { AnimatedStyle } from 'react-native-reanimated'
import Box, { AnimatedBox } from '~common/ui/Box'
import { twMerge } from '~common/ui/classNames'
import { windowShadow } from '~common/ui/surfaces'
import { useWorkspaceTiles } from '../workspaceTiles'

interface TabScreenWrapperProps {
  children: React.ReactNode
  style: AnimatedStyle<ViewStyle>
  ref?: Ref<View>
  accessibilityElementsHidden?: boolean
  importantForAccessibility?: 'auto' | 'yes' | 'no' | 'no-hide-descendants'
  dataSet?: Record<string, string>
  /** The text the Tabs beside it follow. */
  isLead?: boolean
  /** Above the others, in a window. */
  isWindow?: boolean
}

const RefableAnimatedBox = AnimatedBox as ComponentType<
  ComponentProps<typeof AnimatedBox> & { ref?: Ref<View> }
>

const TabScreenWrapper = ({
  style,
  children,
  ref,
  accessibilityElementsHidden,
  importantForAccessibility,
  dataSet,
  isLead,
  isWindow,
}: TabScreenWrapperProps) => {
  const isTile = useWorkspaceTiles()
  return (
    <RefableAnimatedBox
      className={twMerge(
        'bg-reverse overflow-hidden border-continuous',
        isTile && 'rounded-[12px]'
      )}
      style={[style, isWindow && windowShadow]}
      ref={ref}
      accessibilityElementsHidden={accessibilityElementsHidden}
      importantForAccessibility={importantForAccessibility}
      dataSet={dataSet}
    >
      {children}
      {isTile && (
        <Box
          className={twMerge(
            'absolute inset-0 rounded-[12px]',
            isLead ? 'border-2 border-primary' : 'border border-border',
            isWindow && !isLead && 'border-grey/40'
          )}
          style={{ zIndex: 20, pointerEvents: 'none' }}
        />
      )}
    </RefableAnimatedBox>
  )
}

export default TabScreenWrapper
