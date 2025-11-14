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
import * as Haptics from 'expo-haptics'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { EnhancedOnboardingScreenProps, TimeCommitmentType } from '@/types/onboarding.types'
import { timeCommitmentOptions } from '@/data/enhancedOnboardingData'
import { useEnhancedOnboarding } from '@/context/EnhancedOnboardingContext'

export function TimeCommitmentScreen({
  onNext,
  canProceed,
  onSkip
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
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    } catch (error) {
      // Silently fail if haptics not available
    }
    updateData('timeCommitment', time as TimeCommitmentType)
  }

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <Animated.View style={[headerStyle, $headerContainer]}>
        {/* <View style={$iconContainer}>
          <MaterialIcons name="schedule" size={48} color={colors.tint} />
        </View> */}
        <Text 
          size="xl" 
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
      <View style={[$scrollContainer]}>
        <Animated.View style={[optionsStyle]}>
          {timeCommitmentOptions.map((time) => {
            const isSelected = onboardingData.timeCommitment === time.id
            return (
              <View
                key={time.id}
                style={[
                  {
                    opacity: 1,
                  }
                ]}
              >
                <Pressable
                  onPress={() => handleTimeCommitmentSelect(time.id)}
                  style={({ pressed }) => [
                    $timeCard,
                    {
                      backgroundColor: colors.palette.neutral100,
                      borderColor: isSelected
                        ? colors.tint
                        : colors.border,
                      borderWidth: 1,
                      transform: [{ scale: pressed ? 0.98 : 1 }],
                    }
                  ]}
                >
                  <View style={$cardRow}>
                    {time.icon && (
                      <MaterialIcons
                        name={time.icon as any}
                        size={24}
                        color={colors.palette.neutral900}
                      />
                    )}

                    <View style={$cardContent}>
                      <Text
                        size="sm"
                        weight="bold"
                        style={[
                          $timeLabel,
                          { color: colors.text }
                        ]}
                      >
                        {time.label}
                      </Text>
                    </View>

                    {isSelected && (
                      <View style={[$selectedIndicator, { backgroundColor: colors.tint }]}>
                        <Text size="xs" weight="bold" style={{ color: colors.palette.neutral100 }}>
                          ✓
                        </Text>
                      </View>
                    )}
                  </View>
                </Pressable>
              </View>
            )
          })}
        </Animated.View>
      </View>

      {/* Continue Button */}
      <Animated.View style={[buttonStyle, $bottomContainer]}>
        <View style={$buttonRow}>
          {onSkip && (
            <Button
              text="Skip"
              preset="default"
              onPress={onSkip}
              style={[
                $skipButton,
                {
                  borderColor: colors.border,
                  backgroundColor: 'transparent',
                }
              ]}
              textStyle={{
                color: colors.textDim,
                fontSize: 16,
                fontWeight: '600'
              }}
            />
          )}
          <Button
            text="Continue"
            preset="filled"
            onPress={onNext}
            disabled={!canProceed}
            style={[
              $continueButton,
              { 
                backgroundColor: canProceed ? colors.palette.neutral900 : colors.palette.neutral300,
                opacity: canProceed ? 1 : 0.6,
                shadowColor: canProceed ? colors.palette.neutral900 : 'transparent',
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: canProceed ? 0.3 : 0,
                shadowRadius: 12,
                elevation: canProceed ? 6 : 0,
                flex: 1,
              }
            ]}
            textStyle={{ 
              color: canProceed ? colors.palette.neutral100 : colors.textDim,
              fontSize: 16,
              fontWeight: 'bold'
            }}
          />
        </View>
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
  marginBottom: 24,
  paddingHorizontal: 4,
}

const $iconContainer: ViewStyle = {
  marginBottom: 10,
  padding: 16,
  borderRadius: 50,
  backgroundColor: 'rgba(0,0,0,0.05)',
}

const $title: ViewStyle = {
  textAlign: 'left',
  marginBottom: 4,
  lineHeight: 40,
  letterSpacing: -0.3,
}

const $subtitle: ViewStyle = {
  textAlign: 'left',
  lineHeight: 22,
  maxWidth: 320,
}

const $scrollContainer: ViewStyle = {
  flex: 1,
}

const $timeCard: ViewStyle = {
  marginBottom: 12,
  borderRadius: 12,
  paddingVertical: 24,
  paddingHorizontal: 10,
  position: 'relative',
}

const $cardRow: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12,
}

const $cardContent: ViewStyle = {
  flex: 1,
}

const $timeLabel: ViewStyle = {
  marginBottom: 4,
  lineHeight: 18,
}

const $selectedIndicator: ViewStyle = {
  width: 24,
  height: 24,
  borderRadius: 12,
  alignItems: 'center',
  justifyContent: 'center',
}

const $bottomContainer: ViewStyle = {
  paddingTop: 16,
  paddingBottom: 24,
  borderTopWidth: 1,
  borderTopColor: 'rgba(0,0,0,0.08)',
}

const $buttonRow: ViewStyle = {
  flexDirection: 'row',
  gap: 12,
  alignItems: 'center',
}

const $skipButton: ViewStyle = {
  minHeight: 56,
  borderRadius: 16,
  borderWidth: 1,
  paddingHorizontal: 24,
}

const $continueButton: ViewStyle = {
  minHeight: 56,
  borderRadius: 16,
  flex: 1,
}
