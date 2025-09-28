import React, { useEffect, useState } from 'react'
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
import { EnhancedOnboardingScreenProps } from '@/types/onboarding.types'
import { useEnhancedOnboarding } from '@/context/EnhancedOnboardingContext'

export function HabitLockInScreen({
  onNext
}: EnhancedOnboardingScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  const { onboardingData, updateData } = useEnhancedOnboarding()
  const [selectedOption, setSelectedOption] = useState<boolean | null>(null)
  
  // Animation values
  const headerOpacity = useSharedValue(0)
  const contentOpacity = useSharedValue(0)
  const optionsOpacity = useSharedValue(0)
  const buttonOpacity = useSharedValue(0)

  // Animated styles
  const headerStyle = useAnimatedStyle(() => ({
    opacity: headerOpacity.value,
    transform: [{
      translateY: interpolate(headerOpacity.value, [0, 1], [20, 0])
    }]
  }))

  const contentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{
      translateY: interpolate(contentOpacity.value, [0, 1], [20, 0])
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
    contentOpacity.value = withDelay(400, withSpring(1, { duration: 800 }))
    optionsOpacity.value = withDelay(600, withSpring(1, { duration: 1000 }))
    buttonOpacity.value = withDelay(800, withSpring(1, { duration: 800 }))
  }, [])

  const handleOptionSelect = (wantsReminders: boolean) => {
    setSelectedOption(wantsReminders)
    updateData('wantsReminders', wantsReminders)
  }

  const handleContinue = () => {
    onNext()
  }

  const getPersonalizedMessage = () => {
    const timeCommitment = onboardingData.timeCommitment
    const name = onboardingData.name

    if (selectedOption === true) {
      return `Perfect! We'll send ${name ? name : 'you'} gentle reminders to keep your ${timeCommitment?.replace('_plus', '+') || '5-minute'} daily dance sessions on track.`
    } else if (selectedOption === false) {
      return `No problem! You're in control of your dance schedule. We trust you'll find your own rhythm.`
    }
    return ""
  }

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      <View style={$contentContainer}>
        {/* Header */}
        <View style={[$headerContainer]}>
          <Text 
            size="lg" 
            weight="bold" 
            style={[$title, { color: colors.text }]}
          >
            Want us to remind you to move?
          </Text>
          <Text 
            size="xs" 
            style={[$subtitle, { color: colors.textDim }]}
          >
            Gentle nudges can help you build a consistent dance habit
          </Text>
        </View>

        {/* Habit Building Info */}
        <View style={[$habitInfoContainer]}>
          <View style={[
            $habitCard, 
            { 
              backgroundColor: `${colors.tint}08`,
              borderColor: `${colors.tint}20`,
            }
          ]}>
            <MaterialIcons name="emoji-events" size={24} color={colors.tint} />
            <Text 
              size="xs" 
              weight="medium"
              style={[
                $habitText, 
                { color: colors.text }
              ]}
            >
              Studies show that gentle reminders increase habit formation by 3x
            </Text>
          </View>
        </View>

        {/* Options - Compact Design */}
        <View style={[$optionsContainer]}>
          {/* Yes Option */}
          <Pressable
            onPress={() => handleOptionSelect(true)}
            style={({ pressed }) => [
              $optionCard,
              {
                backgroundColor: selectedOption === true 
                  ? `${colors.tint}15` 
                  : colors.palette.neutral100,
                borderColor: selectedOption === true 
                  ? colors.tint 
                  : colors.border,
                borderWidth: selectedOption === true ? 2 : 1,
                transform: [{ scale: pressed ? 0.98 : 1 }],
                shadowColor: selectedOption === true ? colors.tint : colors.palette.neutral400,
                shadowOffset: { width: 0, height: selectedOption === true ? 6 : 3 },
                shadowOpacity: selectedOption === true ? 0.2 : 0.1,
                shadowRadius: selectedOption === true ? 12 : 6,
                elevation: selectedOption === true ? 6 : 3,
              }
            ]}
          >
            <View style={$optionContent}>
              <View style={[$optionIcon, { backgroundColor: selectedOption === true ? `${colors.tint}20` : colors.palette.neutral200 }]}>
                <MaterialIcons 
                  name="music-note" 
                  size={24} 
                  color={selectedOption === true ? colors.tint : colors.palette.neutral600} 
                />
              </View>
              <View style={$optionTextContainer}>
                <Text 
                  size="sm" 
                  weight="bold"
                  style={[
                    $optionTitle, 
                    { color: selectedOption === true ? colors.tint : colors.text }
                  ]}
                >
                  Yes, send daily dance reminders
                </Text>
                <Text 
                  size="xs" 
                  style={[
                    $optionDescription, 
                    { color: colors.textDim }
                  ]}
                >
                  Get a friendly nudge to keep your streak alive
                </Text>
              </View>
              {selectedOption === true && (
                <View style={[$selectedIndicator, { backgroundColor: colors.tint }]}>
                  <Text size="xs" weight="bold" style={{ color: colors.palette.neutral100 }}>
                    ✓
                  </Text>
                </View>
              )}
            </View>
          </Pressable>

          {/* No Option */}
          <Pressable
            onPress={() => handleOptionSelect(false)}
            style={({ pressed }) => [
              $optionCard,
              {
                backgroundColor: selectedOption === false 
                  ? `${colors.palette.neutral600}15` 
                  : colors.palette.neutral100,
                borderColor: selectedOption === false 
                  ? colors.palette.neutral600 
                  : colors.border,
                borderWidth: selectedOption === false ? 2 : 1,
                transform: [{ scale: pressed ? 0.98 : 1 }],
                shadowColor: selectedOption === false ? colors.palette.neutral600 : colors.palette.neutral400,
                shadowOffset: { width: 0, height: selectedOption === false ? 6 : 3 },
                shadowOpacity: selectedOption === false ? 0.2 : 0.1,
                shadowRadius: selectedOption === false ? 12 : 6,
                elevation: selectedOption === false ? 6 : 3,
              }
            ]}
          >
            <View style={$optionContent}>
              <View style={[$optionIcon, { backgroundColor: selectedOption === false ? `${colors.palette.neutral600}20` : colors.palette.neutral200 }]}>
                <MaterialIcons 
                  name="track-changes" 
                  size={24} 
                  color={selectedOption === false ? colors.palette.neutral600 : colors.palette.neutral400} 
                />
              </View>
              <View style={$optionTextContainer}>
                <Text 
                  size="sm" 
                  weight="bold"
                  style={[
                    $optionTitle, 
                    { color: selectedOption === false ? colors.palette.neutral600 : colors.text }
                  ]}
                >
                  No, I'll set my own rhythm
                </Text>
                <Text 
                  size="xs" 
                  style={[
                    $optionDescription, 
                    { color: colors.textDim }
                  ]}
                >
                  You're self-motivated and will dance on your schedule
                </Text>
              </View>
              {selectedOption === false && (
                <View style={[$selectedIndicator, { backgroundColor: colors.palette.neutral600 }]}>
                  <Text size="xs" weight="bold" style={{ color: colors.palette.neutral100 }}>
                    ✓
                  </Text>
                </View>
              )}
            </View>
          </Pressable>
        </View>

        {/* Personalized Message */}
        {selectedOption !== null && (
          <View style={[$messageContainer]}>
            <View style={[
              $personalizedMessage, 
              { 
                backgroundColor: selectedOption ? `${colors.tint}08` : `${colors.palette.neutral600}08`,
                borderColor: selectedOption ? `${colors.tint}20` : `${colors.palette.neutral600}20`,
              }
            ]}>
              <Text 
                size="xs" 
                style={[
                  $messageText, 
                  { color: colors.text }
                ]}
              >
                {getPersonalizedMessage()}
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* Continue Button */}
      <View style={[$bottomContainer]}>
        <Button
          text="Continue"
          preset="filled"
          onPress={handleContinue}
          disabled={selectedOption === null}
          style={[
            $continueButton,
            { 
              backgroundColor: selectedOption !== null ? colors.tint : colors.palette.neutral300,
              opacity: selectedOption !== null ? 1 : 0.6,
              shadowColor: selectedOption !== null ? colors.tint : 'transparent',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: selectedOption !== null ? 0.3 : 0,
              shadowRadius: 12,
              elevation: selectedOption !== null ? 6 : 0,
            }
          ]}
          textStyle={{ 
            color: selectedOption !== null ? colors.palette.neutral100 : colors.textDim,
            fontSize: 16,
            fontWeight: 'bold'
          }}
        />
      </View>
    </View>
  )
}

