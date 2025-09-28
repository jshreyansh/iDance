import React, { useEffect, useState } from 'react'
import { View, ViewStyle, ScrollView, Pressable, TextInput } from 'react-native'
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
import { 
  EnhancedOnboardingScreenProps, 
  ComfortLevelType, 
  MusicGenreType, 
  TimeCommitmentType 
} from '@/types/onboarding.types'
import { 
  comfortLevelOptions, 
  musicGenreOptions, 
  timeCommitmentOptions 
} from '@/data/enhancedOnboardingData'
import { useEnhancedOnboarding } from '@/context/EnhancedOnboardingContext'

export function PersonalizationSetupScreen({
  onNext,
  canProceed
}: EnhancedOnboardingScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  const { onboardingData, updateName, updateData, toggleMusicGenre } = useEnhancedOnboarding()
  const [nameInput, setNameInput] = useState(onboardingData.name || '')
  
  // Animation values
  const headerOpacity = useSharedValue(0)
  const sectionOpacity = useSharedValue(0)
  const buttonOpacity = useSharedValue(0)

  // Animated styles
  const headerStyle = useAnimatedStyle(() => ({
    opacity: headerOpacity.value,
    transform: [{
      translateY: interpolate(headerOpacity.value, [0, 1], [20, 0])
    }]
  }))

  const sectionStyle = useAnimatedStyle(() => ({
    opacity: sectionOpacity.value,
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
    sectionOpacity.value = withDelay(400, withSpring(1, { duration: 1000 }))
    buttonOpacity.value = withDelay(600, withSpring(1, { duration: 800 }))
  }, [])

  // Update name in context when input changes
  const handleNameChange = (text: string) => {
    setNameInput(text)
    updateName(text)
  }

  const handleComfortLevelSelect = (level: string) => {
    updateData('comfortLevel', level as ComfortLevelType)
  }

  const handleTimeCommitmentSelect = (time: string) => {
    updateData('timeCommitment', time as TimeCommitmentType)
  }

  const getGreeting = () => {
    if (nameInput.trim()) {
      return `Hi ${nameInput.trim()} 👋`
    }
    return "What's your name?"
  }

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <Animated.View style={[headerStyle, $headerContainer]}>
        <Text 
          size="lg" 
          weight="bold" 
          style={[$title, { color: colors.text }]}
        >
          Let's get to know you better
        </Text>
        <Text 
          size="xs" 
          style={[$subtitle, { color: colors.textDim }]}
        >
          This helps us create your perfect dance experience
        </Text>
      </Animated.View>

      <Animated.View style={[sectionStyle, $scrollContainer]}>
        <ScrollView 
          contentContainerStyle={$contentContainer}
          showsVerticalScrollIndicator={false}
          bounces={true}
        >
          {/* Name Input Section */}
          <View style={$sectionContainer}>
            <Text 
              size="lg" 
              weight="bold" 
              style={[
                $sectionTitle, 
                { color: nameInput.trim() ? colors.tint : colors.text }
              ]}
            >
              {getGreeting()}
            </Text>
            <View style={[$nameInputContainer, { borderColor: colors.border }]}>
              <TextInput
                value={nameInput}
                onChangeText={handleNameChange}
                placeholder="Enter your name"
                placeholderTextColor={colors.textDim}
                style={[
                  $nameInput, 
                  { 
                    color: colors.text,
                    backgroundColor: colors.palette.neutral100 
                  }
                ]}
                autoCapitalize="words"
                returnKeyType="done"
              />
            </View>
          </View>

          {/* Comfort Level Section */}
          <View style={$sectionContainer}>
            <Text 
              size="sm" 
              weight="bold" 
              style={[$sectionTitle, { color: colors.text }]}
            >
              How comfortable are you with dancing?
            </Text>
            <View style={$optionsGrid}>
              {comfortLevelOptions.map((option) => {
                const isSelected = onboardingData.comfortLevel === option.id
                return (
                  <Pressable
                    key={option.id}
                    onPress={() => handleComfortLevelSelect(option.id)}
                    style={({ pressed }) => [
                      $optionCard,
                      {
                        backgroundColor: isSelected 
                          ? `${option.color}15` 
                          : colors.palette.neutral100,
                        borderColor: isSelected 
                          ? option.color 
                          : colors.border,
                        borderWidth: isSelected ? 2 : 1,
                        transform: [{ scale: pressed ? 0.95 : 1 }],
                      }
                    ]}
                  >
                    {option.emoji && (
                      <Text size="md" style={$optionEmoji}>{option.emoji}</Text>
                    )}
                    {option.icon && (
                      <MaterialIcons 
                        name={option.icon as any} 
                        size={24} 
                        color={isSelected ? option.color : colors.textDim}
                        style={$optionIcon}
                      />
                    )}
                    <Text 
                      size="xs" 
                      weight="medium"
                      style={[
                        $optionLabel, 
                        { color: isSelected ? option.color : colors.text }
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>

          {/* Music Preferences Section */}
          <View style={$sectionContainer}>
            <Text 
              size="sm" 
              weight="bold" 
              style={[$sectionTitle, { color: colors.text }]}
            >
              Which music do you vibe with?
            </Text>
            <Text 
              size="xs" 
              style={[$sectionSubtitle, { color: colors.textDim }]}
            >
              Select all that apply
            </Text>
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
                      <Text size="md" style={$optionEmoji}>{genre.emoji}</Text>
                    )}
                    {genre.icon && (
                      <MaterialIcons 
                        name={genre.icon as any} 
                        size={20} 
                        color={isSelected ? genre.color : colors.textDim}
                        style={$optionIcon}
                      />
                    )}
                    <Text 
                      size="xs" 
                      weight="medium"
                      style={[
                        $musicLabel, 
                        { color: isSelected ? genre.color : colors.text }
                      ]}
                    >
                      {genre.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>

          {/* Time Commitment Section */}
          <View style={$sectionContainer}>
            <Text 
              size="sm" 
              weight="bold" 
              style={[$sectionTitle, { color: colors.text }]}
            >
              How much time would you like to dance daily?
            </Text>
            <View style={$timeGrid}>
              {timeCommitmentOptions.map((time) => {
                const isSelected = onboardingData.timeCommitment === time.id
                return (
                  <Pressable
                    key={time.id}
                    onPress={() => handleTimeCommitmentSelect(time.id)}
                    style={({ pressed }) => [
                      $timeCard,
                      {
                        backgroundColor: isSelected 
                          ? `${time.color}15` 
                          : colors.palette.neutral100,
                        borderColor: isSelected 
                          ? time.color 
                          : colors.border,
                        borderWidth: isSelected ? 2 : 1,
                        transform: [{ scale: pressed ? 0.95 : 1 }],
                      }
                    ]}
                  >
                    {time.emoji && (
                      <Text size="lg" style={$optionEmoji}>{time.emoji}</Text>
                    )}
                    {time.icon && (
                      <MaterialIcons 
                        name={time.icon as any} 
                        size={24} 
                        color={isSelected ? time.color : colors.textDim}
                        style={$optionIcon}
                      />
                    )}
                    <Text 
                      size="sm" 
                      weight="bold"
                      style={[
                        { color: isSelected ? time.color : colors.text }
                      ]}
                    >
                      {time.label}
                    </Text>
                    <Text 
                      size="xs" 
                      style={[
                        { color: colors.textDim, textAlign: 'center' }
                      ]}
                    >
                      {time.description}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>
        </ScrollView>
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
  marginBottom: 24,
  paddingHorizontal: 4,
}

const $title: ViewStyle = {
  textAlign: 'center',
  marginBottom: 8,
  lineHeight: 32,
  letterSpacing: -0.3,
}

const $subtitle: ViewStyle = {
  textAlign: 'center',
  lineHeight: 20,
}

const $scrollContainer: ViewStyle = {
  flex: 1,
}

const $contentContainer: ViewStyle = {
  paddingBottom: 20,
}

const $sectionContainer: ViewStyle = {
  marginBottom: 32,
}

const $sectionTitle: ViewStyle = {
  marginBottom: 16,
  lineHeight: 24,
}

const $sectionSubtitle: ViewStyle = {
  marginBottom: 12,
  fontStyle: 'italic',
}

const $nameInputContainer: ViewStyle = {
  borderRadius: 12,
  borderWidth: 1,
  overflow: 'hidden',
}

const $nameInput: ViewStyle = {
  paddingHorizontal: 16,
  paddingVertical: 16,
  fontSize: 16,
  fontWeight: '500',
}

const $optionsGrid: ViewStyle = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
}

const $optionCard: ViewStyle = {
  width: '48%',
  padding: 16,
  borderRadius: 12,
  alignItems: 'center',
  marginBottom: 12,
}

const $optionEmoji: ViewStyle = {
  marginBottom: 8,
}

const $optionIcon: ViewStyle = {
  marginBottom: 8,
}

const $optionLabel: ViewStyle = {
  textAlign: 'center',
  lineHeight: 18,
}

const $musicGrid: ViewStyle = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
}

const $musicCard: ViewStyle = {
  width: '30%',
  padding: 12,
  borderRadius: 12,
  alignItems: 'center',
  marginBottom: 12,
}

const $musicLabel: ViewStyle = {
  textAlign: 'center',
  marginTop: 4,
}

const $timeGrid: ViewStyle = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
}

const $timeCard: ViewStyle = {
  width: '48%',
  padding: 16,
  borderRadius: 12,
  alignItems: 'center',
  marginBottom: 12,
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

