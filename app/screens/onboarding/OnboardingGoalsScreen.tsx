import React from 'react'
import { View, ViewStyle, ScrollView } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { OnboardingOptionCard } from '@/components/OnboardingOptionCard'
import { OnboardingData, GoalType } from '@/types/onboarding.types'

interface OnboardingGoalsScreenProps {
  onNext: () => void
  onPrevious: () => void
  onUpdate: (key: keyof OnboardingData, value: any) => void
  currentData: OnboardingData
  canProceed: boolean
  onSkip: () => void
}

const goalOptions = [
  {
    id: 'learn_steps',
    label: 'Learn Steps',
    icon: 'school',
    description: 'Master individual dance moves'
  },
  {
    id: 'get_fit',
    label: 'Get Fit',
    icon: 'fitness-center',
    description: 'Dance my way to fitness'
  },
  {
    id: 'master_choreo',
    label: 'Master Choreo',
    icon: 'track-changes',
    description: 'Perfect complete routines'
  },
  {
    id: 'explore_styles',
    label: 'Explore Styles',
    icon: 'public',
    description: 'Discover new dance genres'
  },
  {
    id: 'just_fun',
    label: 'Just Fun',
    icon: 'mood',
    description: 'Dance for pure enjoyment'
  }
]

export function OnboardingGoalsScreen({
  onNext,
  onUpdate,
  currentData,
  canProceed
}: OnboardingGoalsScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()

  const handleSelection = (optionId: string) => {
    const currentGoals = currentData.goals || []
    const goalType = optionId as GoalType
    
    if (currentGoals.includes(goalType)) {
      // Remove if already selected
      const newGoals = currentGoals.filter(goal => goal !== goalType)
      onUpdate('goals', newGoals)
    } else {
      // Add to selection
      const newGoals = [...currentGoals, goalType]
      onUpdate('goals', newGoals)
    }
  }

  const getPersonalizedMessage = (goals: GoalType[]) => {
    if (goals.length === 0) return ""
    
    if (goals.includes('get_fit') && goals.includes('just_fun')) {
      return "Perfect combo! We'll make fitness feel like play with energetic, fun routines."
    }
    if (goals.includes('master_choreo') && goals.includes('learn_steps')) {
      return "Great approach! We'll build your foundation with steps, then combine them into full choreographies."
    }
    if (goals.includes('explore_styles')) {
      return "Adventure awaits! We'll introduce you to diverse dance styles from around the world."
    }
    if (goals.length === 1) {
      const goal = goals[0]
      switch (goal) {
        case 'learn_steps':
          return "Focus mode activated! We'll break down moves step-by-step for clear learning."
        case 'get_fit':
          return "Let's get moving! High-energy workouts disguised as amazing dance sessions."
        case 'master_choreo':
          return "Choreography master in training! We'll guide you through complete routines."
        case 'explore_styles':
          return "Cultural dance explorer! Discover traditions and styles from every corner of the world."
        case 'just_fun':
          return "Pure joy ahead! We'll keep things light, playful, and absolutely fun."
      }
    }
    
    return `Amazing goals! We'll create a personalized journey combining ${goals.length} different focuses.`
  }

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Question */}
      <View style={$questionContainer}>
        <Text 
          size="lg" 
          weight="bold" 
          style={[$question, { color: colors.text }]}
        >
          Why are you here?
        </Text>
        <Text 
          size="sm" 
          style={[$nudge, { color: colors.textDim }]}
        >
          Final tuning... almost done!
        </Text>
        <Text 
          size="xs" 
          style={[$hint, { color: colors.textDim }]}
        >
          Select all that apply - we'll blend them perfectly
        </Text>
      </View>

      {/* Options Grid - Scrollable */}
      <ScrollView 
        style={$scrollContainer}
        contentContainerStyle={$optionsContainer}
        showsVerticalScrollIndicator={false}
        bounces={true}
      >
        {goalOptions.map((option) => (
          <View key={option.id} style={$optionWrapper}>
            <OnboardingOptionCard
              option={option}
              isSelected={currentData.goals?.includes(option.id as GoalType) || false}
              onPress={handleSelection}
              size="medium"
            />
          </View>
        ))}
      </ScrollView>

      {/* Personalized message */}
      {currentData.goals && currentData.goals.length > 0 && (
        <View style={$messageContainer}>
          <Text 
            size="sm" 
            style={[$personalizedMessage, { color: colors.tint }]}
          >
            {getPersonalizedMessage(currentData.goals)}
          </Text>
        </View>
      )}

      {/* Selection count */}
      {currentData.goals && currentData.goals.length > 0 && (
        <View style={$selectionContainer}>
          <Text 
            size="sm" 
            style={[$selectionText, { color: colors.tint }]}
          >
            {currentData.goals.length} goal{currentData.goals.length !== 1 ? 's' : ''} selected
          </Text>
        </View>
      )}

      {/* Navigation */}
      <View style={$navigationContainer}>
        <Button
          text="Complete Setup"
          preset="filled"
          onPress={onNext}
          disabled={!canProceed}
          style={[
            $continueButton, 
            { 
              backgroundColor: canProceed ? colors.tint : colors.palette.neutral300,
              opacity: canProceed ? 1 : 0.6 
            }
          ]}
          textStyle={{ 
            color: canProceed ? colors.palette.neutral100 : colors.textDim 
          }}
        />
      </View>
    </View>
  )
}

const $container: ViewStyle = {
  flex: 1,
  paddingHorizontal: 20,
  paddingVertical: 16,
}

const $questionContainer: ViewStyle = {
  marginBottom: 20,
  paddingHorizontal: 8,
}

const $question: ViewStyle = {
  textAlign: 'center',
  marginBottom: 8,
  lineHeight: 28,
}

const $nudge: ViewStyle = {
  textAlign: 'center',
  lineHeight: 18,
  marginBottom: 6,
}

const $hint: ViewStyle = {
  textAlign: 'center',
  fontStyle: 'italic',
  lineHeight: 16,
}

const $scrollContainer: ViewStyle = {
  flex: 1,
}

const $optionsContainer: ViewStyle = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
  paddingBottom: 20,
}

const $optionWrapper: ViewStyle = {
  width: '48%',
  marginBottom: 16,
}

const $messageContainer: ViewStyle = {
  paddingHorizontal: 12,
  paddingVertical: 12,
  marginBottom: 8,
  backgroundColor: 'rgba(244, 63, 94, 0.1)',
  borderRadius: 10,
}

const $personalizedMessage: ViewStyle = {
  textAlign: 'center',
  lineHeight: 18,
  fontWeight: '500',
}

const $selectionContainer: ViewStyle = {
  alignItems: 'center',
  paddingVertical: 8,
  marginBottom: 8,
}

const $selectionText: ViewStyle = {
  fontWeight: '600',
}

const $navigationContainer: ViewStyle = {
  paddingTop: 16,
  borderTopWidth: 1,
  borderTopColor: 'rgba(0,0,0,0.1)',
}

const $continueButton: ViewStyle = {
  minHeight: 56,
}
