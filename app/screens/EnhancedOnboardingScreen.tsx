import React, { useEffect, useState, useCallback, useRef } from 'react'
import { View, ViewStyle, Pressable } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import { AppStackScreenProps } from '@/navigators/AppNavigator'
import { Screen } from '@/components/Screen'
import { useEnhancedOnboarding } from '@/context/EnhancedOnboardingContext'
import { EnhancedOnboardingProvider } from '@/context/EnhancedOnboardingContext'
import { OnboardingProgressBar } from '@/components/OnboardingProgressBar'
import { Text } from '@/components/Text'
import { useAppTheme } from '@/theme/context'
import { saveOnboardingData } from '@/infra/api/endpoints/onboarding.api'
import { getTemporarySessionId } from '@/utils/temporarySessionId'
import { getToken } from '@/infra/storage/tokenStorage'
import { getCurrentUser } from '@/infra/api/endpoints/user.api'
import { EnhancedOnboardingData } from '@/types/onboarding.types'
import NotificationManager from '@/services/notifications/NotificationManager'
import * as Notifications from 'expo-notifications'

// Import all enhanced onboarding screens
import { EnhancedWelcomeScreen } from './enhanced-onboarding/EnhancedWelcomeScreen'
import { GoalSelectionScreen } from './enhanced-onboarding/GoalSelectionScreen'
import { SocialProofScreen } from './enhanced-onboarding/SocialProofScreen'
import { ObstacleIdentificationScreen } from './enhanced-onboarding/ObstacleIdentificationScreen'
// import { NameInputScreen } from './enhanced-onboarding/NameInputScreen' // Commented out - may be restored later
import { ComfortLevelScreen } from './enhanced-onboarding/ComfortLevelScreen'
import { MusicGenreScreen } from './enhanced-onboarding/MusicGenreScreen'
import { TimeCommitmentScreen } from './enhanced-onboarding/TimeCommitmentScreen'
// import { DynamicValuePropositionScreen } from './enhanced-onboarding/DynamicValuePropositionScreen' // Commented out - may be restored later
// import { MotivationLayerScreen } from './enhanced-onboarding/MotivationLayerScreen' // Commented out - may be restored later
import { CommitmentScreen } from './enhanced-onboarding/CommitmentScreen'
import { LoadingScreen } from './enhanced-onboarding/LoadingScreen'
import { Day1PlanScreen } from './enhanced-onboarding/Day1PlanScreen'

interface EnhancedOnboardingScreenProps extends AppStackScreenProps<"Onboarding" | "CompleteOnboarding"> {}

