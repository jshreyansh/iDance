import React from 'react'
import { View, ViewStyle } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { OnboardingOptionCard } from '@/components/OnboardingOptionCard'
import { OnboardingData, MusicConnectionType } from '@/types/onboarding.types'

interface OnboardingMusicConnectionScreenProps {
  onNext: () => void
  onPrevious: () => void
  onUpdate: (key: keyof OnboardingData, value: any) => void
  currentData: OnboardingData
  canProceed: boolean
  onSkip: () => void
}

const musicConnectionOptions = [
  {
    id: 'head_nod',
    label: 'Head Nod',
    icon: 'person',
    description: 'Feel the rhythm in your head'
  },
  {
    id: 'foot_tap',
    label: 'Foot Tap',
    icon: 'directions-walk',
    description: 'Can\'t help but tap along'
  },
  {
    id: 'full_body',
    label: 'Full Body Move',
    icon: 'directions-run',
    description: 'My whole body starts moving'
  },
  {
    id: 'just_listen',
    label: 'Just Listen',
    icon: 'headphones',
    description: 'I prefer to listen and feel'
  }
]

export function OnboardingMusicConnectionScreen({
  onNext,
  onUpdate,
  currentData,
  canProceed
}: OnboardingMusicConnectionScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()

  const handleSelection = (optionId: string) => {
    onUpdate('musicConnection', optionId as MusicConnectionType)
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
          When you hear music, what do you do first?
        </Text>
        <Text 
          size="sm" 
          style={[$nudge, { color: colors.textDim }]}
        >
          Every vibe counts. AI is syncing your rhythm.
        </Text>
      </View>

      {/* Options Grid */}
      <View style={$optionsContainer}>
        {musicConnectionOptions.map((option) => (
          <View key={option.id} style={$optionWrapper}>
            <OnboardingOptionCard
              option={option}
              isSelected={currentData.musicConnection === option.id}
              onPress={handleSelection}
              size="medium"
            />
          </View>
        ))}
      </View>

      {/* Navigation */}
      <View style={$navigationContainer}>
        <Button
          text="Continue"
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
  marginBottom: 24,
  paddingHorizontal: 8,
}

const $question: ViewStyle = {
  textAlign: 'center',
  marginBottom: 12,
  lineHeight: 32,
}

const $nudge: ViewStyle = {
  textAlign: 'center',
  lineHeight: 20,
}

const $optionsContainer: ViewStyle = {
  flex: 1,
  flexDirection: 'row',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
  alignContent: 'flex-start',
  marginBottom: 24,
}

const $optionWrapper: ViewStyle = {
  width: '48%',
  marginBottom: 16,
}

const $navigationContainer: ViewStyle = {
  paddingTop: 16,
  borderTopWidth: 1,
  borderTopColor: 'rgba(0,0,0,0.1)',
}

const $continueButton: ViewStyle = {
  minHeight: 56,
}
