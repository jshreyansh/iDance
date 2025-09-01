/* eslint-disable import/first */
/**
 * Welcome to the main entry point of the app. In this file, we'll
 * be kicking off our app.
 *
 * Most of this file is boilerplate and you shouldn't need to modify
 * it very often. But take some time to look through and understand
 * what is going on here.
 *
 * The app navigation resides in ./app/navigators, so head over there
 * if you're interested in adding screens and navigators.
 */
if (__DEV__) {
  // Load Reactotron in development only.
  // Note that you must be using metro's `inlineRequires` for this to work.
  // If you turn it off in metro.config.js, you'll have to manually import it.
  require("./devtools/ReactotronConfig.ts")
}
import "./utils/gestureHandler"

import { useEffect, useState } from "react"
import { useFonts } from "expo-font"
import * as Linking from "expo-linking"
import { KeyboardProvider } from "react-native-keyboard-controller"
import { initialWindowMetrics, SafeAreaProvider } from "react-native-safe-area-context"

import { AuthProvider, useAuth } from "./context/AuthContext"
import { initI18n } from "./i18n"
import { AppNavigator } from "./navigators/AppNavigator"
import { useNavigationPersistence } from "./navigators/navigationUtilities"
import { ThemeProvider } from "./theme/context"
import { customFontsToLoad } from "./theme/typography"
import { loadDateFnsLocale } from "./utils/formatDate"
import * as storage from "./utils/storage"
import { getCurrentUser } from "./infra/api/endpoints/user.api"
import { configureGlobalAudioSession, disableAudioSession } from "./utils/audioSession"
import { initializeAnalytics } from "./services/analytics"

export const NAVIGATION_PERSISTENCE_KEY = "NAVIGATION_STATE"

// Web linking configuration
const prefix = Linking.createURL("/")
const config = {
  screens: {
    Landing: {
      path: "",
    },
    Login: "login",
    SignUp: "signup",
    Demo: {
      screens: {
        DemoShowroom: {
          path: "showroom/:queryIndex?/:itemIndex?",
        },
        DemoDebug: "debug",
        DemoPodcastList: "podcast",
        DemoCommunity: "community",
      },
    },
  },
}

// Token validation component
const TokenValidator = ({ children }: { children: React.ReactNode }) => {
  const { authToken, isAuthenticated } = useAuth()
  const [isValidated, setIsValidated] = useState(false)

  useEffect(() => {
    const validateToken = async () => {
      if (isAuthenticated && authToken) {
        try {
          // Try to fetch user data to validate token
          await getCurrentUser(authToken)
          console.log('✅ Token validation: Valid')
        } catch (error: any) {
          console.log('❌ Token validation: Invalid or expired')
          // The 401 interceptor will handle the logout automatically
        }
      }
      setIsValidated(true)
    }

    validateToken()
  }, [authToken, isAuthenticated])

  // Show loading until validation is complete
  if (!isValidated) {
    return null
  }

  return <>{children}</>
}

/**
 * This is the root component of our app.
 * @param {AppProps} props - The props for the `App` component.
 * @returns {JSX.Element} The rendered `App` component.
 */
export function App() {
  const {
    initialNavigationState,
    onNavigationStateChange,
    isRestored: isNavigationStateRestored,
  } = useNavigationPersistence(storage, NAVIGATION_PERSISTENCE_KEY)

  const [areFontsLoaded, fontLoadError] = useFonts(customFontsToLoad)
  const [isI18nInitialized, setIsI18nInitialized] = useState(false)

  useEffect(() => {
    initI18n()
      .then(() => setIsI18nInitialized(true))
      .then(() => loadDateFnsLocale())
      .then(() => {
        // Use different audio configuration for simulator vs device
        if (__DEV__) {
          return disableAudioSession()
        } else {
          return configureGlobalAudioSession()
        }
      })
      .then(() => {
        // Initialize Google Analytics
        initializeAnalytics()
      })
  }, [])

  // Before we show the app, we have to wait for our state to be ready.
  // In the meantime, don't render anything. This will be the background
  // color set in native by rootView's background color.
  // In iOS: application:didFinishLaunchingWithOptions:
  // In Android: https://stackoverflow.com/a/45838109/204044
  // You can replace with your own loading component if you wish.
  if (!isNavigationStateRestored || !isI18nInitialized || (!areFontsLoaded && !fontLoadError)) {
    return null
  }

  const linking = {
    prefixes: [prefix],
    config,
  }

  // otherwise, we're ready to render the app
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <KeyboardProvider>
        <AuthProvider>
          <TokenValidator>
            <ThemeProvider>
              <AppNavigator
                linking={linking}
                initialState={initialNavigationState}
                onStateChange={onNavigationStateChange}
              />
            </ThemeProvider>
          </TokenValidator>
        </AuthProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  )
}
