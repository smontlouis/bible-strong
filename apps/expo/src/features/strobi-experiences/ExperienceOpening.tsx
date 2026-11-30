import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Box, { TouchableBox } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { useResourceAccess } from '~features/resources/resourceAccess'
import { loadBibleVerseTexts } from '~features/resources/resourceQueries'
import type { ReadingContext } from '~features/study-assistant/conversations'
import { useDefaultBibleVersion } from '~state/useDefaultBibleVersion'
import {
  chosenPassage,
  experienceLanguage,
  experienceOf,
  type ExperiencePassage,
} from './experienceContext'
import {
  experienceKeys,
  getStrobiExperience,
  replyKey,
  SUGGESTED_VERSE_KEYS,
  type ExperienceReply,
} from './experiences'
import { withPassageText } from './experiencePassage'
import { useExperienceAnswer } from './useExperienceAnswer'
import { useTodaysVerse } from './useTodaysVerse'

/** The text of the passage a conversation was opened on, in the version it was read in. */
function usePassageText(passage: ExperiencePassage | null, language: 'fr' | 'en') {
  const resources = useResourceAccess()
  const fallback = useDefaultBibleVersion()
  const version = passage?.version ?? fallback
  return useQuery({
    queryKey: ['strobi-experience-passage', passage, version],
    enabled: Boolean(passage),
    staleTime: Infinity,
    queryFn: () =>
      withPassageText(
        passage!,
        version,
        (versionId, keys) => loadBibleVerseTexts(resources, versionId, keys),
        language
      ),
  }).data
}

function PassageWell({ passage }: { passage: ExperiencePassage }) {
  return (
    <Box className="bg-light-grey mt-4 rounded-[12px] px-4 py-3">
      {!!passage.text && <Text className="text-[16px] leading-[24px]">{passage.text}</Text>}
      <Text className="text-grey mt-1 text-[13px]">
        {passage.reference}
        {passage.version ? ` (${passage.version})` : ''}
      </Text>
    </Box>
  )
}

/**
 * Strobi's first message in an experience, written by the app: it stands at the top of the
 * conversation, above the reader's answers, with the verse a Lectio or a prayer is about.
 */
export function ExperienceOpening({ context }: { context: ReadingContext }) {
  const { t } = useTranslation()
  const id = experienceOf(context)
  // Only a Lectio or a prayer shows its verse here; elsewhere the reader's answer names it.
  const passage = id && getStrobiExperience(id).chooser ? chosenPassage(context) : null
  const read = usePassageText(passage, experienceLanguage(context))
  if (!id) return null
  const keys = experienceKeys(id)
  return (
    <Box className="pb-5 pt-6">
      <Text className="text-grey text-[12px] font-semibold uppercase tracking-[1px]">
        {t(keys.title)}
      </Text>
      {keys.lines.map(key => (
        <Text key={key} className="mt-2 text-[18px] leading-[26px]">
          {t(key)}
        </Text>
      ))}
      {!!passage && <PassageWell passage={read ?? passage} />}
    </Box>
  )
}

function Reply({
  label,
  hint,
  disabled,
  onPress,
}: {
  label: string
  hint?: string
  disabled: boolean
  onPress: () => void
}) {
  return (
    <TouchableBox
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className="bg-light-grey flex-row items-center gap-3 rounded-[12px] px-4 py-3"
    >
      <FeatherIcon name="corner-down-right" size={15} color="grey" />
      <Text className="flex-1 text-[15px] leading-[20px]">{label}</Text>
    </TouchableBox>
  )
}

/**
 * The answers offered under an experience's opening, before its first question. A Lectio or a
 * prayer first asks for its verse: the verse of the day, or another (three suggestions, or a
 * reference typed in the composer). Nothing here is sent until the reader picks an answer or a
 * verse; a reply that names what only the reader can give (« Mon passage ») opens the composer.
 */
export function ExperienceReplies({
  context,
  disabled,
  onAnswer,
  onCompose,
}: {
  context: ReadingContext
  disabled: boolean
  /** The first question, with the pin it goes with (now holding the chosen passage). */
  onAnswer: (text: string, pin: ReadingContext) => void
  onCompose: () => void
}) {
  const { t } = useTranslation()
  const { resolve, withPassage } = useExperienceAnswer()
  const day = useTodaysVerse()
  const [other, setOther] = useState(false)
  const [pending, setPending] = useState(false)
  const id = experienceOf(context)
  if (!id) return null
  const experience = getStrobiExperience(id)
  const busy = disabled || pending
  const answer = (text: string) => {
    setPending(true)
    void resolve(text, context)
      .then(pin => onAnswer(text, pin))
      .finally(() => setPending(false))
  }
  const press = (reply: ExperienceReply) =>
    reply.kind === 'compose' ? onCompose() : answer(t(replyKey(id, reply)))

  if (!experience.chooser)
    return (
      <Box className="mt-4 gap-2" accessibilityLabel={t('strobiExperiences.answers')}>
        {experience.replies.map(reply => (
          <Reply
            key={reply.key}
            label={t(replyKey(id, reply))}
            disabled={busy}
            onPress={() => press(reply)}
          />
        ))}
      </Box>
    )

  if (!other)
    return (
      <Box className="mt-4 gap-2">
        {day && (
          <TouchableBox
            accessibilityRole="button"
            accessibilityLabel={`${t('strobiExperiences.chooser.verseOfDay')} · ${day.reference}`}
            accessibilityState={{ disabled: busy }}
            disabled={busy}
            onPress={() => onAnswer(day.reference, withPassage(context, day))}
            className="bg-light-grey rounded-[12px] px-4 py-3"
          >
            <Text className="text-grey text-[12px] font-semibold uppercase tracking-[1px]">
              {t('strobiExperiences.chooser.verseOfDay')}
            </Text>
            <Text className="mt-1 text-[16px] leading-[24px]">{day.text}</Text>
            <Text className="text-grey mt-1 text-[13px]">
              {day.reference} ({day.version})
            </Text>
          </TouchableBox>
        )}
        <Reply
          label={t('strobiExperiences.chooser.other')}
          disabled={busy}
          onPress={() => setOther(true)}
        />
      </Box>
    )

  return (
    <Box className="mt-4">
      {/* The reader's choice and Strobi's question, shown here only: nothing was sent yet. */}
      <Box className="bg-light-grey mb-4 max-w-[85%] self-end rounded-[16px] px-4 py-[10px]">
        <Text>{t('strobiExperiences.chooser.other')}</Text>
      </Box>
      <Text className="text-[18px] leading-[26px]">{t('strobiExperiences.chooser.which')}</Text>
      <Box className="mt-4 gap-2">
        {SUGGESTED_VERSE_KEYS.map(key => (
          <Reply key={key} label={t(key)} disabled={busy} onPress={() => answer(t(key))} />
        ))}
      </Box>
    </Box>
  )
}
