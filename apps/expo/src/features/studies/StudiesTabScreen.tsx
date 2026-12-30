import React, { useCallback, useState } from 'react'

import { produce } from 'immer'
import { useAtom, useAtomValue } from 'jotai/react'
import { useIsFocused } from 'expo-router'
import { PrimitiveAtom } from 'jotai/vanilla'
import useLogin from '~helpers/useLogin'
import { useTabContext } from '~features/app-switcher/context/TabContext'
import SignInView from '~features/sign-in/SignInView'
import { activeTabIdAtom, StudyTab } from '../../state/tabs'
import AllStudiesTabScreen from './AllStudiesTabScreen'
import EditStudyScreen from './EditStudyScreen'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'

interface StudiesTabScreenProps {
  studyAtom: PrimitiveAtom<StudyTab>
  isFormSheet?: boolean
  isNewTabSelection?: boolean
  newTabId?: string
}

const StudiesTabScreen = ({
  studyAtom,
  isFormSheet = false,
  isNewTabSelection = false,
  newTabId,
}: StudiesTabScreenProps) => {
  const pushRouteOnce = usePushRouteOnce()
  const [studyTab, setStudyTab] = useAtom(studyAtom)
  const { isLogged } = useLogin()
  // Studies are kept by an account: a visitor signs in here, and the page plays its success
  // before the studies take its place.
  const [entered, setEntered] = useState(isLogged)
  const isFocused = useIsFocused()
  const { isInTab } = useTabContext()
  const activeTabId = useAtomValue(activeTabIdAtom)

  const {
    data: { studyId },
    hasBackButton,
  } = studyTab

  const onStudySelect = (id: string) => {
    pushRouteOnce({ pathname: '/edit-study', params: { studyId: id } })
  }

  const onGoBack = useCallback(() => {
    setStudyTab(
      produce(draft => {
        draft.data.studyId = undefined
        draft.title = 'Études'
      })
    )
  }, [setStudyTab])

  if (!isLogged || !entered) {
    return (
      <SignInView
        origin="studies"
        hasBackButton={hasBackButton || isFormSheet}
        takesHardwareBack={isFocused && (!isInTab || activeTabId === studyTab.id)}
        onDone={() => setEntered(true)}
      />
    )
  }

  if (!studyId) {
    return (
      <AllStudiesTabScreen
        hasBackButton={hasBackButton}
        isFormSheet={isFormSheet}
        isNewTabSelection={isNewTabSelection}
        newTabId={newTabId}
        onStudySelect={onStudySelect}
      />
    )
  }

  return (
    <EditStudyScreen
      studyAtom={studyAtom}
      studyId={studyId}
      hasBackButton={isFormSheet}
      openedFromTab={!isFormSheet}
      isFormSheet={isFormSheet}
      onGoBack={isFormSheet ? undefined : onGoBack}
    />
  )
}

export default StudiesTabScreen
