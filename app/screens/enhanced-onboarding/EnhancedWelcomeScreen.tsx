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
import { BlurView } from 'expo-blur'
import { MaterialIcons } from '@expo/vector-icons'
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg'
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

  // Start animations on mount
  useEffect(() => {
    const animateIn = () => {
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
      {/* Background Gradient Effect - Coming from left and right */}
      <Svg 
        height="100%" 
        width="100%" 
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
      >
        <Defs>
          <LinearGradient id="welcomeGradient" x1="50%" y1="10%" x2="90%" y2="90%">
            <Stop offset="0%" stopColor={colors.background} stopOpacity="1" />
            <Stop offset="15%" stopColor={colors.background} stopOpacity="0.2" />
            <Stop offset="50%" stopColor={colors.tint} stopOpacity="0.4" />
            <Stop offset="100%" stopColor={colors.tint} stopOpacity="0.5" />
          </LinearGradient>
        </Defs>
        <Rect 
          x="0"
          y="0"
          width="100%" 
          height="100%" 
          fill="url(#welcomeGradient)" 
        />
      </Svg>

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
            {/* <Text 
              size="lg" 
              weight="medium"
              style={[$subtitle, { color: colors.tint }]}
            >
              A Space for Every Dancer
            </Text> */}
          </Animated.View>

          {/* Tagline */}
          <Animated.View style={taglineStyle}>
            <Text 
              size="lg" 
              style={[$tagline, { color: colors.tint , marginTop:10  }]}
            >
               A Space for Every Dancer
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
                    size="xs" 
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
                backgroundColor: colors.palette.neutral900,
                shadowColor: colors.palette.neutral900,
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
          
          {/* Secondary CTA with Glass Effect */}
          <TouchableOpacity
            onPress={onSkip}
            style={$secondaryButtonContainer}
            activeOpacity={0.8}
          >
            <BlurView
              intensity={20}
              tint="light"
              style={[$secondaryButton, { borderColor: colors.text }]}
            >
              <Text 
                size="md" 
                weight="medium"
                style={[{ color: colors.text }]}
              >
                Sign in, I already have an account
              </Text>
            </BlurView>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </View>
  )
}

const features = [
  { id: '1', icon: 'track-changes', text: 'Learn any choreography 10× faster with AI guidance' },
  { id: '2', icon: 'music-note', text: 'Train inside your personal AI dance studio' },
  { id: '3', icon: 'fitness-center', text: 'Connect and grow with dancers worldwide'},
  { id: '4', icon: 'auto-awesome', text: 'Earn doing what you love through dance' },
]

const $container: ViewStyle = {
  flex: 1,
  position: 'relative',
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
  paddingVertical: 14,
  paddingHorizontal: 20,
  marginBottom: 12,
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

const $secondaryButtonContainer: ViewStyle = {
  borderRadius: 16,
  overflow: 'hidden',
}

const $secondaryButton: ViewStyle = {
  minHeight: 56,
  borderRadius: 16,
  borderWidth: 0,
  justifyContent: 'center',
  alignItems: 'center',
  paddingHorizontal: 24,
  backgroundColor: 'rgba(255, 255, 255, 0.1)',
  backdropFilter: 'blur(10px)',
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.1,
  shadowRadius: 8,
  elevation: 4,
}
