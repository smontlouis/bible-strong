import type { ReactNode } from 'react'
import Header from '~common/Header'
import { SafeAreaBox, usePageBottomInset } from '~common/ui/Box'
import ScrollView from '~common/ui/ScrollView'
import WidePageFrame from '~common/ui/WidePageFrame'
import type { WidePage } from '~common/ui/widePage'

/** A page of the guide: its header with a back button, and its content in one centred column. */
const HelpPage = ({
  title,
  page,
  maxWidth,
  children,
}: {
  title: string
  page: WidePage
  maxWidth: number
  children: ReactNode
}) => {
  const bottomInset = usePageBottomInset()
  return (
    <SafeAreaBox className="overflow-hidden border-continuous bg-canvas">
      <WidePageFrame page={page} width={maxWidth}>
        <Header hasBackButton title={title} />
        <ScrollView
          backgroundColor="canvas"
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{
            width: '100%',
            maxWidth,
            alignSelf: 'center',
            paddingTop: 12,
            paddingBottom: 28 + bottomInset,
          }}
        >
          {children}
        </ScrollView>
      </WidePageFrame>
    </SafeAreaBox>
  )
}

export default HelpPage
