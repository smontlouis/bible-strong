import useLogin from '~helpers/useLogin'
import { ARRANGEMENTS } from './arrangements'

/** The arrangements offered to this reader: a sermon opens a study, which needs an account. */
export const useArrangements = () => {
  const { isLogged } = useLogin()
  return ARRANGEMENTS.filter(arrangement => arrangement !== 'sermon' || isLogged)
}
