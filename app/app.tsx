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

import { useEffect, useState, useRef, useCallback } from "react"
import { useFonts } from "expo-font"
import * as Linking from "expo-linking"
import { KeyboardProvider } from "react-native-keyboard-controller"
import { initialWindowMetrics, SafeAreaProvider } from "react-native-safe-area-context"
import * as Updates from "expo-updates"

import { AuthProvider, useAuth } from "./context/AuthContext"
import { VapiProvider } from "./context/VapiContext"
import { NotificationProvider } from "./context/NotificationContext"
import { EnhancedOnboardingProvider, useEnhancedOnboarding } from "./context/EnhancedOnboardingContext"
import { initI18n } from "./i18n"
import { AppNavigator } from "./navigators/AppNavigator"
import { setLogoutRedirect, useNavigationPersistence } from "./navigators/navigationUtilities"
import { ThemeProvider } from "./theme/context"
import { customFontsToLoad } from "./theme/typography"
import { loadDateFnsLocale } from "./utils/formatDate"
import * as storage from "./utils/storage"
import { getCurrentUser } from "./infra/api/endpoints/user.api"
import { configureGlobalAudioSession, disableAudioSession } from "./utils/audioSession"
import { initializeAnalytics } from "./services/analytics"
import { getTemporarySessionId } from "./utils/temporarySessionId"
import { Platform, View as RNView, Text as RNText, ViewStyle, TextStyle, ActivityIndicator, Animated } from "react-native"
import { Video, ResizeMode } from "expo-av"
import { initAmplitude } from "./services/amplitude"
// COMMENTED OUT - Notification code disabled temporarily
// import * as Notifications from "expo-notifications"

// Option 1: MP4 Video (works with OTA updates)
const updateLoaderVideo = require("../assets/onboarding/updateloader.mp4")

