import type { HrefObject } from 'expo-router'
import { Streamdown, defaultRemarkPlugins } from 'streamdown'
import PassageLink from '~features/study-assistant/PassageLink.web'
import remarkBibleLinks from '~features/study-assistant/remarkBibleLinks'
import { prepareMarkdown, safeLink } from '~features/study-assistant/markdown'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { useTheme } from '~themes/ThemeProvider'
import '~features/study-assistant/assistant-markdown.css'
import './news-markdown.css'

const PASSAGE = 'https://bible-strong.app/assistant-passage/'

/** An entry's Markdown in the app's reading style; its Bible references open the passage. */
export default function NewsMarkdown({ markdown }: { markdown: string }) {
  const { colors } = useTheme()
  const push = usePushRouteOnce()
  return (
    <div className="study-assistant-markdown news-markdown" style={{ color: colors.default }}>
      <Streamdown
        controls={false}
        remarkPlugins={[...Object.values(defaultRemarkPlugins), remarkBibleLinks]}
        components={{
          img: () => null,
          a: ({ href, children }) => {
            if (href?.startsWith(PASSAGE)) {
              try {
                return (
                  <PassageLink osis={decodeURIComponent(href.slice(PASSAGE.length))}>
                    {children}
                  </PassageLink>
                )
              } catch {
                return <span>{children}</span>
              }
            }
            if (href?.startsWith('/'))
              return (
                <a
                  href={href}
                  onClick={event => {
                    event.preventDefault()
                    push({ pathname: href as HrefObject['pathname'] })
                  }}
                >
                  {children}
                </a>
              )
            const url = href ? safeLink(href) : undefined
            return url ? (
              <a href={url} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            ) : (
              <span>{children}</span>
            )
          },
        }}
      >
        {prepareMarkdown(markdown)}
      </Streamdown>
    </div>
  )
}
