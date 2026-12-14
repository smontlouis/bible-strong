import {
  Canvas,
  Group,
  Image,
  LinearGradient,
  PathOp,
  Oval,
  Paragraph,
  Path,
  RadialGradient,
  Rect,
  Skia,
  TextAlign,
  useImage,
  vec,
} from '@shopify/react-native-skia'
import { useMemo } from 'react'
import { useDerivedValue } from 'react-native-reanimated'

import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'

import { farthestCorner, foilStops } from '~features/entity-cards/cardGeometry'
import type { CardMotion } from '~features/entity-cards/cardMotion'
import { LITERATA } from '~features/entity-cards/cardParagraphs'
import { useCardFonts } from '~features/entity-cards/cardResources'

import { BadgeArtShine, BadgeFrameShine } from './BadgeFinishes'
import { BADGE_ART, FAMILY_COLORS, LAMP_PATHS } from './badgeArt'
import { METAL_COLORS } from './badgeMetals'
import {
  CENTER,
  CHEVRONS,
  RING,
  LAUREL_LEAVES,
  LAUREL_STEMS,
  OUTER,
  VIEW,
  hexPath,
  hexWidth,
} from './hexGeometry'
import type { BadgeMetal, BadgeRank, StepFamilyId } from './steps'
import { useSkiaRedrawKey } from './useSkiaRedrawKey'

/**
 * How strong the picture's foil is on a badge turned all the way: at full strength it would cover
 * the painting in sparkles. A still badge shows no foil at all, only its painting and its metal.
 */
const FOIL_TURNED = 0.45

const path = (d: string) => Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make()
const OUTER_PATH = path(hexPath(CENTER.x, CENTER.y, OUTER))
const RING_PATH = path(hexPath(CENTER.x, CENTER.y, RING, RING * 0.15))
/** The margin between the edge and the outline, where the foil of the metal shines. */
const MARGIN_PATH = Skia.Path.MakeFromOp(OUTER_PATH, RING_PATH, PathOp.Difference) ?? OUTER_PATH
const CHEVRON_PATHS = CHEVRONS.map(path)
const STEM_PATHS = LAUREL_STEMS.map(path)
const LAMP = LAMP_PATHS.map(path)
const ART_BOX = {
  x: CENTER.x - hexWidth(OUTER) / 2 - 6,
  y: CENTER.y - OUTER - 6,
  width: hexWidth(OUTER) + 12,
  height: 2 * OUTER + 12,
}

/**
 * The face of a badge as the cards draw theirs, with Skia: it turns in its own perspective, its
 * three depths move apart, the foil of its metal follows the light, and the glare goes over it.
 * The badge is drawn in the units of hexGeometry, scaled to its width.
 */
