import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'

/**
 * Prototype, development builds only: the layouts of the home header to compare on a device,
 * switched from the « Dev » section of « Plus ». One is kept, the others and this switch go.
 */
export const HOME_HEADER_VARIANTS = ['title', 'block', 'compact', 'inline'] as const
export type HomeHeaderVariant = (typeof HOME_HEADER_VARIANTS)[number]

export const HOME_HEADER_VARIANT_LABELS: Record<HomeHeaderVariant, string> = {
  title: 'A · Titre iOS (boutons seuls en haut)',
  block: 'B · Bloc centré (boutons centrés sur date + salutation)',
  compact: 'C · Boutons compacts (36 pt, date centrée avec eux)',
  inline: 'D · Salutation sur la ligne des boutons',
}

export const homeHeaderVariantAtom = atomWithAsyncStorage<HomeHeaderVariant>(
  'homeHeaderVariant',
  'block'
)

export const nextHomeHeaderVariant = (variant: HomeHeaderVariant) =>
  HOME_HEADER_VARIANTS[(HOME_HEADER_VARIANTS.indexOf(variant) + 1) % HOME_HEADER_VARIANTS.length]
