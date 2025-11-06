import React, { useEffect, useMemo } from 'react'
import { View, ViewStyle, TextStyle } from 'react-native'
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withDelay,
  interpolate
} from 'react-native-reanimated'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { EnhancedOnboardingScreenProps } from '@/types/onboarding.types'
import { valuePropositionTemplates } from '@/data/enhancedOnboardingData'
import { useEnhancedOnboarding } from '@/context/EnhancedOnboardingContext'

export function DynamicValuePropositionScreen({
  onNext,
  onSkip
}: EnhancedOnboardingScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  const { onboardingData, generateValueProps } = useEnhancedOnboarding()
  
  // Animation values
  const headerOpacity = useSharedValue(0)
  const contentOpacity = useSharedValue(0)
  const benefitsOpacity = useSharedValue(0)
  const buttonOpacity = useSharedValue(0)

  // Animated styles
  const headerStyle = useAnimatedStyle(() => ({
    opacity: headerOpacity.value,
    transform: [{
      translateY: interpolate(headerOpacity.value, [0, 1], [30, 0])
    }]
  }))

  const contentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{
      translateY: interpolate(contentOpacity.value, [0, 1], [20, 0])
    }]
  }))

  const benefitsStyle = useAnimatedStyle(() => ({
    opacity: benefitsOpacity.value,
  }))

  const buttonStyle = useAnimatedStyle(() => ({
    opacity: buttonOpacity.value,
    transform: [{
      translateY: interpolate(buttonOpacity.value, [0, 1], [30, 0])
    }]
  }))

  // Start animations on mount
  useEffect(() => {
    headerOpacity.value = withDelay(300, withSpring(1, { duration: 800 }))
    contentOpacity.value = withDelay(600, withSpring(1, { duration: 800 }))
    benefitsOpacity.value = withDelay(900, withSpring(1, { duration: 1000 }))
    buttonOpacity.value = withDelay(1200, withSpring(1, { duration: 800 }))
  }, [])

  // Generate dynamic content based on user responses
  const dynamicContent = useMemo(() => {
    const valueProps = generateValueProps()
    
    // Determine which template to use based on user's profile
    if (valueProps.isBeginner && valueProps.isShy) {
      return valuePropositionTemplates.beginner_shy
    } else if (valueProps.hasFitnessGoal) {
      return valuePropositionTemplates.fitness_focused
    } else if (valueProps.hasStyleGoal) {
      return valuePropositionTemplates.style_focused
    } else if (valueProps.hasConfidenceGoal) {
      return valuePropositionTemplates.confidence_focused
    } else if (onboardingData.goals.includes('have_fun')) {
      return valuePropositionTemplates.fun_focused
    } else {
      return valuePropositionTemplates.mixed_goals
    }
  }, [onboardingData, generateValueProps])

  const getPersonalizedGreeting = () => {
    return "Here's what Dance Buddy will help you with…"
  }

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Background Accent */}
      <View style={[$backgroundAccent, { backgroundColor: `${colors.tint}05` }]} />
      
      <View style={$contentContainer}>
        {/* Header */}
        <Animated.View style={[headerStyle, $headerContainer]}>
          <Text 
            size="sm" 
            weight="medium" 
            style={[$greeting, { color: colors.textDim }]}
          >
            {getPersonalizedGreeting()}
          </Text>
        </Animated.View>

        {/* Main Value Proposition */}
        <Animated.View style={[contentStyle, $mainContent]}>
          <Text 
            size="lg" 
            weight="bold" 
            style={[$mainTitle, { color: colors.text }]}
          >
            {dynamicContent.title}
          </Text>
          
          <Text 
            size="sm" 
            weight="medium" 
            style={[$highlight, { color: colors.tint }]}
          >
            {dynamicContent.highlight}
          </Text>
        </Animated.View>

        {/* Benefits List */}
        <View style={[$benefitsContainer]}>
          {dynamicContent.benefits.map((benefit, index) => (
            <View
              key={index}
              style={[
                $benefitItem,
                { 
                  backgroundColor: colors.palette.neutral100,
                  borderColor: colors.border,
                }
              ]}
            >
              <View style={[$benefitIcon, { backgroundColor: `${colors.palette.neutral900}` }]}>
                {/* <Text size="md" style={{ color: colors.tint }}>✨</Text> */}
              </View>
              <Text 
                size="xs" 
                weight="medium"
                style={[
                  $benefitText, 
                  { color: colors.text }
                ]}
              >
                {benefit}
              </Text>
            </View>
          ))}
        </View>

        {/* Personalized Stats Preview */}
        <Animated.View style={[contentStyle, $statsContainer]}>
          <View style={[$statCard, { backgroundColor: colors.palette.neutral100 }]}>
            <View style={$statRow}>
              <Text size="sm" weight="medium" style={{ color: colors.textDim }}>
                Selected Goals:
              </Text>
              <Text size="sm" weight="bold" style={{ color: colors.palette.neutral900 }}>
                {onboardingData.goals.length} focus area{onboardingData.goals.length !== 1 ? 's' : ''}
              </Text>
            </View>
            <View style={$statRow}>
              <Text size="sm" weight="medium" style={{ color: colors.textDim }}>
                Music Styles:
              </Text>
              <Text size="sm" weight="bold" style={{ color: colors.palette.neutral900 }}>
                {onboardingData.musicPreferences.length} genre{onboardingData.musicPreferences.length !== 1 ? 's' : ''}
              </Text>
            </View>
            <View style={$statRow}>
              <Text size="sm" weight="medium" style={{ color: colors.textDim }}>
                Daily Time:
              </Text>
              <Text size="sm" weight="bold" style={{ color: colors.palette.neutral900 }}>
                {onboardingData.timeCommitment?.replace('_plus', '+') || 'Not set'}
              </Text>
            </View>
          </View>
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
            text="I'm Ready for This!"
            preset="filled"
            onPress={onNext}
            style={[
              $continueButton,
              { 
                backgroundColor: colors.palette.neutral900,
                shadowColor: colors.palette.neutral900,
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.3,
                shadowRadius: 16,
                elevation: 8,
                flex: 1,
              }
            ]}
            textStyle={{ 
              color: colors.palette.neutral100,
              fontSize: 18,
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
  position: 'relative',
}

const $backgroundAccent: ViewStyle = {
  position: 'absolute',
  top: -100,
  left: -100,
  right: -100,
  height: 300,
  borderRadius: 200,
  zIndex: -1,
}

const $contentContainer: ViewStyle = {
  flex: 1,
  paddingHorizontal: 20,
  paddingVertical: 32,
  justifyContent: 'space-between',
}

const $headerContainer: ViewStyle = {
  alignItems: 'center',
  marginBottom: 8,
}

const $greeting: TextStyle = {
  textAlign: 'center',
  lineHeight: 24,
}

const $mainContent: ViewStyle = {
  alignItems: 'center',
  marginBottom: 16,
}

const $mainTitle: TextStyle = {
  textAlign: 'center',
  marginBottom: 8,
  lineHeight: 40,
  letterSpacing: -0.5,
}

const $highlight: TextStyle = {
  textAlign: 'center',
  lineHeight: 28,
  fontStyle: 'italic',
}

const $benefitsContainer: ViewStyle = {
  marginBottom: 16,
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
  width: 32,
  height: 32,
  borderRadius: 16,
  alignItems: 'center',
  justifyContent: 'center',
  marginRight: 12,
}

const $benefitText: TextStyle = {
  flex: 1,
  lineHeight: 20,
}

const $statsContainer: ViewStyle = {
  marginBottom: 16,
}

const $statCard: ViewStyle = {
  padding: 20,
  borderRadius: 16,
  borderWidth: 1,
  borderColor: 'rgba(0,0,0,0.08)',
}

const $statRow: ViewStyle = {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 8,
}

const $bottomContainer: ViewStyle = {
  paddingHorizontal: 20,
  paddingBottom: 32,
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
  minHeight: 64,
  borderRadius: 16,
  flex: 1,
}

