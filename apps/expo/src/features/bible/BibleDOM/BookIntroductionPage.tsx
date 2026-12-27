import { styled } from 'goober'
import { LayoutGroup } from 'motion/react'
import { timelineDateParts } from '@bible-strong/resource-domain/timeline-dates'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

import {
  getOutlineRanges,
  type BookIntroductionView,
} from '~features/bookIntroduction/bookIntroductionView'
import StrobiAvatar from '~features/study-assistant/StrobiAvatar'
import type { ResolvedPassageMedia } from '../passageMedia'
import type { RootStyles } from './BibleDOMWrapper'
import { floatingShadow, radii } from '~common/ui/surfaces'
import { getPersonPlaceholderUri, getPlacePlaceholderUri } from './chapterEntityAvatar'
import { addDOMScrollListener, getDOMScrollTarget, scrollDOMTo } from './domScroll'
import { INTERFACE_FONT } from './interfaceFont'
import PassageMediaImage from './PassageMediaImage'
import PassageMediaOverlay from './PassageMediaOverlay'
import { scaleFontSize } from './scaleFontSize'
import { useReaderIntent } from './useReaderIntent'

type ReadyView = Extract<BookIntroductionView, { status: 'ready' }>
type Theme = RootStyles['settings']['colors'][keyof RootStyles['settings']['colors']]

// One vertical rhythm for the whole page; horizontal swipes stay the reader's, so nothing here
// scrolls sideways (ADR-0121).
// The reader's container keeps 15px on each side: a band that runs to the screen's edges goes out
// by exactly that much, or the page grows wider than the screen and slides sideways.
const BLEED = 15

const Page = styled('article')({
  display: 'flex',
  flexDirection: 'column',
  gap: '34px',
  paddingBottom: '40px',
  userSelect: 'none',
  WebkitUserSelect: 'none',
  // Every tap target dims while the finger is on it, so a tap that opens a sheet is seen before
  // the sheet rises. The iOS web view gives no `:active` during a touch: `usePressFeedback`
  // marks the target pressed instead.
  '& :is(button, [role="button"], summary)': {
    WebkitTapHighlightColor: 'transparent',
    transition: 'opacity 180ms ease-out',
  },
  '& [data-pressed]': { opacity: 0.55, transition: 'none' },
})

const TAP_TARGET = 'button, [role="button"], summary'

/**
 * Marks the tap target under the finger as pressed (`data-pressed`) until the finger lifts, leaves
 * it or the page starts to scroll, which cancels the pointer. The page scrolls the window in the
 * app's web view, an ancestor on the web: the one that scrolls is known once the page is drawn.
 */
const usePressFeedback = (pageRef: React.RefObject<HTMLElement | null>, ready: boolean) => {
  const pressed = useRef<HTMLElement | null>(null)
  const release = () => {
    pressed.current?.removeAttribute('data-pressed')
    pressed.current = null
  }
  useEffect(() => {
    if (!ready) return
    return addDOMScrollListener(getDOMScrollTarget(pageRef.current), release)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])
  return {
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      release()
      const target = (event.target as HTMLElement).closest<HTMLElement>(TAP_TARGET)
      if (!target || !event.currentTarget.contains(target)) return
      target.setAttribute('data-pressed', '')
      pressed.current = target
    },
    onPointerUp: release,
    onPointerCancel: release,
    onPointerLeave: release,
    // A page of the reading mode spread scrolls on its own, not the document.
    onScrollCapture: release,
  }
}

/** Where the reader stood in a book's introduction on the reading mode spread, by book. */
const keptPlaces = new Map<number, { scrolls: number[]; open: boolean[] }>()

/**
 * Keeps the reader's place in the spread's pages, and the questions they opened, while the
 * introduction goes and comes back: a page turn given up shows the next chapter for an instant and
 * mounts the introduction again.
 */