export const HexBadgeFront = ({
  family,
  rank,
  width,
  pad,
  motion,
}: {
  family: StepFamilyId
  rank?: BadgeRank
  width: number
  /** The room around the badge for its turn, in points. */
  pad: number
  motion: CardMotion
}) => {
  const theme = useTheme()
  // Drawn again once the screen has arrived: see useSkiaRedrawKey.
  const redrawKey = useSkiaRedrawKey()
  const unit = width / VIEW.width
  const height = VIEW.height * unit
  const art = BADGE_ART[family]
  const backdrop = useImage(art?.backdrop ?? null)
  const light = useImage(art?.light ?? null)
  const object = useImage(art?.object ?? null)
  const metal = rank ? METAL_COLORS[rank.metal] : undefined
  const faint = colorWithOpacity(theme.colors.default, 0.12) ?? theme.colors.border
  const [deep, lit] = FAMILY_COLORS[family]

  const center = { x: pad + width / 2, y: pad + height / 2 }
  const turn = useDerivedValue(() => [
    { perspective: 900 },
    { rotateY: (motion.rotateX.get() * Math.PI) / 180 },
    { rotateX: (motion.rotateY.get() * Math.PI) / 180 },
  ])
  // Three depths: the backdrop far behind, the light halfway, the object in front.
  const backTransform = useDerivedValue(() => [
    { translateX: motion.tx.get() * -3.2 },
    { translateY: motion.ty.get() * -2.6 },
  ])
  const lightTransform = useDerivedValue(() => [
    { translateX: motion.tx.get() * -1.2 },
    { translateY: motion.ty.get() * -1 },
  ])
  const frontTransform = useDerivedValue(() => [
    { translateX: motion.tx.get() * 2.6 },
    { translateY: motion.ty.get() * 2.2 },
  ])
  const glareCenter = useDerivedValue(() => ({
    x: (motion.pointerX.get() / 100) * VIEW.width,
    y: (motion.pointerY.get() / 100) * VIEW.height,
  }))
  const glareRadius = useDerivedValue(() =>
    farthestCorner(glareCenter.get().x, glareCenter.get().y, VIEW.width, VIEW.height)
  )
  const glare = useDerivedValue(() => motion.glare.get() * (rank ? 0.5 : 0.25))
  // The foils show only as the badge is turned, and grow with the turn.
  const artFoil = useDerivedValue(() => motion.glare.get() * FOIL_TURNED)
  const frameFoil = useDerivedValue(() => motion.glare.get())
  const finish = rank?.metal

  return (
    <Canvas key={redrawKey} style={{ width: width + 2 * pad, height: height + 2 * pad }}>
      <Group transform={turn} origin={center}>
        <Group transform={[{ translateX: pad }, { translateY: pad }, { scale: unit }]}>
          {/* The picture, in three depths, and the foil of the metal between them. */}
          <Group clip={OUTER_PATH}>
            {backdrop ? (
              <Group transform={backTransform}>
                <Image image={backdrop} fit="cover" {...ART_BOX} />
              </Group>
            ) : (
              <Rect {...ART_BOX}>
                <RadialGradient
                  c={vec(CENTER.x, CENTER.y - 8)}
                  r={OUTER * 1.1}
                  colors={rank ? [lit, deep] : [faint, faint]}
                />
              </Rect>
            )}
            {finish && (
              <Group opacity={artFoil}>
                <BadgeArtShine
                  metal={finish}
                  width={VIEW.width}
                  height={VIEW.height}
                  motion={motion}
                />
              </Group>
            )}
            {light && (
              <Group transform={lightTransform} blendMode="screen">
                <Image image={light} fit="cover" {...ART_BOX} />
              </Group>
            )}
            {/* The laurel of the ninth level, in the middle depth: behind the object. */}
            {rank?.laurel && metal && (
              <Group transform={lightTransform}>
                {STEM_PATHS.map((stem, index) => (
                  <Path
                    key={index}
                    path={stem}
                    style="stroke"
                    strokeWidth={1.4}
                    color={metal.dark}
                  />
                ))}
                {LAUREL_LEAVES.map(leaf => (
                  <Group
                    key={leaf.key}
                    transform={[{ rotate: (leaf.rotate * Math.PI) / 180 }]}
                    origin={vec(leaf.cx, leaf.cy)}
                  >
                    <Oval
                      x={leaf.cx - 4.2}
                      y={leaf.cy - 1.9}
                      width={8.4}
                      height={3.8}
                      color={metal.mid}
                    />
                  </Group>
                ))}
              </Group>
            )}
            {object ? (
              <Group transform={frontTransform}>
                <Image image={object} fit="cover" {...ART_BOX} />
              </Group>
            ) : (
              family === 'persevere' && (
                <Group
                  transform={[
                    { translateX: CENTER.x - 18 },
                    { translateY: CENTER.y - 18 },
                    { scale: 1.5 },
                  ]}
                >
                  {LAMP.map((lamp, index) => (
                    <Path
                      key={index}
                      path={lamp}
                      style="stroke"
                      strokeWidth={1.8}
                      strokeCap="round"
                      strokeJoin="round"
                      color={rank ? '#FFF8EC' : faint}
                    />
                  ))}
                </Group>
              )
            )}
            {!rank && <Rect {...ART_BOX} color={theme.colors.canvas} opacity={0.6} />}
          </Group>
          {/* The foil of the metal in the margin, and its fine outline, as on the cards. */}
          {finish && (
            <Group clip={MARGIN_PATH} opacity={frameFoil}>
              <BadgeFrameShine
                metal={finish}
                width={VIEW.width}
                height={VIEW.height}
                motion={motion}
              />
            </Group>
          )}
          <Path path={RING_PATH} style="stroke" strokeWidth={1.6}>
            <LinearGradient
              start={vec(0, 0)}
              end={vec(VIEW.width, VIEW.height)}
              colors={metal ? [metal.light, metal.mid, metal.dark] : [faint, faint]}
            />
          </Path>
          {!rank && <Path path={OUTER_PATH} style="stroke" strokeWidth={1} color={faint} />}

          {/* The glare that follows the light, over the whole face. */}
          <Group clip={OUTER_PATH}>
            <Rect
              x={0}
              y={0}
              width={VIEW.width}
              height={VIEW.height}
              blendMode="overlay"
              opacity={glare}
            >
              <RadialGradient
                c={glareCenter}
                r={glareRadius}
                colors={['rgba(255,255,255,0.8)', 'rgba(255,255,255,0.6)', 'rgba(0,0,0,0.5)']}
                positions={[0.1, 0.2, 0.9]}
              />
            </Rect>
          </Group>

          {rank &&
            metal &&
            CHEVRON_PATHS.map((chevron, index) => (
              <Path
                key={index}
                path={chevron}
                style="stroke"
                strokeWidth={2.6}
                strokeCap="round"
                strokeJoin="round"
                color={
                  index < rank.pip ? metal.dark : (colorWithOpacity(metal.dark, 0.22) ?? metal.dark)
                }
              />
            ))}
        </Group>
      </Group>
    </Canvas>
  )
}

