export const studyEntityTypes = [
  'verse',
  'note',
  'study',
  'strong',
  'nave',
  'dictionary',
  'externalLink',
  'annotation',
  'word',
] as const

export type StudyEntityType = (typeof studyEntityTypes)[number]

export type StudyEntityDisplay = {
  typeLabel: string
  title: string
  subtitle?: string
  description?: string
  chip?: string
}

export type StudyEntityEndpoint = {
  type: StudyEntityType
  [key: string]: unknown
}

export type StudyEntityEmbedPayload = {
  schemaVersion: 1
  endpoint: StudyEntityEndpoint
  fallback: StudyEntityDisplay
  display: StudyEntityDisplay
}

type ConverterOperation = {
  attributes?: Record<string, unknown>
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isEntityType = (value: unknown): value is StudyEntityType =>
  typeof value === 'string' && studyEntityTypes.includes(value as StudyEntityType)

const namedHtmlEntities: Record<string, string> = {
  amp: '&',
  apos: "'",
  gt: '>',
  lt: '<',
  nbsp: '\u00a0',
  quot: '"',
}

const decodeHtmlEntities = (value: string): string =>
  value.replace(/&(#(?:x[\da-f]+|\d+)|[a-z]+);/giu, (entity, code: string) => {
    if (!code.startsWith('#')) return namedHtmlEntities[code.toLowerCase()] ?? entity
    const isHexadecimal = code[1]?.toLowerCase() === 'x'
    const codePoint = Number.parseInt(code.slice(isHexadecimal ? 2 : 1), isHexadecimal ? 16 : 10)
    if (!Number.isFinite(codePoint) || codePoint < 0 || codePoint > 0x10ffff) return entity
    return String.fromCodePoint(codePoint)
  })

const readOptionalText = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? decodeHtmlEntities(value.trim()) : undefined

const readDisplay = (value: unknown): StudyEntityDisplay | null => {
  if (!isRecord(value)) return null
  const typeLabel = readOptionalText(value.typeLabel)
  const title = readOptionalText(value.title)
  if (!typeLabel || !title) return null

  return {
    typeLabel,
    title,
    ...(readOptionalText(value.subtitle) && { subtitle: readOptionalText(value.subtitle) }),
    ...(readOptionalText(value.description) && {
      description: readOptionalText(value.description),
    }),
    ...(readOptionalText(value.chip) && { chip: readOptionalText(value.chip) }),
  }
}

export const readStudyEntityPayload = (value: unknown): StudyEntityEmbedPayload | null => {
  if (!isRecord(value) || value.schemaVersion !== 1 || !isRecord(value.endpoint)) return null
  if (!isEntityType(value.endpoint.type)) return null

  const fallback = readDisplay(value.fallback)
  const display = readDisplay(value.display) ?? fallback
  if (!fallback || !display) return null

  return {
    schemaVersion: 1,
    endpoint: { ...value.endpoint, type: value.endpoint.type },
    fallback,
    display,
  }
}

export const serializeStudyEntityPayload = (payload: StudyEntityEmbedPayload): string =>
  encodeURIComponent(JSON.stringify(payload))

export const deserializeStudyEntityPayload = (value: string): StudyEntityEmbedPayload | null => {
  try {
    return readStudyEntityPayload(JSON.parse(decodeURIComponent(value)))
  } catch {
    return null
  }
}

const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>'"]/gu,
    character =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]!,
  )

const normalizeText = (value: string): string => value.replace(/\s+/gu, ' ').trim().toLowerCase()

const getDescription = (payload: StudyEntityEmbedPayload): string | undefined => {
  const { endpoint, display } = payload
  if (endpoint.type === 'externalLink') return readOptionalText(endpoint.url)
  if (endpoint.type !== 'annotation' && endpoint.type !== 'word') return undefined
  if (!display.description) return undefined

  const description = normalizeText(display.description)
  return [display.typeLabel, display.title].some(value => normalizeText(value) === description)
    ? undefined
    : display.description
}

const getSafeExternalUrl = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : undefined
  } catch {
    return undefined
  }
}

