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
import { EnhancedOnboardingScreenProps, MusicGenreType } from '@/types/onboarding.types'
import { musicGenreOptions } from '@/data/enhancedOnboardingData'
import { useEnhancedOnboarding } from '@/context/EnhancedOnboardingContext'

export function MusicGenreScreen({
  onNext,
  canProceed,
  onSkip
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

  const selectedCount = onboardingData.musicPreferences.length

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <Animated.View style={[headerStyle, $headerContainer]}>
        {/* <View style={$iconContainer}>
          <MaterialIcons name="music-note" size={48} color={colors.tint} />
        </View> */}
        <Text 
          size="xl" 
          weight="bold" 
          style={[$title, { color: colors.text }]}
        >
          Which all dance styles would you like to learn?
        </Text>
        <Text 
          size="xxs" 
          style={[$subtitle, { color: colors.textDim }]}
        >
          we'll curate a personalised dance plan for you
        </Text>
      </Animated.View>

      {/* Music Genre Options */}
      <View style={[$scrollContainer]}>
        <ScrollView
          contentContainerStyle={$musicContainer}
          showsVerticalScrollIndicator={false}
          bounces={true}
        >
          <Animated.View style={[optionsStyle]}>
            {musicGenreOptions.map((genre) => {
              const isSelected = onboardingData.musicPreferences.includes(genre.id as MusicGenreType)
              return (
                <View
                  key={genre.id}
                  style={[
                    {
                      opacity: 1,
                    }
                  ]}
                >
                  <Pressable
                    onPress={() => {
                      try {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
                      } catch (error) {
                        // Silently fail if haptics not available
                      }
                      toggleMusicGenre(genre.id as MusicGenreType)
                    }}
                    style={({ pressed }) => [
                      $musicCard,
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
                      {genre.icon && (
                        <MaterialIcons
                          name={genre.icon as any}
                          size={24}
                          color={colors.palette.neutral900}
                        />
                      )}

                      <View style={$cardContent}>
                        <Text
                          size="sm"
                          weight="bold"
                          style={[
                            $musicLabel,
                            { color: colors.text }
                          ]}
                        >
                          {genre.label}
                        </Text>
                      </View>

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
          </Animated.View>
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
              {selectedCount} genre{selectedCount !== 1 ? 's' : ''} selected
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

const $iconContainer: ViewStyle = {
  marginBottom: 24,
  padding: 16,
  borderRadius: 50,
  backgroundColor: 'rgba(0,0,0,0.05)',
}

const $title: ViewStyle = {
  textAlign: 'left',
  marginBottom: 4,
  lineHeight: 40,
  letterSpacing: -0.3,
}

const $subtitle: ViewStyle = {
  textAlign: 'left',
  lineHeight: 22,
  maxWidth: 320,
}

const $scrollContainer: ViewStyle = {
  flex: 1,
}

const $musicContainer: ViewStyle = {
  paddingBottom: 20,
}

const $musicCard: ViewStyle = {
  marginBottom: 12,
  borderRadius: 12,
  paddingVertical: 24,
  paddingHorizontal: 10,
  position: 'relative',
}

const $cardRow: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12,
}

const $cardContent: ViewStyle = {
  flex: 1,
}

const $musicLabel: ViewStyle = {
  marginBottom: 4,
  lineHeight: 18,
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

const $selectionCounter: ViewStyle = {
  alignItems: 'center',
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
