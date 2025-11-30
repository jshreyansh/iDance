import { FC, useRef, useState, useMemo, ComponentType } from "react"
import { TextInput, TextStyle, ViewStyle, View, Dimensions, TouchableOpacity, Platform, Image, ImageStyle, Linking } from "react-native"
import { Button } from "@/components/Button"
import { PressableIcon } from "@/components/Icon"
import { Screen } from "@/components/Screen"
import { Text } from "@/components/Text"
import { TextField, type TextFieldAccessoryProps } from "@/components/TextField"
import { ErrorModal } from "@/components/ErrorModal"
import { useAppTheme } from "@/theme/context"
import type { ThemedStyle } from "@/theme/types"
import { registerUser } from "@/infra/api/endpoints/auth.api"
import { useNavigation } from '@react-navigation/native'
import type { AppStackScreenProps } from "@/navigators/AppNavigator"
import { saveToken, saveUserData, removeToken, removeUserData } from '@/infra/storage/tokenStorage'
import { useAuth } from "@/context/AuthContext"
import { getUserInfo } from "@/infra/api/endpoints/auth.api"
import { Alert } from "react-native"
import { useGoogleAuth } from "@/utils/useGoogleAuth"
import { useResponsive } from "@/utils/useResponsive"
import { useLogo } from "@/utils/useLogo"
import { MaterialIcons } from '@expo/vector-icons'
import { AppleSignInButton } from "@/components/AppleSignInButton"
import { completeAppleSignIn } from "@/services/auth/appleAuth"
import { LoadingSpinner } from "@/components/LoadingSpinner"
import { getExistingTemporarySessionId } from "@/utils/temporarySessionId"
import { cleanupOnboardingData, shouldCleanupOnboardingData } from "@/utils/onboardingCleanup"
import { saveOnboardingData } from "@/infra/api/endpoints/onboarding.api"
import { useEnhancedOnboarding } from "@/context/EnhancedOnboardingContext"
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

interface SignUpScreenProps extends AppStackScreenProps<"SignUp"> {}

