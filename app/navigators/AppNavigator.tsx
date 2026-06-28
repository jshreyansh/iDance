/**
 * The app navigator (formerly "AppNavigator" and "MainNavigator") is used for the primary
 * navigation flows of your app.
 * Generally speaking, it will contain an auth flow (registration, login, forgot password)
 * and a "main" flow which the user will use once logged in.
 */
import { ComponentProps, useRef, useEffect } from "react"
import { Platform } from "react-native"
import { NavigationContainer, NavigatorScreenParams } from "@react-navigation/native"
import { createNativeStackNavigator, NativeStackScreenProps } from "@react-navigation/native-stack"

import Config from "@/config"
import { useAuth } from "@/context/AuthContext"
import { ErrorBoundary } from "@/screens/ErrorScreen/ErrorBoundary"
import { LandingScreen } from "@/screens/LandingScreen"
import { EnhancedOnboardingScreen } from "@/screens/EnhancedOnboardingScreen"
import { LoginScreen } from "@/screens/LoginScreen"
import { useAppTheme } from "@/theme/context"
import { SignUpScreen } from "@/screens/SignUpScreen"
import { SettingsScreen } from "@/screens/SettingsScreen"
import { ProfileScreen } from "@/screens/ProfileScreen"
import { VideoUploadScreen } from "@/screens/VideoUploadScreen"
import { ChallengeRecordScreen } from "@/screens/ChallengeRecordScreen"
import { ChallengeRecordingScreen } from "@/screens/ChallengeRecordingScreen"
import { AddChallengeDetailsScreen } from "@/screens/AddChallengeDetailsScreen"
import { LearningPlaygroundScreen } from "@/screens/LearningPlaygroundScreen"
import { AppLearningPlaygroundScreen } from "@/screens/AppLearningPlaygroundScreen"
import { DanceStyleDetailScreen } from "@/screens/DanceStyleDetailScreen"
import { VideoReelScreen } from "@/screens/VideoReelScreen"
import { DanceRecordScreen } from "@/screens/DanceRecordScreen"
import { AdminPostScreen } from "@/screens/AdminPostScreen"
import { EditPostScreen } from "@/screens/EditPostScreen"
import { PublicUserProfileScreen } from "@/screens/PublicUserProfileScreen"
import { UserSearchScreen } from "@/screens/UserSearchScreen"
import { NotificationListScreen } from "@/screens/NotificationListScreen"
import { DemoPodcastListScreen } from "@/screens/DemoPodcastListScreen"
import { PersonalizeJourneyScreen } from "@/screens/PersonalizeJourneyScreen"
import { DanceLibraryProScreen } from "@/screens/DanceLibraryProScreen"
import { LibraryDetailsScreen } from "@/screens/LibraryDetailsScreen"
import { AutoCutScreen } from "@/screens/AutoCutScreen"
import { RhythmSenseScreen } from "@/screens/RhythmSenseScreen"
import { AvatarDebugScreen } from "@/screens/AvatarDebugScreen"

import { DemoNavigator, DemoTabParamList } from "./DemoNavigator"
import { navigationRef, useBackButtonHandler, resetRoot, consumeLogoutRedirect } from "./navigationUtilities"
import { GlobalBottomDrawer, GlobalBottomDrawerRef } from '@/components/GlobalBottomDrawer'
import { GlobalBottomDrawerProvider, useGlobalBottomDrawer } from '@/context/GlobalBottomDrawerContext'
import { EnhancedOnboardingProvider } from '@/context/EnhancedOnboardingContext'
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet'
import { GestureHandlerRootView } from 'react-native-gesture-handler'

/**
 * This type allows TypeScript to know what routes are defined in this navigator
 * as well as what properties (if any) they might take when navigating to them.
 *
 * For more information, see this documentation:
 *   https://reactnavigation.org/docs/params/
 *   https://reactnavigation.org/docs/typescript#type-checking-the-navigator
 *   https://reactnavigation.org/docs/typescript/#organizing-types
 */
