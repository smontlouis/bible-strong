import type { ReactNode } from 'react'

/**
 * What only paper shows, above the content it stands beside: the header, which says it on screen,
 * does not print. `print.css` shows it.
 */
const PrintOnly = ({ children }: { children: ReactNode }) => (
  <div data-print-only="" style={{ display: 'none' }}>
    {children}
  </div>
)

export default PrintOnly