export const SignUpScreen: FC<SignUpScreenProps> = ({ navigation }) => {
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
  const [appleLoading, setAppleLoading] = useState(false)
  const { onboardingData, isComplete } = useEnhancedOnboarding()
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

  async function signUp() {
    // Track signup button click
    Analytics.signupClick('email', 'signup_screen')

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

    // Password validation
    if (password.length < 6) {
      setErrorMessage("Password must be at least 6 characters long")
      setShowErrorModal(true)
      setIsSubmitted(false)
      return
    }

    try {
      // Get temporary session ID if user completed onboarding
      const temporarySessionId = getExistingTemporarySessionId()
      console.log('🔍 SignUp - Temporary Session ID:', temporarySessionId || 'None (user skipped onboarding)')
      
      // If user completed onboarding but save failed, retry saving now
      if (isComplete && temporarySessionId && onboardingData) {
        try {
          await saveOnboardingData(onboardingData, temporarySessionId)
          console.log('✅ Onboarding data saved before signup')
        } catch (saveError) {
          console.error('⚠️ Failed to save onboarding data before signup, will retry on backend:', saveError)
        }
      }

      const signupPayload: { email: string; password: string; temporary_session_id?: string } = {
        email,
        password
      }
      
      // Include temporary_session_id if available
      if (temporarySessionId) {
        signupPayload.temporary_session_id = temporarySessionId
      }
      
      const res = await registerUser(signupPayload)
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

          // Track successful signup
          Analytics.signupComplete('email', userRes.data.id)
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
      
      if (e.response?.status === 409) {
        message = "An account with this email already exists. Please try signing in instead."
      } else if (e.response?.status === 422) {
        message = "Please check your email and password format."
      } else if (e.response?.data?.detail) {
        message = e.response.data.detail
      } else if (e.message) {
        message = e.message
      }

      // Track failed signup
      Analytics.signupFailed('email', message)

      setErrorMessage(message)
      setShowErrorModal(true)
      setIsSubmitted(false)
    }
  }

  const onGooglePress = async () => {
    // Track Google signup button click
    Analytics.signupClick('google', 'signup_screen')

    try {
      const result = await handleGoogleSignIn()
      
      if (result.success) {
        console.log('Google Sign-In successful!', result.user)
        // Track successful Google signup
        if (result.user?.id) {
          Analytics.signupComplete('google', result.user.id)
        }
        // Navigation handled by AuthContext automatically
      } else {
        const errorMsg = result.error || 'Unknown error occurred'
        Analytics.signupFailed('google', errorMsg)
        Alert.alert('Google Sign-In Failed', errorMsg)
      }
    } catch (error: any) {
      Analytics.signupFailed('google', error.message || 'Unknown error')
      Alert.alert('Error', 'Failed to sign in with Google. Please try again.')
    }
  }

  const onApplePress = async () => {
    // Track Apple signup button click
    Analytics.signupClick('apple', 'signup_screen')

    try {
      setAppleLoading(true)
      console.log('🍎 Starting Apple Sign-In...')

      const result = await completeAppleSignIn(onboardingData, isComplete)
      
      if (result) {
        console.log('🍎 Apple Sign-In successful!', result.user)
        
        // Save tokens and user data
        await saveToken(result.access_token)
        await saveUserData(result.user)
        
        // Update auth context
        setAuthToken(result.access_token)

        // Track successful Apple signup
        Analytics.signupComplete('apple', result.user.id)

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
      Analytics.signupFailed('apple', error.message || 'Unknown error')
      Alert.alert('Apple Sign-In Error', error.message || 'Failed to sign in with Apple. Please try again.')
    } finally {
      setAppleLoading(false)
    }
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
          onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Login')}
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
          {/* <View style={themed($logoContainer)}>
            <Image 
              source={{ uri: logoUrl }}
              style={themed($logoImage)}
              resizeMode="contain"
            />
          </View> */}
          <Text text="SignUp" preset="heading" style={themed($welcomeTitle)} />
        </View>

        {/* Form Section */}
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
                <Text text="Sign up manually" style={themed($dividerText)} />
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
                    onSubmitEditing={signUp}
                    RightAccessory={PasswordRightAccessory}
                  />
                </View>
              </View>

              <Button
                testID="signup-button"
                text="Create Account"
                style={themed($primaryButton)}
                preset="reversed"
                disabled={isSubmitted}
                onPress={signUp}
                LeftAccessory={isSubmitted ? (props) => (
                  <LoadingSpinner size="small" color={colors.palette.neutral100} style={{ marginRight: 8 }} />
                ) : undefined}
              />

            </>
          )}
        </View>

        <View style={themed($loginContainer)}>
          <Text text="Already have an account? " style={themed($loginText)} />
          <Button
            testID="go-to-login-button"
            text="Sign In"
            style={themed($loginButton)}
            textStyle={themed($loginButtonText)}
            preset="default"
            onPress={() => navigation.navigate('Login')}
          />
        </View>

        <TouchableOpacity
          style={themed($helpButton)}
          activeOpacity={0.8}
          onPress={() => promptSupportOptions('Sign Up')}
        >
          <MaterialIcons name="support-agent" size={18} color={colors.tint} />
          <Text style={themed($helpButtonText)}>Need help? Message us</Text>
        </TouchableOpacity>

        {response && (
          <Text text={`Response:\n${response}`} style={themed($responseText)} />
        )}
      </View>
      
      <ErrorModal
        visible={showErrorModal}
        title="Sign Up Error"
        message={errorMessage}
        onClose={() => setShowErrorModal(false)}
        onRetry={() => {
          setShowErrorModal(false)
          signUp()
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
  marginBottom: spacing.xxs,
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
  marginBottom: spacing.xs,
})

const $welcomeSubtitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.textDim,
  textAlign: 'center',
  fontSize: 16,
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

const $emailButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontWeight: '600',
})

const $appleButton: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  backgroundColor: colors.palette.neutral900,
  borderRadius: 16,
  paddingVertical: spacing.md,
})

const $loginContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  justifyContent: 'center',
  alignItems: 'center',
  marginTop: spacing.lg,
})

const $loginText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 16,
})

const $loginButton: ThemedStyle<ViewStyle> = ({ colors }) => ({
  backgroundColor: 'transparent',
  paddingHorizontal: 10,
  paddingVertical: 0,
})

const $loginButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.tint,
  fontSize: 16,
  fontWeight: 'bold',
})

const $helpButton: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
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