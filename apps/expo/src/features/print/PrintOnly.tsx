import type { ReactNode } from 'react'

/** What only paper shows: the native apps do not print (see `PrintOnly.web.tsx`). */
const PrintOnly = (_: { children: ReactNode }): ReactNode => null

export default PrintOnly
