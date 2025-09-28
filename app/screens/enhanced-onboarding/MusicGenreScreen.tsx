import React, { useEffect } from 'react'
import { View, ViewStyle, Pressable } from 'react-native'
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
import { EnhancedOnboardingScreenProps, MusicGenreType } from '@/types/onboarding.types'
import { musicGenreOptions } from '@/data/enhancedOnboardingData'
import { useEnhancedOnboarding } from '@/context/EnhancedOnboardingContext'

export function MusicGenreScreen({
  onNext,
  canProceed
}: EnhancedOnboardingScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  const { onboardingData, toggleMusicGenre } = useEnhancedOnboarding()
  
  // Animation values
  const headerOpacity = useSharedValue(0)
  const optionsOpacity = useSharedValue(0)
  const buttonOpacity = useSharedValue(0)

  // Animated styles
  const headerStyle = useAnimatedStyle(() => ({
    opacity: headerOpacity.value,
    transform: [{
      translateY: interpolate(headerOpacity.value, [0, 1], [20, 0])
    }]
  }))

  const optionsStyle = useAnimatedStyle(() => ({
    opacity: optionsOpacity.value,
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
    optionsOpacity.value = withDelay(400, withSpring(1, { duration: 1000 }))
    buttonOpacity.value = withDelay(600, withSpring(1, { duration: 800 }))
  }, [])

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <Animated.View style={[headerStyle, $headerContainer]}>
        <View style={$iconContainer}>
          <MaterialIcons name="music-note" size={48} color={colors.tint} />
        </View>
        <Text 
          size="lg" 
          weight="bold" 
          style={[$title, { color: colors.text }]}
        >
          Which music do you vibe with?
        </Text>
        <Text 
          size="xxs" 
          style={[$subtitle, { color: colors.textDim }]}
        >
          we'll curate your perfect dance playlist
        </Text>
      </Animated.View>

      {/* Music Genre Options */}
      <Animated.View style={[optionsStyle, $optionsContainer]}>
        <View style={$musicGrid}>
          {musicGenreOptions.map((genre) => {
            const isSelected = onboardingData.musicPreferences.includes(genre.id as MusicGenreType)
            return (
              <Pressable
                key={genre.id}
                onPress={() => toggleMusicGenre(genre.id as MusicGenreType)}
                style={({ pressed }) => [
                  $musicCard,
                  {
                    backgroundColor: isSelected 
                      ? `${genre.color}15` 
                      : colors.palette.neutral100,
                    borderColor: isSelected 
                      ? genre.color 
                      : colors.border,
                    borderWidth: isSelected ? 2 : 1,
                    transform: [{ scale: pressed ? 0.95 : 1 }],
                  }
                ]}
              >
                {genre.emoji && (
                  <Text size="sm" style={$optionEmoji}>{genre.emoji}</Text>
                )}
                {genre.icon && (
                  <MaterialIcons 
                    name={genre.icon as any} 
                    size={28} 
                    color={isSelected ? genre.color : colors.textDim}
                    style={$optionIcon}
                  />
                )}
                <Text 
                  size="xxs" 
                  weight="bold"
                  style={[
                    $musicLabel, 
                    { color: isSelected ? genre.color : colors.text }
                  ]}
                >
                  {genre.label}
                </Text>
                {/* <Text 
                  size="xs" 
                  style={[
                    $musicDescription, 
                    { color: colors.textDim }
                  ]}
                >
                  {genre.description}
                </Text> */}
                {isSelected && (
                  <View style={[$selectedIndicator, { backgroundColor: genre.color }]}>
                    <MaterialIcons name="check" size={16} color="white" />
                  </View>
                )}
              </Pressable>
            )
          })}
        </View>
      </Animated.View>

      {/* Continue Button */}
      <Animated.View style={[buttonStyle, $bottomContainer]}>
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
  alignItems: 'center',
  marginBottom: 32,
  paddingHorizontal: 4,
}

const $iconContainer: ViewStyle = {
  marginBottom: 24,
  padding: 16,
  borderRadius: 50,
  backgroundColor: 'rgba(0,0,0,0.05)',
}

const $title: ViewStyle = {
  textAlign: 'center',
  marginBottom: 4,
  lineHeight: 36,
  letterSpacing: -0.3,
}

const $subtitle: ViewStyle = {
  textAlign: 'center',
  lineHeight: 22,
  maxWidth: 320,
}

const $optionsContainer: ViewStyle = {
  flex: 1,
  paddingHorizontal: 4,
}

const $musicGrid: ViewStyle = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
}

const $musicCard: ViewStyle = {
  width: '30%',
  padding: 16,
  borderRadius: 16,
  alignItems: 'center',
  marginBottom: 16,
  minHeight: 120,
  justifyContent: 'center',
  position: 'relative',
}

const $optionEmoji: ViewStyle = {
  marginBottom: 8,
}

const $optionIcon: ViewStyle = {
  marginBottom: 8,
}

const $musicLabel: ViewStyle = {
  textAlign: 'center',
  marginBottom: 4,
  lineHeight: 18,
}

const $musicDescription: ViewStyle = {
  textAlign: 'center',
  lineHeight: 16,
}

const $selectedIndicator: ViewStyle = {
  position: 'absolute',
  top: 8,
  right: 8,
  width: 24,
  height: 24,
  borderRadius: 12,
  alignItems: 'center',
  justifyContent: 'center',
}

const $bottomContainer: ViewStyle = {
  paddingTop: 20,
  borderTopWidth: 1,
  borderTopColor: 'rgba(0,0,0,0.08)',
}

const $continueButton: ViewStyle = {
  minHeight: 56,
  borderRadius: 16,
}
