import SiteLink from '@/components/SiteLink'
import {
  applyStoredThemeScript,
  ThemeToggle,
  useThemePreference,
} from '@/components/SiteThemeControls'
import { Flag } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ContentLanguage, LanguagePaths } from '../resources/contentLanguages'
import ExploreMenu from '../resources/ExploreMenu'
import LanguageMenu from '../resources/LanguageMenu'
import { absoluteSiteUrl, HOME_PATHS } from '../resources/publicSite'
import type { Breadcrumb } from '../resources/resourceHead'
import { RESOURCE_SECTIONS } from '../resources/sections'
import { CONFESSIONS_MESSAGES, fillConfessions } from './messages'

/** The address the site already gives in its legal pages. */
const REPORT_EMAIL = 'stephane@lestudio316.com'

/** A letter that already says which page is meant, in the language of the page. */
const reportUrl = (language: ContentLanguage, page: string, path: string): string => {
  const messages = CONFESSIONS_MESSAGES[language]
  const subject = fillConfessions(messages.reportSubject, { page })
  const body = fillConfessions(messages.reportBody, { url: absoluteSiteUrl(path) })
  return `mailto:${REPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

// Pages are kept for everyone, so the stored theme is applied in the browser, before the
// first paint.
const applyStoredTheme = applyStoredThemeScript('theme')

/**
 * The frame of the section, the one of the resource pages in the seven languages of the content.
 * The other sections exist in French and English only, so their menu and their links are left out
 * of a page in another language (ADR-0136).
 */
export default function ConfessionsShell({
  language,
  languagePaths,
  path,
  name,
  appUrl,
  breadcrumbs,
  children,
}: {
  language: ContentLanguage
  languagePaths: LanguagePaths
  path: string
  /** What the page is about, for a reader who reports a mistake. */
  name: string
  /** The same page in the application. */
  appUrl: string
  breadcrumbs?: Breadcrumb[]
  children: ReactNode
}) {
  const messages = CONFESSIONS_MESSAGES[language]
  const [theme, changeTheme] = useThemePreference()
  const siteLanguage = language === 'fr' || language === 'en' ? language : undefined

  return (
    <div className="resource-shell" data-theme={theme} suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: applyStoredTheme }} />
      <header className="resource-header sticky top-0 z-10">
        <div className="relative mx-auto flex h-16 max-w-[760px] items-center justify-between gap-3 px-5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <SiteLink
              className="flex min-w-0 shrink-0 items-center gap-2.5 font-semibold"
              href={HOME_PATHS[siteLanguage ?? 'en']}
              aria-label={messages.siteHome}
            >
              <img
                src="/images/icon-144.png"
                alt=""
                width={28}
                height={28}
                className="size-7 shrink-0 rounded-full"
              />
              <span className="truncate max-[640px]:sr-only">Bible Strong</span>
            </SiteLink>
            {siteLanguage && <ExploreMenu section="confessions" />}
          </div>
          <div className="landing-nav__actions resource-header__actions shrink-0">
            <a className="resource-cta" href={appUrl}>
              {messages.openApp}
            </a>
            <ThemeToggle
              value={theme}
              onChange={changeTheme}
              label={messages.theme.label}
              labels={messages.theme}
            />
            <LanguageMenu language={language} paths={languagePaths} label={messages.languages} />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[760px] px-5 pb-20 pt-8 md:pt-10">
        {breadcrumbs && (
          <nav className="resource-breadcrumbs" aria-label={messages.breadcrumbs}>
            <ol>
              {breadcrumbs.map(({ label, path: step }) => (
                <li key={label}>
                  {step ? (
                    <SiteLink href={step}>{label}</SiteLink>
                  ) : (
                    <span aria-current="page">{label}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        {children}
        <aside className="confessions-report">
          <Flag size={18} strokeWidth={1.8} aria-hidden="true" />
          <p>
            {messages.reportLead}{' '}
            <a className="resource-link font-semibold" href={reportUrl(language, name, path)}>
              {messages.report}
            </a>
          </p>
        </aside>
        <aside className="resource-invite confessions-invite">
          <h2 className="text-lg font-semibold">{messages.inviteTitle}</h2>
          <p className="mt-1.5">{messages.inviteBody}</p>
          <a className="resource-cta mt-4" href={appUrl}>
            {messages.openApp}
          </a>
        </aside>
      </main>
      <footer className="resource-footer mx-auto max-w-[760px] px-5 py-10 text-sm">
        {siteLanguage && (
          <ul className="resource-footer__sections mb-6">
            {RESOURCE_SECTIONS.map(entry => (
              <li key={entry.key}>
                <SiteLink href={entry.path(siteLanguage)}>{entry.label[siteLanguage]}</SiteLink>
              </li>
            ))}
          </ul>
        )}
        <p className="resource-muted">{messages.footer}</p>
      </footer>
    </div>
  )
}
