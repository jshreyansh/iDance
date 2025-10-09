import React, { useEffect, useMemo } from 'react'
import { View, ViewStyle, ScrollView, Pressable } from 'react-native'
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
import { day1PlanTemplates } from '@/data/enhancedOnboardingData'
import { useEnhancedOnboarding } from '@/context/EnhancedOnboardingContext'

export function Day1PlanScreen({
  onNext
}: EnhancedOnboardingScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  const { onboardingData, generatePersonalizedPlan } = useEnhancedOnboarding()
  
  // Animation values
  const headerOpacity = useSharedValue(0)
  const planOpacity = useSharedValue(0)
  const stepsOpacity = useSharedValue(0)
  const statsOpacity = useSharedValue(0)
  const buttonOpacity = useSharedValue(0)

  // Animated styles
  const headerStyle = useAnimatedStyle(() => ({
    opacity: headerOpacity.value,
    transform: [{
      translateY: interpolate(headerOpacity.value, [0, 1], [30, 0])
    }]
  }))

  const planStyle = useAnimatedStyle(() => ({
    opacity: planOpacity.value,
    transform: [{
      translateY: interpolate(planOpacity.value, [0, 1], [20, 0])
    }]
  }))

  const stepsStyle = useAnimatedStyle(() => ({
    opacity: stepsOpacity.value,
  }))

  const statsStyle = useAnimatedStyle(() => ({
    opacity: statsOpacity.value,
    transform: [{
      translateY: interpolate(statsOpacity.value, [0, 1], [20, 0])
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
    planOpacity.value = withDelay(400, withSpring(1, { duration: 800 }))
    stepsOpacity.value = withDelay(600, withSpring(1, { duration: 1000 }))
    statsOpacity.value = withDelay(800, withSpring(1, { duration: 800 }))
    buttonOpacity.value = withDelay(1000, withSpring(1, { duration: 800 }))
  }, [])

  // Generate personalized plan
  const personalizedPlan = useMemo(() => {
    return generatePersonalizedPlan()
  }, [generatePersonalizedPlan])

  const getGreeting = () => {
    const name = onboardingData.name
    if (name) {
      return `Hi ${name} 👋, here's your Day 1`
    }
    return "Here's your Day 1 plan 👋"
  }

  const getWelcomeMessage = () => {
    const hasHipHop = onboardingData.musicPreferences.includes('hip_hop')
    const hasBollywood = onboardingData.musicPreferences.includes('bollywood')
    const hasHouse = onboardingData.musicPreferences.includes('house')
    const isBeginner = onboardingData.comfortLevel === 'total_beginner'
    const hasFitnessGoal = onboardingData.goals.includes('burn_calories')

    if (isBeginner && hasBollywood) {
      return "Perfect! Your Bollywood journey starts with these foundational moves."
    } else if (!isBeginner && hasHipHop) {
      return "Ready to level up! These moves will add serious style to your flow."
    } else if (hasFitnessGoal && hasHouse) {
      return "Let's sweat! These high-energy moves will get your heart pumping."
    } else {
      return "Your personalized dance journey begins with these carefully selected moves!"
    }
  }

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      <ScrollView 
        style={$scrollContainer}
        contentContainerStyle={$contentContainer}
        showsVerticalScrollIndicator={false}
        bounces={true}
      >
        {/* Header */}
        <Animated.View style={[headerStyle, $headerContainer]}>
          <Text 
            size="xl" 
            weight="bold" 
            style={[$greeting, { color: colors.text }]}
          >
            {getGreeting()}
          </Text>
          <Text 
            size="sm" 
            style={[$welcomeMessage, { color: colors.textDim }]}
          >
            {getWelcomeMessage()}
          </Text>
        </Animated.View>

        {/* Steps to Learn Today */}
        <Animated.View style={[stepsStyle, $sectionContainer]}>
          <Text 
            size="lg" 
            weight="bold" 
            style={[$sectionTitle, { color: colors.text }]}
          >
            Steps to Learn Today
          </Text>
          <View style={$stepsGrid}>
          {personalizedPlan.stepsToLearn.map((step, index) => (
            <View
              key={index}
              style={[
                $stepCard,
                {
                  backgroundColor: colors.palette.neutral100,
                  borderColor: colors.border,
                }
              ]}
            >
                <View style={[$stepHeader]}>
                  <View style={[
                    $stepNumber, 
                    { backgroundColor: colors.tint }
                  ]}>
                    <Text 
                      size="sm" 
                      weight="bold"
                      style={{ color: colors.palette.neutral100 }}
                    >
                      {index + 1}
                    </Text>
                  </View>
                  <Text 
                    size="md" 
                    weight="bold"
                    style={[
                      $stepTitle, 
                      { color: colors.text }
                    ]}
                  >
                    {step}
                  </Text>
                </View>
                <View style={[
                  $stepStatus,
                  { backgroundColor: `${colors.tint}15` }
                ]}>
                  <Text 
                    size="xs" 
                    weight="medium"
                    style={{ color: colors.tint }}
                  >
                    Sign in to Unlock
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </Animated.View>

        {/* Mini Choreography */}
        <Animated.View style={[planStyle, $sectionContainer]}>
          <Text 
            size="lg" 
            weight="bold" 
            style={[$sectionTitle, { color: colors.text }]}
          >
            Mini-Choreo
          </Text>
          <View style={[
            $choreoCard,
            { 
              backgroundColor: `${colors.tint}08`,
              borderColor: colors.tint,
            }
          ]}>
            <View style={$choreoHeader}>
              <Text size="xl">🔒</Text>
              <Text 
                size="md" 
                weight="bold"
                style={[
                  $choreoTitle, 
                  { color: colors.text }
                ]}
              >
                {personalizedPlan.miniChoreo}
              </Text>
            </View>
            <Text 
              size="sm" 
              style={[
                $choreoDescription, 
                { color: colors.textDim }
              ]}
            >
              Complete today's steps to unlock this choreography!
            </Text>
          </View>
        </Animated.View>

        {/* Fitness Track (if applicable) */}
        {personalizedPlan.fitnessTrack && (
          <Animated.View style={[planStyle, $sectionContainer]}>
            <Text 
              size="lg" 
              weight="bold" 
              style={[$sectionTitle, { color: colors.text }]}
            >
              Fitness Quick Start
            </Text>
            <Pressable style={[
              $fitnessCard,
              { 
                backgroundColor: colors.palette.neutral100,
                borderColor: '#10B981',
              }
            ]}>
              <View style={$fitnessHeader}>
                <View style={[
                  $fitnessIcon,
                  { backgroundColor: '#10B98115' }
                ]}>
                  <Text size="lg">🔥</Text>
                </View>
                <View style={$fitnessContent}>
                  <Text 
                    size="md" 
                    weight="bold"
                    style={[{ color: colors.text }]}
                  >
                    {personalizedPlan.fitnessTrack}
                  </Text>
                  <Text 
                    size="sm" 
                    style={[{ color: colors.textDim }]}
                  >
                    Optional cardio boost
                  </Text>
                </View>
                <View style={[
                  $playButton,
                  { backgroundColor: '#10B981' }
                ]}>
                  <Text 
                    size="sm" 
                    weight="bold"
                    style={{ color: colors.palette.neutral100 }}
                  >
                    ▶
                  </Text>
                </View>
              </View>
            </Pressable>
          </Animated.View>
        )}

        {/* Progress Stats */}
        <Animated.View style={[statsStyle, $statsContainer]}>
          <View style={$statsGrid}>
            <View style={[
              $statCard,
              { backgroundColor: colors.palette.neutral100 }
            ]}>
              <Text 
                size="lg" 
                weight="bold"
                style={{ color: colors.tint }}
              >
                Day 1
              </Text>
              <Text 
                size="xs" 
                style={{ color: colors.textDim }}
              >
                of {personalizedPlan.streakTarget}
              </Text>
              <Text 
                size="sm" 
                weight="medium"
                style={{ color: colors.text }}
              >
                Streak Target
              </Text>
            </View>

            <View style={[
              $statCard,
              { backgroundColor: colors.palette.neutral100 }
            ]}>
              <Text 
                size="lg" 
                weight="bold"
                style={{ color: colors.tint }}
              >
                0/{personalizedPlan.xpTarget}
              </Text>
              <Text 
                size="xs" 
                style={{ color: colors.textDim }}
              >
                XP Points
              </Text>
              <Text 
                size="sm" 
                weight="medium"
                style={{ color: colors.text }}
              >
                Next Unlock
              </Text>
            </View>
          </View>
        </Animated.View>

        {/* Unlocked Content */}
        <Animated.View style={[statsStyle, $sectionContainer]}>
          <Text 
            size="lg" 
            weight="bold" 
            style={[$sectionTitle, { color: colors.text }]}
          >
            🎁 Unlocked Content
          </Text>
          <View style={$unlockedGrid}>
            {personalizedPlan.unlockedContent.map((item, index) => (
              <View
                key={index}
                style={[
                  $unlockedItem,
                  { 
                    backgroundColor: colors.palette.neutral100,
                    borderColor: colors.border,
                  }
                ]}
              >
                {/* <Text size="md">✨</Text> */}
                <Text 
                  size="sm" 
                  weight="medium"
                  style={[
                    $unlockedText, 
                    { color: colors.text }
                  ]}
                >
                  {item}
                </Text>
              </View>
            ))}
          </View>
        </Animated.View>
      </ScrollView>

      {/* Start Learning Button */}
      <View style={[
        $bottomContainer,
        { 
          backgroundColor: `${colors.background}F5`, // 95% opacity background
          borderTopColor: colors.border,
        }
      ]}>
        <Button
          text="Sign in To Unlock"
          preset="filled"
          onPress={onNext}
          style={[
            $startButton,
            { 
              backgroundColor: colors.palette.neutral900,
              shadowColor: colors.palette.neutral900,
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.3,
              shadowRadius: 16,
              elevation: 8,
            }
          ]}
          textStyle={{ 
            color: colors.palette.neutral100,
            fontSize: 18,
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

const $scrollContainer: ViewStyle = {
  flex: 1,
}

const $contentContainer: ViewStyle = {
  paddingHorizontal: 20,
  paddingVertical: 32,
  paddingBottom: 100, // Extra space for button
}

const $headerContainer: ViewStyle = {
  alignItems: 'center',
  marginBottom: 32,
}

const $greeting: ViewStyle = {
  textAlign: 'center',
  marginBottom: 12,
  lineHeight: 32,
  letterSpacing: -0.3,
}

const $welcomeMessage: ViewStyle = {
  textAlign: 'center',
  lineHeight: 20,
  paddingHorizontal: 16,
}

const $sectionContainer: ViewStyle = {
  marginBottom: 32,
}

const $sectionTitle: ViewStyle = {
  marginBottom: 16,
  lineHeight: 28,
}

const $stepsGrid: ViewStyle = {
  gap: 12,
}

const $stepCard: ViewStyle = {
  padding: 16,
  borderRadius: 16,
  borderWidth: 1,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.1,
  shadowRadius: 8,
  elevation: 4,
}

const $stepHeader: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  marginBottom: 12,
}

const $stepNumber: ViewStyle = {
  width: 28,
  height: 28,
  borderRadius: 14,
  alignItems: 'center',
  justifyContent: 'center',
  marginRight: 12,
}

const $stepTitle: ViewStyle = {
  flex: 1,
  lineHeight: 20,
}

const $stepStatus: ViewStyle = {
  alignSelf: 'flex-start',
  paddingHorizontal: 12,
  paddingVertical: 6,
  borderRadius: 8,
}

const $choreoCard: ViewStyle = {
  padding: 20,
  borderRadius: 16,
  borderWidth: 2,
  borderStyle: 'dashed',
}

const $choreoHeader: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  marginBottom: 12,
}

const $choreoTitle: ViewStyle = {
  flex: 1,
  marginLeft: 12,
  lineHeight: 24,
}

const $choreoDescription: ViewStyle = {
  lineHeight: 18,
  fontStyle: 'italic',
}

const $fitnessCard: ViewStyle = {
  padding: 16,
  borderRadius: 16,
  borderWidth: 1,
}

const $fitnessHeader: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
}

const $fitnessIcon: ViewStyle = {
  width: 40,
  height: 40,
  borderRadius: 12,
  alignItems: 'center',
  justifyContent: 'center',
  marginRight: 12,
}

const $fitnessContent: ViewStyle = {
  flex: 1,
}

const $playButton: ViewStyle = {
  width: 32,
  height: 32,
  borderRadius: 16,
  alignItems: 'center',
  justifyContent: 'center',
}

const $statsContainer: ViewStyle = {
  marginBottom: 24,
}

const $statsGrid: ViewStyle = {
  flexDirection: 'row',
  gap: 16,
}

const $statCard: ViewStyle = {
  flex: 1,
  padding: 16,
  borderRadius: 16,
  alignItems: 'center',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.1,
  shadowRadius: 8,
  elevation: 4,
}

const $unlockedGrid: ViewStyle = {
  gap: 8,
}

const $unlockedItem: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  padding: 12,
  borderRadius: 12,
  borderWidth: 1,
}

const $unlockedText: ViewStyle = {
  marginLeft: 12,
  lineHeight: 18,
}

const $bottomContainer: ViewStyle = {
  position: 'absolute',
  bottom: 0,
  left: 0,
  right: 0,
  paddingHorizontal: 20,
  paddingVertical: 32,
  borderTopWidth: 1,
  shadowOffset: { width: 0, height: -4 },
  shadowOpacity: 0.1,
  shadowRadius: 8,
  elevation: 8,
}

const $startButton: ViewStyle = {
  minHeight: 64,
  borderRadius: 16,
}

