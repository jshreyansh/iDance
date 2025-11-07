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

import { useEffect, useState, useRef } from "react"
import { useFonts } from "expo-font"
import * as Linking from "expo-linking"
import { KeyboardProvider } from "react-native-keyboard-controller"
import { initialWindowMetrics, SafeAreaProvider } from "react-native-safe-area-context"

import { AuthProvider, useAuth } from "./context/AuthContext"
import { VapiProvider } from "./context/VapiContext"
import { NotificationProvider } from "./context/NotificationContext"
import { EnhancedOnboardingProvider, useEnhancedOnboarding } from "./context/EnhancedOnboardingContext"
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
import { getTemporarySessionId } from "./utils/temporarySessionId"
import { updateService } from "./services/updates/UpdateService"
import { Platform } from "react-native"
import { initAmplitude } from "./services/amplitude"
import * as Notifications from "expo-notifications"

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
    let isMounted = true
    
    const validateToken = async () => {
      if (isAuthenticated && authToken) {
        // Skip token validation for guest users
        if (authToken === 'guest_token') {
          if (isMounted) {
            console.log('✅ Guest user - skipping token validation')
            setIsValidated(true)
          }
          return
        }
        
        try {
          // Try to fetch user data to validate token with timeout
          const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Token validation timeout')), 5000)
          )
          
          await Promise.race([
            getCurrentUser(authToken),
            timeoutPromise
          ])
          
          if (isMounted) {
            console.log('✅ Token validation: Valid')
          }
        } catch (error: any) {
          if (isMounted) {
            console.log('❌ Token validation: Invalid or expired', error.message)
            // The 401 interceptor will handle the logout automatically
          }
        }
      }
      
      if (isMounted) {
        setIsValidated(true)
      }
    }

    validateToken()
    
    return () => {
      isMounted = false
    }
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
    let isMounted = true
    
    const initializeApp = async () => {
      try {
        // Initialize temporary session ID for onboarding (generates UUID if not exists)
        const sessionId = getTemporarySessionId()
        console.log('🆔 Temporary Session ID initialized:', sessionId)
        
        await initI18n()
        if (isMounted) setIsI18nInitialized(true)
        
        await loadDateFnsLocale()
        
        // Use different audio configuration for simulator vs device
        if (__DEV__) {
          await disableAudioSession()
        } else {
          await configureGlobalAudioSession()
        }

        // Initialize Google Analytics
        await initializeAnalytics()

        // Initialize Amplitude
        await initAmplitude()

        // Request notification permissions early (once at app start)
        // This ensures permissions are requested before onboarding, avoiding duplicate requests
        try {
          const { status } = await Notifications.getPermissionsAsync()
          if (status === 'undetermined') {
            console.log('📋 Requesting notification permissions at app start...')
            await Notifications.requestPermissionsAsync()
            console.log('✅ Notification permission requested')
          } else {
            console.log(`📋 Notification permission status: ${status}`)
          }
        } catch (error) {
          console.warn('⚠️  Could not request notification permissions:', error)
          // Don't block app startup
        }

        // Check for updates (production only, non-blocking)
        // This runs silently in the background and doesn't block app startup
        console.log(`🔍 Update check: __DEV__=${__DEV__}, Platform=${Platform.OS}`)
        if (!__DEV__ && Platform.OS !== "web") {
          console.log("🔄 Starting update check...")
          updateService
            .checkForUpdates()
            .then((result) => {
              console.log("📡 Update check result:", result)
              if (result.isAvailable) {
                console.log("📱 Update available, downloading...")
                // Automatically download update in background
                return updateService.fetchUpdate()
              } else {
                console.log("ℹ️ No update available")
                return null
              }
            })
            .then((downloadResult) => {
              if (downloadResult?.isNew) {
                console.log("✅ Update downloaded, will apply on next app restart")
              } else if (downloadResult) {
                console.log("ℹ️ Update already downloaded or not new")
              }
            })
            .catch((error) => {
              console.error("❌ Update check failed:", error)
            })
        } else {
          console.log("⏭️ Skipping update check (dev mode or web platform)")
        }
      } catch (error) {
        console.error('App initialization error:', error)
        // Still set i18n as initialized to prevent infinite loading
        if (isMounted) setIsI18nInitialized(true)
      }
    }
    
    initializeApp()
    
    return () => {
      isMounted = false
    }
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
          <EnhancedOnboardingProvider>
            <OnboardingResetOnLogout>
              <NotificationProviderWrapper>
                <VapiProvider>
                  <TokenValidator>
                    <ThemeProvider initialContext="dark">
                      <AppNavigator
                        linking={linking}
                        initialState={initialNavigationState}
                        onStateChange={onNavigationStateChange}
                      />
                    </ThemeProvider>
                  </TokenValidator>
                </VapiProvider>
              </NotificationProviderWrapper>
            </OnboardingResetOnLogout>
          </EnhancedOnboardingProvider>
        </AuthProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  )
}

// Wrapper to pass auth context to NotificationProvider
const NotificationProviderWrapper = ({ children }: { children: React.ReactNode }) => {
  const { authToken, isAuthenticated } = useAuth()
  
  return (
    <NotificationProvider authToken={authToken} isAuthenticated={isAuthenticated}>
      {children}
    </NotificationProvider>
  )
}

// Component to reset onboarding when user logs out
const OnboardingResetOnLogout = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated } = useAuth()
  const { resetOnboarding } = useEnhancedOnboarding()
  const prevAuthStateRef = useRef<boolean | null>(null)

  useEffect(() => {
    // Skip on initial mount
    if (prevAuthStateRef.current === null) {
      prevAuthStateRef.current = isAuthenticated
      return
    }

    // If user just logged out (transitioned from true to false)
    if (prevAuthStateRef.current && !isAuthenticated) {
      console.log('🔄 User logged out - resetting onboarding state')
      resetOnboarding()
    }

    // Update previous auth state
    prevAuthStateRef.current = isAuthenticated
  }, [isAuthenticated, resetOnboarding])

  return <>{children}</>
}
