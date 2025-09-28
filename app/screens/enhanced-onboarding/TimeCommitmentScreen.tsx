import React, { useEffect } from 'react'
import { View, ViewStyle, Pressable } from 'react-native'
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withDelay,
  interpolate
} from 'react-native-reanimated'
import { MaterialIcons } from '@expo/vector-icons'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { EnhancedOnboardingScreenProps, TimeCommitmentType } from '@/types/onboarding.types'
import { timeCommitmentOptions } from '@/data/enhancedOnboardingData'
import { useEnhancedOnboarding } from '@/context/EnhancedOnboardingContext'

export function TimeCommitmentScreen({
  onNext,
  canProceed
}: EnhancedOnboardingScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  const { onboardingData, updateData } = useEnhancedOnboarding()
  
  // Animation values
  const headerOpacity = useSharedValue(0)
  const optionsOpacity = useSharedValue(0)
  const buttonOpacity = useSharedValue(0)

  // Animated styles
  const headerStyle = useAnimatedStyle(() => ({
    opacity: headerOpacity.value,
    transform: [{
      translateY: interpolate(headerOpacity.value, [0, 1], [20, 0])
    }]
  }))

  const optionsStyle = useAnimatedStyle(() => ({
    opacity: optionsOpacity.value,
  }))

  const buttonStyle = useAnimatedStyle(() => ({
    opacity: buttonOpacity.value,
    transform: [{
      translateY: interpolate(buttonOpacity.value, [0, 1], [30, 0])
    }]
  }))

  // Start animations on mount
  useEffect(() => {
    headerOpacity.value = withDelay(200, withSpring(1, { duration: 800 }))
    optionsOpacity.value = withDelay(400, withSpring(1, { duration: 1000 }))
    buttonOpacity.value = withDelay(600, withSpring(1, { duration: 800 }))
  }, [])

  const handleTimeCommitmentSelect = (time: string) => {
    updateData('timeCommitment', time as TimeCommitmentType)
  }

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <Animated.View style={[headerStyle, $headerContainer]}>
        <View style={$iconContainer}>
          <MaterialIcons name="schedule" size={48} color={colors.tint} />
        </View>
        <Text 
          size="lg" 
          weight="bold" 
          style={[$title, { color: colors.text }]}
        >
          How much time would you like to dance daily?
        </Text>
        <Text 
          size="xxs" 
          style={[$subtitle, { color: colors.textDim }]}
        >
          We'll create bite-sized sessions that fit your schedule
        </Text>
      </Animated.View>

      {/* Time Commitment Options */}
      <Animated.View style={[optionsStyle, $optionsContainer]}>
        <View style={$timeGrid}>
          {timeCommitmentOptions.map((time) => {
            const isSelected = onboardingData.timeCommitment === time.id
            return (
              <Pressable
                key={time.id}
                onPress={() => handleTimeCommitmentSelect(time.id)}
                style={({ pressed }) => [
                  $timeCard,
                  {
                    backgroundColor: isSelected 
                      ? `${time.color}15` 
                      : colors.palette.neutral100,
                    borderColor: isSelected 
                      ? time.color 
                      : colors.border,
                    borderWidth: isSelected ? 2 : 1,
                    transform: [{ scale: pressed ? 0.95 : 1 }],
                  }
                ]}
              >
                {time.emoji && (
                  <Text size="xl" style={$optionEmoji}>{time.emoji}</Text>
                )}
                {time.icon && (
                  <MaterialIcons 
                    name={time.icon as any} 
                    size={22} 
                    color={isSelected ? time.color : colors.textDim}
                    style={$optionIcon}
                  />
                )}
                <Text 
                  size="sm" 
                  weight="bold"
                  style={[
                    $timeLabel, 
                    { color: isSelected ? time.color : colors.text }
                  ]}
                >
                  {time.label}
                </Text>
                <Text 
                  size="xs" 
                  style={[
                    $timeDescription, 
                    { color: colors.textDim, textAlign: 'center' }
                  ]}
                >
                  {time.description}
                </Text>
                {isSelected && (
                  <View style={[$selectedIndicator, { backgroundColor: time.color }]}>
                    <MaterialIcons name="check" size={20} color="white" />
                  </View>
                )}
              </Pressable>
            )
          })}
        </View>
      </Animated.View>

      {/* Continue Button */}
      <Animated.View style={[buttonStyle, $bottomContainer]}>
        <Button
          text="Continue"
          preset="filled"
          onPress={onNext}
          disabled={!canProceed}
          style={[
            $continueButton,
            { 
              backgroundColor: canProceed ? colors.tint : colors.palette.neutral300,
              opacity: canProceed ? 1 : 0.6,
              shadowColor: canProceed ? colors.tint : 'transparent',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: canProceed ? 0.3 : 0,
              shadowRadius: 12,
              elevation: canProceed ? 6 : 0,
            }
          ]}
          textStyle={{ 
            color: canProceed ? colors.palette.neutral100 : colors.textDim,
            fontSize: 16,
            fontWeight: 'bold'
          }}
        />
      </Animated.View>
    </View>
  )
}

const $container: ViewStyle = {
  flex: 1,
  paddingHorizontal: 20,
  paddingVertical: 16,
}

const $headerContainer: ViewStyle = {
  alignItems: 'center',
  marginBottom: 32,
  paddingHorizontal: 4,
}

const $iconContainer: ViewStyle = {
  marginBottom: 10,
  padding: 16,
  borderRadius: 50,
  backgroundColor: 'rgba(0,0,0,0.05)',
}

const $title: ViewStyle = {
  textAlign: 'center',
  marginBottom: 4,
  lineHeight: 36,
  letterSpacing: -0.3,
}

const $subtitle: ViewStyle = {
  textAlign: 'center',
  lineHeight: 22,
  maxWidth: 320,
}

const $optionsContainer: ViewStyle = {
  flex: 1,
  paddingHorizontal: 4,
}

const $timeGrid: ViewStyle = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
}

const $timeCard: ViewStyle = {
  width: '48%',
  padding: 20,
  borderRadius: 16,
  alignItems: 'center',
  marginBottom: 16,
  minHeight: 160,
  justifyContent: 'center',
  position: 'relative',
}

const $optionEmoji: ViewStyle = {
  marginBottom: 12,
}

const $optionIcon: ViewStyle = {
  marginBottom: 12,
}

const $timeLabel: ViewStyle = {
  textAlign: 'center',
  marginBottom: 8,
  lineHeight: 24,
}

const $timeDescription: ViewStyle = {
  lineHeight: 20,
}

const $selectedIndicator: ViewStyle = {
  position: 'absolute',
  top: 12,
  right: 12,
  width: 28,
  height: 28,
  borderRadius: 14,
  alignItems: 'center',
  justifyContent: 'center',
}

const $bottomContainer: ViewStyle = {
  paddingTop: 20,
  borderTopWidth: 1,
  borderTopColor: 'rgba(0,0,0,0.08)',
}

const $continueButton: ViewStyle = {
  minHeight: 56,
  borderRadius: 16,
}
