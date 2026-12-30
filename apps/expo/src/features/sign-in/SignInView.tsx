import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { Platform, useWindowDimensions, type TextInput as NativeTextInput } from 'react-native'
import * as Haptics from 'expo-haptics'
import { useTranslation } from 'react-i18next'
import Animated from 'react-native-reanimated'
import Back from '~common/Back'
import { KeyboardAwareScrollView, useKeyboardState } from '~common/KeyboardAwareScrollView'
import Box, {
  AnimatedBox,
  HStack,
  useLeftInsetToClear,
  usePageBottomInset,
  useRightInsetToClear,
} from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import UserAvatar from '~common/ui/UserAvatar'
import { twMerge } from '~common/ui/classNames'
import { windowDragRegion } from '~features/app-switcher/windowChrome'
import { useWorkspaceHeaderInset } from '~features/app-switcher/workspaceHeaderInset'
import type { StrobiHandle } from '~features/study-assistant/StrobiAvatar'
import FireAuth from '~helpers/FireAuth'
import { subscribeToHardwareBackPress } from '~helpers/hardwareBackPress'
import useLogin from '~helpers/useLogin'
import { useTopBarArea } from '~helpers/useTopBarArea'
import { usePageOverSheet } from '~navigation/sheetPresentation'
import DevTokenSignIn from './DevTokenSignIn'
import { AppleMark, GoogleMark } from './ProviderMarks'
import { FormField, PillButton, Reveal, SlidingSwitch, TextLink } from './SignInControls'
import { SignInScene } from './SignInScene'
import { appleSignInAvailable } from './appleSignIn'
import { authFormErrors, checkEmailForm, type EmailField, type FormErrors } from './emailForm'
import {
  methodOfProvider,
  readLastSignInMethod,
  writeLastSignInMethod,
  type SignInMethod,
} from './lastSignInMethod'
import { SCENE_INSET, signInLayout, type SignInStep } from './signInLayout'
import { EASE_OUT, useSignInMotion } from './signInMotion'
import { useSignInPalette } from './signInPalette'

/** Where the reader comes from, which the first step speaks to. */
export type SignInOrigin = 'home' | 'strobi' | 'studies'
/** A way in the reader takes; creating an account by e-mail is told apart. */
export type SignInChoice = SignInMethod | 'register'

const LEAVE_MS = 140
/** How long the success stays: a new account has a sentence to read. */
const DONE_MS = 2000
const DONE_NEW_ACCOUNT_MS = 3600
// Room above a sheet's content for its grabber, as SafeAreaBox keeps it.
const SHEET_GRABBER_ROOM = 8

const DEV_EMAIL = __DEV__ && Platform.OS !== 'web' ? 'test@test.com' : ''
const DEV_PASSWORD = __DEV__ && Platform.OS !== 'web' ? 'testtest' : ''

const TEXTS = {
  home: { title: 'signIn.home.title', message: 'signIn.home.message' },
  strobi: { title: 'signIn.strobi.title', message: 'onboarding.abel.strobi.signIn' },
  studies: { title: 'signIn.studies.title', message: 'signIn.studies.message' },
  expired: { title: 'auth.sessionExpired.title', message: 'auth.sessionExpired.message' },
} as const

const Heading = ({
  title,
  large,
  huge,
  center,
  children,
}: {
  title: string
  large?: boolean
  huge?: boolean
  center?: boolean
  children?: ReactNode
}) => (
  <>
    <Text
      accessibilityRole="header"
      className={twMerge(
        'text-[28px] leading-[34px] font-semibold',
        large && 'text-[32px] leading-[39px]',
        huge && 'text-[34px] leading-[41px]',
        center && 'text-center'
      )}
    >
      {title}
    </Text>
    {children ? (
      <Text
        className={twMerge(
          'text-grey mt-[10px] text-[16px] leading-[23px]',
          center && 'text-center'
        )}
      >
        {children}
      </Text>
    ) : null}
  </>
)

/**
 * The one sign-in page, for every way that leads to it: the home, Strobi, the studies, an expired
 * session. A scene stands above the steps, or beside them where the page is wide, and stays while
 * they change: ways in, e-mail (sign in or create an account), forgotten password, success.
 *
 * It signs in, then plays its success and calls `onDone`; the page around it decides what follows.
 */
