import React, { useEffect } from 'react'
import { View, ViewStyle, ScrollView, Pressable } from 'react-native'
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withDelay,
  interpolate
} from 'react-native-reanimated'
import { MaterialIcons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { EnhancedOnboardingScreenProps, ObstacleType } from '@/types/onboarding.types'
import { obstacleOptions } from '@/data/enhancedOnboardingData'
import { useEnhancedOnboarding } from '@/context/EnhancedOnboardingContext'

export function ObstacleIdentificationScreen({
  onNext,
  canProceed,
  onSkip
}: EnhancedOnboardingScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  const { onboardingData, toggleObstacle } = useEnhancedOnboarding()
  
  // Animation values
  const headerOpacity = useSharedValue(0)
  const cardsOpacity = useSharedValue(0)
  const buttonOpacity = useSharedValue(0)

  // Animated styles
  const headerStyle = useAnimatedStyle(() => ({
    opacity: headerOpacity.value,
    transform: [{
      translateY: interpolate(headerOpacity.value, [0, 1], [20, 0])
    }]
  }))

  const cardsStyle = useAnimatedStyle(() => ({
    opacity: cardsOpacity.value,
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
    cardsOpacity.value = withDelay(400, withSpring(1, { duration: 1000 }))
    buttonOpacity.value = withDelay(600, withSpring(1, { duration: 800 }))
  }, [])

  const handleObstacleToggle = (obstacleId: string) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    } catch (error) {
      // Silently fail if haptics not available
    }
    toggleObstacle(obstacleId as ObstacleType)
  }

  const selectedCount = onboardingData.obstacles.length
  const hasSelectedNone = onboardingData.obstacles.includes('none')

  // Get encouraging message based on selected obstacles
  const getEncouragingMessage = () => {
    if (hasSelectedNone) {
      return "Amazing mindset! You're ready to dive right in 🚀"
    }
    if (selectedCount === 0) return ""
    if (selectedCount === 1) {
      return "We've got you covered! Everyone faces challenges"
    }
    return `No worries! We'll help you overcome these ${selectedCount} challenges together`
  }

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <Animated.View style={[headerStyle, $headerContainer]}>
        <Text 
          size="xl" 
          weight="bold" 
          style={[$question, { color: colors.text }]}
        >
          What usually makes it hard for you to dance more?
        </Text>
        {/* <Text 
          size="xs" 
          style={[$subtitle, { color: colors.textDim }]}
        >
          No stress, everyone has these challenges. We'll help you break through.
        </Text> */}
      </Animated.View>

      {/* Obstacles List */}
      <View style={[$scrollContainer]}>
        <ScrollView 
          contentContainerStyle={$obstaclesContainer}
          showsVerticalScrollIndicator={false}
          bounces={true}
        >
          {obstacleOptions.map((obstacle, index) => {
            const isSelected = onboardingData.obstacles.includes(obstacle.id as ObstacleType)
            const isNoneOption = obstacle.id === 'none'
            
            return (
              <View
                key={obstacle.id}
                style={[
                  {
                    opacity: 1, // Set to 1 for visibility
                  }
                ]}
              >
                <Pressable
                  onPress={() => handleObstacleToggle(obstacle.id)}
                  style={({ pressed }) => [
                    $obstacleCard,
                    isNoneOption && $noneCard,
                    {
                      backgroundColor: colors.palette.neutral100,
                      borderColor: isSelected
                        ? colors.tint
                        : colors.border,
                      borderWidth: 1,
                      transform: [{ scale: pressed ? 0.98 : 1 }],
                    }
                  ]}
                >
                  <View style={$cardRow}>
                    {/* Icon/Emoji */}
                    {obstacle.emoji && (
                      <Text size="lg" style={$emoji}>{obstacle.emoji}</Text>
                    )}
                    {obstacle.icon && (
                      <MaterialIcons
                        name={obstacle.icon as any}
                        size={24}
                        color={colors.palette.neutral900}
                      />
                    )}

                    {/* Content */}
                    <View style={$cardContent}>
                      <Text
                        size="sm"
                        weight="bold"
                        style={[
                          $obstacleTitle,
                          { color: colors.text }
                        ]}
                      >
                        {obstacle.label}
                      </Text>
                    </View>

                    {/* Selection Indicator */}
                    {isSelected && (
                      <View style={[$selectedIndicator, { backgroundColor: colors.tint }]}>
                        <Text size="xs" weight="bold" style={{ color: colors.palette.neutral100 }}>
                          ✓
                        </Text>
                      </View>
                    )}
                  </View>
                </Pressable>
              </View>
            )
          })}
        </ScrollView>
      </View>

      {/* Encouraging Message & Continue Button */}
      <Animated.View style={[buttonStyle, $bottomContainer]}>
        {selectedCount > 0 && (
          <View style={[$encouragingMessage, { backgroundColor: `${colors.tint}15` }]}>
            <Text 
              size="xs" 
              weight="medium"
              style={[{ color: colors.tint, textAlign: 'center' }]}
            >
              {getEncouragingMessage()}
            </Text>
          </View>
        )}
        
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
  marginBottom: 24,
  paddingHorizontal: 4,
}

const $question: ViewStyle = {
  textAlign: 'left',
  marginBottom: 12,
  lineHeight: 40,
  letterSpacing: -0.3,
}

const $subtitle: ViewStyle = {
  textAlign: 'left',
  lineHeight: 20,
  paddingHorizontal: 8,
}

const $scrollContainer: ViewStyle = {
  flex: 1,
}

const $obstaclesContainer: ViewStyle = {
  paddingBottom: 20,
}

const $obstacleCard: ViewStyle = {
  marginBottom: 12,
  borderRadius: 12,
  paddingVertical: 24,
  paddingHorizontal: 10,
  position: 'relative',
}

const $noneCard: ViewStyle = {
  marginTop: 8,
  borderStyle: 'dashed',
}

const $cardRow: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12,
}

const $cardContent: ViewStyle = {
  flex: 1,
}

const $emojiContainer: ViewStyle = {
  width: 36,
  height: 36,
  borderRadius: 10,
  alignItems: 'center',
  justifyContent: 'center',
  marginRight: 12,
}

const $emoji: ViewStyle = {
  // No additional styles needed
}

const $obstacleTitle: ViewStyle = {
  marginBottom: 4,
  lineHeight: 18,
}

const $obstacleDescription: ViewStyle = {
  lineHeight: 16,
}

const $selectedIndicator: ViewStyle = {
  width: 24,
  height: 24,
  borderRadius: 12,
  alignItems: 'center',
  justifyContent: 'center',
}

const $bottomContainer: ViewStyle = {
  paddingTop: 16,
  paddingBottom: 24,
  borderTopWidth: 1,
  borderTopColor: 'rgba(0,0,0,0.08)',
}

const $encouragingMessage: ViewStyle = {
  paddingVertical: 8,
  paddingHorizontal: 20,
  borderRadius: 12,
  marginBottom: 16,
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

