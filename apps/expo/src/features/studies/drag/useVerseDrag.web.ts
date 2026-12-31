import { useEffect, useEffectEvent } from 'react'
import type { VerseIds } from '~common/types'
import { getSelectedVersesStudyPayload } from '~features/bible/selectedVersesActions'
import { useResourceAccess } from '~features/resources/resourceAccess'
import { loadBibleVerseTexts } from '~features/resources/resourceQueries'
import getVersesContent from '~helpers/getVersesContent'
import verseToReference from '~helpers/verseToReference'
import type { VersionCode } from '~state/tabs'
import { createVerseOperations } from '../hooks/verseOperations'
import { INSERT_ACTION } from './insertAction'
import { startStudyDrag } from './studyDrag.web'

/** Verses already selected are dragged to a Study on screen, by their text or by the bar's button. */
export const useVerseDrag = ({
  tabId,
  selectedVerses,
  version,
  isEnabled,
}: {
  tabId: string | null | undefined
  selectedVerses: VerseIds
  version: VersionCode
  isEnabled: boolean
}) => {
  const resources = useResourceAccess()
  const verseKeys = Object.keys(selectedVerses)
  const page = tabId ? `[data-tab-surface="${CSS.escape(tabId)}"] ` : ''
  const selector = verseKeys
    .map(key => `${page}[data-verse-text][data-version="${version}"][data-verse-key="${key}"]`)
    .join()

  const start = useEffectEvent((event: PointerEvent, bar: HTMLElement | null) => {
    if (event.button !== 0 || event.pointerType === 'touch') return
    if (!(event.target instanceof Element)) return
    const verse = event.target.closest(selector)
    const button = bar?.contains(event.target) && event.target.closest(`[data-action]`)
    if (!verse && !(button instanceof HTMLElement && button.dataset.action === INSERT_ACTION))
      return
    const text = document.querySelector(selector)?.textContent?.trim()
    return startStudyDrag(event, {
      title: verseToReference(selectedVerses),
      text,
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
    })
  })

  const canDrag = isEnabled && verseKeys.length > 0
  useEffect(() => {
    if (!canDrag) return
    let release: (() => void) | undefined
    const onPointerDown = (event: PointerEvent) => {
      release = start(event, document.querySelector<HTMLElement>('[data-testid="selection-bar"]'))
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    const style = document.createElement('style')
    style.textContent = `${selector} { cursor: grab }`
    document.head.append(style)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      style.remove()
      release?.()
    }
  }, [canDrag, selector])
}
