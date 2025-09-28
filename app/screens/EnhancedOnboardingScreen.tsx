import React, { useEffect } from 'react'
import { View, ViewStyle, Pressable } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { AppStackScreenProps } from '@/navigators/AppNavigator'
import { Screen } from '@/components/Screen'
import { useEnhancedOnboarding } from '@/context/EnhancedOnboardingContext'
import { OnboardingProgressBar } from '@/components/OnboardingProgressBar'
import { Text } from '@/components/Text'
import { useAppTheme } from '@/theme/context'

// Import all enhanced onboarding screens
import { EnhancedWelcomeScreen } from './enhanced-onboarding/EnhancedWelcomeScreen'
import { GoalSelectionScreen } from './enhanced-onboarding/GoalSelectionScreen'
import { ObstacleIdentificationScreen } from './enhanced-onboarding/ObstacleIdentificationScreen'
import { NameInputScreen } from './enhanced-onboarding/NameInputScreen'
import { ComfortLevelScreen } from './enhanced-onboarding/ComfortLevelScreen'
import { MusicGenreScreen } from './enhanced-onboarding/MusicGenreScreen'
import { TimeCommitmentScreen } from './enhanced-onboarding/TimeCommitmentScreen'
import { DynamicValuePropositionScreen } from './enhanced-onboarding/DynamicValuePropositionScreen'
import { MotivationLayerScreen } from './enhanced-onboarding/MotivationLayerScreen'
import { CommitmentScreen } from './enhanced-onboarding/CommitmentScreen'
import { LoadingScreen } from './enhanced-onboarding/LoadingScreen'
import { Day1PlanScreen } from './enhanced-onboarding/Day1PlanScreen'

interface EnhancedOnboardingScreenProps extends AppStackScreenProps<"Onboarding"> {}

export function EnhancedOnboardingScreen(_props: EnhancedOnboardingScreenProps) {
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
  } = useEnhancedOnboarding()

  // Handle completion - wait for user interaction instead of auto-navigation
  // Removed automatic timer - user must click CTA to proceed

  const handleNext = () => {
    if (currentStep === totalSteps - 1) { // Final screen (Day-1 Plan at step 8)
      // Final screen (Day-1 Plan) - navigate to Login when user clicks CTA
      navigation.navigate('Login')
    } else if (currentStep === totalSteps - 2) { // Second to last step (LoadingScreen at step 7)
      // Second to last step - complete onboarding and go to final screen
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
        return <EnhancedWelcomeScreen {...commonProps} />
      case 1:
        return <GoalSelectionScreen {...commonProps} />
      case 2:
        return <ObstacleIdentificationScreen {...commonProps} />
      case 3:
        return <NameInputScreen {...commonProps} />
      case 4:
        return <ComfortLevelScreen {...commonProps} />
      case 5:
        return <MusicGenreScreen {...commonProps} />
      case 6:
        return <TimeCommitmentScreen {...commonProps} />
      case 7:
        return <DynamicValuePropositionScreen {...commonProps} />
      case 8:
        return <MotivationLayerScreen {...commonProps} />
      case 9:
        return <CommitmentScreen {...commonProps} />
      case 10:
        return <LoadingScreen {...commonProps} />
      case 11:
        return <Day1PlanScreen {...commonProps} />
      default:
        return <EnhancedWelcomeScreen {...commonProps} />
    }
  }

  // Show progress bar on all screens except welcome screen
  const hideProgressBar = [0].includes(currentStep)

  return (
    <Screen 
      preset="fixed"
      style={[$container, { backgroundColor: colors.background }]}
      safeAreaEdges={["top"]}
    >
      {/* Progress Bar with Skip Button - Hide on specific screens */}
      {!hideProgressBar && (
        <View style={$progressContainer}>
          <OnboardingProgressBar
            progress={getProgress()}
            currentStep={currentStep + 1} // Convert 0-based to 1-based for display
            totalSteps={totalSteps - 1} // Total steps excluding welcome (11 steps: 1-11)
          />
          <View style={$skipButtonContainer}>
            <Pressable
              onPress={handleSkipToLogin}
              style={({ pressed }) => [
                $centralSkipButton,
                {
                  backgroundColor: pressed ? `${colors.textDim}15` : 'transparent',
                  borderColor: colors.textDim,
                }
              ]}
            >
              <Text 
                size="xs" 
                weight="medium"
                style={[{ color: colors.textDim }]}
              >
                Skip Setup
              </Text>
            </Pressable>
          </View>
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

