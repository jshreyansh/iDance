import { FC, useRef, useState, useMemo, ComponentType } from "react"
import { TextInput, TextStyle, ViewStyle, Alert, View, Dimensions, Image, TouchableOpacity, Platform, ImageStyle, Linking } from "react-native"
import { Button } from "@/components/Button"
import { PressableIcon } from "@/components/Icon"
import { Screen } from "@/components/Screen"
import { Text } from "@/components/Text"
import { TextField, type TextFieldAccessoryProps } from "@/components/TextField"
import { ErrorModal } from "@/components/ErrorModal"
import { useAuth } from "@/context/AuthContext"
import { useEnhancedOnboarding } from "@/context/EnhancedOnboardingContext"
import type { AppStackScreenProps } from "@/navigators/AppNavigator"
import { useAppTheme } from "@/theme/context"
import type { ThemedStyle } from "@/theme/types"
import { loginUser } from "@/infra/api/endpoints/auth.api"
import { saveToken } from '@/infra/storage/tokenStorage'
import { getUserInfo } from "@/infra/api/endpoints/auth.api"
import { saveUserData } from '@/infra/storage/tokenStorage'
import { removeToken, removeUserData } from '@/infra/storage/tokenStorage'
import { useGoogleAuth } from "@/utils/useGoogleAuth"
import { useResponsive } from "@/utils/useResponsive"
import { useLogo } from "@/utils/useLogo"
import { MaterialIcons } from '@expo/vector-icons'
import { runGoogleAuthTests } from "@/utils/testGoogleConfig"
import { AppleSignInButton } from "@/components/AppleSignInButton"
import { completeAppleSignIn } from "@/services/auth/appleAuth"
import { LoadingSpinner } from "@/components/LoadingSpinner"
import { getExistingTemporarySessionId } from "@/utils/temporarySessionId"
import { cleanupOnboardingData, shouldCleanupOnboardingData } from "@/utils/onboardingCleanup"
import { saveOnboardingData } from "@/infra/api/endpoints/onboarding.api"
import { Analytics } from "@/services/analytics"

const SUPPORT_CONTACT_NUMBER = '918770026706'

const getSupportMessage = (context: string) =>
  encodeURIComponent(`Hey! I need help with ${context} on Dance Buddy.`)

const contactSupportViaWhatsApp = (context: string) => {
  const message = getSupportMessage(context)
  const whatsappUrl = `whatsapp://send?phone=${SUPPORT_CONTACT_NUMBER}&text=${message}`

  Linking.openURL(whatsappUrl).catch(() => {
    Alert.alert('WhatsApp unavailable', 'Trying to open SMS instead.', [
      { text: 'OK', onPress: () => contactSupportViaSMS(context) },
    ])
  })
}

const contactSupportViaSMS = (context: string) => {
  const message = getSupportMessage(context)
  const smsUrl =
    Platform.OS === 'ios'
      ? `sms:${SUPPORT_CONTACT_NUMBER}&body=${message}`
      : `sms:${SUPPORT_CONTACT_NUMBER}?body=${message}`

  Linking.openURL(smsUrl).catch((smsError) => {
    console.error('SMS contact failed:', smsError)
    Alert.alert('Unable to contact', 'Please reach us at +91 87700 26706')
  })
}

const promptSupportOptions = (context: string) => {
  Alert.alert(
    'Need help?',
    'Chat with us on WhatsApp or send a quick text.',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'WhatsApp', onPress: () => contactSupportViaWhatsApp(context) },
      { text: 'Text Message', onPress: () => contactSupportViaSMS(context) },
    ],
    { cancelable: true }
  )
}

interface LoginScreenProps extends AppStackScreenProps<"Login"> {}

