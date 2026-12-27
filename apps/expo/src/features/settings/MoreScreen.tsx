import ContactDeveloperSheet from './ContactDeveloperSheet'
import { useJourneyPrototypeSwitch } from '~features/journey/useJourney'
import { useReadingDebugSwitch } from '~features/reading-journal/readingDebugFeed'
import { goBackOrHome } from '~navigation/goBackOrHome'
import { resolveUniverseColors } from '~themes/universeColors'
import { useResponsiveWorkspace } from '~features/app-switcher/utils/useResponsiveWorkspace'
import { useStoreReviewing } from '~helpers/storeReviewing'
import { Image } from 'expo-image'
import { useAtomValue } from 'jotai/react'
import { premiumStatusAtom } from '~features/premium/premiumStatus'
import { usePremiumVisible } from '~features/premium/premiumVisibility'
import BetaChip from '~features/study-assistant/BetaChip'
import StrobiAvatar from '~features/study-assistant/StrobiAvatar'
import { useAssistantAccessible } from '~features/study-assistant/assistantConfig'
import { memo, useRef, type ComponentPropsWithRef as UIComponentProps } from 'react'
import { supportsOfflineCopies } from '~desktop/isDesktop'
import { useTranslation } from 'react-i18next'
import { Platform } from 'react-native'
import { useConfirmDialog } from '~common/ConfirmDialog/useConfirmDialog'
import { twMerge } from '~common/ui/classNames'

import DictionnaryIcon from '~common/DictionnaryIcon'
import Header from '~common/Header'
import LexiqueIcon from '~common/LexiqueIcon'
import Link, { LinkProps } from '~common/Link'
import NaveIcon from '~common/NaveIcon'
import XIcon from '~common/XIcon'
import { type SheetRef } from '~common/sheet'
import Box, { HStack, SafeAreaBox, usePageBottomInset } from '~common/ui/Box'
import { FeatherIcon, MaterialIcon } from '~common/ui/Icon'
import ListSection, { ListRow } from '~common/ui/ListSection'
import ScrollView from '~common/ui/ScrollView'
import Text from '~common/ui/Text'
import UserAvatar from '~common/ui/UserAvatar'
import DeleteAccountModal from '~features/profile/components/DeleteAccountModal'
import { useAvailableUpdatesIndicator } from '~features/resources/useAvailableUpdates'
import AppUpdateRow from './AppUpdateRow'
import { useAppUpdateCheck } from './useAppUpdateCheck'
import extractFirstName from '~helpers/extractFirstName'
import { useDevToolsEnabled } from '~helpers/devToolsAccess'
import { nukeApp } from '~helpers/nukeApp'
import { FACEBOOK_URL, X_URL } from '~helpers/socialLinks'
import useLanguage from '~helpers/useLanguage'
import useLogin from '~helpers/useLogin'
import { useUnseenNews } from '~features/news/useNews'
import type { Theme as AppTheme } from '~themes'
import { useTheme } from '~themes/ThemeProvider'
import app from '../../../package.json'

import { useRouter } from 'expo-router'
import { MainStackProps } from '~navigation/type'

// The account and Strobi stand in larger tiles than the rows below, side by side at one size.
const AVATAR_ROW_ICON = 36
// Drawn characters keep room around their body, which a photo does not: Strobi's body fills
// about 81% of its drawing, a generated avatar's about 70%. These sizes show all three alike.
const STROBI_ROW_SIZE = 40
const GENERATED_AVATAR_SIZE = 50

export const LinkItem = (
  componentProps: Omit<
    UIComponentProps<typeof Link>,
    keyof LinkProps<keyof MainStackProps> | 'theme'
  > &
    Omit<LinkProps<keyof MainStackProps>, 'theme'> & { theme?: AppTheme; className?: string }
) => {
  const { theme: _themeOverride, className, ...props } = componentProps

  const resolvedClassName = twMerge('flex-row items-center px-[20px] py-[15px]', className)
  return (
    <Link
      {...props}
      className={resolvedClassName}
      style={[props.style] as UIComponentProps<typeof Link>['style']}
    />
  )
}

const shareMessage = () => {
  const appUrl =
    Platform.OS === 'ios'
      ? 'https://apps.apple.com/fr/app/bible-strong/id1454738221?mt=8'
      : 'https://play.google.com/store/apps/details?id=com.smontlouis.biblestrong'
  return `Bible Strong App ${appUrl}`
}

