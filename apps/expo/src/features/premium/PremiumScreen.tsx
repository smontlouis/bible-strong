import { trackAnalyticsEvent } from '~helpers/analytics'
import { format } from 'date-fns'
import * as Haptics from 'expo-haptics'
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { useAtomValue } from 'jotai/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Platform, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import Header from '~common/Header'
import Link from '~common/Link'
import Box, { HStack } from '~common/ui/Box'
import Button from '~common/ui/Button'
import Container from '~common/ui/Container'
import { FeatherIcon } from '~common/ui/Icon'
import ListSection, { ListRow } from '~common/ui/ListSection'
import ScrollView from '~common/ui/ScrollView'
import Text from '~common/ui/Text'
import { useAssistantAccessible } from '~features/study-assistant/assistantConfig'
import { returnToAssistant } from '~features/study-assistant/returnToAssistant'
import type { StrobiAnimation } from '~features/study-assistant/StrobiAvatar'
import { useStrobiReaction } from '~features/study-assistant/useStrobiReaction'
import { IS_FORM_SHEET } from '~helpers/constants'
import { getDateLocale } from '~helpers/languageUtils'
import { toast } from '~helpers/toast'
import useLanguage from '~helpers/useLanguage'
import useLogin from '~helpers/useLogin'

import PlanCard from './PlanCard'
import PremiumHero from './PremiumHero'
import PremiumWelcome from './PremiumWelcome'
import { premiumPrivacyUrl, premiumTermsUrl } from './premiumConfig'
import {
  trialEndDate,
  type PremiumOffer,
  type PremiumOfferPlan,
  type PremiumTrial,
} from './premiumOffer'
import { premiumPitch } from './premiumPitch'
import { premiumStatusAtom, type PremiumStore } from './premiumStatus'
import { usePremiumOffered } from './premiumVisibility'
import {
  buyPremium,
  isPurchasesAvailable,
  loadPremiumOffer,
  restorePremium,
} from './purchasesClient'
import { salesChannel, sellsThroughStripe } from './salesChannel'

type PlanChoice = 'annual' | 'monthly'

const STORE_LABELS: Record<PremiumStore, string> = {
  APP_STORE: 'App Store',
  MAC_APP_STORE: 'App Store',
  PLAY_STORE: 'Google Play',
  STRIPE: 'Stripe',
  PROMOTIONAL: 'Bible Strong',
  TEST_STORE: 'Test Store',
  OTHER: 'Bible Strong',
}

const tapHaptic = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync()
}

/**
 * The offer of Premium (ADR-0110): Strobi at its head, what it brings, the plans of this
 * surface's sales channel with the button kept at the bottom of the screen, and, for a reader
 * who holds it, where it is managed. It sells only to a signed-in account. Strobi follows what
 * the reader does: he is proud of the annual plan, thinks while the store sheet is up, is sad
 * when it is closed, and celebrates on the welcome screen once Premium starts. On the Web and in
 * the desktop app, Stripe runs the checkout: no store account is involved and nothing is restored.
 */
