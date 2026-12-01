import { TouchableOpacity } from 'react-native'
import { useTranslation } from 'react-i18next'
import { HStack } from '~common/ui/Box'
import Text from '~common/ui/Text'
import useLogin from '~helpers/useLogin'
import { requestAssistantConversation } from './assistantLaunch'
import { useAssistantAccessible } from './assistantConfig'
import type { ReadingContext } from './conversations'
import StrobiAvatar from './StrobiAvatar'

/**
 * Strobi's door at the head of a study page (a Strong word, a person, a place, a dictionary
 * article, a Nave topic, a timeline event), as the reader has one at the head of a chapter. It
 * opens a new conversation pinned to the page, Strobi asking what the reader wants to know about
 * `subject`: nothing is sent, and no question counted, before the reader answers. It shows even
 * with the bubble put away, so that Strobi stays at hand where the reader studies.
 */
export default function AskStrobiPill({
  context,
  subject,
  className,
}: {
  context: ReadingContext | null
  /** What the page is about, as the reader reads it: a word, a name, a title. */
  subject: string
  className?: string
}) {
  const { t } = useTranslation()
  const { isLogged, user } = useLogin()
  const accessible = useAssistantAccessible(isLogged ? user.id : null)
  if (!accessible || !context || !subject) return null

  const ask = () =>
    requestAssistantConversation(
      { ...context, opening: t('assistant.askAbout.opening', { subject }).slice(0, 500) },
      context.label
    )

  return (
    <HStack className={className}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={t('assistant.askAbout.label', { subject })}
        onPress={ask}
        activeOpacity={0.55}
      >
        <HStack className="items-center gap-[8px] rounded-full bg-surface py-[5px] pl-[6px] pr-[14px]">
          <StrobiAvatar animation="idle" size={28} face="happy" lookAt={null} still />
          <Text className="text-[15px] font-semibold">{t('assistant.askAbout.button')}</Text>
        </HStack>
      </TouchableOpacity>
    </HStack>
  )
}