// Inner component that uses the context
function EnhancedOnboardingScreenContent() {
  const navigation = useNavigation()
  const route = useRoute()
  const { theme: { colors } } = useAppTheme()
  const {
    currentStep,
    totalSteps,
    getProgress,
    isComplete,
    nextStep,
    previousStep,
    updateData,
    completeOnboarding,
    onboardingData,
    canProceed,
    skipStep,
    minStep
  } = useEnhancedOnboarding()
  
  // Guard to prevent multiple calls to completeOnboarding
  const isCompletingRef = React.useRef(false)

  // Check if this is authenticated flow (CompleteOnboarding route)
  const isAuthenticatedFlow = route.name === 'CompleteOnboarding'
  const routeParams = route.params as { resumeStep?: number; returnTo?: string } | undefined
  const returnTo = routeParams?.returnTo

  // Handle completion - wait for user interaction instead of auto-navigation
  // Removed automatic timer - user must click CTA to proceed

  // Helper function to send onboarding notifications
  const sendOnboardingNotification = async (message: string, stepName: string) => {
    try {
      // Check if permission is already granted (requested at app start)
      // Don't request again - permission was already requested
      const { status } = await Notifications.getPermissionsAsync()

      // Only send notification if permissions are granted
      if (status === 'granted') {
        // For immediate notifications on iOS physical devices, use presentNotificationAsync
        // This ensures the notification shows even when app is in foreground
        try {
          await Notifications.presentNotificationAsync({
            title: message,
            body: '',
            data: { type: 'onboarding', step: stepName },
            sound: 'default',
          })
          console.log(`✅ Onboarding notification sent for step ${currentStep}: ${message}`)
        } catch (presentError) {
          // Fallback to scheduled notification if present fails
          try {
            await Notifications.scheduleNotificationAsync({
              content: {
                title: message,
                body: '',
                data: { type: 'onboarding', step: stepName },
                sound: 'default',
              },
              trigger: null, // null = immediate notification
            })
            console.log(`✅ Onboarding notification scheduled for step ${currentStep}: ${message}`)
          } catch (scheduleError) {
            console.error(`❌ Failed to send notification for step ${currentStep}:`, scheduleError)
          }
        }
      } else {
        console.log(`ℹ️  Skipping notification for step ${currentStep} - permission not granted`)
      }
    } catch (error) {
      // Silently fail - don't block user flow
      console.log(`ℹ️  Could not send notification for step ${currentStep}:`, error)
    }
  }

  // Notification messages for each onboarding step
  // Note: 
  // - Step 0 (Welcome) sends notification in EnhancedWelcomeScreen when "Start My Journey" is clicked
  // - Step 7 (Commitment) sends notification in CommitmentScreen when commitment completes
  // - Step 8 (LoadingScreen) sends notification when screen appears
  // - Step 9 (Day1Plan) sends notification when screen appears
  const onboardingNotifications: Record<number, string> = {
    3: "No Stress , I'll Help you with that.",
    5: "Nice. You've got good taste.",
  }

  const handleNext = async () => {
    // Send notification for current step if message exists
    // Skip steps 0, 7, 8, 9 as they handle notifications themselves
    if (![0, 7, 8, 9].includes(currentStep)) {
      const notificationMessage = onboardingNotifications[currentStep]
      if (notificationMessage) {
        const stepNames = [
          'welcome_completed', // Step 0 - handled in EnhancedWelcomeScreen
          'goals_completed',
          'social_proof_completed',
          'obstacles_completed',
          'comfort_level_completed',
          'music_genre_completed',
          'time_commitment_completed',
          'commitment_completed', // Step 7 - handled in CommitmentScreen
          'loading_completed', // Step 8 - handled in LoadingScreen
          'day1_plan_completed', // Step 9 - handled in Day1PlanScreen
        ]
        await sendOnboardingNotification(notificationMessage, stepNames[currentStep])
      }
    }

    if (currentStep === totalSteps - 1) { // Final screen (Day-1 Plan)
      // Final screen (Day-1 Plan) - only shown in unauthenticated flow
      // Authenticated flow skips this screen
      if (isAuthenticatedFlow && returnTo) {
        // This shouldn't happen in authenticated flow, but handle it just in case
        navigation.goBack()
      } else {
        // Unauthenticated flow: navigate to SignUp
        ;(navigation as any).navigate('SignUp')
      }
    } else if (currentStep === totalSteps - 2) { // Second to last step (LoadingScreen)
      // Second to last step - complete onboarding
      // Note: completeOnboarding() internally sets currentStep to totalSteps - 1 (Day1PlanScreen)
      // So we don't need to call nextStep() here
      
      // Guard to prevent multiple calls
      if (isCompletingRef.current) {
        console.log('⏭️ Already completing onboarding, skipping duplicate call')
        return
      }
      
      isCompletingRef.current = true
      console.log('🔄 Starting onboarding completion from LoadingScreen...')
      
      try {
        if (isAuthenticatedFlow && returnTo) {
          // Authenticated flow: complete onboarding, save data, then close modal and return
          await completeOnboarding()
          console.log('✅ Onboarding completed, navigating back')
          // Close the modal and return to previous screen (MyPlanScreen)
          navigation.goBack()
        } else {
          // Unauthenticated flow: complete onboarding (it will navigate to Day1PlanScreen internally)
          await completeOnboarding()
          console.log('✅ Onboarding completed, should be on Day1PlanScreen now')
        }
      } catch (error) {
        console.error('❌ Error completing onboarding:', error)
        isCompletingRef.current = false // Reset on error so user can retry
      }
    } else {
      nextStep()
    }
  }

  const handlePrevious = () => {
    previousStep()
  }

  const handleSkipToLogin = () => {
    ;(navigation as any).navigate('Login')
  }

  const handleSkip = async () => {
    // Save partial onboarding data to backend (current data + null for remaining fields)
    try {
      const temporarySessionId = getTemporarySessionId()
      console.log('⏭️ Skipping onboarding - saving partial data with session ID:', temporarySessionId)
      await saveOnboardingData(onboardingData, temporarySessionId, true) // true = isPartial
      console.log('✅ Partial onboarding data saved successfully')
    } catch (error: any) {
      console.error('❌ Failed to save partial onboarding data:', error)
      // Don't block user flow if save fails - data will be saved on auth attempt
    }
    
    // Navigate directly to SignUp screen (end of journey)
    ;(navigation as any).navigate('SignUp')
  }

  const renderStep = () => {
    const commonProps = {
      onNext: handleNext,
      onPrevious: handlePrevious,
      onUpdate: updateData,
      currentData: onboardingData,
      canProceed: canProceed(),
      // Only show skip button in unauthenticated flow (initial onboarding)
      // Hide skip button in authenticated flow (completing profile)
      onSkip: isAuthenticatedFlow ? undefined : handleSkip,
      onSkipToLogin: isAuthenticatedFlow ? undefined : handleSkipToLogin,
    }

    switch (currentStep) {
      case 0:
        return <EnhancedWelcomeScreen {...commonProps} />
      case 1:
        return <GoalSelectionScreen {...commonProps} />
      case 2:
        return <SocialProofScreen {...commonProps} />
      case 3:
        return <ObstacleIdentificationScreen {...commonProps} />
      // case 4:
      //   return <NameInputScreen {...commonProps} /> // Commented out - may be restored later
      case 4:
        return <ComfortLevelScreen {...commonProps} />
      case 5:
        return <MusicGenreScreen {...commonProps} />
      case 6:
        return <TimeCommitmentScreen {...commonProps} />
      // case 8:
      //   return <DynamicValuePropositionScreen {...commonProps} /> // Commented out - may be restored later
      // case 9:
      //   return <MotivationLayerScreen {...commonProps} /> // Commented out - may be restored later
      case 7:
        return <CommitmentScreen {...commonProps} />
      case 8:
        return <LoadingScreen {...commonProps} />
      case 9:
        return <Day1PlanScreen {...commonProps} />
      default:
        return <EnhancedWelcomeScreen {...commonProps} />
    }
  }

  // Show progress bar on all screens except welcome screen
  const hideProgressBar = [0].includes(currentStep)

  return (
    <Screen 
      preset="scroll"
      style={[$container, { backgroundColor: colors.background }]}
      safeAreaEdges={["top"]}
      contentContainerStyle={{ flexGrow: 1 }}
    >
      {/* Progress Bar - Hide on specific screens */}
      {!hideProgressBar && (
        <View style={$progressContainer}>
          <OnboardingProgressBar
            progress={getProgress()}
            currentStep={currentStep + 1} // Convert 0-based to 1-based for display
            totalSteps={totalSteps - 1} // Total steps excluding welcome
            onBack={currentStep > (minStep ?? 0) ? handlePrevious : undefined}
          />
        </View>
      )}

      {/* Step Content */}
      <View style={$contentContainer}>
        {renderStep()}
      </View>
    </Screen>
  )
}

