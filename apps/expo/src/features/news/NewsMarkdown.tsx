import { StreamdownText } from 'react-native-streamdown'
import { useAssistantMarkdownStyle } from '~features/study-assistant/assistantMarkdownStyle'
import { linkifyBibleReferences } from '~features/study-assistant/linkifyBibleReferences'
import { prepareMarkdown } from '~features/study-assistant/markdown'
import { useTheme } from '~themes/ThemeProvider'
import { useOpenNewsLink } from './useOpenNewsLink'

/** An entry's Markdown in the app's reading style; its Bible references open the passage. */
export default function NewsMarkdown({ markdown }: { markdown: string }) {
  const style = useAssistantMarkdownStyle()
  const { colors } = useTheme()
  const openLink = useOpenNewsLink()
  return (
    <StreamdownText
      markdown={linkifyBibleReferences(prepareMarkdown(markdown))}
      flavor="github"
      selectable
      md4cFlags={{ latexMath: false }}
      onLinkPress={({ url }) => openLink(url)}
      markdownStyle={{
        ...style,
        paragraph: { ...style.paragraph, fontSize: 15, lineHeight: 23 },
        list: { ...style.list, fontSize: 15, lineHeight: 23 },
        // An update's sections (Nouveautés, Corrections) read as small titles.
        h3: { color: colors.grey, fontSize: 13 },
      }}
    />
  )
}
