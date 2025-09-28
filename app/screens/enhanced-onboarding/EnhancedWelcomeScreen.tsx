import React, { useEffect } from 'react'
import { View, ViewStyle, TextStyle, TouchableOpacity } from 'react-native'
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withDelay,
  withSequence,
  interpolate
} from 'react-native-reanimated'
import { MaterialIcons } from '@expo/vector-icons'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { EnhancedOnboardingScreenProps } from '@/types/onboarding.types'

export function EnhancedWelcomeScreen({
  onNext,
  onSkip
}: EnhancedOnboardingScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  
  // Animation values
  const logoScale = useSharedValue(0)
  const titleOpacity = useSharedValue(0)
  const subtitleOpacity = useSharedValue(0)
  const taglineOpacity = useSharedValue(0)
  const buttonOpacity = useSharedValue(0)
  const backgroundGradient = useSharedValue(0)

  // Animated styles
  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ scale: logoScale.value }],
  }))

  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
    transform: [{
      translateY: interpolate(titleOpacity.value, [0, 1], [20, 0])
    }]
  }))

  const subtitleStyle = useAnimatedStyle(() => ({
    opacity: subtitleOpacity.value,
    transform: [{
      translateY: interpolate(subtitleOpacity.value, [0, 1], [20, 0])
    }]
  }))

  const taglineStyle = useAnimatedStyle(() => ({
    opacity: taglineOpacity.value,
    transform: [{
      translateY: interpolate(taglineOpacity.value, [0, 1], [20, 0])
    }]
  }))

  const buttonStyle = useAnimatedStyle(() => ({
    opacity: buttonOpacity.value,
    transform: [{
      translateY: interpolate(buttonOpacity.value, [0, 1], [30, 0])
    }]
  }))

  const backgroundStyle = useAnimatedStyle(() => ({
    opacity: backgroundGradient.value * 0.1,
  }))

  // Start animations on mount
  useEffect(() => {
    const animateIn = () => {
      backgroundGradient.value = withSpring(1, { duration: 1000 })
      logoScale.value = withSpring(1, { damping: 15, stiffness: 150 })
      titleOpacity.value = withDelay(400, withSpring(1, { duration: 800 }))
      subtitleOpacity.value = withDelay(600, withSpring(1, { duration: 800 }))
      taglineOpacity.value = withDelay(800, withSpring(1, { duration: 800 }))
      buttonOpacity.value = withDelay(1200, withSpring(1, { duration: 800 }))
    }

    animateIn()
  }, [])

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Background Gradient Effect */}
      <Animated.View 
        style={[
          $backgroundGradient, 
          backgroundStyle,
          { backgroundColor: colors.tint }
        ]} 
      />

      <View style={$contentContainer}>
        {/* Logo/Brand Section */}
        {/* <View style={$logoContainer}>
          <Animated.View style={logoStyle}>
            <View style={$logoIconContainer}>
              <MaterialIcons name="directions-run" size={48} color={colors.tint} />
              <MaterialIcons name="person" size={48} color={colors.tint} />
            </View>
          </Animated.View>
        </View> */}

        {/* Main Content */}
        <View style={$textContainer}>
          {/* Title */}
          <Animated.View style={titleStyle}>
            <Text 
              size="xxl" 
              weight="bold" 
              style={[$title, { color: colors.text }]}
            >
              Welcome to DanSync
            </Text>
            <Text 
              size="lg" 
              weight="medium"
              style={[$subtitle, { color: colors.tint }]}
            >
              Your AI Dance Studio
            </Text>
          </Animated.View>

          {/* Tagline */}
          <Animated.View style={taglineStyle}>
            <Text 
              size="md" 
              style={[$tagline, { color: colors.textDim }]}
            >
              Dance isn't about talent, it's about rhythm, confidence, and practice.
            </Text>
            {/* <Text 
              size="md" 
              style={[$tagline, { color: colors.textDim, marginTop: spacing.xs }]}
            >
              Let's tune your journey so you can groove, sweat, or shine on stage — your way.
            </Text> */}
          </Animated.View>

          {/* Feature Highlights */}
          <View style={$featuresContainer}>
            {features.map((feature, index) => (
              <Animated.View 
                key={feature.id}
                style={[
                  subtitleStyle,
                  { 
                    opacity: subtitleOpacity.value * (0.8 + index * 0.05),
                    transform: [{
                      translateY: interpolate(
                        subtitleOpacity.value, 
                        [0, 1], 
                        [20 + index * 5, 0]
                      )
                    }]
                  }
                ]}
              >
                <View style={[$featureItem, { borderColor: colors.border }]}>
                  <MaterialIcons 
                    name={feature.icon as any} 
                    size={24} 
                    color={colors.tint} 
                    style={$featureIcon}
                  />
                  <Text 
                    size="sm" 
                    weight="medium"
                    style={[{ color: colors.text }, $featureText]}
                  >
                    {feature.text}
                  </Text>
                </View>
              </Animated.View>
            ))}
          </View>
        </View>

        {/* CTA Buttons */}
        <Animated.View style={[buttonStyle, $buttonContainer]}>
          <Button
            text="Start My Journey"
            preset="filled"
            onPress={onNext}
            style={[
              $primaryButton, 
              { 
                backgroundColor: colors.tint,
                shadowColor: colors.tint,
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.3,
                shadowRadius: 16,
                elevation: 8,
              }
            ]}
            textStyle={[
              { 
                color: colors.palette.neutral100,
                fontSize: 18,
                fontWeight: 'bold'
              }
            ]}
          />
          
          {/* Secondary CTA */}
          <TouchableOpacity
            onPress={onSkip}
            style={[$secondaryButton, { borderColor: colors.border }]}
          >
            <Text 
              size="md" 
              weight="medium"
              style={[{ color: colors.textDim }]}
            >
              Sign in, I already have an account
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </View>
  )
}

