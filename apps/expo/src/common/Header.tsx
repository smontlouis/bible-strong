import { twMerge } from '~common/ui/classNames'

import React from 'react'
import { StyleSheet } from 'react-native'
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
import { windowDragRegion } from '~features/app-switcher/windowChrome'
interface Props {
  maxWidth?: number
  background?: boolean
  hasBackButton?: boolean
  isModal?: boolean
  title?: string
  detail?: string
  subTitle?: string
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
          {hasBackButton && (
            <Back onCustomPress={onCustomBackPress} padding>
              <FeatherIcon name={isModal ? 'x' : 'arrow-left'} size={20} />
            </Back>
          )}
          <VStack
            className="overflow-hidden border-continuous flex-[1]"
            style={{ paddingLeft: hasBackButton ? 0 : 20 }}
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
