import React, { useEffect } from 'react'
import { View, ViewStyle, TextStyle } from 'react-native'
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withSequence, 
  withDelay,
  runOnJS
} from 'react-native-reanimated'
import { MaterialIcons } from '@expo/vector-icons'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { OnboardingData } from '@/types/onboarding.types'

interface OnboardingCompleteScreenProps {
  onNext: () => void
  onPrevious: () => void
  onUpdate: (key: keyof OnboardingData, value: any) => void
  currentData: OnboardingData
  canProceed: boolean
  onSkip: () => void
}

export function OnboardingCompleteScreen({
  onNext,
  currentData
}: OnboardingCompleteScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  
  // Animation values
  const avatarScale = useSharedValue(0)
  const cardScale = useSharedValue(0)
  const cardOpacity = useSharedValue(0)
  const buttonOpacity = useSharedValue(0)

  // Animated styles
  const avatarStyle = useAnimatedStyle(() => ({
    transform: [{ scale: avatarScale.value }],
  }))

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
    opacity: cardOpacity.value,
  }))

  const buttonStyle = useAnimatedStyle(() => ({
    opacity: buttonOpacity.value,
  }))

  // Start animations on mount
  useEffect(() => {
    const animateIn = () => {
      avatarScale.value = withSpring(1, { damping: 15, stiffness: 150 })
      cardScale.value = withDelay(500, withSpring(1, { damping: 15, stiffness: 150 }))
      cardOpacity.value = withDelay(500, withSpring(1))
      buttonOpacity.value = withDelay(1200, withSpring(1))
    }

    animateIn()
  }, [avatarScale, cardScale, cardOpacity, buttonOpacity])

  const profile = currentData.profile

  if (!profile) {
    return (
      <View style={[$container, $centerContent]}>
        <Text>Generating your profile...</Text>
      </View>
    )
  }

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Success Animation */}
      <View style={$successContainer}>
        {/* <Animated.View style={avatarStyle}>
          <View style={$successIconContainer}>
            <MaterialIcons name="celebration" size={32} color={colors.tint} />
            <MaterialIcons name="directions-run" size={32} color={colors.tint} />
            <MaterialIcons name="smart-toy" size={32} color={colors.tint} />
          </View>
        </Animated.View> */}
        
        <Text 
          size="lg" 
          weight="bold" 
          style={[$successTitle, { color: colors.text }]}
        >
          Your Studio is Ready!
        </Text>
        
        <Text 
          size="sm" 
          style={[$successSubtitle, { color: colors.textDim }]}
        >
          AI has tuned your dance experience just for you
        </Text>
      </View>

      {/* Generated Profile Card */}
      <Animated.View style={[cardStyle, $profileCard, { backgroundColor: colors.palette.neutral100, borderColor: colors.tint }]}>
        <View style={$profileHeader}>
          <Text 
            size="md" 
            weight="bold" 
            style={[$profileTitle, { color: colors.tint }]}
          >
            Your Dance Profile
          </Text>
        </View>

        <View style={$profileContent}>
          <View style={$profileRow}>
            <Text size="xs" weight="medium" style={{ color: colors.textDim }}>
              Groove:
            </Text>
            <Text size="sm" weight="bold" style={{ color: colors.text }}>
              {profile.groove}
            </Text>
          </View>

          <View style={$profileRow}>
            <Text size="xs" weight="medium" style={{ color: colors.textDim }}>
              Energy:
            </Text>
            <Text size="sm" style={{ color: colors.text }}>
              {profile.energy === 'shy' ? 'Shy 😳' : 
               profile.energy === 'fun' ? 'Fun 🥳' : 'Wild 🔥'}
            </Text>
          </View>

          <View style={$profileRow}>
            <Text size="xs" weight="medium" style={{ color: colors.textDim }}>
              Focus:
            </Text>
            <Text size="sm" style={{ color: colors.text }}>
              {profile.focus}
            </Text>
          </View>

          <View style={$profileRow}>
            <Text size="xs" weight="medium" style={{ color: colors.textDim }}>
              Skill Level:
            </Text>
            <Text size="sm" style={{ color: colors.text }}>
              {profile.skillLevel.charAt(0).toUpperCase() + profile.skillLevel.slice(1)}
            </Text>
          </View>

          <View style={[$profileRow, $starterTrackRow]}>
            <Text size="xs" weight="medium" style={{ color: colors.textDim }}>
              Starter Track:
            </Text>
            <Text size="sm" weight="bold" style={{ color: colors.tint }}>
              {profile.starterTrack}
            </Text>
          </View>
        </View>

        <View style={$profileFooter}>
          <Text size="xs" style={{ color: colors.textDim, textAlign: 'center' }}>
            Studio tuned just for you. Let's start dancing!
          </Text>
        </View>
      </Animated.View>

      {/* Recommendations Preview */}
      <View style={$recommendationsContainer}>
        <Text 
          size="sm" 
          weight="medium"
          style={[$recommendationsTitle, { color: colors.text }]}
        >
          Personalized for you:
        </Text>
        
        <View style={$recommendationsList}>
          <Text size="xs" style={{ color: colors.textDim }}>
            • {profile.personalizedRecommendations.danceStyles.length} dance styles ready to explore
          </Text>
          <Text size="xs" style={{ color: colors.textDim }}>
            • {profile.personalizedRecommendations.musicGenres.length} music genres curated for your taste
          </Text>
          <Text size="xs" style={{ color: colors.textDim }}>
            • Difficulty level calibrated to {profile.personalizedRecommendations.difficultyLevel}%
          </Text>
        </View>
      </View>

      {/* Enter Studio Button */}
      <Animated.View style={[buttonStyle, $buttonContainer]}>
        <Button
          text="Enter My Studio"
          preset="filled"
          onPress={onNext}
          style={[$enterButton, { backgroundColor: colors.tint }]}
          textStyle={{ color: colors.palette.neutral100, fontSize: 18, fontWeight: 'bold' }}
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

