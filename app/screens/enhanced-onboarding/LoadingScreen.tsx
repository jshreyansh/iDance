import React, { useEffect, useRef } from 'react'
import { View, ViewStyle } from 'react-native'
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withDelay,
  interpolate,
  withRepeat,
  withTiming,
  withSequence,
  Easing
} from 'react-native-reanimated'
import { MaterialIcons } from '@expo/vector-icons'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { EnhancedOnboardingScreenProps } from '@/types/onboarding.types'
import { useEnhancedOnboarding } from '@/context/EnhancedOnboardingContext'

export function LoadingScreen({
  onNext
}: EnhancedOnboardingScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  const { onboardingData, currentStep } = useEnhancedOnboarding()
  
  // Animation values
  const logoScale = useSharedValue(0.8)
  const logoRotation = useSharedValue(0)
  const titleOpacity = useSharedValue(0)
  const progressOpacity = useSharedValue(0)
  const stageOpacity = useSharedValue(0)
  const dotsAnimation = useSharedValue(0)

  // Animated styles
  const logoStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: logoScale.value },
      { rotate: `${logoRotation.value}deg` }
    ]
  }))

  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
    transform: [{
      translateY: interpolate(titleOpacity.value, [0, 1], [20, 0])
    }]
  }))

  const progressStyle = useAnimatedStyle(() => ({
    opacity: progressOpacity.value,
  }))

  const stageStyle = useAnimatedStyle(() => ({
    opacity: stageOpacity.value,
    transform: [{
      translateY: interpolate(stageOpacity.value, [0, 1], [10, 0])
    }]
  }))

  const dotsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(dotsAnimation.value, [0, 1], [0.3, 1])
  }))

  // Loading stages
  const loadingStages = [
    "Analyzing your goals",
    "Matching your style preferences", 
    "Calibrating difficulty levels",
    "Unlocking your Day-1 plan",
    "Personalizing your experience"
  ]

  const [currentStage, setCurrentStage] = React.useState(0)
  const hasProceededRef = useRef(false)
  const onNextRef = useRef(onNext)
  const currentStepRef = useRef(currentStep)

  // Keep refs updated
  useEffect(() => {
    onNextRef.current = onNext
    currentStepRef.current = currentStep
  }, [onNext, currentStep])

  // Start animations and stage progression
  useEffect(() => {
    // Only proceed if we're on step 8 (LoadingScreen) when component mounts
    if (currentStep !== 8) {
      console.log(`⏭️ LoadingScreen: Skipping setup - currentStep is ${currentStep}, not 8`)
      return
    }
    
    console.log('🔄 LoadingScreen: Setting up animations and timer for step 8')
    
    // Reset flag when component mounts
    hasProceededRef.current = false
    
    // Initial animations
    logoScale.value = withSpring(1, { duration: 800 })
    titleOpacity.value = withDelay(300, withSpring(1, { duration: 800 }))
    progressOpacity.value = withDelay(600, withSpring(1, { duration: 800 }))
    
    // Continuous logo rotation
    logoRotation.value = withRepeat(
      withTiming(360, { duration: 3000, easing: Easing.linear }),
      -1,
      false
    )
    
    // Dots animation
    dotsAnimation.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 500 }),
        withTiming(0.3, { duration: 500 })
      ),
      -1,
      true
    )

    // Stage progression
    const stageInterval = setInterval(() => {
      setCurrentStage((prev) => {
        const nextStage = (prev + 1) % loadingStages.length
        
        // Animate stage change
        stageOpacity.value = withSequence(
          withTiming(0, { duration: 200 }),
          withTiming(1, { duration: 400 })
        )
        
        return nextStage
      })
    }, 1500)

    // Auto-proceed after loading simulation
    const proceedTimer = setTimeout(() => {
      // Use ref to get current value (not stale closure)
      const currentStepValue = currentStepRef.current
      // Double-check we're still on step 8 before proceeding
      if (!hasProceededRef.current && currentStepValue === 8) {
        console.log('✅ LoadingScreen: Timer fired, proceeding to next step')
        hasProceededRef.current = true
        onNextRef.current()
      } else {
        console.log(`⏭️ LoadingScreen: Timer fired but skipping - hasProceeded: ${hasProceededRef.current}, currentStep: ${currentStepValue}`)
      }
    }, 8000) // 8 seconds total loading time

    return () => {
      console.log('🧹 LoadingScreen: Cleaning up timers')
      clearInterval(stageInterval)
      clearTimeout(proceedTimer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // Only run once on mount - use refs to check current step in timer

  const getPersonalizedTitle = () => {
    return "Building your personalized dance path…"
  }

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Background Gradient */}
      <View style={[
        $backgroundGradient, 
        { backgroundColor: `${colors.tint}05` }
      ]} />
      
      <View style={$contentContainer}>
        {/* Animated Logo/Icon */}
        <Animated.View style={[logoStyle, $logoContainer]}>
          <View style={[
            $logoCircle, 
            { 
              backgroundColor: `${colors.tint}15`,
              borderColor: colors.tint,
            }
          ]}>
            <MaterialIcons name="smart-toy" size={48} color={colors.tint} />
          </View>
          
          {/* Orbital Elements */}
          <View style={[
            $orbitalElement, 
            $orbital1,
            { backgroundColor: colors.tint }
          ]} />
          <View style={[
            $orbitalElement, 
            $orbital2,
            { backgroundColor: `${colors.tint}60` }
          ]} />
          <View style={[
            $orbitalElement, 
            $orbital3,
            { backgroundColor: `${colors.tint}40` }
          ]} />
        </Animated.View>

        {/* Title */}
        <Animated.View style={[titleStyle, $titleContainer]}>
          <Text 
            size="lg" 
            weight="bold" 
            style={[
              $title, 
              { color: colors.text }
            ]}
          >
            {getPersonalizedTitle()}
          </Text>
        </Animated.View>

        {/* Progress Indicators */}
        <Animated.View style={[progressStyle, $progressContainer]}>
          {/* Current Stage */}
          <Animated.View style={[stageStyle, $stageContainer]}>
            <Text 
              size="md" 
              weight="medium"
              style={[
                $currentStage, 
                { color: colors.tint }
              ]}
            >
              {loadingStages[currentStage]}
            </Text>
            <Animated.View style={[dotsStyle]}>
              <Text 
                size="md" 
                style={[
                  $loadingDots, 
                  { color: colors.tint }
                ]}
              >
                ⋯
              </Text>
            </Animated.View>
          </Animated.View>

          {/* Progress Bar */}
          <View style={[
            $progressBarContainer, 
            { backgroundColor: `${colors.tint}20` }
          ]}>
            <Animated.View style={[
              $progressBar,
              { 
                backgroundColor: colors.tint,
                width: `${((currentStage + 1) / loadingStages.length) * 100}%`
              }
            ]} />
          </View>

          {/* Stage List */}
          <View style={$stagesList}>
            {loadingStages.map((stage, index) => (
              <View key={index} style={$stageItem}>
                <View style={[
                  $stageIndicator,
                  {
                    backgroundColor: index <= currentStage ? colors.tint : `${colors.tint}30`
                  }
                ]}>
                  {index < currentStage && (
                    <Text size="xs" style={{ color: colors.palette.neutral100 }}>
                      ✓
                    </Text>
                  )}
                </View>
                <Text 
                  size="xs" 
                  style={[
                    $stageText,
                    { 
                      color: index <= currentStage ? colors.text : colors.textDim,
                      fontWeight: index === currentStage ? 'bold' : 'normal'
                    }
                  ]}
                >
                  {stage}
                </Text>
              </View>
            ))}
          </View>
        </Animated.View>

        {/* Fun Fact */}
        <Animated.View style={[progressStyle, $funFactContainer]}>
          <View style={[
            $funFactCard, 
            { 
              backgroundColor: colors.palette.neutral100,
              borderColor: colors.border,
            }
          ]}>
            <Text size="xs" style={{ color: colors.textDim }}>💡 Fun Fact</Text>
            <Text 
              size="xs" 
              style={[
                $funFactText, 
                { color: colors.text }
              ]}
            >
              Dancing for just 10 minutes can boost your mood for up to 12 hours!
            </Text>
          </View>
        </Animated.View>
      </View>
    </View>
  )
}

