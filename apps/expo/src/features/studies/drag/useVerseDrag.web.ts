import { useEffect, type RefObject } from 'react'
import type { VerseIds } from '~common/types'
import { getSelectedVersesStudyPayload } from '~features/bible/selectedVersesActions'
import { useResourceAccess } from '~features/resources/resourceAccess'
import { loadBibleVerseTexts } from '~features/resources/resourceQueries'
import getVersesContent from '~helpers/getVersesContent'
import verseToReference from '~helpers/verseToReference'
import type { VersionCode } from '~state/tabs'
import { createVerseOperations } from '../hooks/verseOperations'
import { useSelectionDrag } from './useSelectionDrag.web'

/** Verses already selected are dragged to a Study on screen. */
export const useVerseDrag = ({
  tabId,
  selectedVerses,
  version,
  isEnabled,
  barRef,
}: {
  tabId: string | null | undefined
  selectedVerses: VerseIds
  version: VersionCode
  isEnabled: boolean
  barRef: RefObject<HTMLElement | null>
}) => {
  const resources = useResourceAccess()
  const verseKeys = Object.keys(selectedVerses)
  const page = tabId ? `[data-tab-surface="${CSS.escape(tabId)}"] ` : ''
  const selector = verseKeys
    .map(key => `${page}[data-verse-text][data-version="${version}"][data-verse-key="${key}"]`)
    .join()
  const canDrag = isEnabled && verseKeys.length > 0

  useSelectionDrag({
    isEnabled: canDrag,
    barRef,
    isOnText: event => event.target instanceof Element && !!event.target.closest(selector),
    getDrag: () => ({
      title: verseToReference(selectedVerses),
      text: document.querySelector(selector)?.textContent?.trim(),
      load: async () => {
        const { title, content } = await getVersesContent({
          verses: selectedVerses,
          version,
          loadVerseTexts: (versionId, keys) => loadBibleVerseTexts(resources, versionId, keys),
        })
        return createVerseOperations(
          { title, content, version, verses: getSelectedVersesStudyPayload(selectedVerses) },
          'block'
        )
      },
    }),
  })

  useEffect(() => {
    if (!canDrag) return
    const style = document.createElement('style')
    style.textContent = `${selector} { cursor: grab }`
    document.head.append(style)
    return () => style.remove()
  }, [canDrag, selector])
}