const $container: ViewStyle = {
  flex: 1,
}

const $contentContainer: ViewStyle = {
  flex: 1,
  paddingHorizontal: 20,
  paddingVertical: 32,
  justifyContent: 'space-between',
}

const $headerContainer: ViewStyle = {
  alignItems: 'center',
  marginBottom: 16,
}

const $title: ViewStyle = {
  textAlign: 'center',
  marginBottom: 8,
  lineHeight: 28,
  letterSpacing: -0.3,
}

const $subtitle: ViewStyle = {
  textAlign: 'center',
  lineHeight: 18,
  paddingHorizontal: 16,
}

const $habitInfoContainer: ViewStyle = {
  alignItems: 'center',
  marginBottom: 20,
}

const $habitCard: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  padding: 12,
  borderRadius: 12,
  borderWidth: 1,
  maxWidth: '95%',
}

const $habitEmoji: ViewStyle = {
  marginRight: 8,
}

const $habitText: ViewStyle = {
  flex: 1,
  lineHeight: 16,
}

const $optionsContainer: ViewStyle = {
  gap: 12,
  marginBottom: 16,
}

const $optionCard: ViewStyle = {
  padding: 16,
  borderRadius: 16,
}

const $optionContent: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
}

const $optionIcon: ViewStyle = {
  width: 40,
  height: 40,
  borderRadius: 12,
  alignItems: 'center',
  justifyContent: 'center',
  marginRight: 12,
}

const $optionEmoji: ViewStyle = {
  // Emoji styling
}

const $optionTextContainer: ViewStyle = {
  flex: 1,
}

const $selectedIndicator: ViewStyle = {
  width: 24,
  height: 24,
  borderRadius: 12,
  alignItems: 'center',
  justifyContent: 'center',
  marginLeft: 8,
}

const $optionTitle: ViewStyle = {
  marginBottom: 4,
  lineHeight: 20,
}

const $optionDescription: ViewStyle = {
  lineHeight: 16,
}

const $messageContainer: ViewStyle = {
  alignItems: 'center',
  marginTop: 8,
}

const $personalizedMessage: ViewStyle = {
  padding: 12,
  borderRadius: 12,
  borderWidth: 1,
  maxWidth: '95%',
}

const $messageText: ViewStyle = {
  textAlign: 'center',
  lineHeight: 16,
  fontStyle: 'italic',
}

const $bottomContainer: ViewStyle = {
  paddingHorizontal: 20,
  paddingBottom: 32,
}

const $continueButton: ViewStyle = {
  minHeight: 56,
  borderRadius: 16,
}