export const LoginScreen: FC<LoginScreenProps> = ({ navigation }) => {
  const passwordInput = useRef<TextInput>(null)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isPasswordHidden, setIsPasswordHidden] = useState(true)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const logoUrl = useLogo()
  const [response, setResponse] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showErrorModal, setShowErrorModal] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")
  const { setAuthToken } = useAuth()
  const { handleGoogleSignIn, isLoading: googleLoading } = useGoogleAuth()
  const { resetOnboarding, isComplete: onboardingComplete, currentStep, totalSteps, onboardingData } = useEnhancedOnboarding()
  const [appleLoading, setAppleLoading] = useState(false)
  const [showEmailForm, setShowEmailForm] = useState(false)

  const {
    themed,
    theme: { colors },
  } = useAppTheme()

  // Get responsive breakpoints
  const { isDesktop, isTablet, screenWidth, screenHeight } = useResponsive()

  const PasswordRightAccessory: ComponentType<TextFieldAccessoryProps> = useMemo(
    () =>
      function PasswordRightAccessory(props: TextFieldAccessoryProps) {
        return (
          <PressableIcon
            icon={isPasswordHidden ? "view" : "hidden"}
            color={colors.palette.neutral800}
            containerStyle={props.style}
            size={20}
            onPress={() => setIsPasswordHidden(!isPasswordHidden)}
          />
        )
      },
    [isPasswordHidden, colors.palette.neutral800],
  )

  async function login() {
    // Track login button click
    Analytics.loginClick('email', 'login_screen')

    setIsSubmitted(true)
    setError(null)
    setResponse(null)

    // Basic validation
    if (!email.trim() || !password.trim()) {
      setErrorMessage("Please enter both email and password")
      setShowErrorModal(true)
      setIsSubmitted(false)
      return
    }

    // Email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email.trim())) {
      setErrorMessage("Please enter a valid email address")
      setShowErrorModal(true)
      setIsSubmitted(false)
      return
    }

    try {
      // Get temporary session ID if user completed onboarding
      const temporarySessionId = getExistingTemporarySessionId()
      console.log('🔍 Login - Temporary Session ID:', temporarySessionId || 'None (user skipped onboarding)')
      
      // If user completed onboarding but save failed, retry saving now
      if (onboardingComplete && temporarySessionId && onboardingData) {
        try {
          await saveOnboardingData(onboardingData, temporarySessionId)
          console.log('✅ Onboarding data saved before login')
        } catch (saveError) {
          console.error('⚠️ Failed to save onboarding data before login, will retry on backend:', saveError)
        }
      }

      const loginPayload: { email: string; password: string; temporary_session_id?: string } = {
        email,
        password
      }
      
      // Include temporary_session_id if available
      if (temporarySessionId) {
        loginPayload.temporary_session_id = temporarySessionId
      }
      
      const res = await loginUser(loginPayload)
      const token = res.data?.access_token
      
      if (token) {
        await saveToken(token)
        setAuthToken(token)

        // Handle onboarding migration response
        const migrationStatus = res.data?.onboarding_status
        if (migrationStatus && shouldCleanupOnboardingData(migrationStatus)) {
          cleanupOnboardingData()
          console.log(`✅ Onboarding data migration: ${migrationStatus}`)
        }

        try {
          const userRes = await getUserInfo(token)
          setResponse(JSON.stringify(userRes.data, null, 2))
          await saveUserData(userRes.data)

          // Track successful login
          Analytics.loginComplete('email', userRes.data.id)
        } catch (userErr: any) {
          setErrorMessage("Trouble loading user profile. Please try again.")
          setShowErrorModal(true)
        }
        setEmail("")
        setPassword("")
        setIsSubmitted(false)
        return
      }
      setResponse(JSON.stringify(res.data, null, 2))
      setIsSubmitted(false)
    } catch (e: any) {
      let message = "An error occurred. Please try again."

      if (e.response?.status === 401) {
        message = "Invalid email or password. Please check your credentials and try again."
      } else if (e.response?.data?.detail) {
        message = e.response.data.detail
      } else if (e.message) {
        message = e.message
      }

      // Track failed login
      Analytics.loginFailed('email', message)

      setErrorMessage(message)
      setShowErrorModal(true)
      setIsSubmitted(false)
    }
  }

  const onGooglePress = async () => {
    // Track Google login button click
    Analytics.loginClick('google', 'login_screen')

    try {
      const result = await handleGoogleSignIn()

      if (result.success) {
        console.log('Google Sign-In successful!', result.user)
        // Track successful Google login
        if (result.user?.id) {
          Analytics.loginComplete('google', result.user.id)
        }
        // Navigation handled by AuthContext automatically
      } else {
        const errorMsg = result.error || 'Unknown error occurred'
        Analytics.loginFailed('google', errorMsg)
        Alert.alert('Google Sign-In Failed', errorMsg)
      }
    } catch (error: any) {
      Analytics.loginFailed('google', error.message || 'Unknown error')
      Alert.alert('Error', 'Failed to sign in with Google. Please try again.')
    }
  }

  const onApplePress = async () => {
    // Track Apple login button click
    Analytics.loginClick('apple', 'login_screen')

    try {
      setAppleLoading(true)
      console.log('🍎 Starting Apple Sign-In...')

      const result = await completeAppleSignIn(onboardingData, onboardingComplete)
      
      if (result) {
        console.log('🍎 Apple Sign-In successful!', result.user)

        // Save tokens and user data
        await saveToken(result.access_token)
        await saveUserData(result.user)

        // Update auth context
        setAuthToken(result.access_token)

        // Track successful Apple login
        Analytics.loginComplete('apple', result.user.id)

        // Handle onboarding migration response
        if (result.onboarding_status && shouldCleanupOnboardingData(result.onboarding_status)) {
          cleanupOnboardingData()
          console.log(`✅ Onboarding data migration: ${result.onboarding_status}`)
        }

        // Navigation handled by AuthContext automatically
      } else {
        console.log('🍎 Apple Sign-In was canceled or failed')
      }
    } catch (error: any) {
      console.error('🍎 Apple Sign-In error:', error)
      Analytics.loginFailed('apple', error.message || 'Unknown error')
      Alert.alert('Apple Sign-In Error', error.message || 'Failed to sign in with Apple. Please try again.')
    } finally {
      setAppleLoading(false)
    }
  }

  const handleGuestLogin = async () => {
    try {
      // Set guest token and navigate to feed
      setAuthToken('guest_token')
      // Navigation will be handled automatically by AuthContext
      // The app will redirect to the authenticated flow (Demo/Home screen)
    } catch (error) {
      console.error('Guest login error:', error)
      setErrorMessage('Failed to continue as guest. Please try again.')
      setShowErrorModal(true)
    }
  }

  const onDebugPress = async () => {
    try {
      console.log('🔍 Running Google Auth Debug Tests...')
      const results = await runGoogleAuthTests()
      console.log('📊 Debug Results:', results)
      Alert.alert('Debug Results', JSON.stringify(results, null, 2))
    } catch (error: any) {
      console.error('Debug error:', error)
      Alert.alert('Debug Error', error.message)
    }
  }

  const handleResetOnboarding = () => {
    const hasData = onboardingData.name || 
                   onboardingData.goals.length > 0 || 
                   onboardingData.musicPreferences.length > 0
    
    const statusMessage = onboardingComplete 
      ? `Onboarding completed with plan: ${onboardingData.personalizedPlan?.miniChoreo || 'Unknown'}`
      : hasData 
        ? `Onboarding in progress (Step ${currentStep}/${totalSteps - 2})`
        : "No onboarding data found"

    Alert.alert(
      "Reset Onboarding Journey",
      `${statusMessage}\n\nThis will clear all onboarding data and restart the journey. Are you sure?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset & Restart",
          style: "destructive",
          onPress: () => {
            resetOnboarding()
            navigation.navigate('Onboarding')
          }
        }
      ]
    )
  }

  return (
    <Screen
      preset="auto"
      contentContainerStyle={themed($screenContentContainer)}
      safeAreaEdges={["top", "bottom"]}
    >
      {/* Header */}
      <View style={themed($header)}>
        <TouchableOpacity
          style={themed($backButton)}
          onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Landing')}
        >
          <MaterialIcons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Responsive Container */}
      <View style={[
        themed($responsiveContainer),
        isDesktop && themed($desktopContainer),
        isTablet && themed($tabletContainer)
      ]}>
        {/* Content Section */}
        <View style={themed($contentSection)}>
          <Text text="Sign In" preset="heading" style={themed($welcomeTitle)} />
        </View>

        <View style={themed($formSection)}>
          <View style={themed($authButtons)}>
            {!showEmailForm ? (
              <>
                <Button
                  testID="google-signin-button"
                  text="Continue with Google"
                  style={themed($googleButton)}
                  textStyle={themed($googleButtonText)}
                  preset="reversed"
                  disabled={googleLoading}
                  onPress={onGooglePress}
                  LeftAccessory={googleLoading ? (props) => (
                    <LoadingSpinner size="small" color={colors.palette.neutral900} style={{ marginRight: 8 }} />
                  ) : (props) => (
                    <Image
                      source={require("@assets/images/googlelogo.png")}
                      style={{ width: 20, height: 20, marginRight: 8 }}
                      resizeMode="contain"
                    />
                  )}
                />

                <AppleSignInButton
                  testID="apple-signin-button"
                  text="Continue with Apple"
                  loading={appleLoading}
                  disabled={googleLoading || appleLoading}
                  onPress={onApplePress}
                  style={themed($appleButton)}
                  variant="secondary"
                />

                <Button
                  text="Continue with Email"
                  style={themed($emailButton)}
                  textStyle={themed($emailButtonText)}
                  preset="reversed"
                  onPress={() => setShowEmailForm(true)}
                  LeftAccessory={() => (
                    <MaterialIcons
                      name="mail-outline"
                      size={20}
                      color={colors.text}
                      style={{ marginRight: 8 }}
                    />
                  )}
                />
              </>
            ) : (
              <View style={themed($compactAuthRow)}>
                <TouchableOpacity
                  style={themed($compactAuthButton)}
                  onPress={onGooglePress}
                  activeOpacity={0.8}
                  disabled={googleLoading}
                >
                  {googleLoading ? (
                    <LoadingSpinner size="small" color={colors.text} />
                  ) : (
                    <Image
                      source={require("@assets/images/googlelogo.png")}
                      style={{ width: 24, height: 24 }}
                      resizeMode="contain"
                    />
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={themed($compactAuthButton)}
                  onPress={onApplePress}
                  activeOpacity={0.8}
                  disabled={googleLoading || appleLoading}
                >
                  {appleLoading ? (
                    <LoadingSpinner size="small" color={colors.text} />
                  ) : (
                    <MaterialIcons name="apple" size={24} color={colors.text} />
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>

          {showEmailForm && (
            <>
              <View style={themed($dividerContainer)}>
                <View style={themed($divider)} />
                <Text text="Sign in manually" style={themed($dividerText)} />
                <View style={themed($divider)} />
              </View>

              <View style={themed($inputContainer)}>
                <View style={themed($inputWrapper)}>
                  <MaterialIcons name="email" size={20} color={colors.textDim} style={themed($inputIcon)} />
                  <TextField
                    value={email}
                    onChangeText={setEmail}
                    containerStyle={themed($textField)}
                    autoCapitalize="none"
                    autoComplete="email"
                    autoCorrect={false}
                    keyboardType="email-address"
                    placeholder="Enter your email"
                    onSubmitEditing={() => passwordInput.current?.focus()}
                  />
                </View>

                <View style={themed($inputWrapper)}>
                  <MaterialIcons name="lock" size={20} color={colors.textDim} style={themed($inputIcon)} />
                  <TextField
                    ref={passwordInput}
                    value={password}
                    onChangeText={setPassword}
                    containerStyle={themed($textField)}
                    autoCapitalize="none"
                    autoComplete="password"
                    autoCorrect={false}
                    secureTextEntry={isPasswordHidden}
                    
                    placeholder="Enter your password"
                    onSubmitEditing={login}
                    RightAccessory={PasswordRightAccessory}
                  />
                </View>
              </View>

              <Button
                testID="login-button"
                text="Sign In"
                style={themed($primaryButton)}
                preset="reversed"
                disabled={isSubmitted}
                onPress={login}
                LeftAccessory={isSubmitted ? (props) => (
                  <LoadingSpinner size="small" color={colors.palette.neutral100} style={{ marginRight: 8 }} />
                ) : undefined}
              />

            </>
          )}

          <View style={themed($signUpContainer)}>
            <Text text="Don't have an account? " style={themed($signUpText)} />
            <Button
              testID="go-to-signup-button"
              text="Sign Up"
              style={themed($signUpButton)}
              textStyle={themed($signUpButtonText)}
              preset="default"
              onPress={() => navigation.navigate('SignUp')}
            />
          </View>

        <TouchableOpacity
          style={themed($helpButton)}
          activeOpacity={0.8}
          onPress={() => promptSupportOptions('Sign In')}
        >
          <MaterialIcons name="support-agent" size={18} color={colors.tint} />
          <Text style={themed($helpButtonText)}>Need help? Message us</Text>
        </TouchableOpacity>

          {/* Guest Access Button */}
          {/* <Button
            testID="guest-login-button"
            text="Skip and Continue as Guest"
            style={themed($guestButton)}
            textStyle={themed($guestButtonText)}
            preset="default"
            onPress={handleGuestLogin}
          /> */}

          {/* Development/Testing Section */}
          {/* {__DEV__ && (
            <View style={themed($devSection)}>
              <Text text="🛠️ Development Tools" style={themed($devSectionTitle)} />
              
              <Button
                testID="reset-onboarding-button"
                text={`🔄 Reset Onboarding ${onboardingComplete ? '(✅ Completed)' : '(🔄 In Progress)'}`}
                style={themed($resetButton)}
                textStyle={themed($resetButtonText)}
                preset="default"
                onPress={handleResetOnboarding}
              />
              
              <Text 
                text={onboardingComplete 
                  ? `Profile: ${onboardingData.profile?.groove || 'Unknown'} | Steps: ${onboardingData.danceStyles.length} styles, ${onboardingData.goals.length} goals`
                  : `Progress: ${currentStep}/${totalSteps - 2} steps | ${onboardingData.danceStyles.length} styles, ${onboardingData.goals.length} goals`
                }
                style={themed($devHintText)} 
              />
            </View>
          )} */}
        </View>

        {response && (
          <Text text={`Response:\n${response}`} style={themed($responseText)} />
        )}
      </View>
      
      <ErrorModal
        visible={showErrorModal}
        title="Login Error"
        message={errorMessage}
        onClose={() => setShowErrorModal(false)}
        onRetry={() => {
          setShowErrorModal(false)
          login()
        }}
      />
    </Screen>
  )
}

const $screenContentContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flex: 1,
  paddingHorizontal: spacing.md,
  alignItems: 'center',
  justifyContent: 'flex-start',
  paddingTop: spacing.xl,
})

// Header Styles
const $header: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  width: '100%',
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.xs,
  flexDirection: 'row',
  alignItems: 'center',
  zIndex: 10,
})

const $backButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  zIndex: 10,
  padding: spacing.xs,
})

// Responsive Container Styles
const $responsiveContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  width: '100%',
  maxWidth: 400,
  minHeight: 500,
})

const $desktopContainer: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  maxWidth: 450,
  paddingHorizontal: spacing.xl,
  paddingVertical: spacing.xl,
  borderRadius: 16,
  backgroundColor: colors.background,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.1,
  shadowRadius: 24,
  elevation: 8,
  borderWidth: 1,
  borderColor: colors.border,
})

const $tabletContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  maxWidth: 500,
  paddingHorizontal: spacing.xl,
  paddingVertical: spacing.lg,
})

// Content Section
const $contentSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'center',
  paddingTop: spacing.lg,
  paddingBottom: spacing.sm,
  gap: spacing.xs,
})

const $logoContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  width: 60,
  height: 60,
  borderRadius: 30,
  backgroundColor: 'rgba(244, 63, 94, 0.1)',
  justifyContent: 'center',
  alignItems: 'center',
  marginBottom: spacing.xs,
})

const $logoImage: ThemedStyle<ImageStyle> = () => ({
  width: 48,
  height: 48,
})

const $welcomeTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  fontSize: 28,
  fontWeight: 'bold',
  textAlign: 'center',
})

const $supportingText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  textAlign: 'center',
  fontSize: 15,
  lineHeight: 20,
})

// Form Section
const $formSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  width: '100%',
  paddingTop: spacing.lg,
})

const $authButtons: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  width: '100%',
  gap: spacing.sm,
})

const $compactAuthRow: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  width: '100%',
  gap: spacing.sm,
})

const $compactAuthButton: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  flex: 1,
  alignItems: 'center',
  justifyContent: 'center',
  paddingVertical: spacing.sm,
  borderRadius: 16,
  borderWidth: 1,
  borderColor: colors.border,
  backgroundColor: colors.background,
})

const $inputContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.lg,
})

const $inputWrapper: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.md,
  position: 'relative',
})

const $inputIcon: ViewStyle = {
  position: 'absolute',
  left: 12,
  top: 12,
  zIndex: 1,
}

const $textField: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingLeft: 40,
})

const $primaryButton: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  marginBottom: spacing.xxs,
  paddingVertical: spacing.md,
  borderRadius: 16,
  backgroundColor: colors.palette.neutral900,
  shadowColor: colors.tint,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.2,
  shadowRadius: 6,
  elevation: 4,
})

const $dividerContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: "row",
  alignItems: "center",
  marginVertical: spacing.md,
})

const $divider: ThemedStyle<ViewStyle> = ({ colors }) => ({
  flex: 1,
  height: 1,
  backgroundColor: colors.border,
})

const $dividerText: ThemedStyle<TextStyle> = ({ spacing, colors }) => ({
  marginHorizontal: spacing.md,
  color: colors.textDim,
  fontSize: 14,
  fontWeight: '500',
})

const $googleButton: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  backgroundColor: colors.palette.neutral100,
  paddingVertical: spacing.md,
  borderRadius: 16,
  borderWidth: 1,
  borderColor: colors.border,
})

const $googleButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral900,
  fontWeight: '600',
})

const $emailButton: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  backgroundColor: colors.background,
  paddingVertical: spacing.md,
  borderRadius: 16,
  borderWidth: 1,
  borderColor: colors.border,
})

const $emailButtonActive: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  backgroundColor: colors.palette.neutral900,
  paddingVertical: spacing.md,
  borderRadius: 16,
  shadowColor: colors.tint,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.2,
  shadowRadius: 6,
  elevation: 4,
})

const $emailButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontWeight: '600',
})

const $emailButtonActiveText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontWeight: '600',
})

const $appleButton: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  backgroundColor: colors.palette.neutral900,
  borderRadius: 16,
  paddingVertical: spacing.md,
})

const $debugButton: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  marginBottom: spacing.xxs,
  backgroundColor: colors.error,
  paddingVertical: spacing.sm,
  borderRadius: 8,
})

const $debugButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.background,
  fontWeight: '500',
  fontSize: 12,
})

const $signUpContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  justifyContent: 'center',
  alignItems: 'center',
  marginTop: spacing.lg,
})

const $signUpText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 16,
})

const $signUpButton: ThemedStyle<ViewStyle> = ({ colors }) => ({
  backgroundColor: 'transparent',
  paddingHorizontal: 8,
  paddingVertical: 0,
  
})

const $signUpButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.tint,
  fontSize: 16,
  fontWeight: 'bold',
})

const $helpButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  gap: spacing.xs,
  marginTop: spacing.md,
  paddingVertical: spacing.sm,
})

const $helpButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.tint,
  fontSize: 14,
  fontWeight: '600',
})

const $responseText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  marginTop: spacing.md,
  fontSize: 12,
})

const $errorText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.error,
  marginTop: spacing.md,
  fontSize: 12,
})

// Guest Button Styles
const $guestButton: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  backgroundColor: 'transparent',
  borderWidth: 1,
  borderColor: colors.border,
  paddingVertical: spacing.md,
  paddingHorizontal: spacing.lg,
  borderRadius: 8,
  marginTop: spacing.md,
})

const $guestButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontWeight: '500',
  fontSize: 16,
})

// Development Section Styles
const $devSection: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  marginTop: spacing.lg,
  paddingTop: spacing.md,
  borderTopWidth: 1,
  borderTopColor: colors.border,
  alignItems: 'center',
})

const $devSectionTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.textDim,
  fontSize: 14,
  fontWeight: '600',
  marginBottom: spacing.sm,
  textAlign: 'center',
})

const $resetButton: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  backgroundColor: colors.palette.angry500,
  borderWidth: 0,
  paddingVertical: spacing.sm,
  paddingHorizontal: spacing.md,
  borderRadius: 8,
  marginBottom: spacing.xs,
})

const $resetButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontWeight: '600',
  fontSize: 14,
})

const $devHintText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 12,
  textAlign: 'center',
  fontStyle: 'italic',
})