const $container: ViewStyle = {
  flex: 1,
}

const $progressContainer: ViewStyle = {
  position: 'relative',
}

const $skipButtonContainer: ViewStyle = {
  position: 'absolute',
  top: -8,
  right: 0,
  left: 0,
  alignItems: 'center',
  zIndex: 10,
}

const $centralSkipButton: ViewStyle = {
  paddingHorizontal: 16,
  paddingVertical: 6,
  borderRadius: 16,
  borderWidth: 1,
  backgroundColor: 'rgba(255, 255, 255, 0.9)',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.1,
  shadowRadius: 4,
  elevation: 3,
}

const $contentContainer: ViewStyle = {
  flex: 1,
}

// Main component that handles authenticated vs unauthenticated flow
export function EnhancedOnboardingScreen(_props: EnhancedOnboardingScreenProps) {
  const route = useRoute()
  const [loading, setLoading] = useState(false)
  const [initialData, setInitialData] = useState<EnhancedOnboardingData | undefined>()
  const [initialStep, setInitialStep] = useState<number | undefined>()

  // Check if this is authenticated flow (CompleteOnboarding route)
  const isAuthenticatedFlow = route.name === 'CompleteOnboarding'
  const routeParams = route.params as { resumeStep?: number; returnTo?: string } | undefined

  // Load user data if in authenticated flow
  useEffect(() => {
    const loadAuthenticatedData = async () => {
      if (!isAuthenticatedFlow) return

      try {
        setLoading(true)
        const token = await getToken()
        if (!token) {
          console.error('No token available for authenticated onboarding flow')
          return
        }

        const response = await getCurrentUser(token)
        const userData = response.data

        // Convert user data to EnhancedOnboardingData format
        const onboardingData: EnhancedOnboardingData = {
          name: userData.name || userData.profile?.displayName || '',
          goals: userData.onboarding?.goals || userData.goals || [],
          obstacles: userData.onboarding?.obstacles || userData.obstacles || [],
          comfortLevel: userData.onboarding?.comfortLevel || userData.comfortLevel || null,
          musicPreferences: userData.onboarding?.musicPreferences || userData.musicPreferences || [],
          timeCommitment: userData.onboarding?.timeCommitment || userData.timeCommitment || null,
          wantsReminders: userData.onboarding?.wantsReminders || false,
          hasCommitted: userData.onboarding?.hasCommitted || false,
          personalizedPlan: userData.onboarding?.personalizedPlan || userData.personalizedPlan || userData.day1Plan,
          dynamicValueProps: userData.onboarding?.dynamicValueProps,
        }

        setInitialData(onboardingData)
        setInitialStep(routeParams?.resumeStep ?? 1) // Default to step 1 if not specified
      } catch (error: any) {
        console.error('Error loading user data for onboarding completion:', error)
      } finally {
        setLoading(false)
      }
    }

    loadAuthenticatedData()
  }, [isAuthenticatedFlow, routeParams?.resumeStep])

  // If authenticated flow and still loading, show loading state
  if (isAuthenticatedFlow && loading) {
    return (
      <Screen preset="fixed" style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text text="Loading..." />
      </Screen>
    )
  }

  // Wrap in provider with authenticated flow props if needed
  if (isAuthenticatedFlow && initialData !== undefined) {
    // In authenticated flow, prevent going back beyond step 1 (first question screen - Goals)
    // Step 0 is welcome screen, which we skip in authenticated flow
    const minStep = 1
    return (
      <EnhancedOnboardingProvider
        initialData={initialData}
        initialStep={initialStep}
        isAuthenticatedFlow={true}
        minStep={minStep}
      >
        <EnhancedOnboardingScreenContent />
      </EnhancedOnboardingProvider>
    )
  }

  // Unauthenticated flow - use existing provider from app.tsx
  return <EnhancedOnboardingScreenContent />
}

