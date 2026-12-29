import { useTheme as useStylingTheme } from '~themes/ThemeProvider'
import { titleFontStyle } from '~themes/styleValues'
import * as Icon from '~common/ui/classNameIcons'
import type { ComponentPropsWithRef as UIComponentProps } from 'react'
import { twMerge } from '~common/ui/classNames'

import PageContent from '~common/ui/PageContent'
import type { Theme as AppTheme } from '~themes'

import Back from '~common/Back'
import Box from '~common/ui/Box'
import Text from '~common/ui/Text'
import {
  useHeaderRowPadding,
  useWorkspaceHeaderInset,
} from '~features/app-switcher/workspaceHeaderInset'
import WindowHeader, { useWindowHeader } from '~features/app-switcher/WindowHeader'
import { windowDragRegion } from '~features/app-switcher/windowChrome'

const HeaderBox = (
  componentProps: Omit<UIComponentProps<typeof Box>, 'theme'> & {
    theme?: AppTheme
    className?: string
  }
) => {
  const { theme: _themeOverride, className, ...props } = componentProps

  const resolvedClassName = twMerge('h-[54px] items-center border-b-border', className)
  return (
    <Box
      {...props}
      style={[props.style] as UIComponentProps<typeof Box>['style']}
      className={twMerge('overflow-hidden border-continuous', resolvedClassName)}
    />
  )
}

const FeatherIcon = (
  componentProps: Omit<UIComponentProps<typeof Icon.Feather>, 'theme'> & {
    theme?: AppTheme
    className?: string
  }
) => {
  const { theme: _themeOverride, className, ...props } = componentProps

  const resolvedClassName = twMerge('text-default', className)
  return (
    <Icon.Feather
      {...props}
      className={resolvedClassName}
      style={[props.style] as UIComponentProps<typeof Icon.Feather>['style']}
    />
  )
}

interface PericopeHeaderProps {
  hasBackButton?: boolean
  title: string
}

function PericopeHeader({ hasBackButton, title }: PericopeHeaderProps) {
  const stylingTheme = useStylingTheme()
  const workspaceHeaderInset = useWorkspaceHeaderInset()
  const headerRowPadding = useHeaderRowPadding()

  const isWindowHeader = useWindowHeader()
  if (isWindowHeader) return <WindowHeader title={title} canClose={hasBackButton} />

  return (
    <HeaderBox
      className="overflow-visible"
      style={headerRowPadding}
      dataSet={windowDragRegion(workspaceHeaderInset)}
    >
      <PageContent className="flex-[1] items-center flex-row">
        <Box className="overflow-hidden border-continuous justify-center">
          {hasBackButton && (
            <Back padding>
              <FeatherIcon name="arrow-left" size={20} />
            </Back>
          )}
        </Box>
        <Box className="overflow-hidden border-continuous items-center justify-center flex-[1]">
          <Text className="text-[16px] ml-[10px] mr-[10px]" style={titleFontStyle(stylingTheme)}>
            {title}
          </Text>
        </Box>
        <Box className="overflow-hidden border-continuous w-[30px]" />
      </PageContent>
    </HeaderBox>
  )
}

export default PericopeHeader
