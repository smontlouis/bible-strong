import { Fragment } from 'react'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { ListRow, ListSeparator } from '~common/ui/ListSection'
import { FeatherIcon } from '~common/ui/Icon'
import SheetWell from '~common/ui/SheetWell'
import type { TabItem } from '~state/tabs'
import { useTheme } from '~themes/ThemeProvider'
import { resolveUniverseColors } from '~themes/universeColors'
import TabIcon from '../utils/getIconByTabType'
import { planPages } from './results'

/**
 * The pages of the searched tool, at the top of the results of the native search sheet: the
 * tool's own page (its list, its catalog), then for the plans « Créer mon plan ». They scroll
 * with the results.
 */
export default function ToolPageRows({
  type,
  landing,
  onOpen,
}: {
  type: TabItem['type']
  /** The way to the tool's own page, when it has one. */
  landing?: { label: string; onPress: () => void }
  /** Closes the sheet before a page opens. */
  onOpen: () => void
}) {
  const { t } = useTranslation()
  const router = useRouter()
  const theme = useTheme()
  const colors = resolveUniverseColors(theme.colors, type)
  const pages = type === 'plan' ? planPages : []
  if (!landing && !pages.length) return null
  return (
    <SheetWell className="mx-[20px] mt-[8px] mb-[12px]">
      {landing && (
        <ListRow
          icon={<TabIcon type={type} size={20} />}
          iconBg={colors.background}
          label={landing.label}
          description={t(`newTab.${type}Description`)}
          onPress={landing.onPress}
        />
      )}
      {pages.map((page, index) => (
        <Fragment key={page.path}>
          {(!!landing || index > 0) && <ListSeparator />}
          <ListRow
            icon={<FeatherIcon name="plus" size={18} color="primary" />}
            iconTint="primary"
            label={t(page.key)}
            description={t('customPlan.ctaDescription')}
            onPress={() => {
              onOpen()
              router.push(page.path)
            }}
          />
        </Fragment>
      ))}
    </SheetWell>
  )
}
