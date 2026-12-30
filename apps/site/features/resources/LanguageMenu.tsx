import SiteLink from '@/components/SiteLink'
import { LanguageMark } from '@/components/SiteThemeControls'
import {
  CONTENT_LANGUAGE_NAMES,
  CONTENT_LANGUAGES,
  type ContentLanguage,
  type LanguagePaths,
} from './contentLanguages'

/** The way from a page to the same one in another language. It works without the script. */
export default function LanguageMenu({
  language,
  paths,
  label,
}: {
  language: ContentLanguage
  paths: LanguagePaths
  /** « Change language », in the language of the page. */
  label: string
}) {
  return (
    <details className="language-menu">
      <summary
        className="language-link"
        aria-label={`${CONTENT_LANGUAGE_NAMES[language]} – ${label}`}
        title={label}
      >
        <LanguageMark locale={language} />
      </summary>
      <ul className="language-menu__list">
        {CONTENT_LANGUAGES.map(other => (
          <li key={other}>
            <SiteLink
              href={paths[other]}
              lang={other}
              hrefLang={other}
              aria-current={other === language ? 'true' : undefined}
            >
              {CONTENT_LANGUAGE_NAMES[other]}
            </SiteLink>
          </li>
        ))}
      </ul>
    </details>
  )
}
