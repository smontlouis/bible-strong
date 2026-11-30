import { useEffect } from 'react'
import { useSelector } from 'react-redux'
import { useAssistantAccessible } from '~features/study-assistant/assistantConfig'
import { createChapterIntroductionsDownloadItem } from '~helpers/downloadItemFactory'
import { downloadManager } from '~helpers/downloadManager'
import { selectUserLoginInfo } from '~redux/selectors/user'
import { needsChapterIntroductionsCopy } from './chapterIntroductionsOfflineCopy'
import { useOfflineResourceRegistry } from './useOfflineResourceRegistry'

/**
 * Keeps Strobi's chapter introductions on the device for whoever sees the assistant. The queue
 * waits for a network, and a failure retries at launch.
 */
// Mounted on iOS, Android and the desktop: wherever Offline copies are installed (ADR-0122).
export const useChapterIntroductionsOfflineCopy = () => {
  const { id: accountId } = useSelector(selectUserLoginInfo)
  const assistantShown = useAssistantAccessible(accountId)
  const needed = needsChapterIntroductionsCopy(useOfflineResourceRegistry(), assistantShown)

  useEffect(() => {
    if (needed) downloadManager.enqueue([createChapterIntroductionsDownloadItem()])
  }, [needed])
}
