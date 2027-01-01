import { useEffect, useEffectEvent, type RefObject } from 'react'
import { INSERT_ACTION } from './insertAction'
import { startStudyDrag } from './studyDrag.web'

/** What is selected in a Bible is dragged to a Study on screen, by its text or by the bar's button. */
export const useSelectionDrag = ({
  isEnabled,
  barRef,
  isOnText,
  getDrag,
}: {
  isEnabled: boolean
  barRef: RefObject<HTMLElement | null>
  isOnText: (event: PointerEvent) => boolean
  getDrag: () => Parameters<typeof startStudyDrag>[1]
}) => {
  const start = useEffectEvent((event: PointerEvent) => {
    if (event.button !== 0 || event.pointerType === 'touch') return
    if (!(event.target instanceof Element)) return
    const button =
      barRef.current?.contains(event.target) &&
      event.target.closest(`[data-action="${INSERT_ACTION}"]`)
    return button || isOnText(event) ? startStudyDrag(event, getDrag()) : undefined
  })

  useEffect(() => {
    if (!isEnabled) return
    let release: (() => void) | undefined
    const onPointerDown = (event: PointerEvent) => {
      release = start(event)
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      release?.()
    }
  }, [isEnabled])
}
