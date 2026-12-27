import { useState, useRef, useEffect, useImperativeHandle, type Ref } from 'react'
import { ScrollView, StyleSheet, type ScrollViewProps } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useTheme } from '~themes/ThemeProvider'
import { FeatherIcon } from '~common/ui/Icon'
import { floatingShadow, radii } from '~common/ui/surfaces'
import { useHorizontalWheel } from './horizontalScroll/useHorizontalWheel.web'

export default function HorizontalControlScrollView({
  ref,
  style,
  ...props
}: ScrollViewProps & { ref?: Ref<ScrollView> }) {
  const [element, setElement] = useState<HTMLElement | null>(null)
  const wheel = useHorizontalWheel(element)
  const theme = useTheme()
  const { t } = useTranslation()
  // `overflow: visible` lets shadows out on phones; in a browser it stops the row from scrolling.
  const { overflow: _overflow, ...scrolling } = StyleSheet.flatten(style) ?? {}
  const scrollRef = useRef<ScrollView>(null)
  useImperativeHandle(ref, () => scrollRef.current!, [])
  useEffect(() => {
    // On web the scrollable node is the DOM element, which the native typings cannot express.
    setElement((scrollRef.current?.getScrollableNode() as HTMLElement | null | undefined) ?? null)
  }, [])
  return (
    <div style={{ position: 'relative', minWidth: 0 }}>
      <ScrollView {...props} style={scrolling} ref={scrollRef} horizontal />
      {([-1, 1] as const).map(
        direction =>
          (direction === -1 ? wheel.left : wheel.right) && (
            <button
              key={direction}
              type="button"
              aria-label={t(direction === -1 ? 'horizontalScroll.left' : 'horizontalScroll.right')}
              onClick={() => wheel.scroll(direction)}
              style={{
                position: 'absolute',
                top: '50%',
                transform: 'translateY(-50%)',
                ...(direction === -1 ? { left: 0 } : { right: 0 }),
                width: 24,
                height: 28,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
                border: 0,
                borderRadius: radii.tile,
                background: theme.colors.surfaceRaised,
                color: theme.colors.primary,
                cursor: 'pointer',
                ...floatingShadow,
              }}
            >
              <FeatherIcon
                name={direction === -1 ? 'chevron-left' : 'chevron-right'}
                size={16}
                color="primary"
              />
            </button>
          )
      )}
    </div>
  )
}