export const getStudyEntityLink = (
  payload: StudyEntityEmbedPayload,
): { href: string; external?: true } | undefined => {
  if (payload.endpoint.type === 'externalLink') {
    const href = getSafeExternalUrl(payload.endpoint.url)
    return href ? { href, external: true } : undefined
  }
  if (payload.endpoint.type === 'study') {
    const studyId = readOptionalText(payload.endpoint.studyId)
    return studyId ? { href: `/studies/${encodeURIComponent(studyId)}` } : undefined
  }
  return undefined
}

const drawIcon = (path: string): string =>
  `<svg class="study-source__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`

const drawLetter = (letter: string): string =>
  `<span class="study-source__icon study-source__icon--letter" aria-hidden="true">${letter}</span>`

const passageIcon = drawIcon(
  'M2 4.5A3.5 3.5 0 0 1 5.5 1H11v18H5.5A3.5 3.5 0 0 0 2 22.5zM22 4.5A3.5 3.5 0 0 0 18.5 1H13v18h5.5a3.5 3.5 0 0 1 3.5 3.5z',
)

const sourceIcons: Record<StudyEntityType | 'commentary', string> = {
  verse: passageIcon,
  annotation: passageIcon,
  note: drawIcon(
    'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h6',
  ),
  study: drawIcon(
    'M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5zM16 8 2 22M17.5 15H9',
  ),
  externalLink: drawIcon(
    'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  ),
  strong: drawLetter('א'),
  dictionary: drawLetter('A'),
  word: drawLetter('A'),
  nave: drawLetter('N'),
  commentary: drawLetter('C'),
}

/** The kind of what a quotation comes from, told by its color and its icon. */
export const readQuoteKind = (source: unknown): StudyEntityType | 'commentary' | undefined => {
  if (!isRecord(source)) return 'verse'
  const { origin } = source
  if (!isRecord(origin)) return undefined
  if (origin.type === 'commentary') return 'commentary'
  const type = isRecord(origin.endpoint) ? origin.endpoint.type : undefined
  return isEntityType(type) ? type : undefined
}

/** The line under the words: where they come from. Escapes what it is given. */
export const renderStudySource = (
  kind: StudyEntityType | 'commentary' | undefined,
  name: string,
  details: string[],
): string => `<span class="study-source">${kind ? sourceIcons[kind] : ''}<strong class="study-source__name">${escapeHtml(name)}</strong>${
  details.length
    ? `<span class="study-source__detail">${details.map(escapeHtml).join(' · ')}</span>`
    : ''
}</span>`

const getMeta = (display: StudyEntityDisplay): string[] =>
  [display.chip, display.subtitle].filter(
    (value, index, all): value is string =>
      Boolean(value) &&
      normalizeText(value!) !== normalizeText(display.title) &&
      all.indexOf(value) === index,
  )

export const renderStudyEntityBlock = (value: unknown): string => {
  const payload = readStudyEntityPayload(value)
  if (!payload) {
    return '<span class="block-entity block-entity--unsupported" role="note">Référence indisponible</span>'
  }

  const { endpoint, display } = payload
  const description = getDescription(payload)
  const serializedPayload = serializeStudyEntityPayload(payload)

  return `<button type="button" class="block-entity block-entity--${endpoint.type}" data-entity-type="${endpoint.type}" data-study-entity="${serializedPayload}">
    ${renderStudySource(endpoint.type, display.title, [display.typeLabel, ...getMeta(display)])}
    ${description ? `<span class="block-entity__description">${escapeHtml(description)}</span>` : ''}
  </button>`
}

const readInlinePayload = (operation: ConverterOperation): StudyEntityEmbedPayload | null =>
  readStudyEntityPayload(operation.attributes?.['inline-entity'])

export const getStudyEntityInlineAttributes = (
  operation: ConverterOperation,
): Record<string, string> => {
  const payload = readInlinePayload(operation)
  if (!payload) return { title: 'Référence indisponible' }

  return {
    title: `${payload.display.typeLabel} — ${payload.display.title}`,
    'data-entity-type': payload.endpoint.type,
    'data-study-entity': serializeStudyEntityPayload(payload),
    type: 'button',
  }
}

export const getStudyEntityInlineClasses = (operation: ConverterOperation): string[] => {
  const type = readInlinePayload(operation)?.endpoint.type
  return type ? ['inline-entity', `inline-entity--${type}`] : ['inline-entity']
}
