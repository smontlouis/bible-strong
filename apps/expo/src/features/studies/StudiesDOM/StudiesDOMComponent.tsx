'use dom'

import EntityChipsDOM from '~common/EntityChipsDOM'
import type { EntityChip } from '~common/entityChips'
import debounce from 'debounce'
import { DOMImperativeFactory, useDOMImperativeHandle } from 'expo/dom'
import type { JSONValue } from 'expo/build/dom/dom.types'
import { useFonts } from 'expo-font'
import { useInterfaceFontInDOM } from '~common/useInterfaceFontInDOM'
import { type CSSProperties, Ref, useEffect, useEffectEvent, useRef } from 'react'
import { dispatch } from './dispatch'
import Quill from './quill'
import type {
  DeltaStatic,
  InlineStrongPayload,
  InlineVersePayload,
  QuillInstance,
  QuillJSONValue,
  StrongBlockPayload,
  VerseBlockPayload,
} from './quill-types'
import type { StudyEntityEmbedPayload } from '../studyEntityEmbeds'
import './quill.snow.css'
// For every block, not only once a card has been drawn
import './inline.css'
import './study-card.css'

import './InlineStrong'
import './InlineVerse'
import './StrongBlock'
import './VerseBlock'
import './InlineEntity'
import './InlineSource'
import './EntityBlock'

import './DividerBlock'
import './ModuleBlockVerse'
import './ModuleFormat'
import './ModuleInlineVerse'
import './ModuleEntity'
import { installStudyBlockSelection } from './studyBlockSelection'
import { findGapAt, insertInStudy } from './insertInStudy'
import { applyOutsideChange, getOutsideChange, getStudyContentKey } from './mergeStudyContent'
import { registerStudyEditor, type StudyEditorHandle } from './studyEditors'
import { applyReadableStudyColors, studyColorSchemeCss } from './applyReadableStudyColors'
import type { StudyColorGround } from './readableStudyColors'

/** Theme colors the Study is drawn with, from the app's current theme. */
export type StudyEditorPalette = {
  text: string
  background: string
  muted: string
  link: string
  border: string
  codeBackground: string
  /** The color of what a card comes from, by kind. */
  accents: Record<string, string>
}

interface Props {
  metadataItems?: EntityChip[]
  metadataColor?: string
  metadataBackgroundColor?: string
  onMetadataPress?: (type: EntityChip['type'], id: string) => Promise<void>

  studyId: string
  onEditorMessage: (message: string) => Promise<void>
  dom: import('expo/dom').DOMProps
  fontFamily: string
  language: string
  contentToDisplay?: DeltaStatic
  encodedContentToDisplay?: string
  isReadOnly: boolean
  /** Written in as it is read: the cursor goes where the text is pressed, no sooner. */
  isDirect?: boolean
  colorScheme: 'light' | 'dark'
  palette: StudyEditorPalette
  ref?: Ref<StudyDOMRef>
}

export interface StudyDOMRef extends DOMImperativeFactory {
  dispatch: (event: JSONValue) => void
  /** Shows `content`, prepared from the content `from`. */
  reloadEditor: (content: JSONValue, from: JSONValue) => void
}

type StudyDOMAction =
  | { type: 'FOCUS_EDITOR' }
  | { type: 'BLUR_EDITOR' }
  | { type: 'GET_BIBLE_VERSES'; payload: InlineVersePayload }
  | { type: 'GET_BIBLE_STRONG'; payload: InlineStrongPayload }
  | { type: 'GET_BIBLE_VERSES_BLOCK'; payload: VerseBlockPayload }
  | { type: 'GET_BIBLE_STRONG_BLOCK'; payload: StrongBlockPayload }
  | { type: 'INSERT_ENTITY_LINK'; payload: StudyEntityEmbedPayload }
  | { type: 'INSERT_ENTITY_BLOCK'; payload: StudyEntityEmbedPayload }
  | { type: 'BLOCK_DIVIDER' }
  | { type: 'TOGGLE_FORMAT'; payload: { type: string; value?: unknown } }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isDeltaStatic = (value: unknown): value is DeltaStatic =>
  isRecord(value) && Array.isArray(value.ops)

const isStudyDOMAction = (value: unknown): value is StudyDOMAction => {
  if (!isRecord(value) || typeof value.type !== 'string') return false

  switch (value.type) {
    case 'FOCUS_EDITOR':
    case 'BLUR_EDITOR':
    case 'BLOCK_DIVIDER':
      return true
    case 'GET_BIBLE_VERSES':
    case 'GET_BIBLE_STRONG':
    case 'GET_BIBLE_VERSES_BLOCK':
    case 'GET_BIBLE_STRONG_BLOCK':
    case 'INSERT_ENTITY_LINK':
    case 'INSERT_ENTITY_BLOCK':
      return isRecord(value.payload)
    case 'TOGGLE_FORMAT':
      return isRecord(value.payload) && typeof value.payload.type === 'string'
    default:
      return false
  }
}

