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
import { useAuth } from '@/context/AuthContext'
import * as Notifications from 'expo-notifications'

export function EnhancedWelcomeScreen({
  onNext,
  onSkip,
  onSkipToLogin
}: EnhancedOnboardingScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  const { setAuthToken } = useAuth()

  const handleGuestLogin = async () => {
    try {
      // Set guest token and navigate to feed
      setAuthToken('guest_token')
      // Navigation will be handled automatically by AuthContext
      // The app will redirect to the authenticated flow (Demo/Home screen)
    } catch (error) {
      console.error('Guest login error:', error)
    }
  }

  const handleStart = async () => {
    // Check if notification permission is already granted (requested at app start)
    // If not granted, we'll just skip sending notification (permission was already requested)
    try {
      const { status } = await Notifications.getPermissionsAsync()
      if (status === 'granted') {
        try {
          await Notifications.presentNotificationAsync({
            title: "Let's get to know you.",
            body: '',
            data: { type: 'onboarding', step: 'welcome_completed' },
            sound: 'default',
          })
        } catch (presentError) {
          try {
            await Notifications.scheduleNotificationAsync({
              content: {
                title: "Let's get to know you.",
                body: '',
                data: { type: 'onboarding', step: 'welcome_completed' },
                sound: 'default',
              },
              trigger: null,
            })
          } catch (scheduleError) {
            // Silently fail
          }
        }
      }
    } catch (error) {
      // Silently fail - don't block user flow
    }
    
    // Proceed to next step
    onNext()
  }
  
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
      {/* Skip Button - Top Right */}
      <View style={$skipButtonContainer}>
        <Button
          text="Guest"
          preset="default"
          onPress={handleGuestLogin}
          style={[
            $skipButton,
            { 
              backgroundColor: 'transparent',
              borderWidth: 1,
              borderColor: colors.border,
            }
          ]}
          textStyle={[
            { 
              color: colors.textDim,
              fontWeight: '100',
              fontSize: 14,
            }
          ]}
        />
      </View>
      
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
              size="xl"
              weight="bold"
              style={[$title, { color: colors.text }]}
            >
              Welcome to
            </Text>
            <Text
              size="xxl"
              weight="bold"
              style={[$title, { color: colors.text }]}
            >
              Dance Buddy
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
              size="md"
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[$tagline, { color: colors.tint, marginTop: 8 }]}
            >
              A space for every dancer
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
                <View style={[$featureItem, { borderLeftColor: colors.tint }]}>
                  <MaterialIcons
                    name={feature.icon as any}
                    size={32}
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
            onPress={handleStart}
            style={[
              $primaryButton, 
              { 
                backgroundColor: colors.palette.neutral900,
                shadowColor: colors.palette.neutral900,
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.1,
                shadowRadius: 12,
                elevation: 4,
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
            onPress={onSkipToLogin}
            style={$secondaryButtonContainer}
            activeOpacity={0.7}
          >
            <Text
              size="sm"
              style={[{ color: colors.text, textAlign: 'center' }]}
            >
              Already have an account? <Text weight="bold" style={{ color: colors.text }}>Sign In</Text>
            </Text>
          </TouchableOpacity>

        </Animated.View>
      </View>
    </View>
  )
}

const features = [
  { id: '1', icon: 'track-changes', text: 'Learn any dance 10X faster.' },
  { id: '2', icon: 'trending-up', text: 'Personalised dance learning' },
  { id: '3', icon: 'people', text: 'Connect to dancers worldwide.'},
  { id: '4', icon: 'auto-awesome', text: 'Earn with Dance' },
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
  textAlign: 'left',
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
  paddingHorizontal: 24,
  marginBottom: 12,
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
  marginBottom: 24
}

const $skipButtonContainer: ViewStyle = {
  position: 'absolute',
  top: 50,
  right: 24,
  zIndex: 10,
}

const $skipButton: ViewStyle = {
  paddingVertical: 8,
  paddingHorizontal: 16,
  borderRadius: 8,
  minHeight: 36,
}
