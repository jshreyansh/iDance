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
import { EnhancedOnboardingScreenProps } from '@/types/onboarding.types'

export function AccountCreationScreen({
  onNext
}: EnhancedOnboardingScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  
  // Animation values
  const headerOpacity = useSharedValue(0)
  const contentOpacity = useSharedValue(0)
  const buttonsOpacity = useSharedValue(0)
  const skipOpacity = useSharedValue(0)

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

  const buttonsStyle = useAnimatedStyle(() => ({
    opacity: buttonsOpacity.value,
  }))

  const skipStyle = useAnimatedStyle(() => ({
    opacity: skipOpacity.value,
  }))

  // Start animations on mount
  useEffect(() => {
    headerOpacity.value = withDelay(200, withSpring(1, { duration: 800 }))
    contentOpacity.value = withDelay(400, withSpring(1, { duration: 800 }))
    buttonsOpacity.value = withDelay(600, withSpring(1, { duration: 1000 }))
    skipOpacity.value = withDelay(800, withSpring(1, { duration: 800 }))
  }, [])

  const handleSocialSignUp = (provider: string) => {
    // For now, just continue to next step
    // In real implementation, this would handle OAuth
    console.log(`Sign up with ${provider}`)
    onNext()
  }

  const handleEmailSignUp = () => {
    // For now, just continue to next step
    // In real implementation, this would show email form
    console.log('Sign up with email')
    onNext()
  }

  const handleSkip = () => {
    // Continue without account creation
    onNext()
  }

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      <View style={$contentContainer}>
        {/* Header */}
        <Animated.View style={[headerStyle, $headerContainer]}>
          <Text 
            size="xl" 
            weight="bold" 
            style={[$title, { color: colors.text }]}
          >
            Save your progress & streaks
          </Text>
          <Text 
            size="sm" 
            style={[$subtitle, { color: colors.textDim }]}
          >
            Create an account to keep your dance journey safe and sync across devices
          </Text>
        </Animated.View>

        {/* Benefits */}
        <View style={[$benefitsContainer]}>
          {benefits.map((benefit, index) => (
            <View
              key={benefit.id}
              style={[
                $benefitItem,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.palette.neutral100,
                }
              ]}
            >
              <View style={[$benefitIcon, { backgroundColor: `${benefit.color}15` }]}>
                <MaterialIcons 
                  name={benefit.icon as any} 
                  size={24} 
                  color={benefit.color}
                />
              </View>
              <Text 
                size="sm" 
                weight="medium"
                style={[
                  $benefitText, 
                  { color: colors.text }
                ]}
              >
                {benefit.text}
              </Text>
            </View>
          ))}
        </View>

        {/* Sign Up Options */}
        <Animated.View style={[buttonsStyle, $signUpContainer]}>
          {/* Google Sign Up */}
          <Pressable
            onPress={() => handleSocialSignUp('google')}
            style={({ pressed }) => [
              $socialButton,
              $googleButton,
              {
                backgroundColor: colors.palette.neutral100,
                borderColor: colors.border,
                transform: [{ scale: pressed ? 0.98 : 1 }],
                shadowColor: colors.palette.neutral400,
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.1,
                shadowRadius: 8,
                elevation: 4,
              }
            ]}
          >
            <Text size="lg" style={$socialIcon}>🔍</Text>
            <Text 
              size="md" 
              weight="medium"
              style={[{ color: colors.text }]}
            >
              Sign up with Google
            </Text>
          </Pressable>

          {/* Apple Sign Up */}
          <Pressable
            onPress={() => handleSocialSignUp('apple')}
            style={({ pressed }) => [
              $socialButton,
              $appleButton,
              {
                backgroundColor: colors.text,
                transform: [{ scale: pressed ? 0.98 : 1 }],
                shadowColor: colors.text,
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.2,
                shadowRadius: 8,
                elevation: 4,
              }
            ]}
          >
            <Text size="lg" style={$socialIcon}>🍎</Text>
            <Text 
              size="md" 
              weight="medium"
              style={[{ color: colors.palette.neutral100 }]}
            >
              Sign up with Apple
            </Text>
          </Pressable>

          {/* Email Sign Up */}
          <Button
            text="Continue with Email"
            preset="default"
            onPress={handleEmailSignUp}
            style={[
              $emailButton,
              { 
                backgroundColor: 'transparent',
                borderColor: colors.tint,
                borderWidth: 2,
              }
            ]}
            textStyle={{ 
              color: colors.tint,
              fontSize: 16,
              fontWeight: '600'
            }}
          />
        </Animated.View>
      </View>

      {/* Skip Option */}
      <Animated.View style={[skipStyle, $bottomContainer]}>
        <Pressable
          onPress={handleSkip}
          style={({ pressed }) => [
            $skipButton,
            {
              opacity: pressed ? 0.7 : 1,
            }
          ]}
        >
          <Text 
            size="sm" 
            style={[
              $skipText, 
              { color: colors.textDim }
            ]}
          >
            Skip for now
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  )
}

const benefits = [
  {
    id: '1',
    icon: 'save',
    text: 'Save your progress and achievements',
    color: '#10B981'
  },
  {
    id: '2',
    icon: 'local-fire-department',
    text: 'Track your dance streaks and goals',
    color: '#F59E0B'
  },
  {
    id: '3',
    icon: 'sync',
    text: 'Sync across all your devices',
    color: '#8B5CF6'
  },
  {
    id: '4',
    icon: 'track-changes',
    text: 'Get personalized recommendations',
    color: '#EF4444'
  }
]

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
  marginBottom: 32,
}

const $title: TextStyle = {
  textAlign: 'center',
  marginBottom: 12,
  lineHeight: 32,
  letterSpacing: -0.3,
}

const $subtitle: TextStyle = {
  textAlign: 'center',
  lineHeight: 20,
  paddingHorizontal: 16,
}

const $benefitsContainer: ViewStyle = {
  marginBottom: 32,
}

const $benefitItem: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  padding: 16,
  marginBottom: 12,
  borderRadius: 16,
  borderWidth: 1,
}

const $benefitIcon: ViewStyle = {
  width: 36,
  height: 36,
  borderRadius: 10,
  alignItems: 'center',
  justifyContent: 'center',
  marginRight: 16,
}

const $benefitText: TextStyle = {
  flex: 1,
  lineHeight: 20,
}

const $signUpContainer: ViewStyle = {
  gap: 16,
}

const $socialButton: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  paddingVertical: 16,
  paddingHorizontal: 20,
  borderRadius: 16,
  borderWidth: 1,
  gap: 12,
}

const $googleButton: ViewStyle = {
  // Additional Google-specific styling
}

const $appleButton: ViewStyle = {
  // Additional Apple-specific styling
}

const $socialIcon: ViewStyle = {
  // Icon styling
}

const $emailButton: ViewStyle = {
  minHeight: 56,
  borderRadius: 16,
}

const $bottomContainer: ViewStyle = {
  paddingHorizontal: 20,
  paddingBottom: 32,
  alignItems: 'center',
}

const $skipButton: ViewStyle = {
  paddingVertical: 16,
  paddingHorizontal: 20,
}

const $skipText: TextStyle = {
  textAlign: 'center',
  textDecorationLine: 'underline',
}