const $container: ViewStyle = {
  flex: 1,
  position: 'relative',
}

const $backgroundGradient: ViewStyle = {
  position: 'absolute',
  top: -200,
  left: -200,
  right: -200,
  height: 600,
  borderRadius: 300,
}

const $contentContainer: ViewStyle = {
  flex: 1,
  paddingHorizontal: 20,
  paddingVertical: 60,
  alignItems: 'center',
  justifyContent: 'space-between',
}

const $logoContainer: ViewStyle = {
  alignItems: 'center',
  justifyContent: 'center',
  position: 'relative',
  width: 120,
  height: 120,
}

const $logoCircle: ViewStyle = {
  width: 80,
  height: 80,
  borderRadius: 40,
  borderWidth: 3,
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 2,
}

const $logoEmoji: ViewStyle = {
  // Emoji styling
}

const $orbitalElement: ViewStyle = {
  position: 'absolute',
  width: 8,
  height: 8,
  borderRadius: 4,
}

const $orbital1: ViewStyle = {
  top: 10,
  right: 20,
}

const $orbital2: ViewStyle = {
  bottom: 15,
  left: 15,
}

const $orbital3: ViewStyle = {
  top: 30,
  left: 5,
}

const $titleContainer: ViewStyle = {
  alignItems: 'center',
  marginVertical: 32,
}

const $title: ViewStyle = {
  textAlign: 'center',
  lineHeight: 28,
  paddingHorizontal: 20,
}

const $progressContainer: ViewStyle = {
  width: '100%',
  alignItems: 'center',
}

const $stageContainer: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  marginBottom: 24,
}

const $currentStage: ViewStyle = {
  marginRight: 8,
}

const $loadingDots: ViewStyle = {
  // Dots styling
}

const $progressBarContainer: ViewStyle = {
  width: '80%',
  height: 6,
  borderRadius: 3,
  marginBottom: 32,
  overflow: 'hidden',
}

const $progressBar: ViewStyle = {
  height: '100%',
  borderRadius: 3,
}

const $stagesList: ViewStyle = {
  width: '100%',
  paddingHorizontal: 20,
}

const $stageItem: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  marginBottom: 12,
}

const $stageIndicator: ViewStyle = {
  width: 16,
  height: 16,
  borderRadius: 8,
  marginRight: 12,
  alignItems: 'center',
  justifyContent: 'center',
}

const $stageText: ViewStyle = {
  flex: 1,
  lineHeight: 18,
}

const $funFactContainer: ViewStyle = {
  width: '100%',
  alignItems: 'center',
}

const $funFactCard: ViewStyle = {
  padding: 16,
  borderRadius: 12,
  borderWidth: 1,
  maxWidth: '90%',
  alignItems: 'center',
}

const $funFactText: ViewStyle = {
  textAlign: 'center',
  marginTop: 6,
  lineHeight: 18,
}

