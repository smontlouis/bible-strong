import type { ChapterIntro } from '@bible-strong/ai-contract/chapter-intro'

/**
 * The web reads Strobi's chapter introductions from the study assistant only. The desktop takes the
 * shared file instead (`SHARED_ON_DESKTOP`), and reads its installed copy.
 */
export const loadInstalledChapterIntro = async (): Promise<ChapterIntro | null> => null
