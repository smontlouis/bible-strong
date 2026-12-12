import Svg, {
  ClipPath,
  Defs,
  Ellipse,
  G,
  Image as SvgImage,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg'

import Box from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'

import { BADGE_ART, FAMILY_COLORS, FAMILY_GLYPHS, LAMP_PATHS } from './badgeArt'
import { METAL_COLORS } from './badgeMetals'
import {
  CENTER,
  CHEVRONS,
  INNER,
  LAUREL_LEAVES,
  LAUREL_STEMS,
  OUTER,
  STARS,
  VIEW,
  hexPath,
  hexWidth,
} from './hexGeometry'
import type { BadgeRank, StepFamilyId } from './steps'

const OUTER_PATH = hexPath(CENTER.x, CENTER.y, OUTER)
const INNER_PATH = hexPath(CENTER.x, CENTER.y, INNER, INNER * 0.14)
/** The box of the picture: the inner hexagon's, a little larger so a shift never shows its edge. */
const ART_BOX = {
  x: CENTER.x - hexWidth(INNER) / 2 - 6,
  y: CENTER.y - INNER - 6,
  width: hexWidth(INNER) + 12,
  height: 2 * INNER + 12,
}
/** About the length of the outer hexagon's edge, for the ring of progress of a locked badge. */
const PERIMETER = 6 * OUTER * 0.97

/** The symbol of a family, drawn over its colours while it has no painting. */
export const FamilyGlyph = ({
  family,
  size,
  color,
}: {
  family: StepFamilyId
  size: number
  color: string
}) =>
  family === 'persevere' ? (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {LAMP_PATHS.map(d => (
        <Path
          key={d}
          d={d}
          stroke={color}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  ) : (
    <FeatherIcon
      name={FAMILY_GLYPHS[family] as 'book-open'}
      size={size}
      color={color}
      style={{ lineHeight: size }}
    />
  )

/**
 * A badge of « Étapes », still: a hexagon framed in the metal of its level, its picture inside,
 * the chevrons of the level under its point, the stars of gold over it, the laurel of the ninth
 * level. Before its first level it is grey, ringed by the way to that level. The grids and lists
 * draw this one; the badge that moves and turns over is HexBadgeCard.
 */
export const HexBadge = ({
  family,
  rank,
  progress = 0,
  size = 96,
  shift = { x: 0, y: 0 },
}: {
  family: StepFamilyId
  rank?: BadgeRank
  /** Locked badges only: how far the first level is, from 0 to 1. */
  progress?: number
  /** The width of the badge, in points. */
  size?: number
  /** The depth of the picture, from -1 to 1 on each axis, as the badge turns. */
  shift?: { x: number; y: number }
}) => {
  const theme = useTheme()
  const height = (size * VIEW.height) / VIEW.width
  const unit = size / VIEW.width
  const art = BADGE_ART[family]
  const [deep, lit] = FAMILY_COLORS[family]
  const metal = rank ? METAL_COLORS[rank.metal] : undefined
  const faint = colorWithOpacity(theme.colors.default, 0.12) ?? theme.colors.border
  const frameId = `hex-frame-${rank?.metal ?? 'locked'}`
  const artId = `hex-art-${family}`
  const glyph = 34 * unit
  return (
    <Box style={{ width: size, height }}>
      <Svg width={size} height={height} viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}>
        <Defs>
          <LinearGradient id={frameId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={metal?.light ?? faint} />
            <Stop offset="0.5" stopColor={metal?.mid ?? faint} />
            <Stop offset="1" stopColor={metal?.dark ?? faint} />
          </LinearGradient>
          <RadialGradient id={artId} cx="0.5" cy="0.42" r="0.62">
            <Stop offset="0" stopColor={lit} />
            <Stop offset="1" stopColor={deep} />
          </RadialGradient>
          <ClipPath id="hex-inner">
            <Path d={INNER_PATH} />
          </ClipPath>
        </Defs>

        {rank?.laurel && metal && (
          <G>
            {LAUREL_STEMS.map(d => (
              <Path key={d} d={d} stroke={metal.dark} strokeWidth={1.4} fill="none" />
            ))}
            {LAUREL_LEAVES.map(leaf => (
              <Ellipse
                key={leaf.key}
                cx={leaf.cx}
                cy={leaf.cy}
                rx={4.2}
                ry={1.9}
                fill={metal.mid}
                stroke={metal.dark}
                strokeWidth={0.5}
                transform={`rotate(${leaf.rotate} ${leaf.cx} ${leaf.cy})`}
              />
            ))}
          </G>
        )}

        <Path d={OUTER_PATH} fill={`url(#${frameId})`} />
        {metal && (
          <Path
            d={OUTER_PATH}
            fill="none"
            stroke={metal.dark}
            strokeOpacity={0.5}
            strokeWidth={1}
          />
        )}

        <G clipPath="url(#hex-inner)">
          {art ? (
            <>
              <SvgImage
                href={art.backdrop}
                x={ART_BOX.x - shift.x * 3}
                y={ART_BOX.y - shift.y * 3}
                width={ART_BOX.width}
                height={ART_BOX.height}
                preserveAspectRatio="xMidYMid slice"
              />
              <SvgImage
                href={art.light}
                x={ART_BOX.x - shift.x}
                y={ART_BOX.y - shift.y}
                width={ART_BOX.width}
                height={ART_BOX.height}
                preserveAspectRatio="xMidYMid slice"
                opacity={0.9}
              />
              <SvgImage
                href={art.object}
                x={ART_BOX.x + shift.x * 3}
                y={ART_BOX.y + shift.y * 3}
                width={ART_BOX.width}
                height={ART_BOX.height}
                preserveAspectRatio="xMidYMid slice"
              />
            </>
          ) : (
            <Rect {...ART_BOX} fill={`url(#${artId})`} />
          )}
          {!rank && <Rect {...ART_BOX} fill={theme.colors.canvas} opacity={0.75} />}
        </G>
        <Path
          d={INNER_PATH}
          fill="none"
          stroke={metal?.light ?? faint}
          strokeOpacity={0.9}
          strokeWidth={1.2}
        />

        {!rank && progress > 0 && (
          <Path
            d={OUTER_PATH}
            fill="none"
            stroke={theme.colors.primary}
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={`${PERIMETER * Math.min(progress, 1)} ${PERIMETER}`}
          />
        )}

        {rank &&
          metal &&
          CHEVRONS.map((d, index) => (
            <Path
              key={d}
              d={d}
              stroke={
                index < rank.pip ? metal.dark : (colorWithOpacity(metal.dark, 0.22) ?? metal.dark)
              }
              strokeWidth={2.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ))}
        {rank?.metal === 'gold' &&
          metal &&
          STARS.slice(0, rank.pip).map(d => (
            <Path key={d} d={d} fill={metal.mid} stroke={metal.dark} strokeWidth={0.6} />
          ))}
      </Svg>
      {!art && (
        <Box
          className="absolute items-center justify-center"
          style={{
            left: 0,
            right: 0,
            top: CENTER.y * unit - glyph / 2,
            height: glyph,
          }}
        >
          <FamilyGlyph
            family={family}
            size={glyph}
            color={
              rank ? '#FFF8EC' : (colorWithOpacity(theme.colors.default, 0.3) ?? theme.colors.grey)
            }
          />
        </Box>
      )}
    </Box>
  )
}
