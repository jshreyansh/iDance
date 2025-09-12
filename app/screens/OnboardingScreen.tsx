import React, { useEffect } from 'react'
import { View, ViewStyle, Dimensions, Platform } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { AppStackScreenProps } from '@/navigators/AppNavigator'
import { Screen } from '@/components/Screen'
import { useOnboarding } from '@/context/OnboardingContext'
import { OnboardingProgressBar } from '@/components/OnboardingProgressBar'
import { useAppTheme } from '@/theme/context'

// Import individual step screens
import { OnboardingIntroScreen } from './onboarding/OnboardingIntroScreen'
import { OnboardingMusicConnectionScreen } from './onboarding/OnboardingMusicConnectionScreen'
import { OnboardingStyleScreen } from './onboarding/OnboardingStyleScreen'
import { OnboardingFlexibilityScreen } from './onboarding/OnboardingFlexibilityScreen'
import { OnboardingConfidenceScreen } from './onboarding/OnboardingConfidenceScreen'
import { OnboardingMusicTasteScreen } from './onboarding/OnboardingMusicTasteScreen'
// import { OnboardingMovementScreen } from './onboarding/OnboardingMovementScreen' // Removed recording step
import { OnboardingGoalsScreen } from './onboarding/OnboardingGoalsScreen'
import { OnboardingCompleteScreen } from './onboarding/OnboardingCompleteScreen'

interface OnboardingScreenProps extends AppStackScreenProps<"Onboarding"> {}

export function OnboardingScreen(_props: OnboardingScreenProps) {
  const navigation = useNavigation()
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
    canProceed
  } = useOnboarding()

  // Handle completion - navigate to login
  useEffect(() => {
    if (isComplete && currentStep === totalSteps - 1) {
      // Optional: Add a delay to show the completion screen
      const timer = setTimeout(() => {
        navigation.navigate('Login')
      }, 3000)
      return () => clearTimeout(timer)
    }
  }, [isComplete, currentStep, totalSteps, navigation])

  const handleNext = () => {
    if (currentStep === totalSteps - 2) {
      // Last step before completion (now step 6 - Goals)
      completeOnboarding()
    } else {
      nextStep()
    }
  }

  const handlePrevious = () => {
    previousStep()
  }

  const handleSkipToLogin = () => {
    navigation.navigate('Login')
  }

  const renderStep = () => {
    const commonProps = {
      onNext: handleNext,
      onPrevious: handlePrevious,
      onUpdate: updateData,
      currentData: onboardingData,
      canProceed: canProceed(),
      onSkip: handleSkipToLogin,
    }

    switch (currentStep) {
      case 0:
        return <OnboardingIntroScreen {...commonProps} />
      case 1:
        return <OnboardingMusicConnectionScreen {...commonProps} />
      case 2:
        return <OnboardingStyleScreen {...commonProps} />
      case 3:
        return <OnboardingFlexibilityScreen {...commonProps} />
      case 4:
        return <OnboardingConfidenceScreen {...commonProps} />
      case 5:
        return <OnboardingMusicTasteScreen {...commonProps} />
      case 6:
        return <OnboardingGoalsScreen {...commonProps} />
      case 7:
        return <OnboardingCompleteScreen {...commonProps} />
      default:
        return <OnboardingIntroScreen {...commonProps} />
    }
  }

  return (
    <Screen 
      preset="fixed"
      style={[$container, { backgroundColor: colors.background }]}
      safeAreaEdges={["top"]}
    >
      {/* Progress Bar - Hide on intro and completion screens */}
      {currentStep > 0 && currentStep < totalSteps - 1 && (
        <OnboardingProgressBar
          progress={getProgress()}
          currentStep={currentStep}
          totalSteps={totalSteps - 2} // Exclude intro and completion from count (now 6 steps)
        />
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

const $contentContainer: ViewStyle = {
  flex: 1,
}
