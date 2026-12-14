import { useTranslation } from 'react-i18next'
import { titleFontStyle } from '~themes/styleValues'
import { Platform } from 'react-native'
import Link from '~common/Link'
import Box from '~common/ui/Box'
import Text from '~common/ui/Text'
import UserAvatar from '~common/ui/UserAvatar'
import { useResponsiveWorkspace } from '~features/app-switcher/utils/useResponsiveWorkspace'
import {
  useWorkspaceHeaderInset,
  WORKSPACE_SIDEBAR_BUTTON_HEIGHT,
} from '~features/app-switcher/workspaceHeaderInset'
import { windowDragRegion } from '~features/app-switcher/windowChrome'
import useLogin from '~helpers/useLogin'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'
import MusicButton from '~features/bible-audio/ui/MusicButton'
import { HomeJourneyLamp } from '~features/journey/JourneyEntries'
import { useAtomValue } from 'jotai/react'
import HomeSearch from './HomeSearch'
import { homeHeaderVariantAtom } from './homeHeaderVariant'

const AVATAR_SIZE = 44
// A drawn avatar is square: it sits inside the circle with room around it.
const DRAWN_AVATAR_SIZE = 28
/** The smaller buttons of variant C. */
const COMPACT_SIZE = 36

/**
 * The date on the line of the buttons (the journey's lamp, the background music and the avatar
 * that opens the profile), then the greeting with the first name on one line below, wrapping only
 * when the name is too long. The wide Web home already shows the account in its sidebar, so the
 * search takes the buttons' place beside the greeting and wraps below it when the column is narrow.
 */
const HomeHeader = () => {
  const { t, i18n } = useTranslation()
  const theme = useTheme()
  const { isLogged, user } = useLogin()
  const isWide = useResponsiveWorkspace()
  // The home has no header bar: its greeting starts below the sidebar button.
  const workspaceHeaderInset = useWorkspaceHeaderInset()
  const sidebarButtonClearance = workspaceHeaderInset ? WORKSPACE_SIDEBAR_BUTTON_HEIGHT : 20
  const search = Platform.OS === 'web' && isWide
  const variant = useAtomValue(homeHeaderVariantAtom)
  const firstName = user.displayName?.trim().split(/\s+/)[0]
  const date = new Date().toLocaleDateString(i18n.language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  const dateLine = (
    <Text
      numberOfLines={1}
      className="text-[12px] leading-[16px] font-medium uppercase tracking-[1.5px] text-grey"
    >
      {date}
    </Text>
  )
  const greeting = (
    <Text
      accessibilityRole="header"
      className="text-[30px] leading-[38px]"
      style={titleFontStyle(theme)}
    >
      {firstName ? t('home.greeting', { name: firstName }) : t('home.greetingAnonymous')}
    </Text>
  )

  if (search)
    return (
      <Box
        className="flex-row flex-wrap items-end justify-between gap-[12px] px-[20px]"
        style={{ paddingTop: sidebarButtonClearance }}
        dataSet={windowDragRegion(workspaceHeaderInset)}
      >
        <Box className="min-w-0 gap-[4px]" style={{ flexGrow: 1, flexBasis: 240 }}>
          {dateLine}
          {greeting}
        </Box>
        <Box
          className="flex-row items-center gap-[10px]"
          style={{ flexGrow: 1, flexBasis: 340, maxWidth: '100%' }}
        >
          <Box className="flex-[1] min-w-0">
            <HomeSearch />
          </Box>
          <HomeJourneyLamp />
          <MusicButton placement="bottom" />
        </Box>
      </Box>
    )

  const buttons = (size: number) => (
    <Box className="flex-row items-center gap-[10px]">
      {/* The lamp of « Mon parcours », once it is open to this reader. */}
      <HomeJourneyLamp size={size} />
      {/* The background music plays anywhere: the home is where a reader starts it. */}
      <MusicButton size={size} placement="bottom" />
      {isLogged && (
        <Link route="Profile" accessibilityLabel={t('workspace.profile')} size={size}>
          {/* A circle like the music's beside it: a photo fills it, a drawn avatar sits in it. */}
          <Box
            className="border-continuous items-center justify-center rounded-full overflow-hidden"
            style={{
              width: size,
              height: size,
              backgroundColor: colorWithOpacity(theme.colors.default, 0.06) ?? 'transparent',
            }}
          >
            <UserAvatar
              size={user.photoURL ? size : Math.round((DRAWN_AVATAR_SIZE * size) / AVATAR_SIZE)}
              photoURL={user.photoURL}
              displayName={user.displayName}
              email={user.email}
            />
          </Box>
        </Link>
      )}
    </Box>
  )
  const frame = { paddingTop: sidebarButtonClearance }
  const drag = windowDragRegion(workspaceHeaderInset)

  // Prototype: the layouts to compare (see homeHeaderVariant).
  switch (variant) {
    case 'title':
      // The buttons alone at the top, then the date and the greeting tight, like an iOS title.
      return (
        <Box className="px-[20px]" style={frame} dataSet={drag}>
          <Box className="flex-row justify-end">{buttons(AVATAR_SIZE)}</Box>
          <Box className="mt-[8px] gap-[2px]">
            {dateLine}
            {greeting}
          </Box>
        </Box>
      )
    case 'compact':
      // The date on the line of smaller buttons, centred with them; the greeting just below.
      return (
        <Box className="gap-[2px] px-[20px]" style={frame} dataSet={drag}>
          <Box className="flex-row items-center justify-between gap-[12px]">
            <Box className="flex-1 min-w-0">{dateLine}</Box>
            {buttons(COMPACT_SIZE)}
          </Box>
          {greeting}
        </Box>
      )
    case 'inline':
      // The date above, alone; the greeting shares the buttons' line, centred with them.
      return (
        <Box className="gap-[2px] px-[20px]" style={frame} dataSet={drag}>
          {dateLine}
          <Box className="flex-row items-center justify-between gap-[12px]">
            <Box className="flex-1 min-w-0">{greeting}</Box>
            {buttons(AVATAR_SIZE)}
          </Box>
        </Box>
      )
    default:
      // The date and the greeting as one tight block, the buttons centred on the whole block.
      return (
        <Box
          className="flex-row items-center justify-between gap-[12px] px-[20px]"
          style={frame}
          dataSet={drag}
        >
          <Box className="flex-1 min-w-0 gap-[2px]">
            {dateLine}
            {greeting}
          </Box>
          {buttons(AVATAR_SIZE)}
        </Box>
      )
  }
}

export default HomeHeader
