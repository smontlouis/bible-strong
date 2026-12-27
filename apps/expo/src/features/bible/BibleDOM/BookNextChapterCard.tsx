import { styled } from 'goober'

import type { RootStyles } from './BibleDOMWrapper'
import { INTERFACE_FONT } from './interfaceFont'
import { scaleFontSize } from './scaleFontSize'

/** The chapter after the one read, shown on the page its last page leaves empty (book reading). */
export type BookNextChapter = {
  /** Its name as a title: « Psaume 114 », « Exode 1 », « Introduction · Jean ». */
  title: string
  heading: string
  action: string
}

/** Marks the card for the pages, which show it only on an empty right-hand page. */
export const BOOK_NEXT_CHAPTER_ATTRIBUTE = 'data-book-next-chapter'

const Card = styled('div')({
  breakBefore: 'column',
  WebkitColumnBreakBefore: 'always',
  breakInside: 'avoid',
  display: 'none',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '14px',
  textAlign: 'center',
  userSelect: 'none',
  WebkitUserSelect: 'none',
})

const Heading = styled('span')<RootStyles>(({ settings: { fontSizeScale, colors, theme } }) => ({
  fontFamily: INTERFACE_FONT,
  fontSize: scaleFontSize(12, fontSizeScale),
  fontWeight: 600,
  letterSpacing: '0.14em',
  textTransform: 'uppercase',
  color: colors[theme].tertiary,
}))

const Title = styled('span')<RootStyles>(
  ({ settings: { fontFamily, fontSizeScale, colors, theme } }) => ({
    fontFamily,
    fontSize: scaleFontSize(32, fontSizeScale),
    lineHeight: 1.15,
    color: colors[theme].default,
  })
)

// harness-allow-styled: an HTML button inside the Bible DOM WebView, where React Native UI
// primitives cannot be used.
const Action = styled('button')<RootStyles>(({ settings: { fontSizeScale, colors, theme } }) => ({
  appearance: 'none',
  WebkitAppearance: 'none',
  marginTop: '6px',
  padding: '10px 22px',
  border: 0,
  borderRadius: '999px',
  background: colors[theme].lightPrimary,
  color: colors[theme].primary,
  fontFamily: INTERFACE_FONT,
  fontSize: scaleFontSize(15, fontSizeScale),
  fontWeight: 600,
  cursor: 'pointer',
  WebkitTapHighlightColor: 'transparent',
  '&:active': { opacity: 0.6 },
}))

/**
 * Book reading: the next chapter announced on the page the chapter leaves empty. Hidden until the
 * pages find that page empty; turning to it is the usual turn of the leaf.
 */
export default function BookNextChapterCard({
  settings,
  chapter,
  onContinue,
}: RootStyles & { chapter: BookNextChapter; onContinue: () => void }) {
  return (
    <Card {...{ [BOOK_NEXT_CHAPTER_ATTRIBUTE]: '' }}>
      <Heading settings={settings}>{chapter.heading}</Heading>
      <Title settings={settings}>{chapter.title}</Title>
      <Action
        type="button"
        settings={settings}
        onClick={event => {
          event.stopPropagation()
          onContinue()
        }}
      >
        {chapter.action}
      </Action>
    </Card>
  )
}
