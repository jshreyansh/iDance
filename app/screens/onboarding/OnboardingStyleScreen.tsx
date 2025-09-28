import React from 'react'
import { View, ViewStyle, ScrollView } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { OnboardingOptionCard } from '@/components/OnboardingOptionCard'
import { OnboardingData, DanceStyleType } from '@/types/onboarding.types'

interface OnboardingStyleScreenProps {
  onNext: () => void
  onPrevious: () => void
  onUpdate: (key: keyof OnboardingData, value: any) => void
  currentData: OnboardingData
  canProceed: boolean
  onSkip: () => void
}

const danceStyleOptions = [
  {
    id: 'hip_hop',
    label: 'Hip Hop',
    icon: 'mic',
    description: 'Urban beats & street style'
  },
  {
    id: 'house',
    label: 'House',
    icon: 'home',
    description: 'Four-on-the-floor grooves'
  },
  {
    id: 'afro',
    label: 'Afro',
    icon: 'public',
    description: 'African rhythms & culture'
  },
  {
    id: 'ballet',
    label: 'Ballet',
    icon: 'star',
    description: 'Classical grace & technique'
  },
  {
    id: 'bollywood',
    label: 'Bollywood',
    icon: 'movie',
    description: 'Expressive Indian cinema'
  },
  {
    id: 'freestyle',
    label: 'Freestyle',
    icon: 'auto-awesome',
    description: 'Pure creative expression'
  }
]

export function OnboardingStyleScreen({
  onNext,
  onUpdate,
  currentData,
  canProceed
}: OnboardingStyleScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()

  const handleSelection = (optionId: string) => {
    const currentStyles = currentData.danceStyles || []
    const styleType = optionId as DanceStyleType
    
    if (currentStyles.includes(styleType)) {
      // Remove if already selected
      const newStyles = currentStyles.filter(style => style !== styleType)
      onUpdate('danceStyles', newStyles)
    } else {
      // Add to selection
      const newStyles = [...currentStyles, styleType]
      onUpdate('danceStyles', newStyles)
    }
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
          Pick your style starter pack
        </Text>
        <Text 
          size="sm" 
          style={[$nudge, { color: colors.textDim }]}
        >
          This helps us suggest the perfect steps & choreos
        </Text>
        <Text 
          size="xs" 
          style={[$hint, { color: colors.textDim }]}
        >
          Choose one or more styles that interest you
        </Text>
      </View>

      {/* Options Grid - Scrollable */}
      <ScrollView 
        style={$scrollContainer}
        contentContainerStyle={$optionsContainer}
        showsVerticalScrollIndicator={false}
        bounces={true}
      >
        {danceStyleOptions.map((option) => (
          <View key={option.id} style={$optionWrapper}>
            <OnboardingOptionCard
              option={option}
              isSelected={currentData.danceStyles?.includes(option.id as DanceStyleType) || false}
              onPress={handleSelection}
              size="medium"
            />
          </View>
        ))}
      </ScrollView>

      {/* Selection count */}
      {currentData.danceStyles && currentData.danceStyles.length > 0 && (
        <View style={$selectionContainer}>
          <Text 
            size="sm" 
            style={[$selectionText, { color: colors.tint }]}
          >
            {currentData.danceStyles.length} style{currentData.danceStyles.length !== 1 ? 's' : ''} selected
          </Text>
        </View>
      )}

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
  marginBottom: 20,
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
  marginBottom: 8,
}

const $hint: ViewStyle = {
  textAlign: 'center',
  fontStyle: 'italic',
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

const $selectionContainer: ViewStyle = {
  alignItems: 'center',
  paddingVertical: 12,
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
