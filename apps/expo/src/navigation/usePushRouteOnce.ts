import { useContext } from 'react'
import { navigateWithPageTransition } from './pageTransition'
import { PushRouteGateContext } from './pushRouteGate'
import { useRouter } from 'expo-router'
import type { HrefObject } from 'expo-router'
import { getCurrentRouteInfo } from './currentRouteInfo'
import { useDefaultBibleVersion } from '~state/useDefaultBibleVersion'
import { normalizePublicRoute } from './publicRouteNormalization'
import { getAppResourceLanguage } from '~i18n'
import { tabRoutes } from '~features/app-switcher/tabRoutes'
import { useHeaderSurface } from '~features/app-switcher/headerSurface'
import { useResourcesLanguageValue } from '~state/resourcesLanguage'

type RouteParams = Record<
  string,
  string | number | boolean | (string | number | boolean)[] | null | undefined
>

type PushRoute = {
  pathname: HrefObject['pathname']
  params?: RouteParams
}

const normalizeParam = (value: RouteParams[string]) => {
  if (Array.isArray(value)) {
    return value.map(item => String(item))
  }

  return value == null ? undefined : String(value)
}

const normalizedParamsEqual = (currentParams: RouteParams, targetParams: RouteParams = {}) => {
  const keys = new Set([
    ...Object.keys(currentParams).filter(key => !key.startsWith('__')),
    ...Object.keys(targetParams),
  ])

  return Array.from(keys).every(key => {
    const currentValue = normalizeParam(currentParams[key])
    const targetValue = normalizeParam(targetParams[key])
    return JSON.stringify(currentValue) === JSON.stringify(targetValue)
  })
}

export const usePushRouteOnce = () => {
  const router = useRouter()
  const gate = useContext(PushRouteGateContext)
  const defaultBibleVersion = useDefaultBibleVersion()
  const surface = useHeaderSurface()
  const listTabId = surface?.kind === 'tab' && surface.list ? surface.tabId : undefined
  const timelineLanguage = useResourcesLanguageValue().TIMELINE

  return (route: PushRoute) => {
    const normalizedRoute = normalizePublicRoute(
      route,
      defaultBibleVersion,
      getAppResourceLanguage(),
      timelineLanguage
    ) as PushRoute
    const routeInfo = getCurrentRouteInfo()

    if (
      routeInfo.pathname === normalizedRoute.pathname &&
      normalizedParamsEqual(routeInfo.params as RouteParams, normalizedRoute.params)
    ) {
      return
    }

    if (tabRoutes.answer?.(normalizedRoute, route, listTabId)) return

    gate(() =>
      navigateWithPageTransition(normalizedRoute.pathname, () =>
        router.push(normalizedRoute as HrefObject)
      )
    )
  }
}
