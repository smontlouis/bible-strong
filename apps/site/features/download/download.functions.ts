import { createServerFn } from '@tanstack/react-start'
import { fetchDesktopRelease } from './desktopRelease'

/** What the download page says of the latest desktop version. */
export type DesktopReleaseSummary = {
  version: string
  publishedAt?: string
  notesUrl: string
  /** It has a native installer for Windows on ARM: the page offers it beside the x64 one. */
  windowsArm64?: boolean
}

/** The latest published desktop version; nothing when GitHub does not answer. */
export const loadDesktopRelease = createServerFn({ method: 'GET' }).handler(
  async (): Promise<DesktopReleaseSummary | null> => {
    const release = await fetchDesktopRelease()
    if (!release) return null
    return {
      version: release.version,
      ...(release.publishedAt && { publishedAt: release.publishedAt }),
      notesUrl: release.notesUrl,
      ...(release.files['windows-arm64'] && { windowsArm64: true }),
    }
  }
)
