import {
  Group,
  ImageShader,
  LinearGradient,
  Paint,
  RadialGradient,
  Rect,
} from '@shopify/react-native-skia'
import { useDerivedValue } from 'react-native-reanimated'

import { ArtShine, FrameShine } from '~features/entity-cards/CardFinishes'
import { cssLinearEnds, farthestCorner } from '~features/entity-cards/cardGeometry'
import type { CardMotion } from '~features/entity-cards/cardMotion'
import { GLITTER_SIZE, getGlitterTexture } from '~features/entity-cards/cardTextures'

import type { BadgeMetal } from './steps'

// The foils of the badges, one per metal. Bronze and silver take the cards' (ADR-0090); gold has
// its own, drawn here, so that the three metals never look alike.

type Box = { width: number; height: number; motion: CardMotion }

// Gold: fine gold sparkles under a warm metal sheen that slides with the light, after the gold
// secret rares (chosen by Stéphane over a radiant lattice, 2026-12-13).

const clamp01 = (value: number) => {
  'worklet'
  return Math.min(1, Math.max(0, value))
}

/** The light as a point of the box, and the radius that reaches its farthest corner. */
const useLight = ({ width, height, motion }: Box) => {
  const light = useDerivedValue(() => ({
    x: (motion.pointerX.get() / 100) * width,
    y: (motion.pointerY.get() / 100) * height,
  }))
  const radius = useDerivedValue(() => farthestCorner(light.get().x, light.get().y, width, height))
  return { light, radius }
}

/** A band of warm metal across the box that follows the light, from amber to white gold. */
const GoldSheen = ({
  width,
  height,
  motion,
  blendMode,
}: Box & { blendMode: 'softLight' | 'overlay' }) => {
  const ends = cssLinearEnds(115, 0, 0, width, height)
  const positions = useDerivedValue(() => {
    const p = motion.pointerX.get() / 100
    return [0, clamp01(p - 0.3), clamp01(p - 0.1), p, clamp01(p + 0.1), clamp01(p + 0.3), 1]
  })
  return (
    <Rect x={0} y={0} width={width} height={height} blendMode={blendMode}>
      <LinearGradient
        start={ends.start}
        end={ends.end}
        colors={['#6b3f00', '#b8860b', '#ffe08a', '#fffaf0', '#ffcf4a', '#9a6400', '#6b3f00']}
        positions={positions}
      />
    </Rect>
  )
}

/**
 * Fine gold sparkles that twinkle: two plates of glitter slide against each other with the turn,
 * and only where their dots meet does a sparkle light, under a gold light around the finger.
 */
const GoldSparkles = ({ width, height, motion, tile }: Box & { tile: number }) => {
  const glitter = getGlitterTexture()
  const { light, radius } = useLight({ width, height, motion })
  const plateA = useDerivedValue(() => [
    { translateX: (width - tile) * (0.5 - motion.tx.get() * 0.18) },
    { translateY: (height - tile) * (0.5 - motion.ty.get() * 0.18) },
    { scale: tile / GLITTER_SIZE },
  ])
  const plateB = useDerivedValue(() => [
    { translateX: (width - tile) * (0.5 + motion.tx.get() * 0.14) },
    { translateY: (height - tile) * (0.5 + motion.ty.get() * 0.14) },
    { scale: (tile * 1.37) / GLITTER_SIZE },
  ])
  return (
    <Group layer={<Paint blendMode="colorDodge" />}>
      <Rect x={0} y={0} width={width} height={height}>
        <RadialGradient
          c={light}
          r={radius}
          colors={['#fff4c8', '#f0b830', '#5a3a00', '#000']}
          positions={[0, 0.25, 0.55, 0.85]}
        />
      </Rect>
      <Rect x={0} y={0} width={width} height={height} blendMode="multiply">
        <ImageShader image={glitter} tx="repeat" ty="repeat" transform={plateA} />
      </Rect>
      <Rect x={0} y={0} width={width} height={height} blendMode="screen" opacity={0.35}>
        <ImageShader image={glitter} tx="repeat" ty="repeat" transform={plateB} />
      </Rect>
    </Group>
  )
}

const SecretGoldArt = (box: Box) => (
  <Group>
    <GoldSheen {...box} blendMode="softLight" />
    <GoldSparkles {...box} tile={0.1 * box.width} />
  </Group>
)

const SecretGoldFrame = (box: Box) => (
  <Group>
    <GoldSheen {...box} blendMode="overlay" />
    <GoldSparkles {...box} tile={0.12 * box.width} />
  </Group>
)

/** The foil of the picture of a badge, between its backdrop and its object. */
export const BadgeArtShine = ({ metal, ...box }: Box & { metal: BadgeMetal }) => {
  if (metal === 'gold') return <SecretGoldArt {...box} />
  return <ArtShine finish={metal === 'silver' ? 'glitter' : 'reverse'} {...box} />
}

/** The foil of the margin of a badge, around its picture. */
export const BadgeFrameShine = ({ metal, ...box }: Box & { metal: BadgeMetal }) => {
  if (metal === 'gold') return <SecretGoldFrame {...box} />
  return <FrameShine finish={metal === 'silver' ? 'glitter' : 'reverse'} {...box} />
}
