import React from 'react'
import { View, ViewStyle } from 'react-native'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { OnboardingOptionCard } from '@/components/OnboardingOptionCard'
import { OnboardingData, ConfidenceType } from '@/types/onboarding.types'

interface OnboardingConfidenceScreenProps {
  onNext: () => void
  onPrevious: () => void
  onUpdate: (key: keyof OnboardingData, value: any) => void
  currentData: OnboardingData
  canProceed: boolean
  onSkip: () => void
}

const confidenceOptions = [
  {
    id: 'shy',
    label: 'Shy',
    emoji: '😳',
    description: 'I prefer to practice alone first'
  },
  {
    id: 'fun',
    label: 'Fun',
    emoji: '🥳',
    description: 'I enjoy dancing and having fun'
  },
  {
    id: 'wild',
    label: 'Wild',
    emoji: '🔥',
    description: 'I go all out and love the energy'
  }
]

export function OnboardingConfidenceScreen({
  onNext,
  onUpdate,
  currentData,
  canProceed
}: OnboardingConfidenceScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()

  const handleSelection = (optionId: string) => {
    onUpdate('confidenceLevel', optionId as ConfidenceType)
  }

  const getPersonalizedMessage = (confidence: ConfidenceType | null) => {
    switch (confidence) {
      case 'shy':
        return "Perfect! We'll start with private practice sessions and build your confidence gradually."
      case 'fun':
        return "Great! We'll focus on enjoyable routines that keep the energy light and fun."
      case 'wild':
        return "Awesome! We'll bring you high-energy routines that match your fierce spirit."
      default:
        return "Your vibe sets your flow. Choose what feels right for you."
    }
  }

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Question */}
      <View style={$questionContainer}>
        <Text 
          size="lg" 
          weight="bold" 
          style={[$question, { color: colors.text }]}
        >
          On the dance floor, are you...?
        </Text>
        <Text 
          size="sm" 
          style={[$nudge, { color: colors.textDim }]}
        >
          Your vibe sets your flow
        </Text>
      </View>

      {/* Options */}
      <View style={$optionsContainer}>
        {confidenceOptions.map((option, index) => (
          <View key={option.id} style={[$optionWrapper, { marginBottom: index === confidenceOptions.length - 1 ? 0 : 20 }]}>
            <OnboardingOptionCard
              option={option}
              isSelected={currentData.confidenceLevel === option.id}
              onPress={handleSelection}
              size="large"
            />
          </View>
        ))}
      </View>

      {/* Personalized message */}
      {currentData.confidenceLevel && (
        <View style={$messageContainer}>
          <Text 
            size="md" 
            style={[$personalizedMessage, { color: colors.tint }]}
          >
            {getPersonalizedMessage(currentData.confidenceLevel)}
          </Text>
        </View>
      )}

      {/* Navigation */}
      <View style={$navigationContainer}>
        <Button
          text="Continue"
          preset="filled"
          onPress={onNext}
          disabled={!canProceed}
          style={[
            $continueButton, 
            { 
              backgroundColor: canProceed ? colors.tint : colors.palette.neutral300,
              opacity: canProceed ? 1 : 0.6 
            }
          ]}
          textStyle={{ 
            color: canProceed ? colors.palette.neutral100 : colors.textDim 
          }}
        />
      </View>
    </View>
  )
}

const $container: ViewStyle = {
  flex: 1,
  paddingHorizontal: 20,
  paddingVertical: 16,
}

const $questionContainer: ViewStyle = {
  marginBottom: 24,
  paddingHorizontal: 8,
}

const $question: ViewStyle = {
  textAlign: 'center',
  marginBottom: 8,
  lineHeight: 28,
}

const $nudge: ViewStyle = {
  textAlign: 'center',
  lineHeight: 18,
}

const $optionsContainer: ViewStyle = {
  flex: 1,
  justifyContent: 'center',
  marginBottom: 16,
  paddingVertical: 8,
}

const $optionWrapper: ViewStyle = {
  width: '100%',
  marginBottom: 16,
}

const $messageContainer: ViewStyle = {
  paddingHorizontal: 16,
  paddingVertical: 16,
  marginBottom: 16,
  backgroundColor: 'rgba(244, 63, 94, 0.1)',
  borderRadius: 12,
}

const $personalizedMessage: ViewStyle = {
  textAlign: 'center',
  lineHeight: 20,
  fontWeight: '500',
}

const $navigationContainer: ViewStyle = {
  paddingTop: 16,
  borderTopWidth: 1,
  borderTopColor: 'rgba(0,0,0,0.1)',
}

const $continueButton: ViewStyle = {
  minHeight: 56,
}
