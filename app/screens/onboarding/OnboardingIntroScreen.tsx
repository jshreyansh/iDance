import React, { useEffect } from 'react'
import { View, ViewStyle, TextStyle } from 'react-native'
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withSequence, withDelay } from 'react-native-reanimated'
import { MaterialIcons } from '@expo/vector-icons'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { OnboardingData } from '@/types/onboarding.types'

interface OnboardingIntroScreenProps {
  onNext: () => void
  onPrevious: () => void
  onUpdate: (key: keyof OnboardingData, value: any) => void
  currentData: OnboardingData
  canProceed: boolean
  onSkip: () => void
}

export function OnboardingIntroScreen({
  onNext,
  onSkip
}: OnboardingIntroScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  
  // Animation values
  const logoScale = useSharedValue(0)
  const titleOpacity = useSharedValue(0)
  const subtitleOpacity = useSharedValue(0)
  const buttonOpacity = useSharedValue(0)

  // Animated styles
  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ scale: logoScale.value }],
  }))

  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
  }))

  const subtitleStyle = useAnimatedStyle(() => ({
    opacity: subtitleOpacity.value,
  }))

  const buttonStyle = useAnimatedStyle(() => ({
    opacity: buttonOpacity.value,
  }))

  // Start animations on mount
  useEffect(() => {
    const animateIn = () => {
      logoScale.value = withSpring(1, { damping: 15, stiffness: 150 })
      titleOpacity.value = withDelay(300, withSpring(1))
      subtitleOpacity.value = withDelay(600, withSpring(1))
      buttonOpacity.value = withDelay(900, withSpring(1))
    }

    animateIn()
  }, [logoScale, titleOpacity, subtitleOpacity, buttonOpacity])

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Dancing AI Avatar */}
      {/* <View style={$logoContainer}>
        <Animated.View style={logoStyle}>
          <View style={$logoIconContainer}>
            <MaterialIcons name="directions-run" size={48} color={colors.tint} />
            <MaterialIcons name="smart-toy" size={48} color={colors.tint} />
          </View>
        </Animated.View>
      </View> */}

      {/* Title */}
      <Animated.View style={titleStyle}>
        <Text 
          size="xxl" 
          weight="bold" 
          style={[$title, { color: colors.text }]}
        >
          Welcome to your AI Dance Studio
        </Text>
      </Animated.View>

      {/* Subtitle */}
      <Animated.View style={subtitleStyle}>
        <Text 
          size="lg" 
          style={[$subtitle, { color: colors.textDim }]}
        >
          This quick setup helps us personalize your studio just for you
        </Text>
      </Animated.View>

      {/* Features preview */}
      <View style={$featuresContainer}>
        {features.map((feature, index) => (
          <Animated.View 
            key={feature.id}
            style={[
              subtitleStyle,
              { opacity: subtitleOpacity.value * (0.7 + index * 0.1) }
            ]}
          >
            <View style={$featureItem}>
              <MaterialIcons 
                name={feature.icon as any} 
                size={20} 
                color={colors.tint} 
              />
              <Text 
                size="sm" 
                style={{ color: colors.textDim, marginLeft: spacing.sm }}
              >
                {feature.text}
              </Text>
            </View>
          </Animated.View>
        ))}
      </View>

      {/* CTA Button */}
      <Animated.View style={[buttonStyle, $buttonContainer]}>
        <Button
          text="Let's Dance"
          preset="filled"
          onPress={onNext}
          style={[$primaryButton, { backgroundColor: colors.tint }]}
          textStyle={{ color: colors.palette.neutral100 }}
        />
        <Button
          text="Skip Setup"
          preset="default"
          onPress={onSkip}
          style={$skipButton}
          textStyle={{ color: colors.textDim }}
        />
      </Animated.View>
    </View>
  )
}

const features = [
  { id: '1', icon: 'music-note', text: 'Music preferences & rhythm matching' },
  { id: '2', icon: 'directions-run', text: 'Dance style recommendations' },
  { id: '3', icon: 'track-changes', text: 'Personalized difficulty levels' },
  { id: '4', icon: 'emoji-events', text: 'Goals & progress tracking' },
]

const $container: ViewStyle = {
  flex: 1,
  justifyContent: 'center',
  alignItems: 'center',
  paddingHorizontal: 24,
}

const $logoContainer: ViewStyle = {
  marginBottom: 32,
}

const $logoIconContainer: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
}

const $logo: TextStyle = {
  fontSize: 80,
  textAlign: 'center',
}

const $title: TextStyle = {
  textAlign: 'center',
  marginBottom: 16,
  paddingHorizontal: 16,
}

const $subtitle: TextStyle = {
  textAlign: 'center',
  marginBottom: 32,
  paddingHorizontal: 24,
  lineHeight: 24,
}

const $featuresContainer: ViewStyle = {
  marginBottom: 48,
  width: '100%',
}

const $featureItem: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  paddingVertical: 8,
  paddingHorizontal: 16,
}

const $buttonContainer: ViewStyle = {
  width: '100%',
  paddingHorizontal: 24,
}

const $primaryButton: ViewStyle = {
  marginBottom: 12,
  minHeight: 56,
}

const $skipButton: ViewStyle = {
  backgroundColor: 'transparent',
  borderWidth: 0,
}


