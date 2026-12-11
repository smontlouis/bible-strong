import { useAtom } from 'jotai/react'
import { useEffect } from 'react'
import { useStore } from 'react-redux'
import type { RootState } from '~redux/modules/reducer'
import { newsBaseline } from './newsLogic'
import { newsBaselineAtom } from './newsStore'
import { syncNews } from './newsSync'
import NewsMessageSheet from './NewsMessageSheet'

/** Sets this device's start for news once, downloads what was published since, holds the sheet. */
export default function NewsRuntime() {
  const store = useStore<RootState>()
  const [baseline, setBaseline] = useAtom(newsBaselineAtom)

  useEffect(() => {
    if (baseline == null)
      setBaseline(
        newsBaseline({
          now: Date.now(),
          legacySeen: Object.keys(store.getState().user.bible.changelog ?? {}),
        })
      )
    syncNews().catch(error => console.log('[news] sync failed', error))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <NewsMessageSheet />
}
