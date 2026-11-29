import { styled } from 'goober'
import StrobiAvatar from '~features/study-assistant/StrobiAvatar'

import type { RootStyles } from './BibleDOMWrapper'
import { INTERFACE_FONT } from './interfaceFont'
import { scaleFontSize } from './scaleFontSize'
import { useReaderIntent } from './useReaderIntent'

const PSALMS = 19

const Opening = styled('header')({
  textAlign: 'center',
  padding: '22px 0 30px',
  userSelect: 'none',
  WebkitUserSelect: 'none',
})

// Titles in the Bible text's font, labels in the app's
const Title = styled('h1')<RootStyles>(
  ({ settings: { fontFamily, fontSizeScale, colors, theme } }) => ({
    margin: 0,
    fontFamily,
    fontSize: scaleFontSize(38, fontSizeScale),
    fontWeight: 400,
    lineHeight: 1.15,
    color: colors[theme].default,
  })
)

// The title in the version's own language, under the book's name
const OriginalTitle = styled('p')<RootStyles>(
  ({ settings: { fontFamily, fontSizeScale, colors, theme } }) => ({
    margin: '6px 0 0',
    fontFamily,
    fontSize: scaleFontSize(19, fontSizeScale),
    lineHeight: 1.3,
    color: colors[theme].tertiary,
  })
)

const ChapterNumber = styled('span')<RootStyles>(({ settings: { fontFamily, fontSizeScale } }) => ({
  display: 'block',
  marginTop: '4px',
  fontFamily,
  fontSize: scaleFontSize(56, fontSizeScale),
  lineHeight: 1.05,
}))

const Label = styled('span')<RootStyles>(({ settings: { fontSizeScale, colors, theme } }) => ({
  display: 'block',
  fontFamily: INTERFACE_FONT,
  fontSize: scaleFontSize(12, fontSizeScale),
  fontWeight: 600,
  letterSpacing: '0.14em',
  lineHeight: 1.4,
  textTransform: 'uppercase',
  color: colors[theme].tertiary,
}))

const Rule = styled('div')<RootStyles & { $spaceAfter?: boolean }>(
  ({ settings: { colors, theme }, $spaceAfter }) => ({
    width: '28px',
    height: '2px',
    borderRadius: '999px',
    background: colors[theme].primary,
    margin: `16px auto ${$spaceAfter ? '12px' : '0'}`,
  })
)

// Strobi's introduction of the chapter: its head, then the word, under the opening.
const IntroductionButton = styled('button')<RootStyles>(({ settings: { colors, theme } }) => ({
  appearance: 'none',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '8px',
  margin: '18px auto 0',
  padding: '5px 14px 5px 6px',
  border: 0,
  borderRadius: '999px',
  background: colors[theme].surface,
  color: colors[theme].default,
  fontFamily: INTERFACE_FONT,
  fontSize: '15px',
  fontWeight: 600,
  cursor: 'pointer',
  WebkitTapHighlightColor: 'transparent',
  transition: 'opacity 180ms ease-out',
  '&:active': { opacity: 0.55 },
}))

function Introduction({ settings, label }: RootStyles & { label: string }) {
  const send = useReaderIntent()
  return (
    <IntroductionButton settings={settings} type="button" onClick={() => void send({ kind: 'open-chapter-intro' })}>
      <StrobiAvatar animation="idle" size={28} settleAfterMs={2500} />
      {label}
    </IntroductionButton>
  )
}

/**
 * Opens a chapter: the book's name on its first chapter, the chapter number on the others.
 * A psalm is numbered as a psalm, and a book of one chapter shows its name alone.
 */
export default function ChapterOpening({
  settings,
  book,
  chapter,
  bookName,
  chapterLabel,
  psalmLabel,
  originalTitle,
  introduction,
}: RootStyles & {
  book: { Numero: number; Chapitres: number }
  chapter: number
  bookName: string
  chapterLabel: string
  psalmLabel: string
  originalTitle?: { title: string; lang: string; dir: 'rtl' | 'ltr' } | null
  /** The label of Strobi's introduction, when the reader sees the assistant. */
  introduction?: string
}) {
  const opensIntroduction = introduction ? (
    <div>
      <Introduction settings={settings} label={introduction} />
    </div>
  ) : null
  const isPsalm = book.Numero === PSALMS
  const numberLabel = isPsalm ? psalmLabel : chapterLabel

  if (chapter === 1) {
    return (
      <Opening>
        <Title settings={settings}>{bookName}</Title>
        {originalTitle && (
          <OriginalTitle settings={settings} lang={originalTitle.lang} dir={originalTitle.dir}>
            {originalTitle.title}
          </OriginalTitle>
        )}
        <Rule settings={settings} $spaceAfter={book.Chapitres > 1} />
        {book.Chapitres > 1 && <Label settings={settings}>{`${numberLabel} 1`}</Label>}
        {opensIntroduction}
      </Opening>
    )
  }

  return (
    <Opening>
      <Title settings={settings}>
        <Label settings={settings}>{isPsalm ? psalmLabel : bookName}</Label>{' '}
        <ChapterNumber settings={settings}>{chapter}</ChapterNumber>
      </Title>
      <Rule settings={settings} />
      {opensIntroduction}
    </Opening>
  )
}
