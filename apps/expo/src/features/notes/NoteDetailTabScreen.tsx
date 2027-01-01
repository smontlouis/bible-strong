import { useConfirmDialog } from '~common/ConfirmDialog/useConfirmDialog'
import { pageContentStyle } from '~common/ui/PageContent'
import * as Sentry from '@sentry/react-native'
import { useTheme } from '~themes/ThemeProvider'
import { MenuView, type MenuAction } from '~common/ui/MenuView'
import { useNavigation } from 'expo-router'
import { produce } from 'immer'
import { PrimitiveAtom, useAtom, useSetAtom, useStore } from 'jotai'
import React, {
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Platform, ScrollView, Share, StyleSheet } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDispatch, useSelector, useStore as useReduxStore } from 'react-redux'
import EntityChipList from '~common/EntityChipList'
import Header from '~common/Header'
import { VerseIds } from '~common/types'
import Box, { usePageBottomInset } from '~common/ui/Box'
import Button from '~common/ui/Button'
import Fab from '~common/ui/Fab'
import FormSheetScreen from '~common/ui/FormSheetScreen'
import { FeatherIcon } from '~common/ui/Icon'
import { HStack } from '~common/ui/Stack'
import Text from '~common/ui/Text'
import VerseAccordion from '~common/VerseAccordion'
import { useBottomBarHeightInTab } from '~features/app-switcher/context/TabContext'
import NoteEditorDOMComponent from '~features/bible/NoteEditorDOM/NoteEditorDOMComponent'
import { useInsertInStudy } from '~features/studies/drag/useInsertInStudy'
import {
  INSERT_IN_STUDY,
  insertInStudyMenuAction,
} from '~features/studies/drag/insertInStudyMenuAction'
import StudyQuotable from '~features/studies/drag/StudyQuotable'
import { createItemOperations } from '~features/studies/studyQuotes'
import { createNoteStudyPayload } from './noteStudyPayload'
import PrintOnly from '~features/print/PrintOnly'
import { createNoteEndpoint } from '~features/studyRelations/endpoints'
import { useOpenEntityRelations } from '~features/studyRelations/useOpenEntityRelations'
import { useRelationCount } from '~features/studyRelations/useRelationCount'
import { getBibleViewParamsForVerseKeys } from '~features/studyRelations/openableStudyObjects'
import { toast } from '~helpers/toast'
import useCurrentThemeSelector from '~helpers/useCurrentThemeSelector'
import verseToReference from '~helpers/verseToReference'
import { getNoteTitle } from '~helpers/getNoteTitle'
import { useCanGoBackInStack } from '~navigation/useCanGoBackInStack'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { RootState } from '~redux/modules/reducer'
import type { RelationEndpoint } from '~redux/modules/user'
import { addNote, deleteNote } from '~redux/modules/user'
import { updateWordAnnotation } from '~redux/modules/user/wordAnnotations'
import {
  makeNoteByKeySelector,
  makeVerseGroupsForNoteSelector,
  makeVerseKeysForNoteSelector,
  makeWordAnnotationByIdSelector,
} from '~redux/selectors/bible'
import { isFullScreenBibleAtom, unifiedTagsModalAtom } from '~state/app'
import { hasReaderColumnsAtom, keepTabAtom, NotesTab, tabsAtom, useIsCurrentTab } from '~state/tabs'
import { PassingPaneContext } from '~features/app-switcher/passingPane'
import { createRouteTab, findSameTab } from '~features/app-switcher/routeTab'
import { useHeaderSurface } from '~features/app-switcher/headerSurface'
import { useCornerLift } from '~features/app-switcher/useCornerLift'
import { useRecordHistory } from '~features/history/useRecordHistory'
const IPAD_FORM_SHEET_KEYBOARD_OFFSET = -54

const NOTE_EDITOR_MIN_HEIGHT = 240

const verseKeysToVerseIds = (verseKeys: string[]): VerseIds =>
  verseKeys.reduce((acc, key) => {
    acc[key] = true
    return acc
  }, {} as VerseIds)

interface NoteDetailTabScreenProps {
  notesAtom: PrimitiveAtom<NotesTab>
  noteId?: string
  initialVerseKeys?: string[]
  initialVersion?: string
  onBackPress?: () => void
  isFormSheet?: boolean
}