const features = [
  { id: '1', icon: 'track-changes', text: 'Personalized learning paths' },
  { id: '2', icon: 'music-note', text: 'AI-powered practice feedbacks' },
  { id: '3', icon: 'fitness-center', text: 'Fitness meets fun with others' },
  { id: '4', icon: 'auto-awesome', text: 'Smart Step Breakdowns' },
]

const $container: ViewStyle = {
  flex: 1,
  position: 'relative',
}

const $backgroundGradient: ViewStyle = {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  borderRadius: 1000,
  transform: [{ scale: 2 }],
}

const $contentContainer: ViewStyle = {
  flex: 1,
  justifyContent: 'space-between',
  paddingHorizontal: 24,
  paddingVertical: 40,
}

const $logoContainer: ViewStyle = {
  alignItems: 'center',
  marginTop: 20,
}

const $logoEmoji: TextStyle = {
  fontSize: 72,
  textAlign: 'center',
}

const $logoIconContainer: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
}

const $textContainer: ViewStyle = {
  flex: 1,
  justifyContent: 'center',
  alignItems: 'center',
}

const $title: TextStyle = {
  textAlign: 'center',
  marginBottom: 8,
  letterSpacing: -0.5,
}

const $subtitle: TextStyle = {
  textAlign: 'center',
  marginBottom: 32,
  letterSpacing: -0.3,
}

const $tagline: TextStyle = {
  textAlign: 'center',
  lineHeight: 24,
  paddingHorizontal: 16,
}

const $featuresContainer: ViewStyle = {
  marginTop: 40,
  width: '100%',
}

const $featureItem: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  paddingVertical: 12,
  paddingHorizontal: 20,
  marginBottom: 8,
  borderRadius: 12,
  borderWidth: 1,
  borderStyle: 'dashed',
}

const $featureIcon: ViewStyle = {
  marginRight: 12,
}

const $featureText: ViewStyle = {
  flex: 1,
}

const $buttonContainer: ViewStyle = {
  width: '100%',
}

const $primaryButton: ViewStyle = {
  minHeight: 64,
  borderRadius: 16,
  marginBottom: 16,
}

const $secondaryButton: ViewStyle = {
  minHeight: 56,
  borderRadius: 16,
  borderWidth: 1,
  justifyContent: 'center',
  alignItems: 'center',
  paddingHorizontal: 24,
}
