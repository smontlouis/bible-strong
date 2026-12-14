import type { ReactNode, Ref } from 'react'
import type { ScrollView as NativeScrollView } from 'react-native'
import Header from '~common/Header'
import { SafeAreaBox } from '~common/ui/Box'
import ScrollView from '~common/ui/ScrollView'

/** The width of the section's column on a wide screen: a study page's. */
export const CONFESSIONS_COLUMN_MAX_WIDTH = 640

/** A page of the section: its header with a back button, and its content in one column. */
const ConfessionsPage = ({
  title,
  children,
  scrollRef,
  rightComponent,
}: {
  title: string
  children: ReactNode
  scrollRef?: Ref<NativeScrollView>
  rightComponent?: ReactNode
}) => (
  <SafeAreaBox className="border-continuous overflow-hidden bg-canvas">
    <Header hasBackButton title={title} rightComponent={rightComponent} />
    <ScrollView
      ref={scrollRef}
      backgroundColor="canvas"
      style={{ flex: 1 }}
      contentContainerStyle={{
        maxWidth: CONFESSIONS_COLUMN_MAX_WIDTH,
        paddingHorizontal: 16,
        paddingTop: 16,
      }}
    >
      {children}
    </ScrollView>
  </SafeAreaBox>
)

export default ConfessionsPage