const NoteDetailTabScreen = ({
  notesAtom,
  noteId,
  initialVerseKeys = [],
  initialVersion,
  onBackPress,
  isFormSheet = false,
}: NoteDetailTabScreenProps) => {
  const navigation = useNavigation()
  const store = useStore()
  const reduxStore = useReduxStore<RootState>()
  const pushRouteOnce = usePushRouteOnce()
  const insets = useSafeAreaInsets()
  const { t } = useTranslation()
  const confirmDeletion = useConfirmDialog()
  const dispatch = useDispatch()
  const theme = useTheme()
  const [, setNotesTab] = useAtom(notesAtom)
  const setUnifiedTagsModal = useSetAtom(unifiedTagsModalAtom)
  const setIsFullScreenBible = useSetAtom(isFullScreenBibleAtom)
  const openEntityRelations = useOpenEntityRelations()
  const canGoBackInStack = useCanGoBackInStack()
  const hasBackButton = isFormSheet ? canGoBackInStack : Boolean(onBackPress)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [isEditing, setIsEditing] = useState(false)
  const [editorResetKey, setEditorResetKey] = useState(0)
  const [webViewHeight, setWebViewHeight] = useState(NOTE_EDITOR_MIN_HEIGHT)
  const scrollViewRef = useRef<ScrollView>(null)
  const scrollOffsetRef = useRef(0)
  const scrollViewportHeightRef = useRef(0)
  const editorLayoutYRef = useRef(0)
  const cursorBottomRef = useRef(0)
  const { bottomBarHeight } = useBottomBarHeightInTab()
  const cornerLift = useCornerLift()
  const bottomInset = usePageBottomInset()
  const { colorScheme } = useCurrentThemeSelector()
  const fontSizeScale = useSelector((state: RootState) => state.user.bible.settings.fontSizeScale)
  const isCreating = !noteId
  const isIPadFormSheet = isFormSheet && Platform.OS === 'ios' && Platform.isPad

  const handleSizeChange = (_width: number, height: number) => {
    setWebViewHeight(Math.max(NOTE_EDITOR_MIN_HEIGHT, Math.ceil(height)))
  }

  const keepEditorCursorVisible = (measuredViewportHeight?: number) => {
    const viewportHeight =
      measuredViewportHeight === undefined
        ? scrollViewportHeightRef.current
        : measuredViewportHeight
    if (!isEditing || !viewportHeight || !cursorBottomRef.current) return

    const cursorY = editorLayoutYRef.current + cursorBottomRef.current
    const visibleTop = scrollOffsetRef.current
    const visibleBottom = visibleTop + viewportHeight
    const margin = 20

    if (cursorY > visibleBottom - margin) {
      const nextOffset = cursorY - viewportHeight + margin
      scrollViewRef.current?.scrollTo({ y: nextOffset, animated: true })
      return
    }

    if (cursorY < visibleTop + margin) {
      scrollViewRef.current?.scrollTo({ y: Math.max(0, cursorY - margin), animated: true })
    }
  }

  // Force full screen bible mode off when this tab becomes active
  const getIsCurrentTab = useIsCurrentTab()
  const isCurrentTab = getIsCurrentTab(notesAtom)

  useEffect(() => {
    if (isCurrentTab) {
      setIsFullScreenBible(false)
    }
  }, [isCurrentTab, setIsFullScreenBible])

  const selectNoteByKey = makeNoteByKeySelector()
  const currentNote = useSelector((state: RootState) => selectNoteByKey(state, noteId || ''))

  // Get annotation data if this is an annotation note
  const isAnnotationNote = Boolean(noteId?.startsWith('annotation:'))
  const annotationId = isAnnotationNote && noteId ? noteId.replace('annotation:', '') : ''
  const selectAnnotationById = makeWordAnnotationByIdSelector()
  const annotation = useSelector((state: RootState) => selectAnnotationById(state, annotationId))
  const isMissingAnnotation = isAnnotationNote && !annotation
  const isCreatingAnnotationNote = Boolean(isAnnotationNote && annotation && !currentNote)
  const selectVerseKeysForNote = makeVerseKeysForNoteSelector()
  const relatedVerseKeys = useSelector((state: RootState) => selectVerseKeysForNote(state, noteId))
  const selectVerseGroupsForNote = makeVerseGroupsForNoteSelector()
  const relatedVerseGroups = useSelector((state: RootState) =>
    selectVerseGroupsForNote(state, noteId)
  )
  const hasInitialVerseKeys = initialVerseKeys.length > 0

  // Parse noteId to get verse references for display
  const noteVerses = useMemo(() => {
    // For annotation notes, use the annotation's first range verseKey
    if (isAnnotationNote && !annotation) {
      return {} as VerseIds
    }
    if (isAnnotationNote && annotation) {
      const verseKey = annotation.ranges[0]?.verseKey
      return verseKey ? { [verseKey]: true as const } : ({} as VerseIds)
    }
    const verseKeys = hasInitialVerseKeys ? initialVerseKeys : relatedVerseKeys
    return verseKeys.reduce((acc, key) => {
      acc[key] = true as const
      return acc
    }, {} as VerseIds)
  }, [isAnnotationNote, annotation, hasInitialVerseKeys, initialVerseKeys, relatedVerseKeys])
  const hasNoteVerses = Object.keys(noteVerses).length > 0

  const reference = useMemo(() => {
    if (isMissingAnnotation) {
      return t('Annotation introuvable')
    }

    const baseRef = verseToReference(noteVerses)
    if (isAnnotationNote && annotation) {
      return `${baseRef} (${t('annotation')} - ${annotation.version})`
    }
    return baseRef
  }, [noteVerses, isAnnotationNote, annotation, isMissingAnnotation, t])

  const noteEndpoint: Extract<RelationEndpoint, { type: 'note' }> | null = noteId
    ? createNoteEndpoint(noteId, getNoteTitle(currentNote, reference))
    : null
  const relationCount = useRelationCount(noteEndpoint)
  const insertInStudy = useInsertInStudy()
  useRecordHistory(
    noteId && currentNote
      ? {
          type: 'note',
          noteId,
          title: getNoteTitle(currentNote, reference),
          reference: hasNoteVerses ? reference : undefined,
        }
      : null
  )

  // Go back to notes list
  const goBack = useCallback(() => {
    if (onBackPress) {
      onBackPress()
      return
    }

    setNotesTab(
      produce(draft => {
        draft.title = t('Notes')
        draft.data.noteId = undefined
      })
    )
  }, [onBackPress, setNotesTab, t])

  // Initialize form when note loads: the note is read, its edits do not reset the form.
  const readCurrentNote = useEffectEvent(() => currentNote)
  useEffect(() => {
    const note = readCurrentNote()
    if (note) {
      setTitle(note.title || '')
      setDescription(note.description || '')
      setIsEditing(false)
      setEditorResetKey(key => key + 1)
    } else if (isCreating || isCreatingAnnotationNote) {
      setTitle('')
      setDescription('')
      setIsEditing(true)
      setEditorResetKey(key => key + 1)
    }
  }, [noteId, isCreating, isCreatingAnnotationNote])

  // Update tab title when note title changes
  useEffect(() => {
    const currentTitle = getNoteTitle(currentNote, '')
    if (currentTitle) {
      setNotesTab(
        produce(draft => {
          draft.title = currentTitle
        })
      )
    }
  }, [currentNote, setNotesTab])

  const onSaveNote = () => {
    const noteKey = isAnnotationNote && noteId ? noteId : currentNote?.id
    const shouldAttachVerses = isCreating || isCreatingAnnotationNote || hasInitialVerseKeys
    const targetVerses =
      isAnnotationNote && noteKey
        ? ({ [noteKey]: true } as VerseIds)
        : shouldAttachVerses
          ? noteVerses
          : ({} as VerseIds)
    const action = addNote(
      {
        ...currentNote,
        ...(noteKey ? { id: noteKey } : {}),
        title,
        description,
        date: Date.now(),
        ...((currentNote?.version || initialVersion || annotation?.version) && {
          version: currentNote?.version || initialVersion || annotation?.version,
        }),
      },
      targetVerses
    )
    if (action) {
      dispatch(action)
      const savedNoteId = Object.keys(action.payload)[0]
      if (savedNoteId) {
        if (isAnnotationNote && annotationId) {
          dispatch(updateWordAnnotation(annotationId, { noteId: savedNoteId }))
        }
        // Its own route: another one may stand over it (see below).
        if (isCreating) navigation.setParams({ noteId: savedNoteId } as never)
        setIsEditing(false)
        return savedNoteId
      }
    }
    setIsEditing(false)
  }

  // In the side panel beside the Tabs, a word or a link pressed takes the place of the note. Being
  // written, it is saved, and stays on screen as a Tab.
  const isPassing = useContext(PassingPaneContext)
  const keepDraft = useEffectEvent(() => {
    if (!isPassing || !store.get(hasReaderColumnsAtom)) return
    const isUnsaved =
      title !== (currentNote?.title ?? '') || description !== (currentNote?.description ?? '')
    if (!isEditing || !isUnsaved) return
    const savedNoteId = onSaveNote()
    const tab =
      savedNoteId && createRouteTab({ pathname: '/note', params: { noteId: savedNoteId } })
    if (tab && !findSameTab(store.get(tabsAtom), tab)) store.set(keepTabAtom, tab, true)
  })
  useEffect(() => {
    // Closed, by the reader or « Annuler », it has nothing over it: only a route pushed counts.
    let isLeaving = false
    const stopWatching = [
      navigation.addListener('beforeRemove' as 'state', () => {
        isLeaving = true
      }),
      navigation.addListener('blur', () => {
        if (!isLeaving) keepDraft()
      }),
    ]
    return () => stopWatching.forEach(stop => stop())
  }, [navigation])

  // In a Tab, going back to the list or closing it does not lose what is being written.
  const isInTab = useHeaderSurface()?.kind === 'tab'
  const saveDraft = useEffectEvent(() => {
    const isUnsaved =
      title !== (currentNote?.title ?? '') || description !== (currentNote?.description ?? '')
    // Deleted meanwhile, a note is not written again.
    const isKept = !!currentNote && !!reduxStore.getState().user.bible.notes[currentNote.id!]
    if (isInTab && isEditing && isUnsaved && isKept && description) onSaveNote()
  })
  useEffect(() => () => saveDraft(), [])

  const deleteNoteFunc = () => {
    if (!noteId) return

    void confirmDeletion({
      title: t('Attention'),
      message: t('Voulez-vous vraiment supprimer cette note?'),
      cancelLabel: t('Non'),
      confirmLabel: t('Oui'),
      destructive: true,
    }).then(confirmed => {
      if (!confirmed) return
      dispatch(deleteNote(noteId))
      if (isAnnotationNote && annotationId) {
        dispatch(updateWordAnnotation(annotationId, { noteId: undefined }))
      }
      goBack()
    })
  }

  const cancelEditing = () => {
    if (!currentNote) {
      goBack()
      return
    }

    setTitle(currentNote?.title || '')
    setDescription(currentNote?.description || '')
    setIsEditing(false)
    setEditorResetKey(key => key + 1)
  }

  const shareNote = async () => {
    if (!currentNote) return
    try {
      const message = `
Note pour ${reference}

${getNoteTitle(currentNote, '')}

${currentNote.description}
      `
      Share.share({ message })
    } catch (e) {
      toast.error(t('Erreur lors du partage.'))
      console.log('[Notes] Error sharing note:', e)
      Sentry.captureException(e)
    }
  }

  const onEditNote = () => {
    setTitle(currentNote?.title || '')
    setDescription(currentNote?.description || '')
    setEditorResetKey(key => key + 1)
    setIsEditing(true)
  }

  const navigateToBible = () => {
    let verseKeys: string[]
    let version: string | undefined = currentNote?.version || initialVersion

    if (isMissingAnnotation) {
      toast.error(t('Annotation introuvable'))
      return
    }

    if (isAnnotationNote && annotation) {
      verseKeys = annotation.ranges.map(range => range.verseKey)
      version = annotation.version
    } else {
      verseKeys = initialVerseKeys.length ? initialVerseKeys : relatedVerseKeys
    }

    if (!verseKeys.length) {
      toast.error(t('Référence introuvable'))
      return
    }

    pushRouteOnce({
      pathname: '/bible-view',
      params: getBibleViewParamsForVerseKeys(verseKeys, version),
    })
  }

  const submitIsDisabled = !description

  const studyPayload =
    noteId && currentNote
      ? createNoteStudyPayload(
          noteId,
          getNoteTitle(currentNote, reference),
          currentNote.description
        )
      : undefined
  const studyItem = studyPayload && { payload: studyPayload }
  const quoteSource = studyPayload && {
    label: studyPayload.display.title,
    origin: { type: 'entity' as const, endpoint: studyPayload.endpoint },
  }

  // Show message if note doesn't exist
  if (noteId && !currentNote && !isCreatingAnnotationNote) {
    const content = (
      <>
        <Box className="overflow-hidden border-continuous flex-[1] items-center justify-center px-[20px]">
          <Text className="text-[18px] text-grey text-center mb-[20px]">
            {t("Cette note n'existe plus")}
          </Text>
          <Button onPress={goBack}>{t('Retour aux notes')}</Button>
        </Box>
      </>
    )

    return <FormSheetScreen isFormSheet={isFormSheet}>{content}</FormSheetScreen>
  }

  if (isMissingAnnotation) {
    const content = (
      <>
        <Header
          title={t('Annotation introuvable')}
          hasBackButton={hasBackButton}
          onCustomBackPress={goBack}
        />
        <Box className="overflow-hidden border-continuous flex-[1] items-center justify-center px-[20px]">
          <Text className="text-[18px] text-grey text-center mb-[20px]">
            {t("Cette annotation n'existe plus")}
          </Text>
          <Button onPress={goBack}>{t('Retour aux notes')}</Button>
        </Box>
      </>
    )

    return <FormSheetScreen isFormSheet={isFormSheet}>{content}</FormSheetScreen>
  }

  const content = (
    <Box className="overflow-hidden border-continuous flex-[1]">
      <Header
        title={isAnnotationNote ? t("Note d'annotation") : t('Note')}
        windowTitle={getNoteTitle(currentNote, '') || undefined}
        subTitle={reference}
        hasBackButton={hasBackButton}
        onCustomBackPress={goBack}
        rightComponent={
          currentNote ? (
            <MenuView
              tabActions
              actions={
                [
                  ...insertInStudyMenuAction(t, insertInStudy),
                  { id: 'share', title: t('Partager'), image: 'square.and.arrow.up' },
                  { id: 'edit', title: t('Éditer'), image: 'pencil' },
                  { id: 'tags', title: t('Éditer les tags'), image: 'tag' },
                  noteEndpoint
                    ? {
                        id: 'relations',
                        title: t('Éditer les relations'),
                        image: 'arrow.triangle.merge',
                      }
                    : null,
                  { id: 'bible', title: t('Voir dans la Bible'), image: 'book' },
                  {
                    id: 'delete',
                    title: t('Supprimer'),
                    image: 'trash',
                    attributes: { destructive: true },
                  },
                ].filter(Boolean) as MenuAction[]
              }
              onPressAction={({ nativeEvent }) => {
                switch (nativeEvent.event) {
                  case INSERT_IN_STUDY:
                    if (studyItem) insertInStudy?.(createItemOperations(studyItem))
                    break
                  case 'share':
                    shareNote()
                    break
                  case 'edit':
                    onEditNote()
                    break
                  case 'tags':
                    setUnifiedTagsModal({
                      mode: 'select',
                      id: currentNote.id!,
                      entity: 'notes',
                    })
                    break
                  case 'relations':
                    if (noteEndpoint) openEntityRelations(noteEndpoint)
                    break
                  case 'bible':
                    navigateToBible()
                    break
                  case 'delete':
                    deleteNoteFunc()
                    break
                }
              }}
            >
              <Box className="overflow-hidden border-continuous flex-row items-center justify-center h-[54px] w-[54px]">
                <FeatherIcon name="more-vertical" size={18} />
              </Box>
            </MenuView>
          ) : undefined
        }
      />
      {reference ? (
        <PrintOnly>
          <Text className="text-[14px] font-bold mb-[12px]">{reference}</Text>
        </PrintOnly>
      ) : null}
      <KeyboardAvoidingView
        automaticOffset
        behavior={isIPadFormSheet ? 'height' : 'padding'}
        keyboardVerticalOffset={isIPadFormSheet ? IPAD_FORM_SHEET_KEYBOARD_OFFSET : 0}
        style={{ flex: 1 }}
      >
        <ScrollView
          ref={scrollViewRef}
          style={{ flex: 1 }}
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          onLayout={event => {
            const viewportHeight = event.nativeEvent.layout.height
            scrollViewportHeightRef.current = viewportHeight
            keepEditorCursorVisible(viewportHeight)
          }}
          onScroll={event => {
            scrollOffsetRef.current = event.nativeEvent.contentOffset.y
          }}
          contentContainerStyle={[
            pageContentStyle,
            {
              maxWidth: 600,
              padding: 20,
              paddingBottom: isEditing ? 20 : bottomInset + 100,
            },
          ]}
        >
          <Box className="overflow-hidden border-continuous gap-[20px]">
            <EntityChipList
              tags={currentNote?.tags}
              relationCount={relationCount}
              onRelationPress={() => noteEndpoint && openEntityRelations(noteEndpoint)}
            />
            {isAnnotationNote && annotation ? (
              <Box className="overflow-hidden border-continuous bg-opacity5 rounded-[12px] py-[12px] px-[16px]">
                <Text className="text-[14px] text-grey mb-[4px]">{t('Texte annoté')}</Text>
                <Text className="text-[16px] font-semibold">
                  {annotation.ranges.map(r => r.text).join(' ')}
                </Text>
              </Box>
            ) : hasNoteVerses ? (
              !hasInitialVerseKeys && relatedVerseGroups.length ? (
                relatedVerseGroups.map((verseKeys, index) => (
                  <VerseAccordion
                    key={`${verseKeys.join('/')}-${index}`}
                    noteVerses={verseKeysToVerseIds(verseKeys)}
                    version={currentNote?.version || initialVersion}
                  />
                ))
              ) : (
                <VerseAccordion
                  noteVerses={noteVerses}
                  version={currentNote?.version || initialVersion}
                />
              )
            ) : null}
            <Box
              className="overflow-hidden border-continuous"
              onLayout={event => {
                editorLayoutYRef.current = event.nativeEvent.layout.y
              }}
            >
              <StudyQuotable source={isEditing ? undefined : quoteSource} page={studyItem}>
                <NoteEditorDOMComponent
                  standaloneDocument={Platform.OS !== 'web'}
                  key={`${noteId || 'new'}-${editorResetKey}`}
                  encodedDefaultTitle={encodeURIComponent(currentNote?.title || '')}
                  encodedDefaultDescription={encodeURIComponent(currentNote?.description || '')}
                  resetKey={editorResetKey}
                  isEditing={isEditing}
                  fontSizeScale={fontSizeScale}
                  colorScheme={colorScheme}
                  textColor={theme.colors.default}
                  editorBackgroundColor={theme.colors.opacity5}
                  placeholderColor={theme.colors.grey}
                  placeholderTitle={t('notes.titlePlaceholder')}
                  placeholderDescription={t('Description')}
                  onTitleChange={setTitle}
                  onDescriptionChange={setDescription}
                  onSizeChange={handleSizeChange}
                  onCursorPositionChange={bottom => {
                    cursorBottomRef.current = bottom
                    keepEditorCursorVisible()
                  }}
                  dom={{
                    useExpoDOMWebView: false,
                    containerStyle: { height: webViewHeight, overflow: 'hidden' },
                    style: { overflow: 'hidden' },
                    scrollEnabled: false,
                    keyboardDisplayRequiresUserAction: false,
                    hideKeyboardAccessoryView: true,
                  }}
                />
              </StudyQuotable>
            </Box>
          </Box>
        </ScrollView>
        {isEditing && (
          <HStack
            className="border-separator px-[20px] py-[10px] justify-end gap-[10px] bg-reverse"
            style={{
              borderTopWidth: StyleSheet.hairlineWidth,
              // On a computer, clear of the bubble
              paddingRight: 20 + cornerLift,
            }}
          >
            <Button reverse onPress={cancelEditing}>
              {t('Annuler')}
            </Button>
            <Button disabled={submitIsDisabled} onPress={onSaveNote}>
              {t('Sauvegarder')}
            </Button>
          </HStack>
        )}
      </KeyboardAvoidingView>
      {!isEditing && (
        <Box
          className="overflow-visible border-continuous absolute right-[20px]"
          style={{ bottom: (isFormSheet ? insets.bottom : bottomBarHeight) + 20 + cornerLift }}
        >
          <Fab
            accessibilityLabel={t('accessibility.editNote')}
            icon="edit-2"
            onPress={onEditNote}
          />
        </Box>
      )}
    </Box>
  )

  // While editing, the page keeps its bottom save bar above the home indicator and the tab bar.
  return (
    <FormSheetScreen isFormSheet={isFormSheet} reserveBottom={isEditing}>
      {content}
    </FormSheetScreen>
  )
}

export default NoteDetailTabScreen