const PremiumScreen = () => {
  const insets = useSafeAreaInsets()
  const { t } = useTranslation()
  const lang = useLanguage()
  const router = useRouter()
  // Opened from the assistant's limit card: the assistant is just below this page.
  const { from, door } = useLocalSearchParams<{ from?: string; door?: string }>()
  // Which door brought the reader here: the funnel to Premium is read by door.
  const paywallSource = door || from || 'other'
  const pitch = premiumPitch(paywallSource)
  const { isLogged, user } = useLogin()
  const status = useAtomValue(premiumStatusAtom)
  const channel = salesChannel()
  const canSell = channel !== 'none' && isPurchasesAvailable()
  const throughStripe = sellsThroughStripe(channel)

  const [offer, setOffer] = useState<PremiumOffer | null>(null)
  const [offerFailed, setOfferFailed] = useState(false)
  // In the iOS sheet the scroll view runs under the fixed footer: its content keeps the
  // footer's height at its end, so the last row scrolls above it.
  const [footerHeight, setFooterHeight] = useState(0)
  const [choice, setChoice] = useState<PlanChoice>('annual')
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null)
  const [welcome, setWelcome] = useState(false)
  // The trial the purchase started, for the welcome to say so.
  const [welcomeTrial, setWelcomeTrial] = useState<PremiumTrial | undefined>()
  // A purchase that ends elsewhere (the browser of the desktop app, a store that has to settle
  // the payment): the welcome waits for Premium to arrive.
  const [awaitingPremium, setAwaitingPremium] = useState(false)

  const active = status.kind === 'active'
  // Premium bought, pending, restored or already held: leaving is then not a dismissal.
  const converted = useRef(active)
  useEffect(() => {
    if (active) converted.current = true
  }, [active])
  useEffect(() => {
    if (active) return
    void trackAnalyticsEvent('paywall_viewed', { source: paywallSource, channel })
    // Closed by the grabber, the back button or a link away: once, when the page goes.
    return () => {
      if (!converted.current) {
        void trackAnalyticsEvent('paywall_dismissed', { source: paywallSource, channel })
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (!awaitingPremium || !active) return
    setAwaitingPremium(false)
    setWelcome(true)
  }, [awaitingPremium, active])
  const resting: StrobiAnimation = active
    ? 'happy'
    : !isLogged
      ? 'curious'
      : busy === 'buy'
        ? 'thinking'
        : 'idle'
  const [strobi, react] = useStrobiReaction(resting, { animation: 'excited', ms: 1800 })

  const wantsOffer = canSell && isLogged && status.kind === 'none'
  useEffect(() => {
    if (!wantsOffer) return
    let cancelled = false
    setOfferFailed(false)
    loadPremiumOffer()
      .then(loaded => {
        if (cancelled) return
        setOffer(loaded)
        if (!loaded.annual && loaded.monthly) setChoice('monthly')
      })
      .catch(error => {
        console.warn('[Premium] Offer not loaded', error)
        if (!cancelled) setOfferFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [wantsOffer])

  const selectedPlan: PremiumOfferPlan | undefined =
    choice === 'annual' ? (offer?.annual ?? offer?.monthly) : (offer?.monthly ?? offer?.annual)

  const choose = (plan: PlanChoice) => {
    tapHaptic()
    if (plan !== choice) {
      void trackAnalyticsEvent('paywall_plan_selected', { plan, channel, source: paywallSource })
    }
    setChoice(plan)
    react(plan === 'annual' ? 'proud' : 'curious', 1400)
  }

  const subscribe = async () => {
    if (!selectedPlan || busy) return
    setBusy('buy')
    const purchase = { plan: choice, channel, source: paywallSource }
    void trackAnalyticsEvent('premium_purchase_started', purchase)
    try {
      const result = await buyPremium(selectedPlan, { email: user.email, language: lang })
      void trackAnalyticsEvent(
        result === 'cancelled' ? 'premium_purchase_failed' : 'premium_purchased',
        { ...purchase, reason: result, trial: !!selectedPlan.trial }
      )
      if (result !== 'cancelled') converted.current = true
      setWelcomeTrial(selectedPlan.trial)
      if (result === 'purchased') setWelcome(true)
      if (result === 'pending') {
        setAwaitingPremium(true)
        toast.info(
          t(channel === 'web_link' ? 'premiumPlan.continueInBrowser' : 'premiumPlan.pending')
        )
        react('curious')
      }
      if (result === 'cancelled') react('sad', 1800)
    } catch (error) {
      console.warn('[Premium] Purchase failed', error)
      void trackAnalyticsEvent('premium_purchase_failed', { ...purchase, reason: 'error' })
      toast.error(t('premiumPlan.purchaseFailed'))
      react('confused', 1800)
    } finally {
      setBusy(null)
    }
  }

  const restore = async () => {
    if (busy) return
    setBusy('restore')
    try {
      const restored = await restorePremium()
      void trackAnalyticsEvent('premium_restored', { active: restored.kind === 'active', channel })
      if (restored.kind === 'active') {
        converted.current = true
        toast.success(t('premiumPlan.restored'))
        react('celebrate', 2400)
      } else {
        toast.info(t('premiumPlan.nothingToRestore'))
        react('shy')
      }
    } catch (error) {
      console.warn('[Premium] Restore failed', error)
      toast.error(t('premiumPlan.restoreFailed'))
      react('confused')
    } finally {
      setBusy(null)
    }
  }

  const formatDate = (date: string | Date) =>
    format(new Date(date), 'd MMMM yyyy', { locale: getDateLocale(lang) })

  /** « 7 jours », « 1 mois »: how long a trial lasts, inside a sentence. */
  const trialLength = (trial: PremiumTrial) =>
    t(trial.unit === 'day' ? 'premiumPlan.trialDays' : 'premiumPlan.trialMonths', {
      count: trial.count,
    })

  const storeName = channel === 'play_store' ? 'Google Play' : 'App Store'
  // A plan with a free trial says what happens when it ends, as App Review requires (3.1.2): its
  // length, the price then charged, the day of that first payment and how to cancel before it.
  const selectedTrial = throughStripe ? undefined : selectedPlan?.trial
  const selectedPeriod =
    selectedPlan && selectedPlan === offer?.monthly
      ? t('premiumPlan.perMonthUnit')
      : t('premiumPlan.perYear')
  const renewalTerms = throughStripe
    ? t('premiumPlan.renewalTermsWeb')
    : selectedTrial && selectedPlan
      ? t('premiumPlan.trialTerms', {
          length: trialLength(selectedTrial),
          date: formatDate(trialEndDate(selectedTrial)),
          price: selectedPlan.priceString,
          period: selectedPeriod,
          store: storeName,
        })
      : t('premiumPlan.renewalTerms', { store: storeName })
  const renewalShort = throughStripe
    ? t('premiumPlan.renewalShortWeb')
    : selectedTrial && selectedPlan
      ? t('premiumPlan.trialShort', {
          length: trialLength(selectedTrial),
          price: selectedPlan.priceString,
          period: selectedPeriod,
          store: storeName,
        })
      : t('premiumPlan.renewalShort', { store: storeName })
  const termsUrl = premiumTermsUrl(lang)
  const privacyUrl = premiumPrivacyUrl(lang)
  // The stores keep the purchases of their account: App Review asks for a way to restore them.
  const canRestore = canSell && !throughStripe

  const offerReady =
    !active && isLogged && canSell && !!offer && !!(offer.annual || offer.monthly) && !offerFailed
  const footerRoom = IS_FORM_SHEET && offerReady ? footerHeight : 0
  const canAsk = useAssistantAccessible(user?.id)

  const benefits = (
    <ListSection title={t('premiumPlan.includes')}>
      <ListRow
        icon={<FeatherIcon name="message-circle" size={18} color="primary" />}
        iconTint="primary"
        label={t('premiumPlan.benefit.assistant')}
        hasChevron={false}
      />
      <ListRow
        icon={<FeatherIcon name="headphones" size={18} color="color3" />}
        iconTint="color3"
        label={t('premiumPlan.benefit.stories')}
        hasChevron={false}
      />
      <ListRow
        icon={<FeatherIcon name="globe" size={18} color="tertiary" />}
        iconTint="tertiary"
        label={t('premiumPlan.benefit.commentaries')}
        hasChevron={false}
      />
      <ListRow
        icon={<FeatherIcon name="smartphone" size={18} color="quint" />}
        iconTint="quint"
        label={t('premiumPlan.benefit.everywhere')}
        hasChevron={false}
      />
      <ListRow
        icon={<FeatherIcon name="heart" size={18} color="color2" />}
        iconTint="color2"
        label={t('premiumPlan.benefit.support')}
        hasChevron={false}
      />
    </ListSection>
  )

  /** « 7 jours gratuits »: the badge of a plan that starts with a trial. */
  const trialBadge = (trial: PremiumTrial) =>
    t(trial.unit === 'day' ? 'premiumPlan.trialBadgeDays' : 'premiumPlan.trialBadgeMonths', {
      count: trial.count,
    })

  // The annual card's line under its price: the month it comes to, and the saving when the
  // trial takes the badge.
  const annualDetail = (current: PremiumOffer) => {
    const annual = current.annual
    if (!annual) return undefined
    const perMonth = annual.pricePerMonthString
      ? t('premiumPlan.perMonth', { price: annual.pricePerMonthString })
      : undefined
    const savings =
      annual.trial && !throughStripe && current.savingsPercent
        ? t('premiumPlan.savings', { percent: current.savingsPercent })
        : undefined
    return [perMonth, savings].filter(Boolean).join(' · ') || undefined
  }

  const note = (key: string) => (
    <Box className="px-[24px] mb-[22px]">
      <Text className="text-[15px] leading-[21px] text-grey text-center">{t(key)}</Text>
    </Box>
  )

  const renderPurchase = () => {
    if (active) {
      const untilKey = status.inTrial
        ? status.willRenew
          ? 'premiumPlan.trialFirstPayment'
          : 'premiumPlan.trialEndsOn'
        : status.willRenew
          ? 'premiumPlan.renewsOn'
          : 'premiumPlan.endsOn'
      const until = status.expiresAt
        ? t(untilKey, { date: formatDate(status.expiresAt) })
        : undefined
      return (
        <ListSection title={t('premiumPlan.yours')}>
          <ListRow
            icon={<FeatherIcon name="check" size={18} color="success" />}
            iconTint="success"
            label={t(status.inTrial ? 'premiumPlan.trialActive' : 'premiumPlan.active')}
            description={until}
            hasChevron={false}
          />
          {status.managementURL ? (
            <ListRow
              href={status.managementURL}
              icon={<FeatherIcon name="settings" size={18} color="grey" />}
              label={t('premiumPlan.manage')}
              description={t('premiumPlan.boughtOn', { store: STORE_LABELS[status.store] })}
            />
          ) : null}
        </ListSection>
      )
    }

    if (!isLogged) {
      return (
        <ListSection footer={t('premiumPlan.accountNeeded')}>
          <ListRow
            route="Login"
            icon={<FeatherIcon name="log-in" size={18} color="primary" />}
            iconTint="primary"
            label={t('premiumPlan.signInToSubscribe')}
          />
        </ListSection>
      )
    }

    if (!canSell) return note('premiumPlan.notSoldHere')
    if (offerFailed || (offer && !offer.annual && !offer.monthly)) {
      return note('premiumPlan.offerUnavailable')
    }
    if (status.kind === 'unknown' || !offer) {
      return (
        <Box className="items-center py-[24px]">
          <ActivityIndicator />
        </Box>
      )
    }

    return (
      <Box className="px-[20px] mb-[24px] gap-[10px]">
        <Text className="text-[13px] text-grey mx-[4px]">{t('premiumPlan.choosePlan')}</Text>
        {offer.annual ? (
          <PlanCard
            name={t('premiumPlan.annualName')}
            price={offer.annual.priceString}
            period={t('premiumPlan.perYear')}
            detail={annualDetail(offer)}
            badge={
              offer.annual.trial && !throughStripe
                ? trialBadge(offer.annual.trial)
                : offer.savingsPercent
                  ? t('premiumPlan.savings', { percent: offer.savingsPercent })
                  : undefined
            }
            selected={selectedPlan === offer.annual}
            onPress={() => choose('annual')}
          />
        ) : null}
        {offer.monthly ? (
          <PlanCard
            name={t('premiumPlan.monthlyName')}
            price={offer.monthly.priceString}
            period={t('premiumPlan.perMonthUnit')}
            badge={
              offer.monthly.trial && !throughStripe ? trialBadge(offer.monthly.trial) : undefined
            }
            selected={selectedPlan === offer.monthly}
            onPress={() => choose('monthly')}
          />
        ) : null}
        <Text className="text-[12px] leading-[17px] text-grey mx-[4px] mt-[2px]">
          {renewalTerms}
        </Text>
      </Box>
    )
  }

  return (
    // A form sheet on iOS, as the assistant it is often opened from (2026-11-14): its grabber
    // closes it, and its bottom clears the home indicator itself. Android keeps a page.
    <PremiumPage reserveBottom={offerReady}>
      <Header hasBackButton={!IS_FORM_SHEET} />
      <ScrollView
        backgroundColor="canvas"
        contentContainerStyle={footerRoom ? { paddingBottom: 10 + footerRoom } : undefined}
        scrollIndicatorInsets={{ bottom: footerRoom }}
      >
        <PremiumHero
          animation={strobi}
          title={t(active ? 'premiumPlan.headline' : pitch.title)}
          pitch={t(active ? 'premiumPlan.activePitch' : pitch.pitch)}
          onPet={() => react('laughing')}
        />

        {/* The plans come under Strobi; what Premium brings follows them. */}
        {renderPurchase()}
        {benefits}

        {offerReady ? null : (
          <ListSection>
            {canRestore && isLogged && !active ? (
              <ListRow
                onPress={restore}
                disabled={busy !== null}
                icon={<FeatherIcon name="rotate-ccw" size={18} color="grey" />}
                label={t('premiumPlan.restore')}
                trailing={busy === 'restore' ? <ActivityIndicator /> : undefined}
              />
            ) : null}
            <ListRow
              href={termsUrl}
              icon={<FeatherIcon name="file-text" size={18} color="grey" />}
              label={t("Conditions d'utilisation")}
            />
            <ListRow
              href={privacyUrl}
              icon={<FeatherIcon name="shield" size={18} color="grey" />}
              label={t('Politique de confidentialité')}
            />
          </ListSection>
        )}
      </ScrollView>

      {offerReady ? (
        <Box
          onLayout={event => setFooterHeight(event.nativeEvent.layout.height)}
          className="bg-canvas border-separator px-[20px] pt-[12px]"
          style={{
            borderTopWidth: StyleSheet.hairlineWidth,
            paddingBottom: 8 + (IS_FORM_SHEET ? insets.bottom : 0),
          }}
        >
          <Button
            fullWidth
            onPress={subscribe}
            isLoading={busy === 'buy'}
            disabled={!selectedPlan || busy !== null}
          >
            {t(selectedTrial ? 'premiumPlan.startTrial' : 'premiumPlan.subscribe')}
          </Button>
          <Text className="text-[12px] leading-[16px] text-grey text-center mt-[8px]">
            {renewalShort}
          </Text>
          <HStack className="justify-center items-center gap-[14px] mt-[6px]">
            {canRestore ? (
              <>
                <Link onPress={restore} disabled={busy !== null}>
                  <Text className="text-[13px] text-link font-semibold">
                    {t('premiumPlan.restoreShort')}
                  </Text>
                </Link>
                <Text className="text-[13px] text-grey">·</Text>
              </>
            ) : null}
            <Link href={termsUrl}>
              <Text className="text-[13px] text-link">{t('premiumPlan.termsShort')}</Text>
            </Link>
            <Text className="text-[13px] text-grey">·</Text>
            <Link href={privacyUrl}>
              <Text className="text-[13px] text-link">{t('premiumPlan.privacyShort')}</Text>
            </Link>
          </HStack>
        </Box>
      ) : null}

      <PremiumWelcome
        visible={welcome}
        trial={
          welcomeTrial
            ? {
                length: trialLength(welcomeTrial),
                date: formatDate(
                  (status.kind === 'active' ? status.expiresAt : null) ?? trialEndDate(welcomeTrial)
                ),
              }
            : undefined
        }
        onAsk={
          // Who came for a story goes back to it, not to the assistant.
          canAsk && from !== 'kids'
            ? () => {
                setWelcome(false)
                returnToAssistant(router, from)
              }
            : undefined
        }
        onClose={() => setWelcome(false)}
      />
    </PremiumPage>
  )
}

const PremiumPage = ({
  reserveBottom,
  children,
}: {
  reserveBottom: boolean
  children: ReactNode
}) =>
  IS_FORM_SHEET ? (
    <Box className="bg-canvas flex-1">{children}</Box>
  ) : (
    <Container className="bg-canvas" reserveBottom={reserveBottom}>
      {children}
    </Container>
  )

/** Until sales open, the page exists only for the beta list; a link to it leads home. */
const PremiumRoute = () => (usePremiumOffered() ? <PremiumScreen /> : <Redirect href="/" />)

export default PremiumRoute