function focusEditor(quill: QuillInstance): void {
  quill.focus()
  setTimeout(() => quill.root.focus(), 0)
}

function decodeDeltaContent(encodedContent?: string, fallback?: DeltaStatic): DeltaStatic {
  if (!encodedContent) return fallback ?? { ops: [] }

  try {
    const decoded = JSON.parse(decodeURIComponent(encodedContent))
    return isDeltaStatic(decoded) ? decoded : (fallback ?? { ops: [] })
  } catch (err) {
    console.log(`[Studies] Failed to decode editor content: ${err}`)
    return fallback ?? { ops: [] }
  }
}

function normalizeReloadContent(content: JSONValue): DeltaStatic | null {
  if (typeof content === 'string') {
    return decodeDeltaContent(content)
  }

  return isDeltaStatic(content) ? content : null
}

export default function StudiesDOMComponent({
  metadataItems = [],
  metadataColor = 'inherit',
  metadataBackgroundColor = 'transparent',
  onMetadataPress,
  studyId,
  onEditorMessage,
  fontFamily,
  language,
  contentToDisplay,
  encodedContentToDisplay,
  isReadOnly,
  isDirect = false,
  colorScheme,
  palette,
  ref,
}: Props) {
  const [_loaded] = useFonts({
    'Literata Book': require('~assets/fonts/LiterataBook-Regular.otf'),
  })
  useInterfaceFontInDOM()

  const quillRef = useRef<QuillInstance | null>(null)
  const editorRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = editorRef.current
    const receive = (event: Event) => {
      void onEditorMessage((event as CustomEvent<string>).detail)
    }
    element?.addEventListener('study-message', receive)
    return () => element?.removeEventListener('study-message', receive)
  }, [onEditorMessage])
  const editorCleanupRef = useRef<() => void>(() => undefined)
  const initialContent = decodeDeltaContent(encodedContentToDisplay, contentToDisplay)

  // The colors the reader picked stay as stored; on a dark theme the editor shows readable
  // stand-ins for those that would not stand out (#586).
  const colorGroundRef = useRef<StudyColorGround | null>(null)
  const colorFrameRef = useRef<number | null>(null)
  function refreshReadableColors(): void {
    if (colorFrameRef.current !== null) return
    colorFrameRef.current = requestAnimationFrame(() => {
      colorFrameRef.current = null
      const root = quillRef.current?.root
      if (root) applyReadableStudyColors(root, colorGroundRef.current)
    })
  }

  // The last content the editor and the Study had in common, and those it sent since: anything
  // else that reaches the Study was written elsewhere, and joins what is being written here.
  const sharedRef = useRef<DeltaStatic>({ ops: [] })
  const sentRef = useRef<{ key: string; content: DeltaStatic }[]>([])
  const flushRef = useRef<() => void>(() => undefined)

  function onChangeText(delta: unknown, oldDelta: unknown, source: unknown): void {
    const contents = quillRef.current!.getContents()
    const key = getStudyContentKey(contents)
    // What came from the app is not sent back to it
    if (key === sentRef.current.at(-1)?.key) return
    sentRef.current = [...sentRef.current.slice(-9), { key, content: contents }]
    if (handleRef.current) handleRef.current.usedAt = Date.now()
    dispatch(
      'TEXT_CHANGED',
      {
        type: 'success',
        delta: contents,
        deltaChange: isDeltaStatic(delta) ? delta : { ops: [] },
        deltaOld: isDeltaStatic(oldDelta) ? oldDelta : { ops: [] },
        changeSource: String(source),
      },
      editorRef.current
    )
  }

  function addTextChangeEventToEditor(): () => void {
    const quill = quillRef.current!
    const onTextChange = debounce(onChangeText, 500)

    quill.on('text-change', onTextChange)
    flushRef.current = () => onTextChange.flush()
    // The app saves the Study after a longer pause, and at once when the page leaves the
    // foreground: the last change reaches it without waiting when the editor loses focus or
    // the page is hidden.
    quill.on('selection-change', range => {
      if (!range) onTextChange.flush()
    })
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') onTextChange.flush()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }

  /** Undo never goes back before the content shown: it would empty the Study. */
  function showContent(quill: QuillInstance, content: DeltaStatic): void {
    quill.setContents(content, Quill.sources.SILENT)
    quill.history.clear()
    sharedRef.current = quill.getContents()
  }

  const receiveContent = useEffectEvent((encoded: string | undefined) => {
    const quill = quillRef.current
    const content = decodeDeltaContent(encoded, contentToDisplay)
    if (!quill) return
    const current = quill.getContents()
    const key = getStudyContentKey(content)
    const currentKey = getStudyContentKey(current)
    const isShared = currentKey === getStudyContentKey(sharedRef.current)
    if (key === currentKey || sentRef.current.some(sent => sent.key === key)) {
      sharedRef.current = content
      return
    }
    const change = getOutsideChange(
      [sharedRef.current, ...sentRef.current.map(sent => sent.content)],
      current,
      content
    )
    sharedRef.current = content
    if (!change) return
    quill.history.cutoff()
    applyOutsideChange(quill, change, isReadOnly ? Quill.sources.SILENT : Quill.sources.API)
    quill.history.cutoff()
    refreshReadableColors()
    if (isShared) {
      const contents = quill.getContents()
      sentRef.current = [
        ...sentRef.current.slice(-9),
        { key: getStudyContentKey(contents), content: contents },
      ]
    }
    if (!isReadOnly) flushRef.current()
  })
  const isFirstContent = useRef(true)
  useEffect(() => {
    if (isFirstContent.current) isFirstContent.current = false
    else receiveContent(encodedContentToDisplay)
  }, [encodedContentToDisplay])

  const isReadOnlyRef = useRef(isReadOnly)
  const isDirectRef = useRef(isDirect)
  useEffect(() => {
    isReadOnlyRef.current = isReadOnly
    isDirectRef.current = isDirect
  }, [isReadOnly, isDirect])

  const handleRef = useRef<StudyEditorHandle | null>(null)
  useEffect(() => {
    const element = editorRef.current
    if (!element) return
    handleRef.current = {
      studyId,
      element,
      usedAt: Date.now(),
      insert: (ops, place) => {
        const quill = quillRef.current
        if (!quill) return
        // Only read, a Study has no cursor
        insertInStudy(quill, ops, place === 'cursor' && isReadOnlyRef.current ? 'end' : place)
        flushRef.current()
      },
      findPlaceAt: y => findGapAt(quillRef.current!, y),
    }
    return registerStudyEditor(handleRef.current)
  }, [studyId])

  function loadEditor(options: { fontFamily: string; language: string }): void {
    if (!editorRef.current) return
    editorRef.current.style.fontFamily = options.fontFamily
    quillRef.current = new Quill(editorRef.current, {
      theme: 'snow',
      modules: {
        toolbar: false,
        'inline-verse': true,
        'block-verse': true,
        entity: true,
        format: true,
      },
      placeholder:
        options.language === 'fr' ? 'Cr\u00e9er votre \u00e9tude...' : 'Create your study...',
      readOnly: true,
    })

    const quill = quillRef.current!
    console.log('[Studies] Editor initialized')

    quill.focus()
    showContent(quill, initialContent)
    quill.on('text-change', refreshReadableColors)
    refreshReadableColors()

    const removeTextChangeListeners = addTextChangeEventToEditor()
    const removeBlockSelection = installStudyBlockSelection(quill)
    editorCleanupRef.current = () => {
      removeTextChangeListeners()
      removeBlockSelection()
      quill.off('text-change', refreshReadableColors)
      if (colorFrameRef.current !== null) cancelAnimationFrame(colorFrameRef.current)
    }
  }

  useEffect(() => {
    loadEditor({ fontFamily, language })
    return () => editorCleanupRef.current()
  }, [])

  useEffect(() => {
    colorGroundRef.current =
      colorScheme === 'dark'
        ? { text: palette.text, background: palette.background, link: palette.link }
        : null
    refreshReadableColors()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colorScheme, palette.text, palette.background, palette.link])

  useEffect(() => {
    const quill = quillRef.current
    if (!quill) return

    if (!isReadOnly) {
      quill.enable()
      if (!isDirect || quill.getLength() <= 1) focusEditor(quill)
    } else {
      quill.blur()
      quill.enable(false)
    }
  }, [isReadOnly])

  // The keys pressed next are for what is read beside, not for the Study
  useEffect(() => {
    const element = editorRef.current
    if (!isDirect || !element) return
    const leave = (event: PointerEvent) => {
      const root = quillRef.current?.root
      if (!root?.contains(document.activeElement) || !(event.target instanceof Element)) return
      const tab = event.target.closest('[data-tab-surface]')
      if (tab && !tab.contains(element)) root.blur()
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) quillRef.current?.root.blur()
    }
    window.addEventListener('pointerdown', leave, true)
    element.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('pointerdown', leave, true)
      element.removeEventListener('keydown', escape)
    }
  }, [isDirect])

  function handleDispatch(event: StudyDOMAction): void {
    const quill = quillRef.current
    if (!quill) return

    try {
      switch (event.type) {
        case 'FOCUS_EDITOR':
          focusEditor(quill)
          break

        case 'BLUR_EDITOR':
          quill.blur()
          break

        case 'GET_BIBLE_VERSES': {
          const inlineModule = quill.getModule('inline-verse')
          inlineModule.receiveVerseLink(event.payload)
          break
        }

        case 'GET_BIBLE_STRONG': {
          const inlineModule = quill.getModule('inline-verse')
          inlineModule.receiveStrongLink(event.payload)
          break
        }

        case 'GET_BIBLE_VERSES_BLOCK': {
          const blockModule = quill.getModule('block-verse')
          blockModule.receiveVerseBlock(event.payload)
          break
        }

        case 'GET_BIBLE_STRONG_BLOCK': {
          const blockModule = quill.getModule('block-verse')
          blockModule.receiveStrongBlock(event.payload)
          break
        }

        case 'INSERT_ENTITY_LINK': {
          const entityModule = quill.getModule('entity')
          entityModule.receiveEntityLink(event.payload)
          break
        }

        case 'INSERT_ENTITY_BLOCK': {
          const entityModule = quill.getModule('entity')
          entityModule.receiveEntityBlock(event.payload)
          break
        }

        case 'BLOCK_DIVIDER': {
          const range = quill.getSelection(true)
          if (range) {
            quill.insertEmbed(range.index, 'divider', true, Quill.sources.USER)
            quill.setSelection(range.index + 1, Quill.sources.SILENT)
          }
          break
        }

        case 'TOGGLE_FORMAT': {
          const formatModule = quill.getModule('format')
          const { type, value } = event.payload

          console.log(`[Studies] ${type} ${value}`)

          if (type === 'UNDO') {
            quill.history.undo()
          } else if (type === 'REDO') {
            quill.history.redo()
          } else {
            const formatName = type.toLowerCase()
            formatModule.format(formatName, value)
          }
          break
        }

        default:
          console.log('[Studies] reactQuillEditor Error: Unhandled message type received')
      }
    } catch (err) {
      console.log(`[Studies] reactQuillEditor error: ${err}`)
    }
  }

  useDOMImperativeHandle(
    ref as Ref<StudyDOMRef>,
    () => ({
      dispatch: (event: JSONValue) => {
        if (isStudyDOMAction(event)) {
          handleDispatch(event)
        }
      },
      reloadEditor: (content: JSONValue, from: JSONValue) => {
        const quill = quillRef.current
        const nextContent = normalizeReloadContent(content)
        const base = normalizeReloadContent(from)
        if (!quill || !nextContent || !base) return
        // Verses may have been added while it was being prepared: they stay.
        const change = getOutsideChange([base], quill.getContents(), nextContent)
        const length = quill.getLength()
        if (change) applyOutsideChange(quill, change, Quill.sources.SILENT)
        // Undo counts its places in the text: they hold as long as its length does
        if (!isDirectRef.current || quill.getLength() !== length) quill.history.clear()
        refreshReadableColors()
      },
    }),
    []
  )

  return (
    <>
      <style>{`
        @keyframes fade {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        ${studyColorSchemeCss}
        ${Object.entries(palette.accents)
          .map(([kind, color]) => `#editor [data-kind='${kind}'] { --accent: ${color} }`)
          .join('\n')}
      `}</style>
      {(isReadOnly || isDirect) && (
        <EntityChipsDOM
          items={metadataItems}
          color={metadataColor}
          backgroundColor={metadataBackgroundColor}
          onPress={(type, id) => {
            void onMetadataPress?.(type, id)
          }}
        />
      )}
      <div
        id="editor"
        ref={editorRef}
        data-writes-directly={isDirect || undefined}
        className={colorScheme === 'dark' ? 'study-dark' : undefined}
        style={
          {
            // An explicit color: on the Web the editor would otherwise inherit the page's.
            color: palette.text,
            '--study-text-color': palette.text,
            '--study-muted-color': palette.muted,
            '--study-link-color': palette.link,
            '--study-border-color': palette.border,
            '--study-code-background': palette.codeBackground,
            animation: 'fade 300ms ease-out',
          } as CSSProperties
        }
      />
    </>
  )
}
