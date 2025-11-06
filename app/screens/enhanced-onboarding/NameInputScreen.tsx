import React, { useEffect, useState } from 'react'
import { View, ViewStyle, TextInput } from 'react-native'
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

export function NameInputScreen({
  onNext,
  canProceed,
  onSkip
}: EnhancedOnboardingScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  const { onboardingData, updateName } = useEnhancedOnboarding()
  const [nameInput, setNameInput] = useState(onboardingData.name || '')
  
  // Animation values
  const headerOpacity = useSharedValue(0)
  const inputOpacity = useSharedValue(0)
  const buttonOpacity = useSharedValue(0)

  // Animated styles
  const headerStyle = useAnimatedStyle(() => ({
    opacity: headerOpacity.value,
    transform: [{
      translateY: interpolate(headerOpacity.value, [0, 1], [20, 0])
    }]
  }))

  const inputStyle = useAnimatedStyle(() => ({
    opacity: inputOpacity.value,
    transform: [{
      translateY: interpolate(inputOpacity.value, [0, 1], [30, 0])
    }]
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
    inputOpacity.value = withDelay(400, withSpring(1, { duration: 1000 }))
    buttonOpacity.value = withDelay(600, withSpring(1, { duration: 800 }))
  }, [])

  // Update name in context when input changes
  const handleNameChange = (text: string) => {
    setNameInput(text)
    updateName(text)
  }

  const getGreeting = () => {
    if (nameInput.trim()) {
      return `Hi ${nameInput.trim()} 👋`
    }
    return "What's your name?"
  }

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <Animated.View style={[headerStyle, $headerContainer]}>
        <View style={$iconContainer}>
          <MaterialIcons name="person" size={48} color={colors.tint} />
        </View>
        <Text 
          size="xxl" 
          weight="bold" 
          style={[$title, { color: colors.text }]}
        >
          {getGreeting()}
        </Text>
        <Text 
          size="sm" 
          style={[$subtitle, { color: colors.textDim }]}
        >
          We'd love to know what to call you
        </Text>
      </Animated.View>

      {/* Name Input */}
      <Animated.View style={[inputStyle, $inputContainer]}>
        <View style={[$nameInputContainer, { borderColor: colors.border }]}>
          <TextInput
            value={nameInput}
            onChangeText={handleNameChange}
            placeholder="Enter your name"
            placeholderTextColor={colors.textDim}
            style={[
              $nameInput, 
              { 
                color: colors.text,
                backgroundColor: colors.palette.neutral100 
              }
            ]}
            autoCapitalize="words"
            returnKeyType="done"
            autoFocus
          />
        </View>
      </Animated.View>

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
  alignItems: 'flex-start',
  marginBottom: 24,
  paddingHorizontal: 4,
}

const $iconContainer: ViewStyle = {
  marginBottom: 24,
  padding: 16,
  borderRadius: 50,
  backgroundColor: 'rgba(0,0,0,0.05)',
}

const $title: ViewStyle = {
  textAlign: 'left',
  marginBottom: 12,
  lineHeight: 44,
  letterSpacing: -0.3,
}

const $subtitle: ViewStyle = {
  textAlign: 'left',
  lineHeight: 22,
  maxWidth: 280,
}

const $inputContainer: ViewStyle = {
  flex: 1,
  justifyContent: 'center',
  paddingHorizontal: 4,
}

const $nameInputContainer: ViewStyle = {
  borderRadius: 16,
  borderWidth: 2,
  overflow: 'hidden',
  backgroundColor: 'rgba(0,0,0,0.02)',
}

const $nameInput: ViewStyle = {
  paddingHorizontal: 20,
  paddingVertical: 20,
  fontSize: 18,
  fontWeight: '500',
  textAlign: 'center',
}

const $bottomContainer: ViewStyle = {
  paddingTop: 20,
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