const useKeptPlace = (
  pageRef: React.RefObject<HTMLElement | null>,
  book: number,
  enabled: boolean
) => {
  useLayoutEffect(() => {
    const page = pageRef.current
    if (!enabled || !page) return
    const pages = () => [...page.children] as HTMLElement[]
    const details = () => [...page.querySelectorAll('details')]
    const kept = keptPlaces.get(book)
    if (kept) {
      details().forEach((element, index) => {
        element.open = kept.open[index] ?? false
      })
      pages().forEach((element, index) => {
        element.scrollTop = kept.scrolls[index] ?? 0
      })
    }
    const keep = () =>
      keptPlaces.set(book, {
        scrolls: pages().map(element => element.scrollTop),
        open: details().map(element => element.open),
      })
    page.addEventListener('scroll', keep, { capture: true, passive: true })
    page.addEventListener('toggle', keep, { capture: true })
    return () => {
      page.removeEventListener('scroll', keep, { capture: true })
      page.removeEventListener('toggle', keep, { capture: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book, enabled])
}

/** The two pages of reading mode, on either side of the fold (from the reader's book geometry). */
export type BookIntroductionSpread = {
  /** One page at a time (upright): the painting's page, then the text's, a screen apart. */
  pages: 1 | 2
  columnWidth: number
  gutter: number
  paddingLeft: number
  paddingTop: number
  paddingBottom: number
}

/** One page of the spread: it scrolls on its own when its part is taller than the screen. */
const SpreadPage = styled('div')({
  flex: 'none',
  boxSizing: 'border-box',
  height: '100%',
  overflowX: 'hidden',
  overflowY: 'auto',
  overscrollBehavior: 'contain',
  display: 'flex',
  flexDirection: 'column',
  gap: '34px',
  scrollbarWidth: 'none',
  '&::-webkit-scrollbar': { display: 'none' },
  // Its parts keep their height and the page scrolls: a column would squeeze the one that clips
  // its content (the essentials' well) down to its first row.
  '& > *': { flexShrink: 0 },
})

const Label = styled('p')<{ $color: string; $size: number | string }>(({ $color, $size }) => ({
  margin: 0,
  fontFamily: INTERFACE_FONT,
  fontSize: typeof $size === 'number' ? `${$size}px` : $size,
  fontWeight: 600,
  letterSpacing: '0.14em',
  textTransform: 'uppercase',
  color: $color,
}))

const Heading = ({ settings, children }: RootStyles & { children: ReactNode }) => (
  <h2
    style={{
      margin: '0 0 14px',
      // Titles are set in the interface face; only running text is in the reading font.
      fontFamily: INTERFACE_FONT,
      fontWeight: 700,
      fontSize: scaleFontSize(21, settings.fontSizeScale),
      lineHeight: 1.25,
      color: settings.colors[settings.theme].default,
    }}
  >
    {children}
  </h2>
)

const Well = styled('div')<{ $color: string }>(({ $color }) => ({
  background: $color,
  borderRadius: '16px',
  overflow: 'hidden',
}))

const Picture = ({
  src,
  ground,
  style,
  loading = 'lazy',
  fallback,
}: {
  src: string | null
  ground: string
  style?: React.CSSProperties
  /** The painting at the head of the page shows at once; those further down wait to be near. */
  loading?: 'lazy' | 'eager'
  /** What shows when there is no picture, or it cannot be loaded. */
  fallback?: string
}) => (
  <div style={{ position: 'relative', overflow: 'hidden', background: ground, ...style }}>
    {(src ?? fallback) && (
      <img
        src={src ?? fallback}
        alt=""
        loading={loading}
        onError={event => {
          // The attribute, not `src`, which is absolute: a fallback that fails must not load again.
          if (fallback && event.currentTarget.getAttribute('src') !== fallback) {
            event.currentTarget.src = fallback
          }
        }}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          // The head of a painting holds its faces: it stays in view when the frame crops it.
          objectPosition: '50% 0',
        }}
      />
    )}
  </div>
)

/** A chapter of the book, opened in the reading sheet over the page: the Tab stays here. */
const useOpenChapter = (book: number) => {
  const send = useReaderIntent()
  return (chapter: number) =>
    void send({
      kind: 'open',
      origin: 'book-introduction',
      target: { kind: 'chapter-sheet', book, chapter },
    })
}

function Opening({ settings, view }: RootStyles & { view: ReadyView }) {
  const colors = settings.colors[settings.theme]
  const send = useReaderIntent()
  const hero = view.hero
  return (
    <header
      style={{
        position: 'relative',
        // On the reading mode spread, the painting runs to the screen's edge and to the fold.
        margin: `0 calc(-1 * var(--bleed-right, ${BLEED}px)) 0 calc(-1 * var(--bleed-left, ${BLEED}px))`,
      }}
    >
      {hero?.picture ? (
        <div style={{ position: 'relative' }}>
          <Picture
            src={hero.picture}
            ground={view.colors.ground}
            loading="eager"
            // A glimpse of the painting, half the height it had: the page starts on its text.
            style={{ aspectRatio: '8 / 5' }}
          />
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              background: `linear-gradient(to bottom, transparent 35%, ${colors.reverse} 98%)`,
            }}
          />
        </div>
      ) : (
        <div style={{ height: 160, background: view.colors.ground }} />
      )}
      <div
        style={{
          position: 'relative',
          marginTop: hero?.picture ? -64 : -60,
          padding: `0 ${BLEED}px`,
          display: 'grid',
          gap: 6,
        }}
      >
        <Label $color={colors.tertiary} $size={12}>
          {view.labels.kicker}
        </Label>
        <h1
          style={{
            margin: 0,
            fontFamily: settings.fontFamily,
            fontWeight: 400,
            fontSize: scaleFontSize(44, settings.fontSizeScale),
            lineHeight: 1.1,
            color: colors.default,
          }}
        >
          {view.bookName}
        </h1>
        {view.originalTitle && (
          <p
            lang={view.originalTitle.lang}
            dir={view.originalTitle.dir}
            style={{
              margin: 0,
              textAlign: 'left',
              fontFamily: settings.fontFamily,
              fontSize: scaleFontSize(20, settings.fontSizeScale),
              color: colors.tertiary,
            }}
          >
            {view.originalTitle.title}
          </p>
        )}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
          <Chip color={colors.primary} background={colors.lightPrimary}>
            {view.labels.chapters}
          </Chip>
          {/* The book's genre (« Lettre de Paul ») opens its page; before genres, its part. */}
          {view.document.genre ? (
            <Chip
              color={view.colors.ink}
              background={view.colors.ground}
              onClick={() =>
                void send({
                  kind: 'open',
                  origin: 'book-introduction',
                  target: { kind: 'book-genre', book: view.book },
                })
              }
            >
              {view.document.genre.name}
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                aria-hidden="true"
                style={{ marginLeft: 4, opacity: 0.7 }}
              >
                <path
                  d="M9 6l6 6-6 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Chip>
          ) : (
            <Chip color={view.colors.ink} background={view.colors.ground}>
              {view.partLabel}
            </Chip>
          )}
        </div>
      </div>
    </header>
  )
}

const Chip = ({
  children,
  color,
  background,
  onClick,
}: {
  children: ReactNode
  color: string
  background: string
  onClick?: (event: React.SyntheticEvent) => void
}) => (
  <span
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    onClick={onClick}
    onKeyDown={
      onClick
        ? event => {
            if (event.key !== 'Enter' && event.key !== ' ') return
            event.preventDefault()
            // A chip inside a card is a target of its own: the card does not open too.
            event.stopPropagation()
            onClick(event)
          }
        : undefined
    }
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      borderRadius: 999,
      padding: '3px 10px',
      fontFamily: INTERFACE_FONT,
      fontSize: 13,
      whiteSpace: 'nowrap',
      color,
      background,
      cursor: onClick ? 'pointer' : undefined,
    }}
  >
    {children}
  </span>
)

const ICONS = {
  who: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z',
  forWhom:
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  when: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20M12 6v6l4 2',
  why: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20M12 6a6 6 0 1 1 0 12 6 6 0 0 1 0-12M12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4',
}

