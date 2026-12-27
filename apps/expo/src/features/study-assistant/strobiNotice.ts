import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'
import type { PremiumStatus } from '~features/premium/premiumStatus'
import type { StudyDocumentView } from './studyDocumentView'

/**
 * What the reader is told the first time they open a text of Strobi without Premium: that it is
 * offered to them (`chapter`, `verse`), or that Premium has the missing one written (`missing`).
 */
export type StrobiNoticeKind = 'chapter' | 'verse' | 'missing'

/** Told once on this device, whichever door the reader opened first. */
export const strobiNoticeSeenAtom = atomWithAsyncStorage<boolean>('strobiNoticeSeen', false)

/**
 * Whether a text opened now is announced: never to Premium, nor to a reader whose status is not
 * known yet, who may be Premium; and only where Premium is sold (ADR-0110).
 */
export const announcesStrobiNotice = ({
  seen,
  premium,
  premiumVisible,
}: {
  seen: boolean
  premium: PremiumStatus['kind']
  premiumVisible: boolean
}) => !seen && premiumVisible && premium === 'none'

/** The notice that comes before what the sheet would show, or null when it has none to give. */
export function strobiNoticeKind(
  document: 'chapter' | 'verse',
  view: StudyDocumentView
): StrobiNoticeKind | null {
  if (view.kind === 'document') return document
  // Every chapter has its introduction: only an explanation is ever left to write.
  if (view.kind === 'not-yet' && view.paywall && document === 'verse') return 'missing'
  return null
}
