import { useEffect } from 'react'
import { createBookIntroductionsDownloadItem } from '~helpers/downloadItemFactory'
import { downloadManager } from '~helpers/downloadManager'
import { needsBookIntroductionsCopy } from './bookIntroductionsOfflineCopy'
import { useOfflineResourceRegistry } from './useOfflineResourceRegistry'

/** Keeps the introductions on the device. The queue waits for a network, and a failure retries at launch. */
export const useBookIntroductionsOfflineCopy = () => {
  const needed = needsBookIntroductionsCopy(useOfflineResourceRegistry())

  useEffect(() => {
    if (needed) downloadManager.enqueue([createBookIntroductionsDownloadItem()])
  }, [needed])
}