const Icon = ({ path, color }: { path: string; color: string }) => (
  <svg
    viewBox="0 0 24 24"
    width={19}
    height={19}
    fill="none"
    stroke={color}
    strokeWidth={1.8}
    aria-hidden="true"
  >
    <path d={path} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const Views = ({
  settings,
  views,
  accent,
}: RootStyles & { views: readonly { claim: string; detail: string }[]; accent: string }) => {
  const colors = settings.colors[settings.theme]
  return (
    <>
      {views.map(view => (
        <div key={view.claim} style={{ display: 'grid', gridTemplateColumns: '8px 1fr', gap: 10 }}>
          <i
            aria-hidden="true"
            style={{ width: 8, height: 8, borderRadius: 4, background: accent, marginTop: 9 }}
          />
          <div>
            {/* The claim reads as the title of its understanding; what it rests on is text. */}
            <div
              style={{
                fontFamily: INTERFACE_FONT,
                fontWeight: 600,
                fontSize: 15.5,
                lineHeight: 1.4,
                color: colors.default,
              }}
            >
              {view.claim}
            </div>
            <div
              style={{
                fontFamily: settings.fontFamily,
                fontSize: 15,
                lineHeight: 1.55,
                color: colors.default,
                marginTop: 3,
              }}
            >
              {view.detail}
            </div>
          </div>
        </div>
      ))}
    </>
  )
}

/** The sign that a row opens: a chevron down, turned up while the row is open. */
const Chevron = styled('span')({
  display: 'grid',
  placeItems: 'center',
  transition: 'transform .2s ease-out',
  'details[open] > summary &': { transform: 'rotate(180deg)' },
  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
})

/** The four short answers, folded; each opens on its detail and, where debated, its understandings. */
function Essentials({
  settings,
  view,
  whenRef,
  onTimeline,
}: RootStyles & {
  view: ReadyView
  whenRef: React.RefObject<HTMLDetailsElement | null>
  onTimeline?: () => void
}) {
  const colors = settings.colors[settings.theme]
  const { document: intro, labels } = view
  const paragraph = (text: string) => (
    <p
      style={{
        margin: 0,
        fontFamily: settings.fontFamily,
        fontSize: 16,
        lineHeight: 1.6,
        color: colors.default,
      }}
    >
      {text}
    </p>
  )
  const subLabel = (text: string) => (
    <Label $color={colors.tertiary} $size={11.5}>
      {text}
    </Label>
  )
  const row = (
    key: keyof typeof ICONS,
    question: string,
    short: string,
    body: ReactNode,
    ref?: React.Ref<HTMLDetailsElement>
  ) => (
    <details
      ref={ref}
      style={{ borderTop: key === 'who' ? undefined : `1px solid ${colors.border}` }}
    >
      <summary
        style={{
          listStyle: 'none',
          display: 'grid',
          gridTemplateColumns: '40px 1fr auto',
          gap: 12,
          alignItems: 'center',
          padding: '14px 16px',
          cursor: 'pointer',
        }}
      >
        <span
          style={{
            width: 40,
            height: 40,
            borderRadius: '50%',
            background: view.colors.ground,
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <Icon path={ICONS[key]} color={view.colors.accent} />
        </span>
        <span>
          <span
            style={{
              display: 'block',
              fontFamily: INTERFACE_FONT,
              fontSize: 12.5,
              color: colors.tertiary,
            }}
          >
            {question}
          </span>
          <span
            style={{
              display: 'block',
              fontFamily: settings.fontFamily,
              fontSize: 16.5,
              lineHeight: 1.35,
              color: colors.default,
            }}
          >
            {short}
          </span>
        </span>
        <Chevron aria-hidden="true">
          <Icon path="M6 9l6 6 6-6" color={colors.tertiary} />
        </Chevron>
      </summary>
      <div style={{ padding: '0 16px 16px 68px', display: 'grid', gap: 12 }}>{body}</div>
    </details>
  )
  const whoViews = intro.who.views?.map(item => ({ claim: item.claim, detail: item.grounds }))
  return (
    <Well $color={colors.lightGrey}>
      {row(
        'who',
        labels.who,
        intro.who.short,
        whoViews?.length ? (
          <>
            {intro.who.note && paragraph(intro.who.note)}
            <Views settings={settings} views={whoViews} accent={view.colors.accent} />
          </>
        ) : (
          paragraph(intro.who.text ?? '')
        )
      )}
      {row('forWhom', labels.forWhom, intro.forWhom.short, paragraph(intro.forWhom.text))}
      {row(
        'when',
        labels.when,
        intro.when.short,
        <>
          {view.writing && (
            <div style={{ display: 'grid', gap: 6 }}>
              {view.writing.picture && (
                <Picture
                  src={view.writing.picture}
                  ground={view.colors.ground}
                  style={{ aspectRatio: '16 / 9', borderRadius: radii.control }}
                />
              )}
              <span style={{ fontFamily: INTERFACE_FONT, fontSize: 13.5, color: colors.tertiary }}>
                {`${labels.writing} : ${view.writing.dates} (${view.writing.title})`}
              </span>
            </div>
          )}
          {intro.when.views.length > 1 ? (
            <>
              {subLabel(labels.understandings)}
              <Views settings={settings} views={intro.when.views} accent={view.colors.accent} />
            </>
          ) : (
            paragraph(`${intro.when.views[0]!.claim}. ${intro.when.views[0]!.detail}`)
          )}
          {subLabel(labels.storyTime)}
          {paragraph(intro.when.story)}
          {onTimeline && (
            <TextButton color={colors.link} onClick={onTimeline}>
              {labels.timeline} ↓
            </TextButton>
          )}
        </>,
        whenRef
      )}
      {row(
        'why',
        labels.why,
        intro.why.short,
        <>
          {paragraph(intro.why.text)}
          {subLabel(labels.setting)}
          {paragraph(intro.why.setting)}
          {view.quote && (
            <>
              {subLabel(labels.ownWords)}
              <p
                style={{
                  margin: 0,
                  fontFamily: settings.fontFamily,
                  fontSize: 17,
                  lineHeight: 1.6,
                  color: colors.default,
                }}
              >
                {`« ${view.quote.text} »`}
              </p>
              <span style={{ fontFamily: INTERFACE_FONT, fontSize: 13.5, color: colors.tertiary }}>
                {view.quote.reference}
              </span>
            </>
          )}
        </>
      )}
    </Well>
  )
}

const TextButton = ({
  children,
  color,
  onClick,
}: {
  children: ReactNode
  color: string
  onClick: () => void
}) => (
  <button
    type="button"
    onClick={onClick}
    style={{
      border: 0,
      background: 'none',
      padding: 0,
      cursor: 'pointer',
      color,
      fontFamily: INTERFACE_FONT,
      fontWeight: 600,
      fontSize: 14,
      textAlign: 'left',
      justifySelf: 'start',
    }}
  >
    {children}
  </button>
)

function Gallery({ settings, view }: RootStyles & { view: ReadyView }) {
  const colors = settings.colors[settings.theme]
  const send = useReaderIntent()
  const open = (entityKey: string) =>
    void send({
      kind: 'open',
      origin: 'book-introduction',
      target: { kind: 'biblical-entity', entityKey },
    })
  return (
    <>
      {view.people.length > 0 && (
        <section>
          <Heading settings={settings}>{view.labels.people}</Heading>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '14px 10px',
            }}
          >
            {view.people.map(person => (
              <button
                key={person.id}
                type="button"
                onClick={() => open(person.id)}
                style={{
                  border: 0,
                  background: 'none',
                  padding: 0,
                  display: 'grid',
                  gap: 6,
                  textAlign: 'center',
                  cursor: 'pointer',
                }}
              >
                <Picture
                  src={person.picture}
                  fallback={getPersonPlaceholderUri(person.id)}
                  ground={colors.lightPrimary}
                  style={{ aspectRatio: '1', borderRadius: 16 }}
                />
                <b
                  style={{
                    fontFamily: INTERFACE_FONT,
                    fontSize: 13.5,
                    fontWeight: 600,
                    color: colors.default,
                  }}
                >
                  {person.name}
                </b>
              </button>
            ))}
          </div>
        </section>
      )}
      {view.places.length > 0 && (
        <section>
          <Heading settings={settings}>{view.labels.places}</Heading>
          <div
            style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}
          >
            {view.places.map(place => (
              <button
                key={place.id}
                type="button"
                onClick={() => open(place.id)}
                style={{
                  border: 0,
                  padding: 0,
                  position: 'relative',
                  borderRadius: 16,
                  overflow: 'hidden',
                  cursor: 'pointer',
                  background: view.colors.ground,
                }}
              >
                <Picture
                  src={place.picture}
                  fallback={getPlacePlaceholderUri(place.id)}
                  ground={view.colors.ground}
                  style={{ aspectRatio: '1' }}
                />
                <span
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'flex-end',
                    padding: '10px 12px',
                    background: 'linear-gradient(to top, rgba(10,14,24,.72), transparent 55%)',
                    color: '#fff',
                    fontFamily: INTERFACE_FONT,
                    fontWeight: 600,
                    fontSize: 15,
                    textAlign: 'left',
                  }}
                >
                  {place.name}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  )
}

function Outline({ settings, view }: RootStyles & { view: ReadyView }) {
  const colors = settings.colors[settings.theme]
  const openChapter = useOpenChapter(view.book)
  const ranges = getOutlineRanges(view.document.outline, view.chapters)
  const label = (index: number) => {
    const { from, to } = ranges[index]!
    if (view.chapters === 1) {
      const start = view.document.outline[index]!.start
      return `${start.chapter}:${start.verse}`
    }
    return from === to ? `${from}` : `${from}–${to}`
  }
  return (
    <section>
      <Heading settings={settings}>{view.labels.outline}</Heading>
      {view.chapters > 1 && (
        <div aria-hidden="true" style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', gap: 3, height: 10 }}>
            {ranges.map((range, index) => (
              <i
                key={index}
                style={{
                  flex: range.to - range.from + 1,
                  borderRadius: 999,
                  background: view.colors.accent,
                  opacity: index % 2 ? 0.35 : 0.6,
                }}
              />
            ))}
          </div>
        </div>
      )}
      <Well $color={colors.lightGrey}>
        {view.document.outline.map((stage, index) => (
          <button
            key={`${stage.start.chapter}:${stage.start.verse}`}
            type="button"
            onClick={() => openChapter(stage.start.chapter)}
            style={{
              display: 'grid',
              gridTemplateColumns: '56px 1fr',
              gap: 12,
              width: '100%',
              padding: '14px 16px',
              border: 0,
              borderTop: index ? `1px solid ${colors.border}` : undefined,
              background: 'none',
              textAlign: 'left',
              cursor: 'pointer',
            }}
          >
            <span
              style={{
                fontFamily: INTERFACE_FONT,
                fontWeight: 600,
                fontSize: 15,
                color: colors.link,
              }}
            >
              {label(index)}
            </span>
            <span>
              <span
                style={{
                  display: 'block',
                  fontFamily: INTERFACE_FONT,
                  fontWeight: 600,
                  fontSize: 15.5,
                  color: colors.default,
                }}
              >
                {stage.title}
              </span>
              <span
                style={{
                  display: 'block',
                  marginTop: 3,
                  fontFamily: settings.fontFamily,
                  fontSize: 15,
                  lineHeight: 1.55,
                  color: colors.default,
                }}
              >
                {stage.summary}
              </span>
            </span>
          </button>
        ))}
      </Well>
    </section>
  )
}

function Videos({ settings, view }: RootStyles & { view: ReadyView }) {
  const colors = settings.colors[settings.theme]
  // A video plays in the reader's own player, over the page, as at the head of a chapter.
  const [playing, setPlaying] = useState<ResolvedPassageMedia | null>(null)
  if (!view.videos.length) return null
  return (
    <LayoutGroup>
      <section>
        <Heading settings={settings}>{view.labels.watch}</Heading>
        <Well $color={colors.lightGrey}>
          {view.videos.map((video, index) => (
            <button
              key={video.media.editionId}
              type="button"
              onClick={() => setPlaying(video.media)}
              style={{
                display: 'flex',
                gap: 12,
                alignItems: 'center',
                width: '100%',
                padding: 10,
                border: 0,
                borderTop: index ? `1px solid ${colors.border}` : undefined,
                background: 'none',
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              <PassageMediaImage
                item={video.media}
                layoutId={video.media.editionId}
                loading="lazy"
                style={{ flex: 'none', width: 116, aspectRatio: '16 / 9', borderRadius: 8 }}
              />
              <span style={{ minWidth: 0 }}>
                <b
                  style={{
                    display: 'block',
                    fontFamily: INTERFACE_FONT,
                    fontWeight: 600,
                    fontSize: 15,
                    color: colors.default,
                  }}
                >
                  {video.title}
                </b>
                <small
                  style={{ fontFamily: INTERFACE_FONT, fontSize: 12.5, color: colors.tertiary }}
                >
                  {video.detail}
                </small>
              </span>
            </button>
          ))}
        </Well>
      </section>
      <PassageMediaOverlay
        colors={colors}
        placement="inline"
        items={view.videos.map(video => video.media)}
        sections={[]}
        showSections={false}
        sourceItemIds={playing ? [playing.editionId] : []}
        mode={playing ? 'playing' : 'closed'}
        selectedItem={playing}
        onSelect={setPlaying}
        onClose={() => setPlaying(null)}
      />
    </LayoutGroup>
  )
}

/**
 * The timeline of the book's own time: its first event large, the others compact, on one axis in
 * the colour of the book's part. The head stays at the top while the timeline is read, with the
 * year of the event in view and a ruler of the whole span.
 */
const DATES_COLUMN = 80
const DATES_GAP = 22

/** An event's year in Pulp Display, large and bold, its era small under it (or beside it). */
const TimelineYear = ({
  dates,
  language,
  color,
  inline = false,
}: {
  dates: string
  language: 'fr' | 'en'
  color: string
  inline?: boolean
}) => {
  const { main, era } = timelineDateParts(dates, language)
  const span = main.includes('–')
  return (
    <span
      style={{
        display: inline ? 'inline-flex' : 'grid',
        alignItems: 'baseline',
        alignContent: 'start',
        justifyItems: 'end',
        gap: inline ? 5 : 2,
        color,
        textAlign: 'right',
        whiteSpace: inline ? 'nowrap' : undefined,
        overflowWrap: 'anywhere',
      }}
    >
      <b
        style={{
          fontFamily: INTERFACE_FONT,
          fontWeight: 700,
          fontSize: inline ? 34 : span ? 15.5 : 32,
          lineHeight: span && !inline ? 1.15 : 1,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {main}
      </b>
      {era && (
        <small style={{ fontFamily: INTERFACE_FONT, fontSize: inline ? 16 : 15, fontWeight: 600 }}>
          {era}
        </small>
      )}
    </span>
  )
}

/** A screen wide enough to set an event's chapter at the right of its card, as on the site. */
const WIDE_TIMELINE = '(min-width: 640px)'

const useWideTimeline = () => {
  const [wide, setWide] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.(WIDE_TIMELINE).matches === true
  )
  useEffect(() => {
    const query = window.matchMedia?.(WIDE_TIMELINE)
    if (!query) return
    const update = () => setWide(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return wide
}

function Timeline({
  settings,
  view,
  timelineRef,
  onWhen,
  narrow = false,
}: RootStyles & {
  view: ReadyView
  timelineRef: React.RefObject<HTMLElement | null>
  onWhen: () => void
  /** Set on a page of the reading mode spread: narrower than the screen says. */
  narrow?: boolean
}) {
  const colors = settings.colors[settings.theme]
  const send = useReaderIntent()
  const openChapter = useOpenChapter(view.book)
  const wideScreen = useWideTimeline()
  const wide = wideScreen && !narrow
  const { events } = view
  const language = view.document.language
  const [current, setCurrent] = useState(0)
  const itemsRef = useRef<(HTMLDivElement | null)[]>([])
  useEffect(() => {
    const items = itemsRef.current.filter((item): item is HTMLDivElement => Boolean(item))
    if (items.length < 2) return
    // The event in view is the last one whose top has passed the middle of the screen, the
    // first one until any has: the head never shows the end of the book before its start.
    const update = () => {
      const middle = window.innerHeight / 2
      let index = 0
      items.forEach((item, itemIndex) => {
        if (item.getBoundingClientRect().top < middle) index = itemIndex
      })
      setCurrent(index)
    }
    // Any event crossing the middle of the screen calls for a new reading.
    const observer = new IntersectionObserver(update, { rootMargin: '0px 0px -50% 0px' })
    items.forEach(item => observer.observe(item))
    update()
    return () => observer.disconnect()
  }, [events.length])
  if (!events.length) return null
  // The event in view, within the events of the book shown.
  const currentIndex = Math.min(current, events.length - 1)
  const shown = events[currentIndex]!
  const first = events[0]!.year
  const last = events[events.length - 1]!.year
  const position = (year: number) => (last === first ? 0 : ((year - first) / (last - first)) * 100)
  const card = colors.reverse
  const open = (slug: string) =>
    void send({
      kind: 'open',
      origin: 'book-introduction',
      target: { kind: 'timeline-event', slug },
    })
  const yearSpan = (index: number) => {
    const previous = events[index - 1]
    if (!previous) return null
    const gap = events[index]!.year - previous.year
    if (gap < 40 && last - first >= 40) return null
    if (gap < 1) return null
    const years = gap >= 100 ? Math.round(gap / 10) * 10 : gap
    return `≈ ${view.labels.yearsLater.replace('{years}', String(years))}`
  }
  return (
    <section
      ref={timelineRef as React.Ref<HTMLElement>}
      style={{
        background: view.colors.ground,
        color: view.colors.ink,
        margin: `0 -${BLEED}px`,
        padding: `28px ${BLEED}px 26px`,
      }}
    >
      <Label $color={view.colors.ink} $size={12}>
        {view.labels.timelineSubtitle}
      </Label>
      <h2
        style={{
          margin: '6px 0 6px',
          fontFamily: INTERFACE_FONT,
          fontWeight: 700,
          fontSize: scaleFontSize(21, settings.fontSizeScale),
          lineHeight: 1.25,
        }}
      >
        {view.labels.timeline}
      </h2>
      {events.length > 1 && (
        <div
          style={{
            position: 'sticky',
            top: 'var(--header-height, 0px)',
            zIndex: 2,
            background: view.colors.ground,
            margin: `14px -${BLEED}px 0`,
            padding: `10px ${BLEED}px`,
            // The head floats over the events that scroll under it: its shadow falls below only,
            // so the title above and the head read as one block.
            ...floatingShadow,
            clipPath: 'inset(0 0 -40px 0)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, minWidth: 0 }}>
            <TimelineYear
              dates={shown.dates}
              language={language}
              color={view.colors.accent}
              inline
            />
            <span
              style={{
                fontFamily: INTERFACE_FONT,
                fontSize: 13.5,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {shown.title}
            </span>
          </div>
          <div aria-hidden="true" style={{ position: 'relative', height: 18, margin: '8px 8px 0' }}>
            <span
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: 8,
                height: 2,
                background: view.colors.accent,
                opacity: 0.25,
              }}
            />
            <span
              style={{
                position: 'absolute',
                left: 0,
                top: 8,
                height: 2,
                width: `${position(shown.year)}%`,
                background: view.colors.accent,
                transition: 'width .3s ease-out',
              }}
            />
            {events.map((event, index) => (
              <i
                key={event.slug}
                style={{
                  position: 'absolute',
                  top: 5,
                  left: `${position(event.year)}%`,
                  width: 8,
                  height: 8,
                  marginLeft: -4,
                  borderRadius: 4,
                  boxSizing: 'border-box',
                  background: index <= currentIndex ? view.colors.accent : view.colors.ground,
                  border: `2px solid ${view.colors.accent}`,
                }}
              />
            ))}
            <b
              style={{
                position: 'absolute',
                top: 1,
                left: `${position(shown.year)}%`,
                width: 16,
                height: 16,
                marginLeft: -8,
                borderRadius: 8,
                background: view.colors.accent,
                transition: 'left .3s ease-out',
              }}
            />
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontFamily: INTERFACE_FONT,
              fontSize: 11.5,
              opacity: 0.75,
              marginTop: 3,
            }}
          >
            <span>{events[0]!.dates}</span>
            <span>{events[events.length - 1]!.dates}</span>
          </div>
        </div>
      )}
      <div style={{ position: 'relative', display: 'grid', marginTop: 20 }}>
        {events.map((event, index) => {
          const isFirst = index === 0
          const gap = yearSpan(index)
          // On a wide screen the chapter sits at the right of its event, as on the site.
          const chipAtRight = wide && !isFirst
          const chip = (
            <Chip
              color={colors.primary}
              background={colors.lightPrimary}
              onClick={clickEvent => {
                clickEvent.stopPropagation()
                openChapter(event.chapter)
              }}
            >
              {`${view.bookName} ${event.chapter}`}
            </Chip>
          )
          return (
            <div key={event.slug}>
              {gap && (
                <div
                  style={{
                    margin: `-6px 0 12px ${DATES_COLUMN + DATES_GAP}px`,
                    fontFamily: INTERFACE_FONT,
                    fontSize: 12.5,
                    fontStyle: 'italic',
                    opacity: 0.8,
                  }}
                >
                  {gap}
                </div>
              )}
              <div
                ref={item => {
                  itemsRef.current[index] = item
                }}
                data-index={index}
                style={{
                  display: 'grid',
                  gridTemplateColumns: `${DATES_COLUMN}px 1fr`,
                  gap: DATES_GAP,
                  paddingBottom: isFirst ? 26 : 12,
                }}
              >
                <div style={{ paddingTop: isFirst ? 0 : 8 }}>
                  <TimelineYear
                    dates={event.dates}
                    language={language}
                    color={view.colors.accent}
                  />
                </div>
                {/* The card opens the event; its chapter, a tap target of its own inside it, the
                    chapter: a button cannot hold another, so the card is a role="button". */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => open(event.slug)}
                  onKeyDown={keyEvent => {
                    if (keyEvent.key === 'Enter' || keyEvent.key === ' ') {
                      keyEvent.preventDefault()
                      open(event.slug)
                    }
                  }}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: [
                      isFirst || !event.picture ? null : `${wide ? 112 : 88}px`,
                      'minmax(0, 1fr)',
                      chipAtRight ? 'auto' : null,
                    ]
                      .filter(Boolean)
                      .join(' '),
                    gap: isFirst ? 8 : 12,
                    alignItems: 'start',
                    padding: 8,
                    border: 0,
                    borderRadius: radii.card,
                    background: card,
                    textAlign: 'left',
                    cursor: 'pointer',
                    color: colors.default,
                  }}
                >
                  {event.picture && (
                    <Picture
                      src={event.picture}
                      ground={view.colors.ground}
                      style={{ aspectRatio: isFirst ? '16 / 10' : '1', borderRadius: 12 }}
                    />
                  )}
                  <span
                    style={{
                      display: 'grid',
                      gap: 5,
                      padding: isFirst ? '0 6px 4px' : '0 4px 0 0',
                    }}
                  >
                    <span
                      style={{
                        fontFamily: INTERFACE_FONT,
                        fontWeight: 600,
                        fontSize: isFirst ? 17 : 15,
                        lineHeight: 1.35,
                      }}
                    >
                      {event.title}
                    </span>
                    {!chipAtRight && <span style={{ justifySelf: 'start' }}>{chip}</span>}
                  </span>
                  {chipAtRight && <span style={{ padding: '2px 6px 0 0' }}>{chip}</span>}
                </div>
              </div>
            </div>
          )
        })}
      </div>
      <div style={{ marginLeft: DATES_COLUMN + DATES_GAP }}>
        <TextButton color={colors.link} onClick={onWhen}>
          {view.labels.timelineBackToWhen} ↑
        </TextButton>
      </div>
    </section>
  )
}

/**
 * « Pour méditer »: the question that ends the introduction. For whoever sees the assistant, Strobi
 * asks it, and the whole block opens a conversation on it; the reader writes the answer.
 */
function Reflection({
  settings,
  view,
  question,
}: RootStyles & { view: ReadyView; question: string }) {
  const colors = settings.colors[settings.theme]
  const send = useReaderIntent()
  const content = (
    <>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {view.askStrobi && (
          <StrobiAvatar animation="idle" size={26} face="neutral" lookAt={[-0.9, 0.8]} still />
        )}
        <Label $color={colors.link} $size={scaleFontSize(12, settings.fontSizeScale)}>
          {view.labels.reflection}
        </Label>
      </span>
      <span
        style={{
          display: 'block',
          fontFamily: settings.fontFamily,
          fontSize: scaleFontSize(18, settings.fontSizeScale),
          lineHeight: 1.6,
          color: colors.default,
        }}
      >
        {question}
      </span>
      {view.askStrobi && (
        <span
          style={{
            justifySelf: 'start',
            fontFamily: INTERFACE_FONT,
            fontSize: scaleFontSize(14, settings.fontSizeScale),
            fontWeight: 600,
            color: colors.link,
          }}
        >
          {view.labels.askStrobi} →
        </span>
      )}
    </>
  )
  const style: React.CSSProperties = {
    padding: 18,
    display: 'grid',
    gap: 10,
    background: colors.lightPrimary,
    borderRadius: 16,
    border: 0,
    textAlign: 'left',
    width: '100%',
  }
  return view.askStrobi ? (
    <button
      type="button"
      data-print-hide
      onClick={() => void send({ kind: 'ask-book-reflection' })}
      style={{ ...style, cursor: 'pointer', WebkitTapHighlightColor: 'transparent' }}
    >
      {content}
    </button>
  ) : (
    <div data-print-hide style={style}>
      {content}
    </div>
  )
}

function Themes({ settings, view }: RootStyles & { view: ReadyView }) {
  const colors = settings.colors[settings.theme]
  const openChapter = useOpenChapter(view.book)
  if (!view.document.themes.length) return null
  return (
    <section>
      <Heading settings={settings}>{view.labels.themes}</Heading>
      <Well $color={colors.lightGrey}>
        {view.document.themes.map((theme, index) => (
          <div
            key={theme.title}
            style={{
              padding: '14px 16px',
              display: 'grid',
              gap: 6,
              borderTop: index ? `1px solid ${colors.border}` : undefined,
            }}
          >
            <b
              style={{
                fontFamily: INTERFACE_FONT,
                fontWeight: 600,
                fontSize: 15.5,
                color: colors.default,
              }}
            >
              {theme.title}
            </b>
            <p
              style={{
                margin: 0,
                fontFamily: settings.fontFamily,
                fontSize: 15,
                lineHeight: 1.55,
                color: colors.default,
              }}
            >
              {theme.text}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {theme.chapters
                .filter(chapter => chapter.book === view.book)
                .map(chapter => (
                  <Chip
                    key={chapter.chapter}
                    color={colors.primary}
                    background={colors.lightPrimary}
                    onClick={() => openChapter(chapter.chapter)}
                  >
                    {`${view.bookName} ${chapter.chapter}`}
                  </Chip>
                ))}
            </div>
          </div>
        ))}
      </Well>
    </section>
  )
}

/** The page shown in place of a chapter's verses while the reader stands on a Book introduction. */
/**
 * How the book came down to us: its oldest known copy, then the witnesses of the early Church
 * that received it, discussed it or left it out, in the order of time.
 */
function Transmission({ settings, view }: RootStyles & { view: ReadyView }) {
  const colors = settings.colors[settings.theme]
  const transmission = view.document.transmission
  if (!transmission) return null
  const { earliest, canon } = transmission
  // Received in the accent, disputed in ink, absent or set apart in grey.
  const statusColor = (status: (typeof canon)[number]['status']) =>
    status === 'received' ? colors.link : status === 'disputed' ? colors.default : colors.tertiary
  return (
    <section>
      <Heading settings={settings}>{view.labels.transmission}</Heading>
      <Well $color={colors.lightGrey}>
        <div style={{ padding: '14px 16px', display: 'grid', gap: 6 }}>
          <Label $color={colors.tertiary} $size={11.5}>
            {view.labels.transmissionEarliest}
          </Label>
          <b
            style={{
              fontFamily: INTERFACE_FONT,
              fontWeight: 600,
              fontSize: 15.5,
              color: colors.default,
            }}
          >
            {earliest.name}
            <span style={{ fontWeight: 400, color: colors.tertiary }}>{` · ${earliest.date}`}</span>
          </b>
          <p
            style={{
              margin: 0,
              fontFamily: settings.fontFamily,
              fontSize: 15,
              lineHeight: 1.55,
              color: colors.default,
            }}
          >
            {earliest.note}
          </p>
        </div>
        <div
          style={{
            padding: '14px 16px',
            display: 'grid',
            gap: 10,
            borderTop: `1px solid ${colors.border}`,
          }}
        >
          <Label $color={colors.tertiary} $size={11.5}>
            {view.labels.transmissionCanon}
          </Label>
          {canon.map(witness => {
            return (
              <div
                key={`${witness.source}-${witness.year}`}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '44px 1fr auto',
                  gap: 10,
                  alignItems: 'baseline',
                }}
              >
                <span
                  style={{
                    fontFamily: INTERFACE_FONT,
                    fontVariantNumeric: 'tabular-nums',
                    fontSize: 13.5,
                    color: colors.tertiary,
                  }}
                >
                  {witness.year}
                </span>
                <span style={{ display: 'grid', gap: 2 }}>
                  <span
                    style={{
                      fontFamily: INTERFACE_FONT,
                      fontWeight: 600,
                      fontSize: 14.5,
                      color: colors.default,
                    }}
                  >
                    {witness.source}
                  </span>
                  {witness.detail && (
                    <span
                      style={{
                        fontFamily: settings.fontFamily,
                        fontSize: 13.5,
                        lineHeight: 1.45,
                        color: colors.tertiary,
                      }}
                    >
                      {witness.detail}
                    </span>
                  )}
                </span>
                <span
                  style={{
                    fontFamily: INTERFACE_FONT,
                    fontWeight: 600,
                    fontSize: 12.5,
                    color: statusColor(witness.status),
                    whiteSpace: 'nowrap',
                  }}
                >
                  {view.labels.transmissionStatus[witness.status]}
                </span>
              </div>
            )
          })}
        </div>
      </Well>
    </section>
  )
}

export default function BookIntroductionPage({
  settings,
  view,
  spread,
}: RootStyles & {
  view: BookIntroductionView
  /**
   * Reading mode: the opening, its lead and the essentials on the left-hand page, the rest of the
   * introduction on the right-hand one.
   */
  spread?: BookIntroductionSpread
}) {
  const colors = settings.colors[settings.theme] as Theme
  const send = useReaderIntent()
  const pageRef = useRef<HTMLElement | null>(null)
  const whenRef = useRef<HTMLDetailsElement | null>(null)
  const timelineRef = useRef<HTMLElement | null>(null)
  const pressFeedback = usePressFeedback(pageRef, view.status === 'ready')
  useKeptPlace(pageRef, view.book, Boolean(spread) && view.status === 'ready')
  // « Commencer » always opens the first chapter of the book, out of the introduction.
  const start = () => void send({ kind: 'open-chapter', chapter: 1 })

  // The page opens at its top: the reader's container mounts it again for each book.
  useEffect(() => {
    scrollDOMTo(getDOMScrollTarget(pageRef.current), { top: 0 })
  }, [])

  if (view.status !== 'ready') {
    return (
      <div
        ref={pageRef as React.Ref<HTMLDivElement>}
        style={{ padding: '40px 0', textAlign: 'center', display: 'grid', gap: 14 }}
      >
        <h1
          style={{
            margin: 0,
            fontFamily: settings.fontFamily,
            fontWeight: 400,
            fontSize: 32,
            color: colors.default,
          }}
        >
          {view.bookName}
        </h1>
        {view.status !== 'loading' && (
          <p style={{ margin: 0, fontFamily: INTERFACE_FONT, color: colors.tertiary }}>
            {view.status === 'failed' ? view.labels.failed : view.labels.missing}
          </p>
        )}
        {view.status === 'failed' && (
          <TextButton
            color={colors.link}
            onClick={() => void send({ kind: 'retry-book-introduction' })}
          >
            {view.labels.retry}
          </TextButton>
        )}
        {view.status !== 'loading' && (
          <TextButton color={colors.link} onClick={start}>
            {view.labels.start}
          </TextButton>
        )}
      </div>
    )
  }

  const toWhen = () => {
    if (!whenRef.current) return
    whenRef.current.open = true
    whenRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
  const toTimeline = () =>
    timelineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const lead = (
    <p
      style={{
        margin: 0,
        fontFamily: settings.fontFamily,
        fontSize: scaleFontSize(17.5, settings.fontSizeScale),
        lineHeight: 1.75,
        color: colors.default,
      }}
    >
      {view.document.lead}
    </p>
  )
  const essentials = (
    <Essentials
      settings={settings}
      view={view}
      whenRef={whenRef}
      onTimeline={view.events.length ? toTimeline : undefined}
    />
  )
  const rest = (
    <>
      <Gallery settings={settings} view={view} />
      <Outline settings={settings} view={view} />
      <Videos settings={settings} view={view} />
      <Timeline
        settings={settings}
        view={view}
        timelineRef={timelineRef}
        onWhen={toWhen}
        narrow={Boolean(spread)}
      />
      <Themes settings={settings} view={view} />
      <Transmission settings={settings} view={view} />
      {view.document.reflection && (
        <Reflection settings={settings} view={view} question={view.document.reflection} />
      )}
      <button
        type="button"
        data-print-hide
        onClick={start}
        style={{
          border: 0,
          borderRadius: 999,
          background: colors.primary,
          color: colors.reverse,
          padding: '15px 18px',
          fontFamily: INTERFACE_FONT,
          fontWeight: 600,
          fontSize: 16,
          cursor: 'pointer',
          flex: 'none',
        }}
      >
        {view.labels.start}
      </button>
    </>
  )

  if (spread?.pages == 1) {
    // Each page fills the screen: the text keeps the column of the chapters' page.
    const width = spread.paddingLeft * 2 + spread.columnWidth
    const side = spread.paddingLeft + BLEED
    const first = {
      width,
      padding: `0 ${side}px ${spread.paddingBottom}px`,
      '--bleed-left': `${side}px`,
      '--bleed-right': `${side}px`,
    } as React.CSSProperties
    const second = {
      width,
      padding: `${spread.paddingTop}px ${side}px ${spread.paddingBottom}px`,
      '--header-height': `${-spread.paddingTop}px`,
    } as React.CSSProperties
    return (
      <Page
        ref={pageRef as React.Ref<HTMLElement>}
        {...pressFeedback}
        data-book-introduction-spread
        style={{
          flexDirection: 'row',
          gap: 0,
          height: '100%',
          paddingBottom: 0,
          boxSizing: 'border-box',
        }}
      >
        <SpreadPage style={first}>
          <Opening settings={settings} view={view} />
          {lead}
          {essentials}
        </SpreadPage>
        <SpreadPage style={second}>{rest}</SpreadPage>
      </Page>
    )
  }

  if (spread) {
    const half = spread.gutter / 2
    // The left-hand page runs from the screen's edge to the fold, its painting at the top: the
    // text keeps the column of the chapters' pages.
    const left = {
      width: spread.paddingLeft + spread.columnWidth + half,
      padding: `0 ${half + BLEED}px ${spread.paddingBottom}px ${spread.paddingLeft + BLEED}px`,
      '--bleed-left': `${spread.paddingLeft + BLEED}px`,
      '--bleed-right': `${half + BLEED}px`,
    } as React.CSSProperties
    // The right-hand page scrolls from the screen's top to its bottom: its text starts and ends
    // in the room of the running title and the page number, and the timeline's head holds at the
    // very top.
    const right = {
      width: spread.columnWidth,
      padding: `${spread.paddingTop}px ${BLEED}px ${spread.paddingBottom}px`,
      // A sticky head holds inside the scroller's padding: it goes back up by as much to reach
      // the screen's top.
      '--header-height': `${-spread.paddingTop}px`,
    } as React.CSSProperties
    return (
      <Page
        ref={pageRef as React.Ref<HTMLElement>}
        {...pressFeedback}
        data-book-introduction-spread
        style={{
          flexDirection: 'row',
          gap: half,
          height: '100%',
          paddingBottom: 0,
          boxSizing: 'border-box',
        }}
      >
        <SpreadPage style={left}>
          <Opening settings={settings} view={view} />
          {lead}
          {essentials}
        </SpreadPage>
        <SpreadPage style={right}>{rest}</SpreadPage>
      </Page>
    )
  }

  return (
    <Page ref={pageRef as React.Ref<HTMLElement>} {...pressFeedback}>
      <Opening settings={settings} view={view} />
      {lead}
      {essentials}
      {rest}
    </Page>
  )
}
