import SiteLink from '@/components/SiteLink'
import type { ReactNode } from 'react'
import { useCurrentLocale, useI18n } from '../locales'
import { resourceSection, type ResourceSectionKey } from '../features/resources/sections'
import { WORLD } from '../features/resources/ExploreMenu'

const IMAGES = '/images/landing'

/** The figures of the Atlas, side by side as on its own page. */
const ATLAS_FIGURES = ['abraham', 'esther', 'daniel', 'paul', 'elijah'] as const

/** Four paintings of the timeline, in the order of the story. */
const TIMELINE_PERIODS = [1, 3, 6, 9] as const

function Tile({
  name,
  href,
  title,
  body,
  children,
}: {
  name: ResourceSectionKey | 'world'
  href: string
  title: string
  body: string
  children: ReactNode
}) {
  return (
    <li className={`explore-tile explore-tile--${name}`}>
      {/* The whole tile is the link; its name is the title alone. */}
      <SiteLink className="explore-tile__link" href={href} aria-describedby={`explore-${name}`}>
        <h3>
          {title} <span aria-hidden="true">→</span>
        </h3>
      </SiteLink>
      <p id={`explore-${name}`}>{body}</p>
      <div className="explore-tile__picture" aria-hidden="true">
        {children}
      </div>
    </li>
  )
}

const Picture = ({ src, width, height }: { src: string; width: number; height: number }) => (
  <img src={src} alt="" width={width} height={height} loading="lazy" />
)

/**
 * What the site offers to explore without the app: every public section and Bible Strong World,
 * each on a tile that leads to it. The section follows the scroll of the page, never holds it.
 */
export default function LandingExplore() {
  const t = useI18n()
  const locale = useCurrentLocale()
  const section = (key: ResourceSectionKey) => ({
    name: key,
    href: resourceSection(key).path(locale),
    title: resourceSection(key).label[locale],
  })

  return (
    <ul className="explore-grid">
      <Tile {...section('atlas')} body={t('home.explore.atlas')}>
        {ATLAS_FIGURES.map(figure => (
          <Picture key={figure} src={`${IMAGES}/atlas-${figure}.webp`} width={520} height={520} />
        ))}
      </Tile>
      <Tile {...section('timeline')} body={t('home.explore.timeline')}>
        {TIMELINE_PERIODS.map(period => (
          <Picture key={period} src={`${IMAGES}/timeline-${period}.webp`} width={560} height={560} />
        ))}
      </Tile>
      <Tile {...section('bible')} body={t('home.explore.bible')}>
        <Picture src={`${IMAGES}/comparisons-universe.webp`} width={900} height={600} />
      </Tile>
      <Tile {...section('strong')} body={t('home.explore.strong')}>
        <Picture src={`${IMAGES}/lexicon-universe.webp`} width={1000} height={1050} />
      </Tile>
      <Tile {...section('dictionary')} body={t('home.explore.dictionary')}>
        <Picture src={`${IMAGES}/dictionary-universe-v2.webp`} width={1000} height={800} />
      </Tile>
      <Tile {...section('nave')} body={t('home.explore.nave')}>
        <Picture src={`${IMAGES}/themes-universe-v2.webp`} width={900} height={1000} />
      </Tile>
      <Tile {...section('commentary')} body={t('home.explore.commentary')}>
        <Picture src={`${IMAGES}/commentaries-universe-v2.webp`} width={1000} height={667} />
      </Tile>
      <Tile
        {...section('confessions')}
        title={t('home.explore.confessions.title')}
        body={t('home.explore.confessions')}
      >
        <Picture src="/images/confessions/table.webp" width={720} height={720} />
      </Tile>
      <Tile {...section('kids')} title="Bible Strong Kids" body={t('home.explore.kids')}>
        <Picture src="/images/kids/banner.webp" width={1200} height={800} />
      </Tile>
      <Tile
        name="world"
        href={WORLD.href}
        title="Bible Strong World"
        body={t('home.explore.world')}
      >
        <Picture src={`${IMAGES}/world-map.webp`} width={1200} height={676} />
      </Tile>
    </ul>
  )
}
