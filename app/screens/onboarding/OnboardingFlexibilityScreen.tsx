import React from 'react'
import { View, ViewStyle } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { OnboardingSlider } from '@/components/OnboardingSlider'
import { OnboardingData } from '@/types/onboarding.types'

interface OnboardingFlexibilityScreenProps {
  onNext: () => void
  onPrevious: () => void
  onUpdate: (key: keyof OnboardingData, value: any) => void
  currentData: OnboardingData
  canProceed: boolean
  onSkip: () => void
}

export function OnboardingFlexibilityScreen({
  onNext,
  onUpdate,
  currentData,
  canProceed
}: OnboardingFlexibilityScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()

  const handleFlexibilityChange = (value: number) => {
    onUpdate('flexibilityLevel', value)
  }

  const getFlexibilityDescription = (level: number) => {
    if (level < 30) return "Taking it easy with gentle movements"
    if (level < 60) return "Comfortable with moderate stretching"
    if (level < 80) return "Ready for dynamic movements"
    return "Flexible and ready for advanced moves"
  }

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Question */}
      <View style={$questionContainer}>
        <Text 
          size="xl" 
          weight="bold" 
          style={[$question, { color: colors.text }]}
        >
          How flexible are you?
        </Text>
        <Text 
          size="md" 
          style={[$nudge, { color: colors.textDim }]}
        >
          AI is calibrating difficulty level
        </Text>
      </View>

      {/* Slider */}
      <View style={$sliderContainer}>
        <OnboardingSlider
          value={currentData.flexibilityLevel || 50}
          onValueChange={handleFlexibilityChange}
          minimumValue={0}
          maximumValue={100}
          leftLabel="Stiff as a robot"
          rightLabel="Flexible like a yogi"
          leftIcon="smart-toy"
          rightIcon="self-improvement"
        />
      </View>

      {/* Description */}
      <View style={$descriptionContainer}>
        <Text 
          size="lg" 
          weight="medium"
          style={[$description, { color: colors.text }]}
        >
          {getFlexibilityDescription(currentData.flexibilityLevel || 50)}
        </Text>
      </View>

      {/* Benefits */}
      <View style={$benefitsContainer}>
        <Text 
          size="sm" 
          style={[$benefitsTitle, { color: colors.textDim }]}
        >
          This helps us:
        </Text>
        {benefits.map((benefit, index) => (
          <View key={index} style={$benefitItem}>
            <Text 
              size="sm" 
              style={{ color: colors.textDim }}
            >
              • {benefit}
            </Text>
          </View>
        ))}
      </View>

      {/* Navigation */}
      <View style={$navigationContainer}>
        <Button
          text="Continue"
          preset="filled"
          onPress={onNext}
          style={[$continueButton, { backgroundColor: colors.tint }]}
          textStyle={{ color: colors.palette.neutral100 }}
        />
      </View>
    </View>
  )
}

const benefits = [
  "Suggest appropriate warm-up routines",
  "Recommend moves that match your range",
  "Gradually progress your flexibility",
  "Prevent injury with safe progressions"
]

const $container: ViewStyle = {
  flex: 1,
  paddingHorizontal: 24,
  paddingVertical: 20,
}

const $questionContainer: ViewStyle = {
  marginBottom: 32,
  paddingHorizontal: 8,
}

const $question: ViewStyle = {
  textAlign: 'center',
  marginBottom: 12,
  lineHeight: 32,
}

const $nudge: ViewStyle = {
  textAlign: 'center',
  lineHeight: 20,
}

const $sliderContainer: ViewStyle = {
  marginBottom: 32,
  paddingHorizontal: 16,
}

const $descriptionContainer: ViewStyle = {
  marginBottom: 32,
  paddingHorizontal: 16,
  alignItems: 'center',
}

const $description: ViewStyle = {
  textAlign: 'center',
  lineHeight: 24,
}

const $benefitsContainer: ViewStyle = {
  flex: 1,
  paddingHorizontal: 16,
}

const $benefitsTitle: ViewStyle = {
  marginBottom: 12,
  fontWeight: '600',
}

const $benefitItem: ViewStyle = {
  paddingVertical: 4,
}

const $navigationContainer: ViewStyle = {
  paddingTop: 16,
  borderTopWidth: 1,
  borderTopColor: 'rgba(0,0,0,0.1)',
}

const $continueButton: ViewStyle = {
  minHeight: 56,
}








