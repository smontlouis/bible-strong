import { TRANSLITERATION_FONT, webFontFamily } from '~helpers/webFontFamily'
import { styled } from 'goober'
import type { CSSProperties, ReactNode } from 'react'

import ResourceIconDOM from '~common/icons/ResourceIconDOM'
import StrobiAvatar from '~features/study-assistant/StrobiAvatar'
import { radii } from '~common/ui/surfaces'
import {
  getEntityAvatarRadius,
  getEntityPortraitGround,
  type EntityPortraitSources,
} from '~features/lexique/entityPortraits'
import type { StrongLexiconChapterEntity } from '~features/resources/strongLexiconAccess'
import type { StrongIdentity } from '~helpers/strongIdentities'
import { resolveUniverseColors } from '~themes/universeColors'
import type {
  FocusStudyTranslations,
  FocusVerseStudy as FocusVerseStudyData,
} from '../focusStudy/focusVerseStudyTypes'
import type { OpenTarget, ReaderIntent, StudyResource } from '../readerIntent/types'
import type { RootStyles } from './BibleDOMWrapper'
import { getChapterEntityAvatar } from './chapterEntityAvatar'
import { INTERFACE_FONT } from './interfaceFont'
import { withColorAlpha } from './themeOverlayColor'
import { useReaderIntent } from './useReaderIntent'
import { isDarkTheme } from './utils'

const ENTITY_AVATAR_SIZE = 40

type Props = RootStyles & {
  study: FocusVerseStudyData
  translations: FocusStudyTranslations
  /** The entities of the chapter, as its end shows them; the study keeps those of its verse. */
  entities: StrongLexiconChapterEntity[]
  portraits: EntityPortraitSources
  /** The version of the reading: a word of the study is read in it. */
  version: string
  /** While annotating, the study stays in view but its links wait. */
  isDisabled?: boolean
}

// Every tap target of the study answers the finger the same way.
const Pressable = styled('button')({
  appearance: 'none',
  border: 0,
  margin: 0,
  font: 'inherit',
  textAlign: 'left',
  cursor: 'pointer',
  WebkitTapHighlightColor: 'transparent',
  transition: 'opacity 180ms ease-out',
  '&:active': { opacity: 0.55 },
})

const ChevronRight = ({ color }: { color: string }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="m9 18 6-6-6-6" />
  </svg>
)

/**
 * What the reader gathers under the verse it holds in focus: the verse in other Bibles, its
 * original words, the people and places it names, the passages read with it, how commentaries
 * begin on it, its topics and the dictionary articles that name it, each a door to its study
 * card or page (ADR-0088).
 */