// Option 2: Lottie (requires native rebuild - uncomment if you rebuild the app)
// import LottieView from "lottie-react-native"
// const updateLoader = require("../assets/onboarding/updateloader.json")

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
  const { authToken, isAuthenticated, logout } = useAuth()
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
            setLogoutRedirect("Login")
            logout()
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
  const [updateStatus, setUpdateStatus] = useState<
    "idle" | "checking" | "downloading" | "restarting" | "error" | "success"
  >(Platform.OS !== "web" ? "checking" : "idle")
  const [updateMessage, setUpdateMessage] = useState("Checking for Updates")
  const [updateProgress, setUpdateProgress] = useState(0)
  const updateTimersRef = useRef<NodeJS.Timeout[]>([])
  const updateProgressTimerRef = useRef<NodeJS.Timeout | null>(null)
  const videoRef = useRef<Video>(null)

  const stopProgressDrift = useCallback(() => {
    if (updateProgressTimerRef.current) {
      clearInterval(updateProgressTimerRef.current)
      updateProgressTimerRef.current = null
    }
  }, [])

  const setProgress = useCallback((value: number | ((current: number) => number)) => {
    setUpdateProgress(prev => {
      const computed = typeof value === "function" ? value(prev) : value
      const next = Math.max(0, Math.min(100, computed))
      return next < prev ? prev : next
    })
  }, [])

  const startProgressDrift = useCallback((target: number) => {
    stopProgressDrift()
    updateProgressTimerRef.current = setInterval(() => {
      setUpdateProgress(prev => {
        if (prev >= target) {
          stopProgressDrift()
          return prev
        }
        return Math.min(prev + 1, target)
      })
    }, 350)
  }, [stopProgressDrift])

  useEffect(() => {
    let isMounted = true

    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const timer = setTimeout(() => resolve(), ms)
        updateTimersRef.current.push(timer)
      })

    // Timeout wrapper for update operations
    const withTimeout = async <T,>(
      promise: Promise<T>,
      timeoutMs: number,
      timeoutMessage: string
    ): Promise<T> => {
      const timeoutPromise = new Promise<T>((_, reject) => {
        const timer = setTimeout(() => {
          reject(new Error(timeoutMessage))
        }, timeoutMs)
        updateTimersRef.current.push(timer)
      })

      return Promise.race([promise, timeoutPromise])
    }

    const run = async () => {
      setUpdateStatus("checking")
      setProgress(5)
      setUpdateMessage("Checking for Updates")

      try {
        // Check for updates with 10 second timeout
        const update = await withTimeout(
          Updates.checkForUpdateAsync(),
          10000,
          "Update check timeout"
        )
        
        if (!isMounted) return

        if (update.isAvailable) {
          setUpdateStatus("downloading")
          setUpdateMessage("Found New Update")
          setProgress(25)
          await wait(1200) // Brief UX delay to show message

          // Try to fetch update with retry logic
          let fetchSuccess = false
          let retries = 2 // Try up to 3 times (initial + 2 retries)
          
          for (let attempt = 0; attempt <= retries; attempt++) {
            if (!isMounted) return
            
            try {
              if (attempt > 0) {
                setUpdateMessage(`Retrying Update (${attempt}/${retries})...`)
                setProgress(prev => Math.min(60, prev + 5))
                await wait(1000)
              }
              
              // Fetch update with 15 second timeout per attempt
              setUpdateMessage("Downloading update...")
              setProgress(35)
              startProgressDrift(85)
              await withTimeout(
                Updates.fetchUpdateAsync(),
                15000,
                "Update download timeout"
              )
              stopProgressDrift()
              
              fetchSuccess = true
              setProgress(90)
              break
            } catch (fetchError) {
              console.warn(`Update fetch attempt ${attempt + 1} failed:`, fetchError)
              stopProgressDrift()
              
              if (attempt === retries) {
                // All retries failed, proceed with existing version
                console.warn("Update download failed after retries, proceeding with existing version")
                if (isMounted) {
                  setUpdateStatus("error")
                  setUpdateMessage("Groove mode: ON")
                  setProgress(100)
                  const timeout = setTimeout(() => {
                    if (!isMounted) return
                    setUpdateStatus("idle")
                  }, 1500)
                  updateTimersRef.current.push(timeout)
                }
                return
              }
            }
          }

          if (!isMounted) return

          if (fetchSuccess) {
            // Update downloaded successfully, reload app
            setUpdateStatus("restarting")
            setUpdateMessage("Updating")
            setProgress(100)
            await Updates.reloadAsync()
          }
        } else {
          // No update available
          setUpdateStatus("success")
          setUpdateMessage("Dance mode ON")
          setProgress(100)
          const timeout = setTimeout(() => {
            if (!isMounted) return
            setUpdateStatus("idle")
          }, 1200)
          updateTimersRef.current.push(timeout)
        }
      } catch (error) {
        console.warn("Startup update check failed:", error)
        if (isMounted) {
          // Update check failed or timed out, proceed with existing version
          setUpdateStatus("error")
          setUpdateMessage("Dance mode ON")
          setProgress(100)
          const timeout = setTimeout(() => {
            if (!isMounted) return
            setUpdateStatus("idle")
          }, 1500)
          updateTimersRef.current.push(timeout)
        }
      }
    }

    // Only run update check on native platforms (not web)
    if (Platform.OS !== "web") {
      run()
    } else {
      // Web platform: skip update check
      setUpdateStatus("idle")
    }

    return () => {
      isMounted = false
      stopProgressDrift()
      updateTimersRef.current.forEach(clearTimeout)
      updateTimersRef.current = []
    }
  }, [])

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

        // COMMENTED OUT - Notification code disabled temporarily
        // Request notification permissions early (once at app start)
        // This ensures permissions are requested before onboarding, avoiding duplicate requests
        // try {
        //   const { status } = await Notifications.getPermissionsAsync()
        //   if (status === "undetermined") {
        //     console.log("📋 Requesting notification permissions at app start...")
        //     await Notifications.requestPermissionsAsync()
        //     console.log("✅ Notification permission requested")
        //   } else {
        //     console.log(`📋 Notification permission status: ${status}`)
        //   }
        // } catch (error) {
        //   console.warn("⚠️  Could not request notification permissions:", error)
        //   // Don't block app startup
        // }

        console.log(`🔍 Update check: __DEV__=${__DEV__}, Platform=${Platform.OS}`)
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
  if (updateStatus !== "idle") {
    return (
      <RNView style={$updateGateContainer}>
        <RNView style={$updateAnimationContainer}>
          {/* Option 1: MP4 Video (works with OTA updates) */}
          <Video
            ref={videoRef}
            source={updateLoaderVideo}
            style={$updateVideo}
            resizeMode={ResizeMode.CONTAIN}
            shouldPlay
            isLooping
            isMuted
          />
          
          {/* Option 2: Lottie (uncomment if you rebuild native app) */}
          {/* <LottieView source={updateLoader} autoPlay loop style={$updateAnimation} /> */}
        </RNView>
        <RNView style={$progressContainer}>
          <RNView style={$progressTrack}>
            <RNView style={[$progressFill, { width: `${updateProgress}%` }]} />
          </RNView>
          <RNText style={$progressLabel}>{Math.round(updateProgress)}%</RNText>
        </RNView>
        <RNText style={$updateMessageText}>{updateMessage}</RNText>
      </RNView>
    )
  }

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

// COMMENTED OUT - Notification code causing crashes (but keeping wrapper to prevent component crashes)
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

const $updateGateContainer: ViewStyle = {
  flex: 1,
  backgroundColor: "#000000",
  alignItems: "center",
  justifyContent: "center",
  paddingHorizontal: 32,
}

const $updateAnimationContainer: ViewStyle = {
  width: 280,
  height: 280,
  alignItems: "center",
  justifyContent: "center",
}

const $updateVideo: ViewStyle = {
  width: 280,
  height: 280,
}

const $updateMessageText: TextStyle = {
  color: "#FFFFFF",
  marginTop: 18,
  fontSize: 16,
  textAlign: "center",
  fontWeight: "600",
}

const $progressContainer: ViewStyle = {
  width: "100%",
  maxWidth: 320,
  marginTop: 24,
  alignItems: "center",
}

const $progressTrack: ViewStyle = {
  width: "100%",
  height: 8,
  borderRadius: 4,
  backgroundColor: "rgba(255,255,255,0.2)",
  overflow: "hidden",
}

const $progressFill: ViewStyle = {
  height: "100%",
  borderRadius: 4,
  backgroundColor: "#FFFFFF",
}

const $progressLabel: TextStyle = {
  color: "rgba(255,255,255,0.8)",
  fontSize: 12,
  fontWeight: "600",
  marginTop: 8,
}
