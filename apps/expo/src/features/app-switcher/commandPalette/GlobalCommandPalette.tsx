import { useEffect, useRef } from 'react'
import { useAtom, useAtomValue, useStore } from 'jotai/react'
import { Keyboard } from 'react-native'
import { useTranslation } from 'react-i18next'
import type { SheetRef } from '~common/sheet'
import SearchSelectionSheet from '~features/search/SearchSelectionSheet'
import type { TabItem } from '~state/tabs'
import { useSelectCatalogResult } from '~features/search/discovery/useSelectCatalogResult'
import { commandPaletteOpenAtom, commandPaletteScopeAtom, commandPaletteTargetAtom } from './state'
import { getPickerAllowedSources, getPickerResultTab } from './pickerSelection'
import { useOpenInNewTab } from '../utils/useOpenInNewTab'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { createLandingTab, getToolLanding } from './landings'
import ToolPageRows from './ToolPageRows'

export default function GlobalCommandPalette() {
  const [open, setOpen] = useAtom(commandPaletteOpenAtom)
  const store = useStore()
  const [target, setTarget] = useAtom(commandPaletteTargetAtom)
  const scope = useAtomValue(commandPaletteScopeAtom)
  const sheet = useRef<SheetRef>(null)
  const openTab = useOpenInNewTab()
  const { t } = useTranslation()
  useEffect(() => {
    if (open) sheet.current?.present()
    else sheet.current?.close()
  }, [open])
  const close = () => {
    Keyboard.dismiss()
    setOpen(false)
    setTarget(undefined)
  }
  const selection = useSelectCatalogResult(tab => {
    if (!store.get(commandPaletteOpenAtom) || store.get(commandPaletteTargetAtom) !== target) return
    if (target) {
      const previous = store.get(target)
      if (previous.type === 'new') {
        store.set(target, {
          ...tab,
          id: previous.id,
          isRemovable: previous.isRemovable,
          previewUri: '',
        })
      }
      close()
      return
    }
    close()
    openTab(tab, { autoRedirect: true })
  })
  const pushRouteOnce = usePushRouteOnce()
  const landing = getToolLanding(scope)
  // A tool's own page (its list, its catalog), next to the search that its New tab card opens.
  const openLanding = () => {
    if (!landing) return
    if (landing.kind === 'tab') return void selection.select(createLandingTab(landing))
    close()
    pushRouteOnce({ pathname: landing.pathname })
  }
  return (
    <SearchSelectionSheet
      ref={sheet}
      active={open}
      browsePassages
      requirePassageVerse={scope === 'compare'}
      title={t('Rechercher')}
      allowedSources={getPickerAllowedSources(scope)}
      allowedTypes={['verse', 'note', 'study', 'strong', 'dictionary', 'nave']}
      onDismiss={close}
      resultsHeader={
        scope ? (
          <ToolPageRows
            type={scope as TabItem['type']}
            landing={
              landing && {
                label: t('commandPalette.openTool', { scope: t(landing.titleKey) }),
                onPress: openLanding,
              }
            }
            onOpen={close}
          />
        ) : undefined
      }
      onSelectItem={async (item, version) => {
        const route = item.catalogResult?.route
        if (route) {
          close()
          pushRouteOnce(route)
          return
        }
        const tab = getPickerResultTab(item, version, scope)
        if (tab) await selection.select(tab)
      }}
    />
  )
}
