import { useTheme as useStylingTheme, useTheme } from '~themes/ThemeProvider'
import { titleFontStyle } from '~themes/styleValues'
import { twMerge } from '~common/ui/classNames'
import Color from 'color'
import React from 'react'
import { Image, StyleSheet } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import Box, { BoxProps } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { floatingShadow } from '~common/ui/surfaces'
import Text from '~common/ui/Text'
import { TabItem } from '../../../state/tabs'
import TabIcon from '../utils/getIconByTabType'
import useTabConstants from '../utils/useTabConstants'
import type { FramePart } from './gridCells'
import { FRAME_TOP, TabSetFrame } from './TabSetFrame'
interface StaticTabPreviewProps {
  tab: TabItem
  index: number
  frame?: FramePart
  /** The first of the Tabs kept together, which names their frame. */
  frameTitle?: string
}

/**
 * Version statique de TabPreview pour les groupes non-actifs.
 * N'utilise pas d'atoms Jotai - affichage simple et performant.
 * Doit être visuellement identique à TabPreview.
 */
const StaticTabPreview = ({
  tab,
  index,
  frame,
  frameTitle,
  style,
  ...props
}: StaticTabPreviewProps & BoxProps) => {
  const stylingTheme = useStylingTheme()

  const theme = useTheme()
  const { GAP, TAB_PREVIEW_WIDTH, TAB_PREVIEW_HEIGHT, TAB_BORDER_RADIUS } = useTabConstants()

  return (
    <Box
      style={[
        { marginBottom: GAP, width: TAB_PREVIEW_WIDTH, height: TAB_PREVIEW_HEIGHT },
        frame?.isTop && { marginTop: FRAME_TOP },
        style,
        { position: 'relative', zIndex: 2 },
      ]}
      {...props}
      className={twMerge(
        'overflow-hidden border-continuous',
        twMerge('border-continuous overflow-visible', props.className)
      )}
    >
      {frame && <TabSetFrame part={frame} title={frameTitle} />}
      <Box
        className="border-continuous overflow-visible bg-surface items-center justify-center"
        style={[
          { width: TAB_PREVIEW_WIDTH, height: TAB_PREVIEW_HEIGHT, borderRadius: TAB_BORDER_RADIUS },
          floatingShadow,
        ]}
      >
        {Boolean(tab.previewUri) && (
          <Image
            style={{
              width: '100%',
              height: '100%',
              borderRadius: TAB_BORDER_RADIUS,
              opacity: 0.15,
              ...StyleSheet.absoluteFill,
            }}
            source={{ uri: tab.previewUri }}
          />
        )}
        <Box className="overflow-hidden border-continuous items-center justify-center w-[80px] h-[80px] rounded-full bg-surface">
          <Box className="overflow-hidden border-continuous">
            <TabIcon type={tab.type} size={30} />
          </Box>
        </Box>
        <LinearGradient
          start={[0, 0]}
          end={[0, 1]}
          style={{
            height: 60,
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            borderTopLeftRadius: TAB_BORDER_RADIUS,
            borderTopRightRadius: TAB_BORDER_RADIUS,
          }}
          colors={[
            `${Color(theme.colors.surface).alpha(1).string()}`,
            `${Color(theme.colors.surface).alpha(0).string()}`,
          ]}
        />

        {/* Title bar - identique à TabPreview */}
        <Box className="border-continuous overflow-visible flex-row items-center absolute top-[0px] left-[0px] right-[34px] h-[40px] pl-[14px]">
          <TabIcon type={tab.type} size={16} />
          <Text
            className="flex-1 ml-[8px] text-[12px]"
            numberOfLines={1}
            ellipsizeMode="middle"
            style={titleFontStyle(stylingTheme)}
          >
            {tab.title}
          </Text>
        </Box>

        {/* X button - non-interactif mais visible pour cohérence visuelle */}
        {tab.isRemovable && (
          <Box className="overflow-hidden border-continuous absolute top-[0px] right-[0px] w-[40px] h-[40px] items-center justify-center">
            <Box className="overflow-hidden border-continuous bg-canvas w-[24px] h-[24px] rounded-full items-center justify-center">
              <FeatherIcon name="x" size={16} />
            </Box>
          </Box>
        )}
      </Box>
    </Box>
  )
}

export default StaticTabPreview
