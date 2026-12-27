import { Children, Fragment, isValidElement, type ReactNode } from 'react'
import Box from '~common/ui/Box'
import Card from '~common/ui/Card'
import { ListSectionTitle, ListSeparator } from '~common/ui/ListSection'
import Text from '~common/ui/Text'

/** A section title on the canvas, above what follows it. */
export const SectionTitle = ({ children }: { children: ReactNode }) => (
  <ListSectionTitle className="mt-[24px]">{children}</ListSectionTitle>
)

/** Rows in one card, split by hairlines that start where their text starts. */
export const RowsCard = ({ children, inset = 16 }: { children: ReactNode; inset?: number }) => {
  const rows = Children.toArray(children)
  return (
    <Card>
      {rows.map((row, index) => (
        <Fragment key={isValidElement(row) && row.key != null ? row.key : index}>
          {index > 0 && <ListSeparator inset={inset} />}
          {row}
        </Fragment>
      ))}
    </Card>
  )
}

/** A note under a block, for what it does not say. */
export const Note = ({ children }: { children: ReactNode }) => (
  <Box className="mt-[8px] mx-[4px]">
    <Text className="text-[13px] leading-[18px] text-grey">{children}</Text>
  </Box>
)

/** The small uppercase label above a title. */
export const Eyebrow = ({ children }: { children: ReactNode }) => (
  <Text className="text-[12px] font-medium uppercase tracking-[1.6px] text-grey">{children}</Text>
)
