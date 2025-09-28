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
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { EnhancedOnboardingScreenProps, GoalType } from '@/types/onboarding.types'
import { goalOptions } from '@/data/enhancedOnboardingData'
import { useEnhancedOnboarding } from '@/context/EnhancedOnboardingContext'

export function GoalSelectionScreen({
  onNext,
  canProceed
}: EnhancedOnboardingScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  const { onboardingData, toggleGoal } = useEnhancedOnboarding()
  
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
    const animateIn = () => {
      headerOpacity.value = withDelay(200, withSpring(1, { duration: 800 }))
      cardsOpacity.value = withDelay(400, withSpring(1, { duration: 1000 }))
      buttonOpacity.value = withDelay(600, withSpring(1, { duration: 800 }))
    }
    
    animateIn()
  }, [headerOpacity, cardsOpacity, buttonOpacity])

  const handleGoalToggle = (goalId: string) => {
    toggleGoal(goalId as GoalType)
  }

  const selectedCount = onboardingData.goals.length

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <Animated.View style={[headerStyle, $headerContainer]}>
        <Text 
          size="lg" 
          weight="bold" 
          style={[$question, { color: colors.text }]}
        >
          What do you want to achieve with DanSync?
        </Text>
        {/* <Text 
          size="xs" 
          style={[$subtitle, { color: colors.textDim }]}
        >
          Choose all that feel true. This helps us design your dance path.
        </Text> */}
      </Animated.View>

      {/* Goals Grid */}
      <View style={[$scrollContainer]}>
        <ScrollView 
          contentContainerStyle={$goalsContainer}
          showsVerticalScrollIndicator={false}
          bounces={true}
        >
          {goalOptions && goalOptions.length > 0 ? goalOptions.map((goal, index) => {
            const isSelected = onboardingData.goals.includes(goal.id as GoalType)
            
            return (
              <View
                key={goal.id}
                style={[
                  { 
                    opacity: 1, // Temporarily set to 1 for debugging
                  }
                ]}
              >
                <Pressable
                  onPress={() => handleGoalToggle(goal.id)}
                  style={({ pressed }) => [
                    $goalCard,
                    {
                      backgroundColor: isSelected 
                        ? `${goal.color}15` 
                        : colors.palette.neutral100,
                      borderColor: isSelected 
                        ? goal.color 
                        : colors.border,
                      borderWidth: isSelected ? 2 : 1,
                      transform: [{ scale: pressed ? 0.98 : 1 }],
                      shadowColor: isSelected ? goal.color : colors.palette.neutral400,
                      shadowOffset: { width: 0, height: isSelected ? 8 : 4 },
                      shadowOpacity: isSelected ? 0.3 : 0.1,
                      shadowRadius: isSelected ? 16 : 8,
                      elevation: isSelected ? 8 : 4,
                    }
                  ]}
                >
                  {/* Emoji & Selection Indicator */}
                  <View style={$cardHeader}>
                    <View style={[
                      $emojiContainer,
                      { backgroundColor: isSelected ? `${goal.color}20` : colors.palette.neutral200 }
                    ]}>
                      {goal.emoji && (
                        <Text size="lg" style={$emoji}>{goal.emoji}</Text>
                      )}
                      {goal.icon && (
                        <MaterialIcons 
                          name={goal.icon as any} 
                          size={24} 
                          color={isSelected ? goal.color : colors.textDim}
                        />
                      )}
                    </View>
                    {isSelected && (
                      <View style={[$selectedIndicator, { backgroundColor: goal.color }]}>
                        <Text size="xs" weight="bold" style={{ color: colors.palette.neutral100 }}>
                          ✓
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Content */}
                  <View style={$cardContent}>
                    <Text 
                      size="sm" 
                      weight="bold" 
                      style={[
                        $goalTitle, 
                        { color: isSelected ? goal.color : colors.text }
                      ]}
                    >
                      {goal.label}
                    </Text>
                    <Text 
                      size="xs" 
                      style={[
                        $goalDescription, 
                        { color: colors.textDim }
                      ]}
                    >
                      {goal.description}
                    </Text>
                  </View>
                </Pressable>
              </View>
            )
          }) : (
            <View style={$debugContainer}>
              <Text size="md" style={{ color: colors.text }}>
                No goal options available. Check data import.
              </Text>
            </View>
          )}
        </ScrollView>
      </View>

      {/* Selection Counter & Continue Button */}
      <Animated.View style={[buttonStyle, $bottomContainer]}>
        {selectedCount > 0 && (
          <View style={[$selectionCounter, { backgroundColor: `${colors.tint}15` }]}>
            <Text 
              size="xs" 
              weight="medium"
              style={[{ color: colors.tint }]}
            >
              {selectedCount} goal{selectedCount !== 1 ? 's' : ''} selected ✨
            </Text>
          </View>
        )}
        
        <Button
          text="Continue"
          preset="filled"
          onPress={onNext}
          disabled={!canProceed}
          style={[
            $continueButton,
            { 
              backgroundColor: canProceed ? colors.tint : colors.palette.neutral300,
              opacity: canProceed ? 1 : 0.6,
              shadowColor: canProceed ? colors.tint : 'transparent',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: canProceed ? 0.3 : 0,
              shadowRadius: 12,
              elevation: canProceed ? 6 : 0,
            }
          ]}
          textStyle={{ 
            color: canProceed ? colors.palette.neutral100 : colors.textDim,
            fontSize: 16,
            fontWeight: 'bold'
          }}
        />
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
  marginBottom: 6,
  paddingHorizontal: 4,
}

const $question: ViewStyle = {
  textAlign: 'center',
  marginBottom: 12,
  lineHeight: 32,
  letterSpacing: -0.3,
}

const $subtitle: ViewStyle = {
  textAlign: 'center',
  lineHeight: 20,
  paddingHorizontal: 12,
}

const $scrollContainer: ViewStyle = {
  flex: 1,
}

const $goalsContainer: ViewStyle = {
  paddingBottom: 20,
}

const $goalCard: ViewStyle = {
  marginBottom: 12,
  borderRadius: 12,
  padding: 14,
  position: 'relative',
}

const $cardHeader: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 8,
}

const $emojiContainer: ViewStyle = {
  width: 40,
  height: 40,
  borderRadius: 10,
  alignItems: 'center',
  justifyContent: 'center',
}

const $emoji: ViewStyle = {
  // No additional styles needed
}

const $selectedIndicator: ViewStyle = {
  width: 24,
  height: 24,
  borderRadius: 12,
  alignItems: 'center',
  justifyContent: 'center',
}

const $cardContent: ViewStyle = {
  // No additional styles needed
}

const $goalTitle: ViewStyle = {
  marginBottom: 4,
  lineHeight: 18,
}

const $goalDescription: ViewStyle = {
  lineHeight: 16,
}

const $bottomContainer: ViewStyle = {
  paddingTop: 8,
  borderTopWidth: 1,
  borderTopColor: 'rgba(0,0,0,0.08)',
}

const $selectionCounter: ViewStyle = {
  alignItems: 'center',
  paddingVertical: 8,
  paddingHorizontal: 20,
  borderRadius: 12,
  marginBottom: 16,
}

const $continueButton: ViewStyle = {
  minHeight: 56,
  borderRadius: 16,
}

