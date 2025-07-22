import { FC, useRef, useState, useMemo, ComponentType } from "react"
import { TextInput, TextStyle, ViewStyle, Alert, View } from "react-native"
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

  return (
    <Screen
      preset="auto"
      contentContainerStyle={themed($screenContentContainer)}
      safeAreaEdges={["top", "bottom"]}
    >
      <Text text="Login" preset="heading" style={themed($logIn)} />
      <Text text="Enter your credentials to log in" preset="subheading" style={themed($enterDetails)} />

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

      <Button
        testID="login-button"
        text="Login"
        style={themed($tapButton)}
        preset="reversed"
        onPress={login}
      />

      <View style={themed($dividerContainer)}>
        <View style={themed($divider)} />
        <Text text="OR" style={themed($dividerText)} />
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

      <Button
        testID="go-to-signup-button"
        text="Don't have an account? Sign Up"
        style={themed($signUpCtaButton)}
        preset="default"
        onPress={() => navigation.navigate('SignUp')}
      />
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
  paddingVertical: spacing.xxl,
  paddingHorizontal: spacing.lg,
})

const $logIn: ThemedStyle<TextStyle> = ({ spacing }) => ({
  marginBottom: spacing.sm,
})

const $enterDetails: ThemedStyle<TextStyle> = ({ spacing }) => ({
  marginBottom: spacing.lg,
})

const $textField: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.lg,
})

const $tapButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginTop: spacing.xs,
})

const $signUpCtaButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginTop: spacing.md,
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
  fontSize: 12,
})

const $googleButton: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  marginBottom: spacing.md,
  backgroundColor: colors.palette.neutral100,
  borderWidth: 1,
  borderColor: colors.border,
})

const $googleButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
})
