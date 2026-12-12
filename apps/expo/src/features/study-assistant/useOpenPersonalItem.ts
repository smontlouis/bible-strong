import { useTranslation } from 'react-i18next'
import { useStore } from 'react-redux'
import { getNoteRoute } from '~features/notes/routeParams'
import { userItemAction } from '~features/userItems/openUserItem'
import { toast } from '~helpers/toast'
import type { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import type { RootState } from '~redux/modules/reducer'

type Navigate = (route: Parameters<ReturnType<typeof usePushRouteOnce>>[0]) => void

/** Opens the note, study, link or passage of the reader's own that an answer cites. */
export function useOpenPersonalItem(navigate: Navigate) {
  const { t } = useTranslation()
  const store = useStore<RootState>()
  return (key: string) => {
    const action = userItemAction(key, store.getState().user.bible)
    switch (action.type) {
      case 'route':
        navigate({ pathname: action.pathname, params: action.params })
        break
      case 'note':
        navigate(getNoteRoute({ noteId: action.noteId }))
        break
      case 'toast':
        toast.error(t(action.messageKey))
        break
      case 'none':
        break
    }
  }
}
