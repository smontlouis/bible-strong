import useLogin from '~helpers/useLogin'
import { ARRANGEMENTS, type Arrangement } from './arrangements'

/** The arrangements offered to this reader: a sermon opens a study, which needs an account. */
export const useArrangements = () => {
  const { isLogged } = useLogin()
  return (Object.keys(ARRANGEMENTS) as Arrangement[]).filter(
    arrangement => arrangement !== 'sermon' || isLogged
  )
}
