import SiteLink from '@/components/SiteLink'
import {
  applyStoredThemeScript,
  ThemeToggle,
  useThemePreference,
} from '@/components/SiteThemeControls'
import type { ReactNode } from 'react'
import ExploreMenu from '../resources/ExploreMenu'
import LanguageMenu from '../resources/LanguageMenu'
import type { Breadcrumb } from '../resources/resourceHead'
import { RESOURCE_SECTIONS } from '../resources/sections'
import type { KidsLanguagePaths } from './kids.functions'
import type { KidsLanguage } from './kidsLanguages'
import KidsLogo from './KidsLogo'
import { buildKidsPath, KIDS_NAME } from './kidsRoutes'
import { KIDS_MESSAGES } from './messages'

// Pages are kept for everyone, so the stored theme is applied in the browser, before the
// first paint.
const applyStoredTheme = applyStoredThemeScript('theme')

/**
 * The frame of the children's pages: the header of the site in the painted colours of the
 * section. The other sections exist in French and English only, so their menu and their links
 * are left out of a page in another language (ADR-0134).
 */
export default function KidsShell({
  language,
  languagePaths,
  appUrl,
  breadcrumbs,
  hero,
  children,
}: {
  language: KidsLanguage
  languagePaths: KidsLanguagePaths
  /** The same page in the application, or the section itself. */
  appUrl: string
  breadcrumbs?: Breadcrumb[]
  /** The painted opening of the entry page, as wide as the window. */
  hero?: ReactNode
  children: ReactNode
}) {
  const messages = KIDS_MESSAGES[language]
  const [theme, changeTheme] = useThemePreference()
  const siteLanguage = language === 'fr' || language === 'en' ? language : undefined

  return (
    <div className="resource-shell kids-shell" data-theme={theme} suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: applyStoredTheme }} />
      <header className="resource-header sticky top-0 z-10">
        <div className="kids-header">
          <div className="kids-header__brand">
            <SiteLink href={language === 'fr' ? '/fr' : '/'} aria-label={messages.siteHome}>
              <img src="/images/icon-144.png" alt="" width={28} height={28} />
            </SiteLink>
            <SiteLink href={buildKidsPath(language)} aria-label={KIDS_NAME}>
              <KidsLogo />
            </SiteLink>
            {siteLanguage && <ExploreMenu section="kids" />}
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
            <LanguageMenu
              language={language}
              paths={languagePaths}
              label={messages.languages}
            />
          </div>
        </div>
      </header>
      <main>
        {hero}
        <div className="kids-page">
          {breadcrumbs && breadcrumbs.length > 1 && (
            <nav className="resource-breadcrumbs" aria-label={messages.breadcrumbs}>
              <ol>
                {breadcrumbs.map((breadcrumb, index) => (
                  <li key={breadcrumb.label + index}>
                    {breadcrumb.path && index < breadcrumbs.length - 1 ? (
                      <SiteLink href={breadcrumb.path}>{breadcrumb.label}</SiteLink>
                    ) : (
                      <span aria-current="page">{breadcrumb.label}</span>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
          )}
          {children}
          <aside className="kids-invite">
            <div>
              <h2>{messages.inviteTitle}</h2>
              <p>{messages.inviteBody}</p>
            </div>
            <a className="resource-cta" href={appUrl}>
              {messages.openApp}
            </a>
          </aside>
        </div>
      </main>
      <footer className="resource-footer kids-footer">
        {siteLanguage && (
          <ul className="resource-footer__sections">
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
