import React, { ComponentProps, ComponentType, Ref } from 'react'
import { View, ViewStyle } from 'react-native'
import { AnimatedStyle } from 'react-native-reanimated'
import { AnimatedBox } from '~common/ui/Box'
import { twMerge } from '~common/ui/classNames'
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
}: TabScreenWrapperProps) => {
  const isTile = useWorkspaceTiles()
  return (
    <RefableAnimatedBox
      className={twMerge(
        'bg-reverse overflow-hidden border-continuous',
        isTile && 'rounded-[12px] border border-border',
        isTile && isLead && 'border-primary'
      )}
      style={style}
      ref={ref}
      accessibilityElementsHidden={accessibilityElementsHidden}
      importantForAccessibility={importantForAccessibility}
      dataSet={dataSet}
    >
      {children}
    </RefableAnimatedBox>
  )
}

export default TabScreenWrapper