const Infos = memo(() => {
  return (
    <Box className="overflow-hidden border-continuous flex-row justify-end px-[16px] py-[8px]">
      <Text className="text-grey text-[9px]">
        Version: {app.version} {Platform.Version}
      </Text>
    </Box>
  )
})

type MoreProps = {
  closeMenu: () => void
  inWorkspace?: boolean
}

export const More = ({ closeMenu, inWorkspace = false }: MoreProps) => {
  const router = useRouter()
  const [journeyPrototype, setJourneyPrototype] = useJourneyPrototypeSwitch()
  const devTools = useDevToolsEnabled()
  const [readingDebug, setReadingDebug] = useReadingDebugSwitch()
  const { isLogged, user, logout } = useLogin()
  const theme = useTheme()
  const bottomInset = usePageBottomInset()
  const deleteAccountModalRef = useRef<SheetRef>(null)
  const contactDeveloperRef = useRef<SheetRef>(null)
  const appUpdate = useAppUpdateCheck()
  const unseenNews = useUnseenNews()
  const { hasUpdates } = useAvailableUpdatesIndicator()

  const lang = useLanguage()
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const premiumStatus = useAtomValue(premiumStatusAtom)
  const premiumVisible = usePremiumVisible()

  const promptLogout = async () => {
    const confirmed = await confirm({
      title: t('Attention'),
      message: t('Voulez-vous vraiment vous déconnecter ?'),
      cancelLabel: t('Non'),
      confirmLabel: t('Se déconnecter'),
      destructive: true,
    })
    if (confirmed) await logout()
  }

  // Strobi's page holds its subscription, its bubble and the agreement given to AI providers.
  const strobiShown = useAssistantAccessible(isLogged ? user?.id : null) || premiumVisible

  const storeIsReviewing = useStoreReviewing()

  const promptNuke = async () => {
    const confirmed = await confirm({
      title: '☢️ Nuke app',
      message: 'Reset TOTAL : MMKV, Firebase auth, databases, fichiers… puis reload. Continuer ?',
      cancelLabel: 'Annuler',
      confirmLabel: 'Nuke',
      destructive: true,
    })
    if (confirmed) await nukeApp()
  }

  const universeBg = (universe: Parameters<typeof resolveUniverseColors>[1]) =>
    resolveUniverseColors(theme.colors, universe).background

  return (
    <SafeAreaBox className="border-continuous overflow-hidden bg-canvas">
      <Header
        title={t(inWorkspace ? 'settings.settings' : 'Plus')}
        onCustomBackPress={closeMenu}
        hasBackButton={!inWorkspace}
      />
      <ScrollView
        backgroundColor="canvas"
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: 16,
          paddingBottom: 20 + bottomInset,
          backgroundColor: theme.colors.canvas,
        }}
      >
        {/* The account and Strobi, one group, rows of one size: Strobi's row only when it is offered. */}
        <ListSection>
          {isLogged ? (
            <ListRow
              route="Profile"
              icon={
                <UserAvatar
                  size={user.photoURL ? AVATAR_ROW_ICON : GENERATED_AVATAR_SIZE}
                  photoURL={user.photoURL}
                  displayName={user.displayName}
                  email={user.email}
                />
              }
              iconBg="transparent"
              iconSize={AVATAR_ROW_ICON}
              label={extractFirstName(user.displayName)}
              labelClassName="font-bold"
              description={t('settings.viewProfile')}
            />
          ) : (
            <ListRow
              route="Login"
              icon={<FeatherIcon name="log-in" size={18} color="primary" />}
              iconTint="primary"
              label={t('Se connecter')}
              labelClassName="text-link"
            />
          )}
          {strobiShown && (
            <ListRow
              route="Strobi"
              // Strobi holds still facing the reader: a row need not move while the page is open.
              // Not `curious`: it settles with its head turned, its face out of sight.
              icon={
                <StrobiAvatar
                  animation={premiumStatus.kind === 'active' ? 'happy' : 'idle'}
                  size={STROBI_ROW_SIZE}
                  settleAfterMs={2600}
                />
              }
              iconBg="transparent"
              iconSize={AVATAR_ROW_ICON}
              label={t('strobi.settings.title')}
              description={
                !isLogged
                  ? t('strobi.settings.guestDetail')
                  : premiumStatus.kind === 'active'
                    ? t('premiumPlan.active')
                    : premiumVisible
                      ? t('premiumPlan.benefit.assistant')
                      : undefined
              }
              trailing={
                <HStack className="items-center gap-2">
                  <BetaChip />
                  <FeatherIcon name="chevron-right" size={18} color="grey" />
                </HStack>
              }
            />
          )}
        </ListSection>

        <ListSection title={t('settings.resources')}>
          <ListRow
            route="History"
            icon={<FeatherIcon name="clock" size={18} color="grey" />}
            label={t('history.title')}
          />
          <ListRow
            route="Lexique"
            icon={<LexiqueIcon size={18} />}
            iconBg={universeBg('strong')}
            label={t('Lexique')}
          />
          <ListRow
            route="Dictionnaire"
            icon={<DictionnaryIcon size={18} />}
            iconBg={universeBg('dictionary')}
            label={t('Dictionnaire')}
          />
          <ListRow
            route="Nave"
            icon={<NaveIcon size={18} />}
            iconBg={universeBg('nave')}
            label={t('Bible Thématique Nave')}
          />
          <ListRow
            route="CommentaryLibrary"
            icon={
              <Image
                source={require('~assets/images/tab-icons/comment.svg')}
                style={{ width: 18, height: 18 }}
                tintColor={resolveUniverseColors(theme.colors, 'commentary').foreground}
                contentFit="contain"
              />
            }
            iconBg={universeBg('commentary')}
            label={t('Commentaires')}
          />
          <ListRow
            route="Plans"
            icon={<MaterialIcon name="playlist-add-check" size={18} color="grey" />}
            label={t('Plans')}
          />
        </ListSection>

        <ListSection title={t('settings.settings')}>
          <ListRow
            route="ResourceLanguage"
            icon={<MaterialIcon name="language" size={18} color="grey" />}
            label={t('Changer la langue')}
          />
          <ListRow
            route="Theme"
            icon={<FeatherIcon name="sun" size={18} color="grey" />}
            label={t('settings.theme')}
          />
          <ListRow
            route="BibleDefaults"
            icon={<FeatherIcon name="book-open" size={18} color="grey" />}
            label={t('bibleDefaults.title')}
          />
          {Platform.OS === 'web' && (
            <ListRow
              route="KeyboardShortcuts"
              icon={<FeatherIcon name="command" size={18} color="grey" />}
              label={t('settings.keyboardShortcuts')}
            />
          )}
          {supportsOfflineCopies && (
            <ListRow
              route="Downloads"
              accessibilityLabel={hasUpdates ? t('accessibility.downloadsWithUpdates') : undefined}
              icon={<FeatherIcon name="download" size={18} color="grey" />}
              badge={hasUpdates}
              label={t('Gestion des téléchargements')}
            />
          )}
          {appUpdate && <AppUpdateRow appUpdate={appUpdate} />}
        </ListSection>

        <ListSection title={t('settings.help')}>
          <ListRow
            route="News"
            icon={<FeatherIcon name="star" size={18} color="success" />}
            iconTint="success"
            badge={unseenNews.length > 0}
            label={t('news.title')}
            description={
              unseenNews.length ? t('news.unseen', { count: unseenNews.length }) : undefined
            }
          />
          <ListRow
            route="FAQ"
            icon={<FeatherIcon name="help-circle" size={18} color="quint" />}
            iconTint="quint"
            label={t('Foire aux questions')}
          />
          {Platform.OS !== 'web' && (
            <ListRow
              route="FeatureGuides"
              icon={<FeatherIcon name="compass" size={18} color="quint" />}
              iconTint="quint"
              label={t('featureGuides.title')}
            />
          )}
          <ListRow
            onPress={() => contactDeveloperRef.current?.present()}
            icon={<FeatherIcon name="send" size={18} color="quint" />}
            iconTint="quint"
            label={t('Contacter le développeur')}
          />
        </ListSection>

        <ListSection title={t('settings.community')}>
          <ListRow
            href={X_URL}
            icon={<XIcon size={16} color="default" />}
            label={t('social.followOnX')}
          />
          <ListRow
            href={FACEBOOK_URL}
            icon={<FeatherIcon name="facebook" size={18} color="primary" />}
            iconTint="primary"
            label={t('social.followOnFacebook')}
          />
          <ListRow
            href={
              Platform.OS === 'ios'
                ? 'https://apps.apple.com/fr/app/bible-strong/id1454738221?mt=8'
                : 'https://play.google.com/store/apps/details?id=com.smontlouis.biblestrong'
            }
            icon={<FeatherIcon name="star" size={18} color="secondary" />}
            iconTint="secondary"
            label={t("Noter l'application")}
          />
          <ListRow
            share={shareMessage()}
            icon={<FeatherIcon name="share-2" size={18} color="success" />}
            iconTint="success"
            label={t("Partager l'application")}
          />
          {!storeIsReviewing && (
            <ListRow
              href={
                lang === 'fr' ? 'https://bible-strong.app/fr/give' : 'https://bible-strong.app/give'
              }
              icon={<FeatherIcon name="heart" size={18} color="color2" />}
              iconTint="color2"
              label={t('Contribuer')}
            />
          )}
          <ListRow
            href="https://github.com/smontlouis/bible-strong"
            icon={<FeatherIcon name="github" size={18} color="grey" />}
            label="Github"
          />
        </ListSection>

        {isLogged && (
          <ListSection>
            <ListRow
              onPress={promptLogout}
              icon={<FeatherIcon name="log-out" size={18} color="quart" />}
              iconTint="quart"
              label={t('Se déconnecter')}
              destructive
              hasChevron={false}
            />
          </ListSection>
        )}

        <Box className="overflow-hidden border-continuous px-[24px] mb-[22px]">
          <LinkItem
            style={{ paddingVertical: 8, paddingHorizontal: 0 }}
            href={
              lang === 'fr'
                ? 'https://bible-strong.app/politique-de-confidentialite'
                : 'https://bible-strong.app/privacy-policy'
            }
          >
            <Text className="text-[13px] text-grey">{t('Politique de confidentialité')}</Text>
          </LinkItem>
          <LinkItem
            style={{ paddingVertical: 8, paddingHorizontal: 0 }}
            href={
              lang === 'fr' ? 'https://bible-strong.app/eula' : 'https://bible-strong.app/eula-en'
            }
          >
            <Text className="text-[13px] text-grey">{t("Conditions d'utilisation")}</Text>
          </LinkItem>
          {isLogged && (
            <LinkItem
              style={{ paddingVertical: 8, paddingHorizontal: 0 }}
              onPress={() => deleteAccountModalRef.current?.present()}
            >
              <Text className="text-[13px] text-grey">{t('app.deleteAccount')}</Text>
            </LinkItem>
          )}
        </Box>

        {devTools && Platform.OS !== 'web' && (
          <ListSection title="Dev">
            <ListRow
              onPress={() =>
                router.push({ pathname: '/playground', params: { playground: 'avatar' } })
              }
              icon={<FeatherIcon name="smile" size={18} color="primary" />}
              iconTint="primary"
              label="Playground · Avatar"
            />
            <ListRow
              onPress={() => router.push('/confessions')}
              icon={<FeatherIcon name="layers" size={18} color="primary" />}
              iconTint="primary"
              label="Une foi, des traditions (prototype)"
            />
            <ListRow
              onPress={() => router.push('/journey/bible')}
              icon={<FeatherIcon name="map" size={18} color="primary" />}
              iconTint="primary"
              label="Prototype · Mon parcours"
            />
            <ListRow
              onPress={() => setJourneyPrototype(!journeyPrototype)}
              icon={
                <FeatherIcon
                  name={journeyPrototype ? 'eye' : 'eye-off'}
                  size={18}
                  color="primary"
                />
              }
              iconTint="primary"
              label={
                journeyPrototype
                  ? 'Mon parcours : entrées affichées (accueil, profil, chapitres)'
                  : 'Mon parcours : entrées masquées'
              }
              hasChevron={false}
            />
            <ListRow
              onPress={() => setReadingDebug(!readingDebug)}
              icon={<FeatherIcon name="activity" size={18} color="primary" />}
              iconTint="primary"
              label={`Debug lecture de chapitre : ${readingDebug ? 'activé' : 'désactivé'}`}
              hasChevron={false}
            />
            <ListRow
              onPress={promptNuke}
              icon={<FeatherIcon name="trash-2" size={18} color="quart" />}
              iconTint="quart"
              label="Nuke app (reset total)"
              destructive
              hasChevron={false}
            />
          </ListSection>
        )}

        <Infos />
      </ScrollView>
      <ContactDeveloperSheet modalRef={contactDeveloperRef} />
      {isLogged && <DeleteAccountModal modalRef={deleteAccountModalRef} />}
    </SafeAreaBox>
  )
}

const MoreScreen = () => {
  const router = useRouter()
  const closeMenu = () => goBackOrHome(router)

  const isWide = useResponsiveWorkspace()
  return <More closeMenu={closeMenu} inWorkspace={isWide} />
}

export default memo(MoreScreen)