export type AppStackParamList = {
  Landing: undefined
  Onboarding: undefined // <-- Added Onboarding flow
  Login: undefined
  SignUp: undefined // <-- Added SignUp screen
  Demo: NavigatorScreenParams<DemoTabParamList>
  Settings: undefined // <-- Added Settings screen
  Profile: undefined // <-- Added Profile screen
  VideoUpload: { sessionId: string; sessionData: any; processedVideoData?: any } // <-- Added VideoUpload screen with sessionId and sessionData
  ChallengeRecord: { challenge: any } // <-- Added ChallengeRecord screen with challenge data
  ChallengeRecording: { challenge: any } // <-- Added ChallengeRecording screen with live camera recording
  AddChallengeDetails: { challengeData?: any; analysisResult?: any } // <-- Added AddChallengeDetails screen
  LearningPlayground: { breakdownData?: any } // <-- Added LearningPlayground screen with breakdown data
  AppLearningPlayground: { breakdownData?: any; videoUrl?: string } // <-- Native mobile learning playground
  DanceLibrary: undefined // <-- Added DanceLibrary screen
  DanceStyleDetail: { danceStyle: any } // <-- Added DanceStyleDetail screen
  VideoReel: { 
    initialPostId?: string
    userContent?: any[]
    currentIndex?: number
    userId?: string
    userName?: string
  } // <-- Reels viewer (native only)
  DanceRecord: { videoItem: { id: string; videoUrl: string; user?: { name?: string; avatar?: string }; caption?: string }; initialTimestamp?: number } // <-- Dance recording screen
  AdminPost: undefined // <-- Added AdminPost screen for admin post creation
  EditPost: { sessionData: any } // <-- Added EditPost screen for editing existing posts
  PublicUserProfile: { userId: string } // <-- Public user profile screen
  UserSearch: undefined // <-- User search screen
  NotificationList: undefined // <-- Notification list screen
  LearnFromLink: undefined // <-- Learn from Instagram/YouTube link screen (full screen, no bottom nav)
  CompleteOnboarding: { resumeStep?: number; returnTo?: string } // <-- Complete onboarding flow for authenticated users
  PersonalizeJourney: undefined // <-- Personalize Journey screen (from Pro tab)
  DanceLibraryPro: undefined // <-- Dance Library Pro screen (from Pro tab)
  LibraryDetails: { categoryId: string; categoryName: string } // <-- Library Details screen showing sessions for a category
  AutoCut: undefined
  RhythmSense: undefined
  Avatar3DDebug: undefined
  // 🔥 Your screens go here
  // IGNITE_GENERATOR_ANCHOR_APP_STACK_PARAM_LIST
}

/**
 * This is a list of all the route names that will exit the app if the back button
 * is pressed while in that screen. Only affects Android.
 */
const exitRoutes = Config.exitRoutes

export type AppStackScreenProps<T extends keyof AppStackParamList> = NativeStackScreenProps<
  AppStackParamList,
  T
>

// Documentation: https://reactnavigation.org/docs/stack-navigator/
const Stack = createNativeStackNavigator<AppStackParamList>()

