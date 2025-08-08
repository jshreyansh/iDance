import { FC, useRef, useState, useMemo, ComponentType } from "react"
import { TextInput, TextStyle, ViewStyle, Alert, View, Dimensions, Image, TouchableOpacity } from "react-native"
import { Button } from "@/components/Button"
import { PressableIcon } from "@/components/Icon"
import { Screen } from "@/components/Screen"
import { Text } from "@/components/Text"
import { TextField, type TextFieldAccessoryProps } from "@/components/TextField"
import { useAuth } from "@/context/AuthContext"
import type { AppStackScreenProps } from "@/navigators/AppNavigator"
import { useAppTheme } from "@/theme/context"
import type { ThemedStyle } from "@/theme/types"
import { loginUser } from "@/infra/api/endpoints/auth.api"
import { saveToken } from '@/infra/storage/tokenStorage'
import { getUserInfo } from "@/infra/api/endpoints/auth.api"
import { saveUserData } from '@/infra/storage/tokenStorage'
import { removeToken, removeUserData } from '@/infra/storage/tokenStorage'
import { useGoogleAuth } from "@/utils/useGoogleAuth"
import { MaterialIcons } from '@expo/vector-icons'

interface LoginScreenProps extends AppStackScreenProps<"Login"> {}

export const LoginScreen: FC<LoginScreenProps> = ({ navigation }) => {
  const passwordInput = useRef<TextInput>(null)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isPasswordHidden, setIsPasswordHidden] = useState(true)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [response, setResponse] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { setAuthToken } = useAuth()
  const { handleGoogleSignIn, isLoading: googleLoading } = useGoogleAuth()

  const {
    themed,
    theme: { colors },
  } = useAppTheme()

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
    setIsSubmitted(true)
    setError(null)
    setResponse(null)
    try {
      const res = await loginUser({ email, password })
      const token = res.data?.access_token
      if (token) {
        await saveToken(token)
        setAuthToken(token)
        try {
          const userRes = await getUserInfo(token)
          setResponse(JSON.stringify(userRes.data, null, 2))
          await saveUserData(userRes.data)
        } catch (userErr: any) {
          Alert.alert("Error", "trouble loading user profile")
        }
        setEmail("")
        setPassword("")
        setIsSubmitted(false)
        return
      }
      setResponse(JSON.stringify(res.data, null, 2))
      setIsSubmitted(false)
    } catch (e: any) {
      if (e.response?.status === 401) {
        Alert.alert("Invalid Credentials", "Invalid Credentials, Please Sign Up")
      }
      setError(JSON.stringify(e.response?.data || e.message, null, 2))
      setIsSubmitted(false)
    }
  }

  const onGooglePress = async () => {
    try {
      const result = await handleGoogleSignIn()
      
      if (result.success) {
        console.log('Google Sign-In successful!', result.user)
        // Navigation handled by AuthContext automatically
      } else {
        Alert.alert('Google Sign-In Failed', result.error || 'Unknown error occurred')
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to sign in with Google. Please try again.')
    }
  }

  const screenHeight = Dimensions.get('window').height

  return (
    <Screen
      preset="auto"
      contentContainerStyle={themed($screenContentContainer)}
      safeAreaEdges={["top", "bottom"]}
    >
      {/* Header Section */}
      <View style={themed($headerSection)}>
        <TouchableOpacity 
          style={themed($backButton)}
          onPress={() => navigation.navigate('Landing')}
        >
          <MaterialIcons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={themed($logoContainer)}>
          <MaterialIcons name="music-note" size={48} color={colors.tint} />
        </View>
        <Text text="Welcome Back!" preset="heading" style={themed($welcomeTitle)} />
        <Text text="Sign in to continue your dance journey" preset="subheading" style={themed($welcomeSubtitle)} />
      </View>

      {/* Form Section */}
      <View style={themed($formSection)}>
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
              label="Email"
              placeholder="Enter your email"
              helper={isSubmitted && error ? error : undefined}
              status={isSubmitted && error ? "error" : undefined}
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
              label="Password"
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
          onPress={login}
        />

        <View style={themed($dividerContainer)}>
          <View style={themed($divider)} />
          <Text text="or continue with" style={themed($dividerText)} />
          <View style={themed($divider)} />
        </View>

        <Button
          testID="google-signin-button"
          text={googleLoading ? "Loading..." : "Continue with Google"}
          style={themed($googleButton)}
          textStyle={themed($googleButtonText)}
          preset="default"
          disabled={googleLoading}
          onPress={onGooglePress}
        />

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
      </View>

      {response && (
        <Text text={`Response:\n${response}`} style={themed($responseText)} />
      )}
      {error && !isSubmitted && (
        <Text text={`Error:\n${error}`} style={themed($errorText)} />
      )}
    </Screen>
  )
}

const $screenContentContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flex: 1,
  paddingHorizontal: spacing.lg,
})

// Header Section
const $headerSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'center',
  paddingTop: spacing.xxl,
  paddingBottom: spacing.xl,
  position: 'relative',
})

const $backButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  position: 'absolute',
  top: spacing.xl,
  left: spacing.lg,
  zIndex: 1,
})

const $logoContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  width: 80,
  height: 80,
  borderRadius: 40,
  backgroundColor: 'rgba(244, 63, 94, 0.1)',
  justifyContent: 'center',
  alignItems: 'center',
  marginBottom: spacing.lg,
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
  flex: 1,
  paddingTop: spacing.lg,
})

const $inputContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.xl,
})

const $inputWrapper: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.lg,
  position: 'relative',
})

const $inputIcon: ViewStyle = {
  position: 'absolute',
  left: 12,
  top: 45,
  zIndex: 1,
}

const $textField: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingLeft: 40,
})

const $primaryButton: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  marginBottom: spacing.lg,
  paddingVertical: spacing.md,
  borderRadius: 12,
  backgroundColor: colors.tint,
  shadowColor: colors.tint,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 8,
  elevation: 8,
})

const $dividerContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: "row",
  alignItems: "center",
  marginVertical: spacing.lg,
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
  marginBottom: spacing.lg,
  backgroundColor: colors.background,
  borderWidth: 2,
  borderColor: colors.border,
  paddingVertical: spacing.md,
  borderRadius: 12,
})

const $googleButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontWeight: '600',
})

const $signUpContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  justifyContent: 'center',
  alignItems: 'center',
  marginTop: spacing.md,
})

const $signUpText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 16,
})

const $signUpButton: ThemedStyle<ViewStyle> = ({ colors }) => ({
  backgroundColor: 'transparent',
  paddingHorizontal: 0,
  paddingVertical: 0,
})

const $signUpButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.tint,
  fontSize: 16,
  fontWeight: 'bold',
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
