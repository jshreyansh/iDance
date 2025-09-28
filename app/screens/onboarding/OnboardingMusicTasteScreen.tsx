import React, { useState } from 'react'
import { View, ViewStyle, ScrollView, TouchableOpacity } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { OnboardingOptionCard } from '@/components/OnboardingOptionCard'
import { OnboardingData, MusicTasteType } from '@/types/onboarding.types'

interface OnboardingMusicTasteScreenProps {
  onNext: () => void
  onPrevious: () => void
  onUpdate: (key: keyof OnboardingData, value: any) => void
  currentData: OnboardingData
  canProceed: boolean
  onSkip: () => void
}

const musicTasteOptions = [
  {
    id: 'hip_hop',
    label: 'Hip Hop',
    icon: 'mic',
    description: 'Beats that hit hard'
  },
  {
    id: 'pop',
    label: 'Pop',
    icon: 'auto-awesome',
    description: 'Catchy mainstream vibes'
  },
  {
    id: 'edm',
    label: 'EDM',
    icon: 'bolt',
    description: 'Electronic energy'
  },
  {
    id: 'afrobeat',
    label: 'Afrobeat',
    icon: 'music-note',
    description: 'Rhythmic African beats'
  },
  {
    id: 'classical',
    label: 'Classical',
    icon: 'piano',
    description: 'Timeless orchestral'
  },
  {
    id: 'house',
    label: 'House',
    icon: 'home',
    description: 'Four-on-the-floor grooves'
  }
]

// Mock beat samples - in a real app, these would be audio files
const beatSamples = [
  { id: 'hip_hop_sample', genre: 'hip_hop', name: 'Hip Hop Beat', duration: '0:05' },
  { id: 'edm_sample', genre: 'edm', name: 'EDM Drop', duration: '0:05' },
  { id: 'afrobeat_sample', genre: 'afrobeat', name: 'Afro Rhythm', duration: '0:05' },
  { id: 'pop_sample', genre: 'pop', name: 'Pop Hook', duration: '0:05' },
  { id: 'classical_sample', genre: 'classical', name: 'Classical Theme', duration: '0:05' },
]

export function OnboardingMusicTasteScreen({
  onNext,
  onUpdate,
  currentData,
  canProceed
}: OnboardingMusicTasteScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  const [playingSample, setPlayingSample] = useState<string | null>(null)

  const handleSelection = (optionId: string) => {
    const currentTastes = currentData.musicTaste || []
    const tasteType = optionId as MusicTasteType
    
    if (currentTastes.includes(tasteType)) {
      // Remove if already selected
      const newTastes = currentTastes.filter(taste => taste !== tasteType)
      onUpdate('musicTaste', newTastes)
    } else {
      // Add to selection (limit to 3 for better UX)
      if (currentTastes.length < 3) {
        const newTastes = [...currentTastes, tasteType]
        onUpdate('musicTaste', newTastes)
      }
    }
  }

  const playBeatSample = (sampleId: string) => {
    if (playingSample === sampleId) {
      setPlayingSample(null)
      // Stop audio playback
    } else {
      setPlayingSample(sampleId)
      // Start audio playback
      
      // Auto-stop after 5 seconds
      setTimeout(() => {
        setPlayingSample(null)
      }, 5000)
    }
  }

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Question */}
      <View style={$questionContainer}>
        <Text 
          size="xl" 
          weight="bold" 
          style={[$question, { color: colors.text }]}
        >
          Pick the beat that makes your body move
        </Text>
        <Text 
          size="md" 
          style={[$nudge, { color: colors.textDim }]}
        >
          AI is learning your groove
        </Text>
      </View>

      {/* Beat Samples Preview */}
      <View style={$samplesContainer}>
        <Text 
          size="md" 
          weight="medium"
          style={[$samplesTitle, { color: colors.text }]}
        >
          Listen to samples:
        </Text>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          style={$samplesScroll}
        >
          {beatSamples.map((sample) => (
            <TouchableOpacity
              key={sample.id}
              style={[
                $sampleButton,
                {
                  backgroundColor: playingSample === sample.id ? colors.tint : colors.palette.neutral200,
                  borderColor: playingSample === sample.id ? colors.tint : colors.border,
                }
              ]}
              onPress={() => playBeatSample(sample.id)}
            >
              <Text 
                size="sm" 
                weight="medium"
                style={{ 
                  color: playingSample === sample.id ? colors.palette.neutral100 : colors.text 
                }}
              >
                {playingSample === sample.id ? '⏸️' : '▶️'} {sample.name}
              </Text>
              <Text 
                size="xs"
                style={{ 
                  color: playingSample === sample.id ? colors.palette.neutral100 : colors.textDim 
                }}
              >
                {sample.duration}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Music Taste Selection */}
      <ScrollView 
        style={$scrollContainer}
        contentContainerStyle={$optionsContainer}
        showsVerticalScrollIndicator={false}
      >
        {musicTasteOptions.map((option) => (
          <View key={option.id} style={$optionWrapper}>
            <OnboardingOptionCard
              option={option}
              isSelected={currentData.musicTaste?.includes(option.id as MusicTasteType) || false}
              onPress={handleSelection}
              size="medium"
            />
          </View>
        ))}
      </ScrollView>

      {/* Selection count & limit hint */}
      <View style={$selectionContainer}>
        <Text 
          size="sm" 
          style={[$selectionText, { color: colors.tint }]}
        >
          {currentData.musicTaste?.length || 0}/3 genres selected
        </Text>
        {(currentData.musicTaste?.length || 0) >= 3 && (
          <Text 
            size="xs" 
            style={[$limitText, { color: colors.textDim }]}
          >
            Maximum reached - deselect to change
          </Text>
        )}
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
  paddingHorizontal: 24,
  paddingVertical: 20,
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

const $samplesContainer: ViewStyle = {
  marginBottom: 24,
}

const $samplesTitle: ViewStyle = {
  marginBottom: 12,
}

const $samplesScroll: ViewStyle = {
  // No specific styling needed
}

const $sampleButton: ViewStyle = {
  paddingHorizontal: 16,
  paddingVertical: 12,
  marginRight: 12,
  borderRadius: 12,
  borderWidth: 1,
  alignItems: 'center',
  minWidth: 100,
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
  marginBottom: 4,
}

const $limitText: ViewStyle = {
  fontStyle: 'italic',
}

const $navigationContainer: ViewStyle = {
  paddingTop: 16,
  borderTopWidth: 1,
  borderTopColor: 'rgba(0,0,0,0.1)',
}

const $continueButton: ViewStyle = {
  minHeight: 56,
}








