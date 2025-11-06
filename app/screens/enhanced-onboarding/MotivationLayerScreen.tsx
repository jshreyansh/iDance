import React, { useEffect } from 'react'
import { View, ViewStyle } from 'react-native'
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withDelay,
  interpolate,
  withSequence,
  withTiming
} from 'react-native-reanimated'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { EnhancedOnboardingScreenProps } from '@/types/onboarding.types'
import { motivationData } from '@/data/enhancedOnboardingData'

export function MotivationLayerScreen({
  onNext,
  onSkip
}: EnhancedOnboardingScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  
  // Animation values
  const headerOpacity = useSharedValue(0)
  const scrollingCardOpacity = useSharedValue(0)
  const scrollingCardScale = useSharedValue(0.8)
  const vsOpacity = useSharedValue(0)
  const dancingCardOpacity = useSharedValue(0)
  const dancingCardScale = useSharedValue(0.8)
  const quoteOpacity = useSharedValue(0)
  const buttonOpacity = useSharedValue(0)

  // Animated styles
  const headerStyle = useAnimatedStyle(() => ({
    opacity: headerOpacity.value,
    transform: [{
      translateY: interpolate(headerOpacity.value, [0, 1], [20, 0])
    }]
  }))

  const scrollingCardStyle = useAnimatedStyle(() => ({
    opacity: scrollingCardOpacity.value,
    transform: [
      { scale: scrollingCardScale.value },
      { translateX: interpolate(scrollingCardOpacity.value, [0, 1], [-30, 0]) }
    ]
  }))

  const vsStyle = useAnimatedStyle(() => ({
    opacity: vsOpacity.value,
    transform: [{ scale: vsOpacity.value }]
  }))

  const dancingCardStyle = useAnimatedStyle(() => ({
    opacity: dancingCardOpacity.value,
    transform: [
      { scale: dancingCardScale.value },
      { translateX: interpolate(dancingCardOpacity.value, [0, 1], [30, 0]) }
    ]
  }))

  const quoteStyle = useAnimatedStyle(() => ({
    opacity: quoteOpacity.value,
    transform: [{
      translateY: interpolate(quoteOpacity.value, [0, 1], [20, 0])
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
      headerOpacity.value = withDelay(200, withSpring(1, { duration: 800 }))
      
      // Scrolling card animation
      scrollingCardOpacity.value = withDelay(600, withSpring(1, { duration: 800 }))
      scrollingCardScale.value = withDelay(600, withSpring(1, { duration: 800 }))
      
      // VS animation
      vsOpacity.value = withDelay(1000, withSpring(1, { duration: 600 }))
      
      // Dancing card animation
      dancingCardOpacity.value = withDelay(1200, withSpring(1, { duration: 800 }))
      dancingCardScale.value = withDelay(1200, withSpring(1, { duration: 800 }))
      
      // Quote and button
      quoteOpacity.value = withDelay(1600, withSpring(1, { duration: 800 }))
      buttonOpacity.value = withDelay(2000, withSpring(1, { duration: 800 }))
    }

    animateIn()
  }, [])

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      <View style={$contentContainer}>
        {/* Header */}
        <Animated.View style={[headerStyle, $headerContainer]}>
          <Text 
            size="lg" 
            weight="bold" 
            style={[$title, { color: colors.text }]}
          >
            Why just scroll when you can groove?
          </Text>
        </Animated.View>

        {/* Comparison Cards - Side by Side */}
        <View style={$comparisonContainer}>
          <View style={$cardsRow}>
            {/* Scrolling Card */}
            <Animated.View style={[scrollingCardStyle, $cardHalf]}>
              <View style={[
                $comparisonCard, 
                $scrollingCard,
                { 
                  backgroundColor: colors.palette.neutral100,
                  borderColor: motivationData.scrolling.color,
                  shadowColor: motivationData.scrolling.color,
                }
              ]}>
                <View style={[$emojiCircle, { backgroundColor: `${motivationData.scrolling.color}15` }]}>
                  <Text size="xl" style={$cardEmoji}>
                    {motivationData.scrolling.emoji}
                  </Text>
                </View>
                <Text 
                  size="sm" 
                  weight="bold"
                  style={[
                    $cardTime, 
                    { color: colors.text }
                  ]}
                >
                  10 minutes/day
                </Text>
                <Text 
                  size="xs" 
                  weight="medium"
                  style={[
                    $cardSubtext, 
                    { color: colors.textDim }
                  ]}
                >
                  scrolling
                </Text>
                <View style={[$resultContainer, $negativeResult]}>
                  <Text 
                    size="xs" 
                    weight="bold"
                    style={[
                      $resultText, 
                      { color: motivationData.scrolling.color }
                    ]}
                  >
                    Zero growth
                  </Text>
                </View>
              </View>
            </Animated.View>

            {/* Dancing Card */}
            <Animated.View style={[dancingCardStyle, $cardHalf]}>
              <View style={[
                $comparisonCard, 
                $dancingCard,
                { 
                  backgroundColor: `${motivationData.dancing.color}08`,
                  borderColor: motivationData.dancing.color,
                  shadowColor: motivationData.dancing.color,
                }
              ]}>
                <View style={[$emojiCircle, { backgroundColor: `${motivationData.dancing.color}20` }]}>
                  <Text size="xl" style={$cardEmoji}>
                    {motivationData.dancing.emoji}
                  </Text>
                </View>
                <Text 
                  size="sm" 
                  weight="bold"
                  style={[
                    $cardTime, 
                    { color: colors.text }
                  ]}
                >
                  10 minutes/day
                </Text>
                <Text 
                  size="xs" 
                  weight="medium"
                  style={[
                    $cardSubtext, 
                    { color: colors.textDim }
                  ]}
                >
                  dancing
                </Text>
                <View style={[$resultContainer, $positiveResult]}>
                  <Text 
                    size="xs" 
                    weight="bold"
                    style={[
                      $resultText, 
                      { color: motivationData.dancing.color }
                    ]}
                  >
                    Mental Wellbeing
                  </Text>
                </View>
              </View>
            </Animated.View>
          </View>

          {/* VS Indicator - Positioned between cards */}
          <Animated.View style={[vsStyle, $vsContainer]}>
            <View style={[
              $vsCircle,
              { 
                backgroundColor: colors.tint,
                shadowColor: colors.tint,
              }
            ]}>
              <Text 
                size="md" 
                weight="bold" 
                style={[
                  $vsText, 
                  { 
                    color: colors.palette.neutral100,
                  }
                ]}
              >
                VS
              </Text>
            </View>
          </Animated.View>
        </View>

        {/* Motivational Quote */}
        <Animated.View style={[quoteStyle, $quoteContainer]}>
          <View style={[
            $quoteBubble, 
            { 
              backgroundColor: `${colors.tint}08`,
              borderColor: `${colors.tint}20`,
            }
          ]}>
            <Text 
              size="xs" 
              style={[
                $quoteText, 
                { color: colors.text }
              ]}
            >
              {motivationData.quote}
            </Text>
          </View>
        </Animated.View>

        {/* Growth Visualization */}
        <Animated.View style={[quoteStyle, $growthContainer]}>
          <View style={$growthBar}>
            <View style={[$growthSegment, $scrollingSegment, { backgroundColor: motivationData.scrolling.color }]} />
            <View style={[$growthSegment, $dancingSegment, { backgroundColor: motivationData.dancing.color }]} />
          </View>
          <View style={$growthLabels}>
            <Text size="xs" style={{ color: motivationData.scrolling.color, fontWeight: 'bold' }}>
              Scrolling
            </Text>
            <Text size="xs" style={{ color: motivationData.dancing.color, fontWeight: 'bold' }}>
              Dancing
            </Text>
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
            text="Let's Make the Switch!"
            preset="filled"
            onPress={onNext}
            style={[
              $continueButton,
              { 
                backgroundColor: motivationData.dancing.color,
                shadowColor: motivationData.dancing.color,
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
}

const $contentContainer: ViewStyle = {
  flex: 1,
  paddingHorizontal: 20,
  paddingVertical: 32,
  justifyContent: 'space-between',
}

const $headerContainer: ViewStyle = {
  alignItems: 'center',
  marginBottom: 48,
  paddingHorizontal: 20,
}

const $title: ViewStyle = {
  textAlign: 'center',
  lineHeight: 32,
  letterSpacing: -0.5,
}

const $comparisonContainer: ViewStyle = {
  alignItems: 'center',
  marginBottom: 32,
  position: 'relative',
}

const $cardsRow: ViewStyle = {
  flexDirection: 'row',
  width: '100%',
  justifyContent: 'space-between',
  paddingHorizontal: 16,
}

const $cardHalf: ViewStyle = {
  width: '46%',
}

const $comparisonCard: ViewStyle = {
  padding: 20,
  borderRadius: 20,
  borderWidth: 2,
  alignItems: 'center',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.2,
  shadowRadius: 16,
  elevation: 8,
  minHeight: 180,
  justifyContent: 'space-evenly',
}

const $scrollingCard: ViewStyle = {
  // Additional styling for scrolling card
}

const $dancingCard: ViewStyle = {
  // Additional styling for dancing card
}

const $emojiCircle: ViewStyle = {
  width: 56,
  height: 56,
  borderRadius: 28,
  alignItems: 'center',
  justifyContent: 'center',
  marginBottom: 12,
}

const $cardEmoji: ViewStyle = {
  // No additional styles needed
}

const $cardTime: ViewStyle = {
  textAlign: 'center',
  marginBottom: 2,
}

const $cardSubtext: ViewStyle = {
  textAlign: 'center',
  marginBottom: 16,
}

const $resultContainer: ViewStyle = {
  paddingHorizontal: 16,
  paddingVertical: 10,
  borderRadius: 12,
  alignItems: 'center',
  width: '100%',
}

const $negativeResult: ViewStyle = {
  backgroundColor: 'rgba(107, 114, 128, 0.1)',
}

const $positiveResult: ViewStyle = {
  backgroundColor: 'rgba(16, 185, 129, 0.1)',
}

const $resultText: ViewStyle = {
  textAlign: 'center',
  lineHeight: 20,
}

const $vsContainer: ViewStyle = {
  position: 'absolute',
  top: '50%',
  left: '45%',
  transform: [{ translateX: -24 }, { translateY: -24 }],
  zIndex: 10,
}

const $vsCircle: ViewStyle = {
  width: 48,
  height: 48,
  borderRadius: 24,
  alignItems: 'center',
  justifyContent: 'center',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 8,
  elevation: 6,
}

const $vsText: ViewStyle = {
  textAlign: 'center',
}

const $quoteContainer: ViewStyle = {
  alignItems: 'center',
  marginBottom: 24,
  paddingHorizontal: 16,
}

const $quoteBubble: ViewStyle = {
  padding: 20,
  borderRadius: 16,
  borderWidth: 1,
  width: '100%',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.08,
  shadowRadius: 12,
  elevation: 4,
}

const $quoteText: ViewStyle = {
  textAlign: 'center',
  lineHeight: 22,
  fontStyle: 'italic',
}

const $growthContainer: ViewStyle = {
  alignItems: 'center',
  marginBottom: 16,
}

const $growthBar: ViewStyle = {
  flexDirection: 'row',
  height: 8,
  width: '80%',
  borderRadius: 4,
  overflow: 'hidden',
  marginBottom: 8,
}

const $growthSegment: ViewStyle = {
  height: '100%',
}

const $scrollingSegment: ViewStyle = {
  width: '20%',
}

const $dancingSegment: ViewStyle = {
  width: '80%',
}

const $growthLabels: ViewStyle = {
  flexDirection: 'row',
  justifyContent: 'space-between',
  width: '80%',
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

