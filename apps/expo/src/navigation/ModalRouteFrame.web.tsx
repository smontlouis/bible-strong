import { finishPageTransition } from './pageTransition'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTheme } from '~themes/ThemeProvider'
import { useAtomValue, useSetAtom } from 'jotai'
import {
  useNavigationContainerRef,
  useRouter,
  useGlobalSearchParams,
  useIsFocused,
} from 'expo-router'
import { useTranslation } from 'react-i18next'
import Box, { TouchableBox } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { twMerge } from '~common/ui/classNames'
import { floatingShadow } from '~common/ui/surfaces'
import { useWorkspaceRoutePanel, workspacePanelClosingAtom } from './useWorkspaceRoutePanel'
import { WithoutWorkspaceHeaderInset } from '~features/app-switcher/workspaceHeaderInset'
import { PassingPaneContext } from '~features/app-switcher/passingPane'
import { useWorkspaceTiles } from '~features/app-switcher/workspaceTiles'
import { incomingLinkPendingAtom } from '~features/app-switcher/IncomingLinkGate'

const ModalRouteFrame = ({ children }: { children: ReactNode }) => {
  const { enabled, open, panelWidth, reservedWidth, closeTarget, showsStudy } =
    useWorkspaceRoutePanel()
  const isTile = useWorkspaceTiles()
  const isFocused = useIsFocused()
  const routeParams = useGlobalSearchParams()
  useLayoutEffect(() => {
    finishPageTransition()
  }, [routeParams])
  const theme = useTheme()
  const router = useRouter()
  const navigation = useNavigationContainerRef()
  const { t } = useTranslation()
  const setClosing = useSetAtom(workspacePanelClosingAtom)
  // The route of an Incoming link becomes a Tab: its panel never shows (ADR-0108).
  const incomingLinkPending = useAtomValue(incomingLinkPendingAtom)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(
    () => () => {
      clearTimeout(closeTimer.current)
      setClosing(false)
    },
    [setClosing]
  )
  const close = () => {
    if (closeTimer.current) return
    const back = () => {
      if (closeTarget && closeTarget.count > 0) {
        navigation.dispatch({
          type: 'POP',
          payload: { count: closeTarget.count },
          target: closeTarget.key,
        })
      } else {
        router.replace('/')
      }
      setClosing(false)
      closeTimer.current = undefined
    }
    if (!enabled || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      back()
      return
    }
    setClosing(true)
    closeTimer.current = setTimeout(back, 240)
  }

  if (incomingLinkPending) return null

  return (
    <Box testID="workspace-route-frame" className="flex-1 items-end" pointerEvents="box-none">
      {enabled &&
        open &&
        isFocused &&
        typeof document !== 'undefined' &&
        createPortal(
          <TouchableBox
            testID="workspace-panel-close"
            className="w-[32px] h-[36px] rounded-l-[8px] items-center justify-center"
            style={{
              // Clear of the header beside it, whether Tabs take turns there or not.
              top: isTile ? 112 : 62,
              right: reservedWidth,
              zIndex: 100,
              backgroundColor: theme.colors.reverse,
              // The close handle floats over the reader: the one shared shadow.
              ...floatingShadow,
            }}
            accessibilityRole="button"
            accessibilityLabel={t('Fermer')}
            onPress={close}
          >
            <FeatherIcon name="chevron-right" size={18} />
          </TouchableBox>,
          document.body
        )}
      <Box
        testID="workspace-route-panel"
        className={twMerge(
          'flex-1 bg-reverse border-l border-border overflow-hidden',
          isTile && 'rounded-[12px] border'
        )}
        style={{
          width: enabled ? reservedWidth : '100%',
          ...(!isTile && { borderLeftWidth: enabled ? 1 : 0 }),
        }}
      >
        <Box className="flex-1 self-end" style={{ width: enabled ? panelWidth : '100%' }}>
          <Box className="flex-1 min-h-0">
            <PassingPaneContext.Provider value={!!showsStudy}>
              <WithoutWorkspaceHeaderInset>{children}</WithoutWorkspaceHeaderInset>
            </PassingPaneContext.Provider>
          </Box>
        </Box>
      </Box>
    </Box>
  )
}

export default ModalRouteFrame