export default function SignInView({
  origin = 'home',
  start = 'welcome',
  signUp: startsSignUp = false,
  topRoom,
  hasBackButton = true,
  takesHardwareBack = true,
  onChoice,
  onDone,
}: {
  origin?: SignInOrigin
  start?: 'welcome' | 'email' | 'forgot'
  signUp?: boolean
  /** Room above the page's own controls, where the page is not under the status bar. */
  topRoom?: number
  /** Off, the first step has no way back: a tab, or a panel that closes itself. */
  hasBackButton?: boolean
  /** Off while the page is behind another: Android's back is not for it. */
  takesHardwareBack?: boolean
  onChoice?: (choice: SignInChoice) => void
  onDone?: () => void
}) {
  const { t } = useTranslation()
  const window = useWindowDimensions()
  const { move, reduced } = useSignInMotion()
  const { tint } = useSignInPalette()
  const { isLogged, isSessionLost, user } = useLogin()
  // A lost session still shows the account: the page stays until the reader signs in again.
  const isSignedIn = isLogged && !isSessionLost

  const [step, setStep] = useState<SignInStep>(start)
  const [leaving, setLeaving] = useState(false)
  const [signUp, setSignUp] = useState(startsSignUp)
  const [busy, setBusy] = useState<SignInMethod | 'link' | null>(null)
  const [values, setValues] = useState({
    name: '',
    email: DEV_EMAIL,
    password: DEV_PASSWORD,
  })
  const [errors, setErrors] = useState<FormErrors>({})
  const [showPassword, setShowPassword] = useState(false)
  const [focused, setFocused] = useState<EmailField | null>(null)
  const [puzzled, setPuzzled] = useState(false)
  const [open, setOpen] = useState(false)
  // Read once: signing in writes it, and the mark must not move under the reader's eyes.
  const [lastUsed] = useState(readLastSignInMethod)

  const strobi = useRef<StrobiHandle>(null)
  const nameField = useRef<NativeTextInput>(null)
  const emailField = useRef<NativeTextInput>(null)
  const passwordField = useRef<NativeTextInput>(null)
  const method = useRef<SignInMethod | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const later = (action: () => void, ms: number) => {
    timers.current.push(setTimeout(action, ms))
  }

  // An expired session is said as long as the reader has not signed in again, success included.
  const [expired, setExpired] = useState(isSessionLost)
  if (isSessionLost && !expired) setExpired(true)
  const text = TEXTS[expired ? 'expired' : origin]
  const lastMethod = (expired && methodOfProvider(user.provider)) || lastUsed

  const headerInset = useWorkspaceHeaderInset()
  const topBar = useTopBarArea()
  const overSheet = usePageOverSheet()
  const leftInset = useLeftInsetToClear()
  const rightInset = useRightInsetToClear()
  const bottomInset = usePageBottomInset()
  const top = topRoom ?? (overSheet ? SHEET_GRABBER_ROOM : topBar.top)
  const keyboard = useKeyboardState(state => (state.isVisible ? state.height : 0))

  const [size, setSize] = useState<{ width: number; height: number }>()
  const [formContent, setFormContent] = useState<{ step: SignInStep; height: number }>()
  const layout = signInLayout({
    ...(size ?? window),
    top,
    bottom: bottomInset,
    left: leftInset,
    right: rightInset,
    keyboard,
    step,
    signUp,
    choices: appleSignInAvailable ? 3 : 2,
    expired,
    formContent: formContent?.step === step ? formContent.height : 0,
    open,
  })
  const measured = size !== undefined

  useEffect(() => {
    const running = timers.current
    return () => running.forEach(clearTimeout)
  }, [])

  // The cards spread out once the scene has its place.
  useEffect(() => {
    if (!measured) return
    const timer = setTimeout(() => setOpen(true), 60)
    return () => clearTimeout(timer)
  }, [measured])

  const go = (next: SignInStep, onArrive?: () => void) => {
    if (leaving) return
    setLeaving(true)
    setFocused(null)
    later(
      () => {
        setLeaving(false)
        setStep(next)
        setErrors({})
        setBusy(null)
        onArrive?.()
      },
      reduced ? 0 : LEAVE_MS
    )
  }

  const celebrate = useEffectEvent(() => {
    const newAccount = signUp && method.current === 'email'
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    }
    setLeaving(true)
    setFocused(null)
    setPuzzled(false)
    later(
      () => {
        setLeaving(false)
        setBusy(null)
        setStep('done')
        later(() => strobi.current?.poke('bounce'), 380)
        later(() => onDone?.(), newAccount ? DONE_NEW_ACCOUNT_MS : DONE_MS)
      },
      reduced ? 0 : LEAVE_MS
    )
  })
  // Signed in from here or from elsewhere (another tab): the page has done its work either way.
  const wasSignedIn = useRef(isSignedIn)
  useEffect(() => {
    if (isSignedIn && !wasSignedIn.current) celebrate()
    wasSignedIn.current = isSignedIn
  }, [isSignedIn])

  const puzzle = () => {
    setPuzzled(true)
    later(() => setPuzzled(false), 1600)
  }

  const signInWith = async (provider: 'apple' | 'google') => {
    if (busy) return
    onChoice?.(provider)
    method.current = provider
    setBusy(provider)
    const entering = await (provider === 'apple' ? FireAuth.appleLogin() : FireAuth.googleLogin())
    if (entering) writeLastSignInMethod(provider)
    else setBusy(null)
  }

  const focusFirst = (wrong: FormErrors) => {
    const field = wrong.name ? nameField : wrong.email ? emailField : passwordField
    field.current?.focus()
  }

  const check = (form: 'signIn' | 'signUp' | 'forgot') => {
    const wrong = checkEmailForm(values, form)
    setErrors(wrong)
    if (Object.keys(wrong).length === 0) return true
    puzzle()
    focusFirst(wrong)
    return false
  }

  const submitEmail = async () => {
    const form = signUp ? 'signUp' : 'signIn'
    if (busy || !check(form)) return
    method.current = 'email'
    setBusy('email')
    const onError = (error: unknown) => {
      setErrors(authFormErrors(error, form))
      puzzle()
    }
    const email = values.email.trim()
    const entering = await (signUp
      ? FireAuth.register(values.name.trim(), email, values.password, onError)
      : FireAuth.login(email, values.password, onError))
    if (entering) writeLastSignInMethod('email')
    else setBusy(null)
  }

  const sendLink = async () => {
    if (busy || !check('forgot')) return
    setBusy('link')
    const sent = await FireAuth.resetPassword(values.email.trim(), error => {
      setErrors(authFormErrors(error, 'forgot'))
      puzzle()
    })
    if (sent) go('sent', () => strobi.current?.poke('nod'))
    else setBusy(null)
  }

  const change = (field: EmailField) => (value: string) => {
    setValues(current => ({ ...current, [field]: value }))
    if (errors[field]) setErrors(current => ({ ...current, [field]: undefined }))
  }

  const switchTo = (form: 'signIn' | 'signUp') => {
    if ((form === 'signUp') === signUp) return
    setSignUp(form === 'signUp')
    setErrors({})
    strobi.current?.poke('nod')
    if (form === 'signUp') onChoice?.('register')
  }

  const openEmail = () => {
    onChoice?.('email')
    // The account whose session expired is the one to open again.
    if (expired && lastMethod === 'email' && user.email) {
      setValues(current => ({ ...current, email: user.email }))
    }
    go('email')
  }

  // The step Back leads to; none on the step the page opened on.
  const previous: SignInStep | null =
    step === 'forgot' || step === 'sent'
      ? step === start
        ? null
        : 'email'
      : step === 'email' && start !== 'email'
        ? 'welcome'
        : null
  const stepBack = previous ? () => go(previous) : step === 'done' ? onDone : undefined

  const onHardwareBack = useEffectEvent(() => {
    if (!stepBack) return false
    stepBack()
    return true
  })
  useEffect(() => {
    if (!takesHardwareBack) return
    return subscribeToHardwareBackPress(() => onHardwareBack())
  }, [takesHardwareBack])

  const done = step === 'done'
  const wantsBack = hasBackButton || Boolean(previous)
  const backButton = (style: { left?: number; top?: number }) => (
    <Back
      onCustomPress={stepBack}
      style={{
        width: 44,
        height: 44,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        ...style,
      }}
    >
      <Box
        className={twMerge(
          'h-[44px] w-[44px] items-center justify-center rounded-full',
          layout.split ? 'bg-opacity5' : 'bg-surface'
        )}
      >
        <FeatherIcon name="arrow-left" size={20} />
      </Box>
    </Back>
  )

  // Strobi reads along: the form is under it, or at its side. It looks away from a password being
  // typed, and shuts its eyes once the password is shown.
  const formward = layout.split ? ([1, -0.1] as const) : ([-0.1, -1] as const)
  const aside = layout.split ? ([-0.9, 0.3] as const) : ([0.9, 0.7] as const)
  const face = puzzled
    ? 'confused'
    : focused === 'password' && showPassword
      ? 'squinted'
      : undefined
  const lookAt =
    focused === null || face ? null : focused === 'password' && !showPassword ? aside : formward

  const passwordToggle = (
    <Text
      accessibilityRole="button"
      accessibilityLabel={t(
        showPassword ? 'signIn.field.hidePassword' : 'signIn.field.showPassword'
      )}
      onPress={() => setShowPassword(!showPassword)}
      suppressHighlighting
      className="text-link px-[14px] py-[12px] text-[14px] font-medium"
    >
      {t(showPassword ? 'signIn.field.hide' : 'signIn.field.show')}
    </Text>
  )

  const emailInput = (onSubmit: () => void) => (
    <FormField
      label={t('signIn.field.email')}
      inputRef={emailField}
      value={values.email}
      error={errors.email && t(errors.email)}
      onChangeText={change('email')}
      onFocus={() => setFocused('email')}
      onBlur={() => setFocused(null)}
      onSubmitEditing={onSubmit}
      submitBehavior="submit"
      returnKeyType={step === 'forgot' ? 'send' : 'next'}
      placeholder={t('signIn.field.emailPlaceholder')}
      autoCapitalize="none"
      autoComplete="email"
      autoCorrect={false}
      inputMode="email"
      textContentType="username"
    />
  )

  const gap = layout.roomy ? 'mt-[22px]' : 'mt-[16px]'
  const heading = { large: layout.wide, huge: layout.veryWide }

  const renderStep = () => {
    switch (step) {
      case 'welcome':
        return (
          <>
            <Heading title={t(text.title)} {...heading}>
              {t(text.message)}
            </Heading>
            {expired && (
              <HStack className="mt-[18px] items-center gap-[12px] rounded-[16px] border-continuous bg-surface p-[12px]">
                <UserAvatar
                  size={40}
                  photoURL={user.photoURL}
                  displayName={user.displayName}
                  email={user.email}
                />
                <Box className="shrink">
                  {!!user.displayName && (
                    <Text className="font-semibold leading-[20px]" numberOfLines={1}>
                      {user.displayName}
                    </Text>
                  )}
                  <Text className="text-grey text-[14px] leading-[19px]" numberOfLines={1}>
                    {user.email}
                  </Text>
                </Box>
              </HStack>
            )}
            <Box className={twMerge('gap-[10px]', gap)}>
              {(Platform.OS === 'web'
                ? (['google', 'apple', 'email'] as const)
                : (['apple', 'google', 'email'] as const)
              ).map(way => {
                const badge = way === lastMethod ? t('signIn.lastUsed') : undefined
                if (way === 'apple') {
                  return appleSignInAvailable ? (
                    <PillButton
                      key={way}
                      tone="apple"
                      label={t('signIn.withApple')}
                      icon={color => <AppleMark color={color} />}
                      badge={badge}
                      busy={busy === 'apple'}
                      disabled={busy !== null}
                      onPress={() => void signInWith('apple')}
                    />
                  ) : null
                }
                if (way === 'google') {
                  return (
                    <PillButton
                      key={way}
                      tone="outline"
                      label={t('signIn.withGoogle')}
                      icon={() => <GoogleMark />}
                      badge={badge}
                      busy={busy === 'google'}
                      disabled={busy !== null}
                      onPress={() => void signInWith('google')}
                    />
                  )
                }
                return (
                  <PillButton
                    key={way}
                    tone="quiet"
                    label={t('signIn.withEmail')}
                    icon={color => <FeatherIcon name="mail" size={19} color={color} />}
                    badge={badge}
                    disabled={busy !== null}
                    onPress={openEmail}
                  />
                )
              })}
            </Box>
            {origin === 'home' && !expired && (
              <Text className="text-grey mt-[16px] text-center text-[14px] leading-[20px]">
                {t('signIn.home.footer')}
              </Text>
            )}
          </>
        )
      case 'email':
        return (
          <>
            <Heading title={t('signIn.email.title')} {...heading} />
            <Box className="my-[18px]">
              <SlidingSwitch
                options={[
                  { value: 'signIn', label: t('Se connecter') },
                  { value: 'signUp', label: t('Créer un compte') },
                ]}
                value={signUp ? 'signUp' : 'signIn'}
                disabled={busy !== null}
                onChange={switchTo}
              />
            </Box>
            <Reveal open={signUp}>
              <FormField
                label={t('signIn.field.name')}
                inputRef={nameField}
                value={values.name}
                error={errors.name && t(errors.name)}
                onChangeText={change('name')}
                onFocus={() => setFocused('name')}
                onBlur={() => setFocused(null)}
                onSubmitEditing={() => emailField.current?.focus()}
                submitBehavior="submit"
                returnKeyType="next"
                placeholder={t('signIn.field.namePlaceholder')}
                autoComplete="name"
                textContentType="name"
              />
            </Reveal>
            {emailInput(() => passwordField.current?.focus())}
            <FormField
              label={t('Mot de passe')}
              inputRef={passwordField}
              value={values.password}
              error={errors.password && t(errors.password)}
              onChangeText={change('password')}
              onFocus={() => setFocused('password')}
              onBlur={() => setFocused(null)}
              onSubmitEditing={() => void submitEmail()}
              returnKeyType="go"
              placeholder={t(
                signUp ? 'signIn.field.newPasswordPlaceholder' : 'signIn.field.passwordPlaceholder'
              )}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete={signUp ? 'new-password' : 'current-password'}
              textContentType={signUp ? 'newPassword' : 'password'}
              trailing={passwordToggle}
            />
            <Box className="mt-[4px]">
              <PillButton
                tone="accent"
                label={busy ? t('signIn.working') : t(signUp ? 'Créer mon compte' : 'Se connecter')}
                busy={busy === 'email'}
                onPress={() => void submitEmail()}
              />
            </Box>
            <Reveal open={!signUp}>
              <Box className="pt-[6px]">
                <TextLink
                  label={t('Mot de passe oublié ?')}
                  disabled={busy !== null}
                  onPress={() => go('forgot')}
                />
              </Box>
            </Reveal>
            <Reveal open={signUp}>
              <Text className="text-grey pt-[14px] text-center text-[14px] leading-[20px]">
                {t('signIn.adoption')}
              </Text>
            </Reveal>
            {__DEV__ && Platform.OS !== 'web' && <DevTokenSignIn />}
          </>
        )
      case 'forgot':
        return (
          <>
            <Heading title={t('forgotPassword.title')} {...heading}>
              {t('forgotPassword.description')}
            </Heading>
            <Box className="mt-[20px]">{emailInput(() => void sendLink())}</Box>
            <Box className="mt-[4px]">
              <PillButton
                tone="accent"
                label={t(busy ? 'signIn.working' : 'forgotPassword.send')}
                busy={busy === 'link'}
                onPress={() => void sendLink()}
              />
            </Box>
          </>
        )
      case 'sent':
        return (
          <>
            <Heading title={t('signIn.sent.title')} {...heading}>
              {t('signIn.sent.message', { email: values.email.trim() })}
            </Heading>
            <Box className={gap}>
              <PillButton
                tone="accent"
                label={t('signIn.sent.back')}
                onPress={() => {
                  setSignUp(false)
                  go('email')
                }}
              />
            </Box>
            <Box className="mt-[6px]">
              <TextLink label={t('signIn.sent.again')} onPress={() => go('forgot')} />
            </Box>
          </>
        )
      case 'done': {
        const newAccount = signUp && method.current === 'email'
        return (
          <Box accessibilityLiveRegion="polite">
            <Heading
              center
              title={t(newAccount ? 'signIn.done.newTitle' : 'signIn.done.title')}
              {...heading}
            >
              {t(newAccount ? 'signIn.done.newMessage' : 'signIn.done.message')}
            </Heading>
          </Box>
        )
      }
    }
  }

  return (
    <Box
      collapsable={false}
      className={twMerge('flex-1 overflow-hidden bg-canvas', layout.split && 'flex-row')}
      onLayout={({ nativeEvent }) => {
        const width = Math.round(nativeEvent.layout.width)
        const height = Math.round(nativeEvent.layout.height)
        if (width && height) setSize({ width, height })
      }}
    >
      {measured && (
        <>
          <Animated.View
            className={twMerge(
              'overflow-hidden border-continuous',
              layout.split ? 'rounded-[24px]' : 'rounded-b-[24px]'
            )}
            style={{
              backgroundColor: tint,
              width: layout.sceneWidth - (layout.split ? leftInset : 0),
              height: layout.sceneHeight,
              margin: layout.split ? SCENE_INSET : 0,
              marginRight: 0,
              marginLeft: layout.split ? SCENE_INSET + leftInset : 0,
              ...move('height', 420),
            }}
            {...(Platform.OS === 'web' && { dataSet: windowDragRegion(headerInset) })}
          >
            <SignInScene
              layout={layout}
              done={done}
              strobi={{
                ref: strobi,
                animation: done ? 'happy' : busy ? 'curious' : 'idle',
                face,
                lookAt,
                // It moves while the reader fills the form, and rests on the steps left on screen.
                settleAfterMs: step === 'welcome' || step === 'sent' ? 9000 : 0,
              }}
            />
            {wantsBack && !layout.split && (
              <Box
                className="absolute"
                style={{ left: 16 + headerInset + leftInset, top: Math.max(14, top + 6) }}
              >
                {backButton({})}
              </Box>
            )}
          </Animated.View>
          <Box className="min-w-0 flex-1">
            {wantsBack && layout.split && (
              <Box className="pl-[20px]" style={{ paddingTop: Math.max(16, top) }}>
                {backButton({})}
              </Box>
            )}
            <KeyboardAwareScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              bottomOffset={24}
              style={{ flex: 1 }}
              contentContainerStyle={{
                flexGrow: 1,
                justifyContent: layout.split ? 'center' : 'flex-start',
                alignItems: 'center',
                paddingLeft: layout.split ? 0 : leftInset,
                paddingRight: rightInset,
              }}
            >
              <AnimatedBox
                className={twMerge(
                  'w-full px-[20px]',
                  layout.split ? 'max-w-[440px] px-[28px]' : 'max-w-[480px]'
                )}
                style={{
                  paddingTop: layout.split ? 12 : !layout.roomy ? 18 : layout.wide ? 40 : 24,
                  paddingBottom: bottomInset + (layout.split ? 48 : 20),
                  opacity: leaving ? 0 : 1,
                  transform: [{ translateY: leaving ? -6 : 0 }],
                  ...move(['opacity', 'transform'], leaving ? LEAVE_MS : 0),
                }}
                onLayout={({ nativeEvent }) =>
                  setFormContent({ step, height: Math.ceil(nativeEvent.layout.height) })
                }
              >
                <Animated.View
                  key={step}
                  style={
                    reduced
                      ? undefined
                      : {
                          animationName: {
                            from: { opacity: 0, transform: [{ translateY: 10 }] },
                            to: { opacity: 1, transform: [{ translateY: 0 }] },
                          },
                          animationDuration: 320,
                          animationTimingFunction: EASE_OUT,
                          animationFillMode: 'backwards',
                        }
                  }
                >
                  {renderStep()}
                </Animated.View>
              </AnimatedBox>
            </KeyboardAwareScrollView>
          </Box>
        </>
      )}
    </Box>
  )
}