const AppStack = () => {
  const { isAuthenticated } = useAuth()
  const prevAuthStateRef = useRef<boolean | null>(null)

  const {
    theme: { colors },
  } = useAppTheme()

  // Platform-specific routing logic
  const getInitialRoute = () => {
    if (isAuthenticated) {
      return "Demo"
    }
    
    // For mobile app builds, show onboarding first, then login
    // For web browser, show landing screen
    if (Platform.OS !== 'web') {
      return "Onboarding"
    }
    
    // Web browser: show landing screen
    return "Landing"
  }

  // Reset navigation when authentication state changes
  useEffect(() => {
    // Skip on initial mount (prevAuthStateRef is null)
    if (prevAuthStateRef.current === null) {
      prevAuthStateRef.current = isAuthenticated
      return
    }

    // If user just became authenticated (transitioned from false to true)
    if (!prevAuthStateRef.current && isAuthenticated) {
      // Wait for navigation to be ready, then reset to Demo screen
      const checkAndReset = () => {
        if (navigationRef.isReady()) {
          console.log('🔄 User authenticated - resetting navigation to Demo')
          resetRoot({
            index: 0,
            routes: [{ name: 'Demo' }],
          })
        } else {
          // If not ready, try again after a short delay
          setTimeout(checkAndReset, 100)
        }
      }
      checkAndReset()
    }

    // If user just logged out (transitioned from true to false)
    if (prevAuthStateRef.current && !isAuthenticated) {
      // Wait for navigation to be ready, then reset to starting screen
      const logoutRedirect = consumeLogoutRedirect()
      const startingRoute: keyof AppStackParamList =
        logoutRedirect ?? (Platform.OS !== "web" ? "Onboarding" : "Landing")
      const checkAndReset = () => {
        if (navigationRef.isReady()) {
          console.log('🔄 User logged out - resetting navigation to starting screen')
          resetRoot({
            index: 0,
            routes: [{ name: startingRoute }],
          })
        } else {
          // If not ready, try again after a short delay
          setTimeout(checkAndReset, 100)
        }
      }
      checkAndReset()
    }

    // Update previous auth state
    prevAuthStateRef.current = isAuthenticated
  }, [isAuthenticated])

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: {
          backgroundColor: colors.background,
        },
      }}
      initialRouteName={getInitialRoute()}
    >
      {isAuthenticated ? (
        <>
          <Stack.Screen name="Demo" component={DemoNavigator} />
          
          <Stack.Screen name="Settings" component={SettingsScreen} />
          
          <Stack.Screen 
            name="Profile" 
            component={ProfileScreen}
            options={{ presentation: 'modal' }}
          />
          
          <Stack.Screen 
            name="VideoUpload" 
            component={VideoUploadScreen}
          />
          
          <Stack.Screen 
            name="ChallengeRecord" 
            component={ChallengeRecordScreen}
          />
          
          <Stack.Screen 
            name="ChallengeRecording" 
            component={ChallengeRecordingScreen}
          />
          
          <Stack.Screen 
            name="AddChallengeDetails" 
            component={AddChallengeDetailsScreen}
          />
          
          <Stack.Screen 
            name="DanceStyleDetail" 
            component={DanceStyleDetailScreen}
          />
          
          {/* Native-only reels screen */}
          {Platform.OS !== 'web' && (
            <Stack.Screen 
              name="VideoReel" 
              component={VideoReelScreen}
            />
          )}
          
          {/* Native-only dance recording screen */}
          {Platform.OS !== 'web' && (
            <Stack.Screen 
              name="DanceRecord" 
              component={DanceRecordScreen}
              options={{ 
                presentation: 'fullScreenModal',
                headerShown: false,
                gestureEnabled: false
              }}
            />
          )}
          
          {/* Admin Post Screen */}
          <Stack.Screen 
            name="AdminPost" 
            component={AdminPostScreen}
            options={{ 
              presentation: 'modal',
              headerShown: false
            }}
          />
          
          {/* Edit Post Screen */}
          <Stack.Screen 
            name="EditPost" 
            component={EditPostScreen}
            options={{ 
              presentation: 'modal',
              headerShown: false
            }}
          />
          
          {/* Public User Profile Screen */}
          <Stack.Screen 
            name="PublicUserProfile" 
            component={PublicUserProfileScreen}
            options={{ 
              presentation: 'card',
              headerShown: false
            }}
          />

          {/* User Search Screen */}
          <Stack.Screen 
            name="UserSearch" 
            component={UserSearchScreen}
            options={{ 
              presentation: 'card',
              headerShown: false
            }}
          />

          {/* Notification List Screen */}
          <Stack.Screen 
            name="NotificationList" 
            component={NotificationListScreen}
            options={{ 
              presentation: 'card',
              headerShown: false
            }}
          />

          {/* Learn From Link Screen - Full screen without bottom nav */}
          <Stack.Screen
            name="LearnFromLink"
            component={DemoPodcastListScreen}
            options={{
              presentation: 'card',
              headerShown: false
            }}
          />
          
          {/* Complete Onboarding Screen - For authenticated users to complete their profile */}
          <Stack.Screen
            name="CompleteOnboarding"
            component={EnhancedOnboardingScreen}
            options={{
              presentation: 'modal',
              headerShown: false
            }}
          />
          
          {/* Personalize Journey Screen - From Pro tab */}
          <Stack.Screen
            name="PersonalizeJourney"
            component={PersonalizeJourneyScreen}
            options={{
              presentation: 'card',
              headerShown: false
            }}
          />
          
          {/* Dance Library Pro Screen - From Pro tab */}
          <Stack.Screen
            name="DanceLibraryPro"
            component={DanceLibraryProScreen}
            options={{
              presentation: 'card',
              headerShown: false
            }}
          />
          
          {/* Library Details Screen - Shows sessions for a category */}
          <Stack.Screen
            name="LibraryDetails"
            component={LibraryDetailsScreen}
            options={{
              presentation: 'card',
              headerShown: false
            }}
          />

          {/* AutoCut Beat Sync Screen */}
          <Stack.Screen
            name="AutoCut"
            component={AutoCutScreen}
            options={{
              presentation: 'card',
              headerShown: false
            }}
          />

          <Stack.Screen
            name="RhythmSense"
            component={RhythmSenseScreen}
            options={{
              presentation: 'fullScreenModal',
              headerShown: false,
            }}
          />

          {Platform.OS !== 'web' && (
            <Stack.Screen
              name="Avatar3DDebug"
              component={AvatarDebugScreen}
              options={{ headerShown: false }}
            />
          )}
        </>
      ) : (
        <>
          {/* Landing screen only available on web */}
          {Platform.OS === 'web' && (
            <Stack.Screen name="Landing" component={LandingScreen} />
          )}
          
          {/* Enhanced Onboarding flow - shown before login for mobile */}
          <Stack.Screen name="Onboarding" component={EnhancedOnboardingScreen} />
          
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="SignUp" component={SignUpScreen} />
        </>
      )}

      {/* Platform-specific Learning Playground screens - Available for both authenticated and anonymous users */}
      <Stack.Screen 
        name="LearningPlayground" 
        component={LearningPlaygroundScreen}
      />
      <Stack.Screen 
        name="AppLearningPlayground" 
        component={AppLearningPlaygroundScreen}
      />

      {/** 🔥 Your screens go here */}
      {/* IGNITE_GENERATOR_ANCHOR_APP_STACK_SCREENS */}
    </Stack.Navigator>
  )
}

export interface NavigationProps
  extends Partial<ComponentProps<typeof NavigationContainer<AppStackParamList>>> {}

const AppNavigatorContent = (props: NavigationProps) => {
  const { navigationTheme } = useAppTheme()
  const { drawerRef } = useGlobalBottomDrawer()

  useBackButtonHandler((routeName) => exitRoutes.includes(routeName))

  return (
    <NavigationContainer ref={navigationRef} theme={navigationTheme} {...props}>
      <ErrorBoundary catchErrors={Config.catchErrors}>
        <AppStack />
        {/* Global Bottom Drawer - appears above everything */}
        <GlobalBottomDrawer
          ref={drawerRef}
          onFollowPress={(user) => {
            // Handle follow functionality here
            console.log('Following user:', user.displayName)
          }}
        />
      </ErrorBoundary>
    </NavigationContainer>
  )
}

export const AppNavigator = (props: NavigationProps) => {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BottomSheetModalProvider>
        <EnhancedOnboardingProvider>
          <GlobalBottomDrawerProvider>
            <AppNavigatorContent {...props} />
          </GlobalBottomDrawerProvider>
        </EnhancedOnboardingProvider>
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  )
}
