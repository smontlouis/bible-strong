import { twMerge } from '~common/ui/classNames'

import React from 'react'
import { StyleSheet, type TextStyle } from 'react-native'
import PageContent from '~common/ui/PageContent'
import { usePageHeaderWidth } from '~common/ui/pageHeaderWidth'
import Back from '~common/Back'
import Box, { HStack, VStack } from '~common/ui/Box'
import Text from '~common/ui/Text'
import { FeatherIcon } from './ui/Icon'
import {
  useHeaderRowPadding,
  useWorkspaceHeaderInset,
} from '~features/app-switcher/workspaceHeaderInset'
import HeaderTabActions from '~features/app-switcher/HeaderTabActions'
import RouteKeepButton from '~features/app-switcher/KeepTabButton'
import { useTabList } from '~features/app-switcher/useTabList'
import WindowHeader, { useWindowHeader } from '~features/app-switcher/WindowHeader'
import { windowDragRegion } from '~features/app-switcher/windowChrome'
interface Props {
  maxWidth?: number
  background?: boolean
  hasBackButton?: boolean
  isModal?: boolean
  title?: string
  detail?: string
  subTitle?: string
  /** Web workspace laid out as windows: what its narrow header says instead, and its style. */
  windowTitle?: string
  windowSubTitle?: string
  windowTitleStyle?: TextStyle
  fontSize?: number
  onTitlePress?: () => void
  rightComponent?: React.ReactNode
  onCustomBackPress?: () => void
  children?: React.ReactNode
}

const Header = ({
  maxWidth: ownMaxWidth,
  background,
  hasBackButton,
  isModal,
  title,
  detail,
  subTitle,
  windowTitle,
  windowSubTitle,
  windowTitleStyle,
  fontSize = 14,
  onTitlePress,
  rightComponent,
  onCustomBackPress,
  children,
  ...props
}: Props) => {
  const workspaceHeaderInset = useWorkspaceHeaderInset()
  const headerRowPadding = useHeaderRowPadding()
  // A page laid out in two columns gives its header their width.
  const pageWidth = usePageHeaderWidth()
  const maxWidth = ownMaxWidth ?? pageWidth
  const isWindowHeader = useWindowHeader()
  // A Tab on an entry of a list goes back to that list.
  const list = useTabList()
  const showsBack = hasBackButton || !!list
  if (isWindowHeader) {
    return (
      <WindowHeader
        title={windowTitle ?? title}
        titleStyle={windowTitleStyle}
        subTitle={windowSubTitle ?? [detail, subTitle].filter(Boolean).join(' · ')}
        onTitlePress={onTitlePress}
        background={background}
        actions={rightComponent}
        canClose={hasBackButton}
        onBack={onCustomBackPress}
      >
        {children && (
          <PageContent style={maxWidth ? { maxWidth } : undefined}>{children}</PageContent>
        )}
      </WindowHeader>
    )
  }
  return (
    <Box
      {...props}
      testID="workspace-page-header"
      dataSet={windowDragRegion(workspaceHeaderInset)}
      className={twMerge(
        'overflow-hidden border-continuous border-separator',
        background ? 'bg-reverse' : ''
      )}
      style={{ borderBottomWidth: StyleSheet.hairlineWidth, ...headerRowPadding }}
    >
      <PageContent style={maxWidth ? { maxWidth } : undefined}>
        <Box
          className="overflow-hidden border-continuous flex-row items-center"
          style={{ minHeight: 54 }}
        >
          {showsBack && (
            <Back onCustomPress={list?.show ?? onCustomBackPress} padding>
              <FeatherIcon name={isModal ? 'x' : 'arrow-left'} size={20} />
            </Back>
          )}
          <VStack
            className="overflow-hidden border-continuous flex-[1]"
            style={{ paddingLeft: showsBack ? 0 : 20 }}
          >
            <HStack className="overflow-hidden border-continuous">
              <Text
                className="font-bold"
                accessibilityRole={onTitlePress ? 'button' : 'header'}
                numberOfLines={1}
                onPress={onTitlePress}
                style={{ fontSize: fontSize || 14, flexShrink: 1 }}
              >
                {title}
              </Text>
              {!!detail && (
                <Text
                  className="font-bold text-grey"
                  numberOfLines={1}
                  style={{ fontSize: fontSize || 14, flexShrink: 1 }}
                >
                  {` ${detail}`}
                </Text>
              )}
            </HStack>
            {!!subTitle && (
              <Text className="text-[12px] text-grey" numberOfLines={1}>
                {subTitle}
              </Text>
            )}
          </VStack>
          <HeaderTabActions />
          <RouteKeepButton />
          {rightComponent && (
            <Box className="border-continuous overflow-visible justify-center items-end">
              {rightComponent}
            </Box>
          )}
        </Box>
        {children}
      </PageContent>
    </Box>
  )
}

export default Header
