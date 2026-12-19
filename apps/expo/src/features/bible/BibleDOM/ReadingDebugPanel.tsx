import type { CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { MIN_COVERAGE, MIN_SECONDS_PER_WORD } from '~features/reading-journal/readingDetection'
import {
  describeReading,
  getRequiredSeconds,
  getSentInFlight,
  type ReadingDebugFeed,
  type ReadingDebugSent,
  type ReadingDebugVisit,
} from './readingDebug'
import type { ReadingMeterSnapshot } from './readingMeter'

type Props = {
  chapterKey: string
  /** The last count of the page; none while the chapter is not measured. */
  frame?: { snapshot: ReadingMeterSnapshot; at: number }
  feed: ReadingDebugFeed
  /** The last summary the page sent. */
  sent?: ReadingDebugSent
  readingLine: number
}

const zoneLine: CSSProperties = {
  position: 'fixed',
  left: 0,
  right: 0,
  borderTop: '1px dashed #e0245e',
}

const percent = (share: number) => `${Math.floor(share * 100)} %`
const seconds = (value: number) => `${Math.ceil(value)} s`

const STATUS = {
  counting: 'actif',
  outOfZone: 'en attente, zone vide',
  idle: 'inactif, 90 s sans geste',
}

const LiveCounts = ({
  snapshot,
  at,
  feed,
  inFlight,
}: {
  snapshot: ReadingMeterSnapshot
  at: number
  feed: ReadingDebugFeed
  inFlight?: ReadingDebugSent
}) => {
  const reading = describeReading(snapshot, feed.stored, at, inFlight)
  const { measure } = reading
  const { visible } = snapshot
  return (
    <>
      <div>
        Chrono : {STATUS[reading.status]}
        {reading.status !== 'idle' && ` · arrêt dans ${reading.idleInSeconds} s`}
        {visible.length > 0 && ` · zone v. ${visible[0]}–${visible.at(-1)} (${visible.length})`}
      </div>
      <div>
        Couverts : {reading.coveredVerses}/{snapshot.verseCount} versets · {measure.coveredWords}/
        {measure.words} mots · {percent(measure.coverage)} (cible {percent(MIN_COVERAGE)})
      </div>
      <div>
        Temps : visite {seconds(snapshot.visitSeconds)} · cumulé {seconds(measure.seconds)} / requis{' '}
        {seconds(reading.requiredSeconds)} ({String(MIN_SECONDS_PER_WORD).replace('.', ',')} s ×{' '}
        {measure.coveredWords})
      </div>
      <div>Prochain envoi : dans {seconds(reading.nextSendInSeconds)} de lecture</div>
      {reading.isReadUnconfirmed && (
        <div style={{ color: '#ffd166', fontWeight: 700 }}>
          Seuil atteint, {inFlight ? 'envoi en cours' : 'pas encore envoyé'}
        </div>
      )}
    </>
  )
}

const LastVisit = ({ chapterKey, visit }: { chapterKey: string; visit?: ReadingDebugVisit }) => {
  if (!visit) return <div>Dernier envoi : aucun</div>
  const { measure } = visit
  return (
    <div style={measure.isRead ? { color: '#7ee2a8', fontWeight: 700 } : undefined}>
      Dernier envoi : {new Date(visit.at).toLocaleTimeString('fr-FR')}
      {visit.chapterKey !== chapterKey && ` · chapitre ${visit.chapterKey}`} · +
      {seconds(visit.seconds)} {visit.isCheckpoint ? '(en cours)' : '(fin de visite)'} →{' '}
      {measure.isRead ? 'LU, le compte repart de zéro' : 'pas encore lu'} (
      {percent(measure.coverage)}, {seconds(measure.seconds)} /{' '}
      {seconds(getRequiredSeconds(measure.coveredWords))})
    </div>
  )
}

/**
 * Shows the counts of the silent reading detection over the page, and the edges of the reading
 * zone, in development builds. It takes no touch: a tap on it would count as an interaction.
 */
const ReadingDebugPanel = ({ chapterKey, frame, feed, sent, readingLine }: Props) =>
  createPortal(
    <div data-print-hide style={{ pointerEvents: 'none' }}>
      {/* The margins of the tracker's IntersectionObserver. */}
      <div style={{ ...zoneLine, top: Math.max(0, Math.round(readingLine)) }} />
      <div style={{ ...zoneLine, bottom: '25%' }} />
      <div
        style={{
          position: 'fixed',
          left: 8,
          right: 8,
          // Above the audio and chapter buttons the application draws over the page.
          bottom: 150,
          zIndex: 9000,
          padding: '6px 8px',
          borderRadius: 8,
          background: 'rgba(20, 20, 28, 0.85)',
          color: '#fff',
          font: '11px/1.4 ui-monospace, Menlo, monospace',
        }}
      >
        <div style={{ fontWeight: 700 }}>
          Debug lecture · {chapterKey}
          {frame && ` · ${frame.snapshot.words} mots`}
        </div>
        {frame ? (
          <LiveCounts
            snapshot={frame.snapshot}
            at={frame.at}
            feed={feed}
            inFlight={getSentInFlight(sent, chapterKey, feed)}
          />
        ) : (
          <div>Pas de mesure (sélection, passage isolé ou lecteur en arrière-plan)</div>
        )}
        <LastVisit chapterKey={chapterKey} visit={feed.lastVisit} />
      </div>
    </div>,
    document.body
  )

export default ReadingDebugPanel
