import { useFocusEffect, useRouter } from 'expo-router'
import { useAtomValue } from 'jotai/react'
import { Platform } from 'react-native'
import { activeTabIdAtom } from '~state/tabs'
import { useResponsiveWorkspace } from '../utils/useResponsiveWorkspace'
import { WideTabScreen } from '../WorkspaceReader'
import CompactAppSwitcherScreen from './CompactAppSwitcherScreen'

export const TAB_PREVIEW_SCALE = 0.6

export default function AppSwitcherScreen() {
  const isWide = useResponsiveWorkspace()
  const activeTabId = useAtomValue(activeTabIdAtom)
  const router = useRouter()
  useFocusEffect(() => {
    if (isWide && !activeTabId) router.replace('/home')
  })
  if (!isWide) return <CompactAppSwitcherScreen />
  // The web shows its wide reader beside the stack (WorkspaceLayout).
  return Platform.OS === 'web' ? null : <WideTabScreen />
}
