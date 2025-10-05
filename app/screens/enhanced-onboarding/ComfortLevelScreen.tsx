import React, { useEffect } from 'react'
import { View, ViewStyle, TextStyle, Pressable } from 'react-native'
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
import { EnhancedOnboardingScreenProps, ComfortLevelType } from '@/types/onboarding.types'
import { comfortLevelOptions } from '@/data/enhancedOnboardingData'
import { useEnhancedOnboarding } from '@/context/EnhancedOnboardingContext'

export function ComfortLevelScreen({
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

  const handleComfortLevelSelect = (comfortLevel: ComfortLevelType) => {
    updateData('comfortLevel', comfortLevel)
  }

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <Animated.View style={[headerStyle, $headerContainer]}>
        <View style={$iconContainer}>
          <MaterialIcons name="child-care" size={48} color={colors.tint} />
        </View>
        <Text 
          size="lg" 
          weight="bold" 
          style={[$title, { color: colors.text }]}
        >
          What's your dance level?
        </Text>
        <Text 
          size="xxs" 
          style={[$subtitle, { color: colors.textDim }]}
        >
          Help us personalize your learning experience
        </Text>
      </Animated.View>

      {/* Comfort Level Options */}
      <Animated.View style={[optionsStyle, $optionsContainer]}>
        <View style={$levelGrid}>
          {comfortLevelOptions.map((option) => {
            const isSelected = onboardingData.comfortLevel === option.id
            return (
              <Pressable
                key={option.id}
                onPress={() => handleComfortLevelSelect(option.id as ComfortLevelType)}
                style={({ pressed }) => [
                  $levelCard,
                  {
                    backgroundColor: isSelected 
                      ? `${option.color}15` 
                      : colors.palette.neutral100,
                    borderColor: isSelected 
                      ? option.color 
                      : colors.border,
                    borderWidth: isSelected ? 2 : 1,
                    transform: [{ scale: pressed ? 0.95 : 1 }],
                  }
                ]}
              >
                <MaterialIcons 
                  name={option.icon as any} 
                  size={22} 
                  color={isSelected ? option.color : colors.textDim}
                  style={$optionIcon}
                />
                <Text 
                  size="sm" 
                  weight="bold"
                  style={[
                    $levelLabel, 
                    { color: isSelected ? option.color : colors.text }
                  ]}
                >
                  {option.label}
                </Text>
                <Text 
                  size="xs" 
                  style={[
                    $levelDescription, 
                    { color: colors.textDim, textAlign: 'center' }
                  ]}
                >
                  {option.description}
                </Text>
                {isSelected && (
                  <View style={[$selectedIndicator, { backgroundColor: option.color }]}>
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

const $title: TextStyle = {
  textAlign: 'center',
  marginBottom: 4,
  lineHeight: 36,
  letterSpacing: -0.3,
}

const $subtitle: TextStyle = {
  textAlign: 'center',
  lineHeight: 22,
  maxWidth: 320,
}

const $optionsContainer: ViewStyle = {
  flex: 1,
  paddingHorizontal: 4,
}

const $levelGrid: ViewStyle = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
}

const $levelCard: ViewStyle = {
  width: '48%',
  padding: 20,
  borderRadius: 16,
  alignItems: 'center',
  marginBottom: 16,
  minHeight: 160,
  justifyContent: 'center',
  position: 'relative',
}

const $optionIcon: ViewStyle = {
  marginBottom: 12,
}

const $levelLabel: TextStyle = {
  textAlign: 'center',
  marginBottom: 8,
  lineHeight: 24,
}

const $levelDescription: TextStyle = {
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