const $centerContent: ViewStyle = {
  justifyContent: 'center',
  alignItems: 'center',
}

const $successContainer: ViewStyle = {
  alignItems: 'center',
  marginBottom: 32,
}

const $successIconContainer: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
}

const $successEmoji: TextStyle = {
  fontSize: 80,
  textAlign: 'center',
  marginBottom: 16,
}

const $successTitle: TextStyle = {
  textAlign: 'center',
  marginBottom: 8,
}

const $successSubtitle: TextStyle = {
  textAlign: 'center',
  lineHeight: 20,
}

const $profileCard: ViewStyle = {
  borderRadius: 12,
  borderWidth: 2,
  padding: 16,
  marginBottom: 20,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.1,
  shadowRadius: 8,
  elevation: 5,
}

const $profileHeader: ViewStyle = {
  alignItems: 'center',
  marginBottom: 16,
  borderBottomWidth: 1,
  borderBottomColor: 'rgba(244, 63, 94, 0.2)',
  paddingBottom: 12,
}

const $profileTitle: ViewStyle = {
  // No additional styles needed
}

const $profileContent: ViewStyle = {
  marginBottom: 16,
}

const $profileRow: ViewStyle = {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  paddingVertical: 6,
}

const $starterTrackRow: ViewStyle = {
  paddingTop: 8,
  borderTopWidth: 1,
  borderTopColor: 'rgba(0, 0, 0, 0.1)',
}

const $profileFooter: ViewStyle = {
  paddingTop: 12,
  borderTopWidth: 1,
  borderTopColor: 'rgba(0, 0, 0, 0.1)',
}

const $recommendationsContainer: ViewStyle = {
  marginBottom: 16,
}

const $recommendationsTitle: ViewStyle = {
  marginBottom: 12,
}

const $recommendationsList: ViewStyle = {
  paddingLeft: 8,
}

const $buttonContainer: ViewStyle = {
  paddingTop: 16,
}

const $enterButton: ViewStyle = {
  minHeight: 64,
  borderRadius: 16,
}