const FocusVerseStudy = ({
  study,
  translations,
  entities,
  portraits,
  settings,
  version,
  isDisabled,
}: Props) => {
  const sendReaderIntent = useReaderIntent()
  const send = (intent: ReaderIntent) => void sendReaderIntent(intent)
  // What the study names opens from the verse it studies (ADR-0098).
  const open = (target: OpenTarget) =>
    send({ kind: 'open', origin: 'focus-study', target, verseKey: study.verseKey, version })
  const colors = settings.colors[settings.theme]
  const bibleFont = settings.fontFamily
  const hairline = `0.5px solid ${colors.separator}`

  const sectionTitleStyle: CSSProperties = {
    margin: '0 4px',
    fontSize: 13,
    fontWeight: 400,
    color: colors.grey,
  }
  const cardStyle: CSSProperties = {
    background: colors.surface,
    borderRadius: radii.card,
    overflow: 'hidden',
  }
  const rowStyle = (first: boolean): CSSProperties => ({
    display: 'block',
    width: 'calc(100% - 16px)',
    marginLeft: 16,
    padding: '12px 16px 12px 0',
    boxSizing: 'border-box',
    borderTop: first ? 'none' : hairline,
    background: 'transparent',
    color: colors.default,
  })
  const bibleTextStyle: CSSProperties = {
    fontFamily: bibleFont,
    fontSize: 15,
    lineHeight: 1.6,
  }

  const section = (title: string, content: ReactNode) => (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <h3 style={sectionTitleStyle}>{title}</h3>
      {content}
    </section>
  )
  const footer = (label: string, resource: StudyResource) => (
    <Pressable
      type="button"
      onClick={() => send({ kind: 'open-resource', resource, verseKey: study.verseKey })}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        padding: '13px 16px',
        borderTop: hairline,
        background: 'transparent',
        color: colors.link,
        fontSize: 15,
        fontWeight: 500,
      }}
    >
      {label}
      <ChevronRight color={colors.link} />
    </Pressable>
  )
  // While a section loads, its card holds the room of a few lines.
  const placeholder = (lines: number) =>
    section(
      '',
      <div style={{ ...cardStyle, padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {Array.from({ length: lines }, (_, index) => (
          <div
            key={index}
            style={{
              height: 12,
              width: index === lines - 1 ? '60%' : '100%',
              borderRadius: radii.mark,
              background: withColorAlpha(colors.default, 0.06),
            }}
          />
        ))}
      </div>
    )
  const chips = (
    items: { key: string; label: string; target: OpenTarget }[],
    kind: 'nave' | 'dictionary'
  ) => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {items.map(item => (
        <Pressable
          key={item.key}
          type="button"
          onClick={() => open(item.target)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            background: colors.surface,
            borderRadius: radii.pill,
            padding: '8px 14px 8px 10px',
            fontSize: 14,
            color: colors.default,
          }}
        >
          <ResourceIconDOM
            kind={kind}
            size={18}
            color={resolveUniverseColors(colors, kind).foreground}
          />
          {item.label}
        </Pressable>
      ))}
    </div>
  )

  const strongColors = resolveUniverseColors(colors, 'strong')
  const studyVerse = Number(study.verseKey.split('-')[2])
  const verseEntities = entities.filter(entity => entity.verses.includes(studyVerse))
  const hasSeveralVerses = study.studyVerses.length > 1
  const studyIndex = study.studyVerses.indexOf(studyVerse)
  const previousVerse = studyIndex > 0 ? study.studyVerses[studyIndex - 1] : undefined
  const nextVerse = studyIndex >= 0 ? study.studyVerses[studyIndex + 1] : undefined
  const verseArrow = (direction: 'previous' | 'next', verse: number | undefined) => (
    <Pressable
      type="button"
      disabled={verse === undefined}
      aria-label={direction === 'previous' ? translations.previousVerse : translations.nextVerse}
      onClick={() => verse !== undefined && send({ kind: 'study-verse', verse })}
      style={{
        display: 'grid',
        flex: 'none',
        width: 36,
        height: 36,
        placeItems: 'center',
        borderRadius: radii.pill,
        background: colors.surface,
        // At an end the arrow keeps its place, so that the title stays centred.
        opacity: verse === undefined ? 0.35 : 1,
        cursor: verse === undefined ? 'default' : 'pointer',
        transform: direction === 'previous' ? 'scaleX(-1)' : undefined,
      }}
    >
      <ChevronRight color={colors.link} />
    </Pressable>
  )

  const portraitGround = getEntityPortraitGround(isDarkTheme(settings.theme), colors)

  return (
    <div
      style={{
        direction: 'ltr',
        textAlign: 'left',
        margin: '40px -15px 0',
        padding: '24px 16px 32px',
        borderRadius: radii.sheet,
        background: colors.canvas,
        color: colors.default,
        fontFamily: INTERFACE_FONT,
        display: 'flex',
        flexDirection: 'column',
        gap: 28,
        userSelect: 'none',
        WebkitUserSelect: 'none',
        pointerEvents: isDisabled ? 'none' : undefined,
      }}
    >
      {/* In a focus of several verses, the studied one is marked in the text above. */}
      {study.studyVerses.length > 1 && (
        <style>{`#verset-${studyVerse} [data-verse-text] {
          background-color: ${withColorAlpha(colors.primary, 0.1)};
          border-radius: ${radii.mark}px;
          -webkit-box-decoration-break: clone;
          box-decoration-break: clone;
        }`}</style>
      )}
      {/* In a focus of several verses, arrows on each side of the title walk the studied verse. */}
      <div
        role={hasSeveralVerses ? 'group' : undefined}
        aria-label={hasSeveralVerses ? translations.studyVerse : undefined}
        style={{ display: 'flex', alignItems: 'center', gap: 8 }}
      >
        {hasSeveralVerses && verseArrow('previous', previousVerse)}
        <h2
          style={{
            flex: 1,
            margin: '0 4px',
            fontSize: 22,
            fontWeight: 600,
            letterSpacing: '-0.01em',
            textAlign: hasSeveralVerses ? 'center' : undefined,
          }}
        >
          {translations.title}
        </h2>
        {hasSeveralVerses && verseArrow('next', nextVerse)}
      </div>

      {/* Strobi's sheet of the whole focus: nothing is written before the reader asks for it. */}
      {translations.strobiSheet && (
        <Pressable
          type="button"
          onClick={() => send({ kind: 'open-verse-sheet' })}
          style={{
            ...cardStyle,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            width: '100%',
            padding: '10px 14px 10px 10px',
            color: colors.default,
          }}
        >
          <span style={{ display: 'grid', flex: 'none', width: 44, height: 44, placeItems: 'center' }}>
            <StrobiAvatar animation="idle" size={44} face="inspecting" lookAt={[0.3, -0.7]} still />
          </span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontSize: 16, fontWeight: 600 }}>
              {translations.strobiSheet}
            </span>
            {translations.strobiSheetHint && (
              <span style={{ display: 'block', marginTop: 2, fontSize: 13, color: colors.grey }}>
                {translations.strobiSheetHint}
              </span>
            )}
          </span>
          <ChevronRight color={colors.link} />
        </Pressable>
      )}

      {study.versions === undefined
        ? placeholder(4)
        : study.versions.length > 0 &&
          section(
            translations.versions,
            <div style={cardStyle}>
              {study.versions.map((version, index) => (
                // The verse in that version, in a page of its own: the reading keeps its version.
                <Pressable
                  key={version.versionId}
                  type="button"
                  onClick={() =>
                    open({
                      kind: 'endpoint',
                      endpoint: {
                        type: 'verse',
                        verseKeys: [version.verseKey],
                        version: version.versionId,
                      },
                    })
                  }
                  style={rowStyle(index === 0)}
                >
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: colors.tertiary,
                      marginBottom: 4,
                    }}
                  >
                    {version.name}
                  </div>
                  <div style={bibleTextStyle}>{version.text}</div>
                </Pressable>
              ))}
              {footer(
                study.versionsCompared ? translations.compareAll : translations.chooseVersions,
                'compare'
              )}
            </div>
          )}

      {study.words === undefined
        ? placeholder(4)
        : study.words.length > 0 &&
          section(
            translations.words,
            <div style={cardStyle}>
              {study.original && (
                <p
                  style={{
                    margin: 0,
                    padding: '14px 16px',
                    fontFamily: bibleFont,
                    fontSize: 17,
                    lineHeight: 1.6,
                  }}
                >
                  {study.original}
                </p>
              )}
              {study.words.map((word, index) => (
                <Pressable
                  key={`${word.identityKind}:${word.identityCode}`}
                  type="button"
                  onClick={() =>
                    open({
                      kind: 'strong-word',
                      identities: [
                        {
                          kind: word.identityKind as StrongIdentity['kind'],
                          code: word.identityCode,
                        },
                      ],
                    })
                  }
                  style={{
                    ...rowStyle(index === 0 && !study.original),
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '10px 16px 10px 0',
                  }}
                >
                  <span style={{ width: 92, flexShrink: 0, fontSize: 15 }}>{word.word ?? '—'}</span>
                  <span
                    style={{
                      flex: 1,
                      minWidth: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 2,
                    }}
                  >
                    <span style={{ fontFamily: bibleFont, fontSize: 17 }}>{word.original}</span>
                    {(word.transliteration || word.gloss) && (
                      <span style={{ fontSize: 13, color: colors.grey }}>
                        {!!word.transliteration && (
                          <span style={{ fontFamily: webFontFamily(TRANSLITERATION_FONT) }}>
                            {word.transliteration}
                          </span>
                        )}
                        {word.transliteration && word.gloss ? ' · ' : ''}
                        {word.gloss}
                      </span>
                    )}
                  </span>
                  <span
                    style={{
                      flexShrink: 0,
                      fontSize: 12,
                      fontWeight: 600,
                      color: colors.link,
                      background: strongColors.background,
                      borderRadius: radii.pill,
                      padding: '4px 9px',
                    }}
                  >
                    {word.label}
                  </span>
                </Pressable>
              ))}
              {footer(translations.wordsAll, 'strong')}
            </div>
          )}

      {verseEntities.length > 0 &&
        section(
          translations.entities,
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {verseEntities.map(entity => {
              const avatar = getChapterEntityAvatar(entity, portraits)
              return (
                <Pressable
                  key={entity.uniqueName}
                  type="button"
                  onClick={() => open({ kind: 'biblical-entity', entityKey: entity.uniqueName })}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '4px 14px 4px 4px',
                    borderRadius: radii.card,
                    background: colors.surface,
                    color: colors.default,
                    fontFamily: INTERFACE_FONT,
                    fontSize: 15,
                    fontWeight: 600,
                  }}
                >
                  <img
                    src={avatar.src}
                    onError={avatar.onError}
                    loading="lazy"
                    decoding="async"
                    alt=""
                    width={ENTITY_AVATAR_SIZE}
                    height={ENTITY_AVATAR_SIZE}
                    style={{
                      display: 'block',
                      width: ENTITY_AVATAR_SIZE,
                      height: ENTITY_AVATAR_SIZE,
                      objectFit: 'cover',
                      borderRadius: getEntityAvatarRadius(ENTITY_AVATAR_SIZE),
                      background: portraitGround,
                    }}
                  />
                  {entity.name}
                </Pressable>
              )
            })}
          </div>
        )}

      {study.references === undefined
        ? placeholder(3)
        : study.references.length > 0 &&
          section(
            translations.references,
            <div style={cardStyle}>
              {study.references.map((reference, index) => (
                <Pressable
                  key={reference.verseKey}
                  type="button"
                  onClick={() =>
                    open({
                      kind: 'endpoint',
                      endpoint: { type: 'verse', verseKeys: [reference.verseKey] },
                    })
                  }
                  style={rowStyle(index === 0)}
                >
                  <span
                    style={{
                      display: 'block',
                      fontSize: 14,
                      fontWeight: 600,
                      color: colors.link,
                      marginBottom: 3,
                    }}
                  >
                    {reference.title}
                  </span>
                  <span style={{ ...bibleTextStyle, display: 'block', lineHeight: 1.55 }}>
                    {reference.text}
                  </span>
                </Pressable>
              ))}
              {footer(translations.referencesAll, 'reference')}
            </div>
          )}

      {study.commentaries === undefined
        ? placeholder(3)
        : study.commentaries.length > 0 &&
          section(
            translations.commentaries,
            <div style={cardStyle}>
              {study.commentaries.map((commentary, index) => (
                <Pressable
                  key={commentary.projectionId}
                  type="button"
                  onClick={() =>
                    open({ kind: 'commentary-entry', projectionId: commentary.projectionId })
                  }
                  style={rowStyle(index === 0)}
                >
                  <span
                    style={{ display: 'block', fontSize: 14, fontWeight: 600, marginBottom: 4 }}
                  >
                    {commentary.title}{' '}
                    <span style={{ fontWeight: 400, color: colors.grey }}>
                      · {commentary.verses}
                    </span>
                  </span>
                  <span
                    style={{
                      display: '-webkit-box',
                      WebkitLineClamp: 4,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                      fontSize: 15,
                      lineHeight: 1.5,
                    }}
                  >
                    {commentary.text}
                  </span>
                </Pressable>
              ))}
              {footer(translations.commentariesAll, 'commentary')}
            </div>
          )}

      {study.topics === undefined
        ? null
        : study.topics.length > 0 &&
          section(
            translations.topics,
            chips(
              study.topics.map(topic => ({
                key: topic.nameLower,
                label: topic.name,
                target: {
                  kind: 'endpoint',
                  endpoint: { type: 'nave', nameLower: topic.nameLower, labelFallback: topic.name },
                },
              })),
              'nave'
            )
          )}

      {study.dictionary === undefined
        ? null
        : study.dictionary.length > 0 &&
          section(
            translations.dictionary,
            chips(
              study.dictionary.map(entry => ({
                key: `${entry.resourceId}:${entry.entryId}`,
                label: entry.word,
                target: {
                  kind: 'dictionary-article',
                  word: entry.word,
                  entryId: entry.entryId,
                  work: entry.work,
                  resourceId: entry.resourceId,
                  title: entry.title,
                  language: entry.language,
                  ...(entry.correspondenceId && { correspondenceId: entry.correspondenceId }),
                },
              })),
              'dictionary'
            )
          )}
    </div>
  )
}

export default FocusVerseStudy