/**
 * The light on the back of a badge, as on the back of a card: the foil of its metal in the margin
 * and the glare over the whole face, both following the finger or the phone's tilt.
 */
export const HexBadgeBackShine = ({
  rank,
  width,
  motion,
}: {
  rank?: BadgeRank
  width: number
  motion: CardMotion
}) => {
  const unit = width / VIEW.width
  const height = VIEW.height * unit
  const glareCenter = useDerivedValue(() => ({
    x: (motion.pointerX.get() / 100) * VIEW.width,
    y: (motion.pointerY.get() / 100) * VIEW.height,
  }))
  const glareRadius = useDerivedValue(() =>
    farthestCorner(glareCenter.get().x, glareCenter.get().y, VIEW.width, VIEW.height)
  )
  const glare = useDerivedValue(() => motion.glare.get() * (rank ? 0.5 : 0.25))
  const frameFoil = useDerivedValue(() => motion.glare.get())
  const finish = rank?.metal
  // Drawn again once the screen has arrived: see useSkiaRedrawKey.
  const redrawKey = useSkiaRedrawKey()
  return (
    <Canvas
      key={redrawKey}
      style={{ position: 'absolute', left: 0, top: 0, width, height }}
      pointerEvents="none"
    >
      <Group transform={[{ scale: unit }]}>
        {finish && (
          <Group clip={MARGIN_PATH} opacity={frameFoil}>
            <BadgeFrameShine
              metal={finish}
              width={VIEW.width}
              height={VIEW.height}
              motion={motion}
            />
          </Group>
        )}
        <Group clip={OUTER_PATH}>
          <Rect
            x={0}
            y={0}
            width={VIEW.width}
            height={VIEW.height}
            blendMode="overlay"
            opacity={glare}
          >
            <RadialGradient
              c={glareCenter}
              r={glareRadius}
              colors={['rgba(255,255,255,0.8)', 'rgba(255,255,255,0.6)', 'rgba(0,0,0,0.5)']}
              positions={[0.1, 0.2, 0.9]}
            />
          </Rect>
        </Group>
      </Group>
    </Canvas>
  )
}

/**
 * The name of a level on the back, in Literata and in its metal, as the title on the back of a
 * card: the gleam slides over the letters with the finger. Too long a name is set smaller, never
 * on two lines. The canvas is silent, so the name is given to VoiceOver as a label.
 */
export const FoilRankName = ({
  text,
  metal,
  maxWidth,
  size,
  motion,
}: {
  text: string
  metal: BadgeMetal
  maxWidth: number
  size: number
  motion: CardMotion
}) => {
  const fonts = useCardFonts()
  // Drawn again once the screen has arrived: see useSkiaRedrawKey.
  const redrawKey = useSkiaRedrawKey()
  const colors = METAL_COLORS[metal]
  const positions = useDerivedValue(() => foilStops(motion.pointerX.get()))
  const paragraph = useMemo(() => {
    if (!fonts) return null
    const build = (fontSize: number) => {
      const builder = Skia.ParagraphBuilder.Make(
        { textAlign: TextAlign.Center, maxLines: 1 },
        fonts
      )
      builder.pushStyle({
        color: Skia.Color('#fff'),
        fontFamilies: [LITERATA],
        fontSize,
        fontStyle: { weight: 700 },
      })
      builder.addText(text)
      const built = builder.build()
      built.layout(maxWidth)
      return built
    }
    const first = build(size)
    const natural = first.getMaxIntrinsicWidth()
    return natural > maxWidth ? build(Math.floor((size * maxWidth) / natural)) : first
  }, [fonts, text, size, maxWidth])
  const height = paragraph ? paragraph.getHeight() : size * 1.3
  return (
    <Canvas
      key={redrawKey}
      style={{ width: maxWidth, height }}
      pointerEvents="none"
      accessible
      accessibilityRole="text"
      accessibilityLabel={text}
    >
      {paragraph && (
        <Group layer>
          <Paragraph paragraph={paragraph} x={0} y={0} width={maxWidth} />
          <Rect x={0} y={0} width={maxWidth} height={height} blendMode="srcIn">
            <LinearGradient
              start={vec(0, 0)}
              end={vec(maxWidth, height)}
              colors={[colors.dark, colors.mid, '#FFF7DC', colors.mid, colors.dark]}
              positions={positions}
            />
          </Rect>
        </Group>
      )}
    </Canvas>
  )
}
