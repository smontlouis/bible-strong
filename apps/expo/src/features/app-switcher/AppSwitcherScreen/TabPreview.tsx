import { useTheme as useStylingTheme, useTheme } from '~themes/ThemeProvider'
import { titleFontStyle } from '~themes/styleValues'
import { twMerge } from '~common/ui/classNames'
import Color from 'color'
import { useAtomValue } from 'jotai/react'
import { PrimitiveAtom } from 'jotai/vanilla'
import React from 'react'
import { Image, StyleSheet } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import Box, { AnimatedBox, AnimatedTouchableBox, BoxProps } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { floatingShadow, radii } from '~common/ui/surfaces'
import Text from '~common/ui/Text'
import { TabItem } from '../../../state/tabs'
import TabIcon from '../utils/getIconByTabType'
import useTabConstants from '../utils/useTabConstants'
import type { FramePart } from './gridCells'
import { FRAME_TOP, TabSetFrame } from './TabSetFrame'
import useTabPreview from './useTabPreview'
import { LinearTransition, ZoomOut } from 'react-native-reanimated'
// Styles statiques hors du composant pour éviter les re-créations
const styles = StyleSheet.create({
  previewImage: {
    width: '100%',
    height: '100%',
    borderRadius: radii.card,
    opacity: 0.15,
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  gradient: {
    height: 60,
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
  },
})

interface TabPreviewProps {
  index: number
  tabAtom: PrimitiveAtom<TabItem>
  groupId: string
  /** The part of the frame drawn around the Tabs kept together. */
  frame?: FramePart
  /** The first of them, which names the frame. */
  firstTabAtom?: PrimitiveAtom<TabItem>
}

const TabPreview = ({
  index,
  tabAtom,
  groupId,
  frame,
  firstTabAtom,
  ...props
}: TabPreviewProps & BoxProps) => {
  const theme = useTheme()
  const tab = useAtomValue(tabAtom)

  const { previewUri, type, isRemovable } = tab

  const { GAP, TAB_PREVIEW_WIDTH, TAB_PREVIEW_HEIGHT } = useTabConstants()

  const { ref, boxStyles, previewImageStyles, textStyles, xStyles, onOpen, onClose } =
    useTabPreview({
      index,
      tabAtom,
      groupId,
    })

  return (
    <AnimatedBox
      className="border-continuous overflow-visible"
      style={[
        { marginBottom: GAP, width: TAB_PREVIEW_WIDTH, height: TAB_PREVIEW_HEIGHT },
        frame?.isTop && { marginTop: FRAME_TOP },
        boxStyles,
      ]}
      layout={LinearTransition}
      // entering={ZoomIn}
      exiting={ZoomOut}
    >
      {frame && firstTabAtom && <Frame part={frame} firstTabAtom={firstTabAtom} />}
      <AnimatedTouchableBox
        onPress={onOpen}
        activeOpacity={1}
        {...props}
        style={[{ width: TAB_PREVIEW_WIDTH, height: TAB_PREVIEW_HEIGHT }, props.style]}
        className={twMerge(
          'overflow-hidden border-continuous',
          twMerge('overflow-visible', props.className)
        )}
      >
        {/* A tab preview is lifted over the switcher: the one floating shadow. */}
        <AnimatedBox
          className="border-continuous overflow-visible bg-surface items-center justify-center"
          ref={ref}
          style={[previewImageStyles, floatingShadow]}
        >
          <>
            {Boolean(previewUri) && (
              <Image style={styles.previewImage} source={{ uri: previewUri }} />
            )}
            <Box className="overflow-hidden border-continuous items-center justify-center w-[80px] h-[80px] rounded-full bg-surface">
              <Box className="overflow-hidden border-continuous">
                <TabIcon type={type} size={30} />
              </Box>
            </Box>
            <LinearGradient
              start={[0, 0]}
              end={[0, 1]}
              style={styles.gradient}
              colors={[
                Color(theme.colors.surface).alpha(1).string(),
                Color(theme.colors.surface).alpha(0).string(),
              ]}
            />
          </>

          <AnimatedBox
            className="border-continuous overflow-visible flex-row items-center absolute top-[0px] left-[0px] right-[34px] h-[40px] pl-[14px]"
            style={textStyles}
          >
            <TabIcon type={type} size={16} />
            <Title tabAtom={tabAtom} />
          </AnimatedBox>
        </AnimatedBox>
      </AnimatedTouchableBox>

      {isRemovable && (
        <AnimatedTouchableBox
          className="overflow-hidden border-continuous absolute top-[0px] right-[0px] w-[40px] h-[40px] items-center justify-center"
          style={xStyles}
          onPress={onClose}
        >
          <Box className="overflow-hidden border-continuous bg-canvas w-[24px] h-[24px] rounded-full items-center justify-center">
            <FeatherIcon name="x" size={16} />
          </Box>
        </AnimatedTouchableBox>
      )}
    </AnimatedBox>
  )
}

const Frame = ({
  part,
  firstTabAtom,
}: {
  part: FramePart
  firstTabAtom: PrimitiveAtom<TabItem>
}) => <TabSetFrame part={part} title={useAtomValue(firstTabAtom).title} />

const Title = ({ tabAtom }: { tabAtom: PrimitiveAtom<TabItem> }) => {
  const stylingTheme = useStylingTheme()

  const tab = useAtomValue(tabAtom)
  return (
    <Text
      className="flex-1 ml-[8px] text-[12px]"
      numberOfLines={1}
      ellipsizeMode="middle"
      style={titleFontStyle(stylingTheme)}
    >
      {tab.title}
    </Text>
  )
}

export default TabPreview
