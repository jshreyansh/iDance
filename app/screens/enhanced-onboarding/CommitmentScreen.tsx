import React, { useEffect, useState, useRef } from 'react'
import { View, ViewStyle, Pressable, Vibration, Platform } from 'react-native'
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withDelay,
  interpolate,
  withTiming,
  runOnJS,
  useAnimatedGestureHandler,
  Easing,
  withSequence
} from 'react-native-reanimated'
import { PanGestureHandler, State } from 'react-native-gesture-handler'
import { MaterialIcons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { EnhancedOnboardingScreenProps } from '@/types/onboarding.types'
import { useEnhancedOnboarding } from '@/context/EnhancedOnboardingContext'
import * as Notifications from 'expo-notifications'

export function CommitmentScreen({
  onNext
}: EnhancedOnboardingScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  const { onboardingData, updateData } = useEnhancedOnboarding()
  const [isCommitted, setIsCommitted] = useState(false)
  const progressHapticTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  
  // Animation values
  const headerOpacity = useSharedValue(0)
  const contentOpacity = useSharedValue(0)
  const commitButtonOpacity = useSharedValue(0)
  const commitButtonScale = useSharedValue(0.9)
  const holdProgress = useSharedValue(0)
  const commitmentComplete = useSharedValue(0)
  const successOpacity = useSharedValue(0)

  // Animated styles
  const headerStyle = useAnimatedStyle(() => ({
    opacity: headerOpacity.value,
    transform: [{
      translateY: interpolate(headerOpacity.value, [0, 1], [30, 0])
    }]
  }))

  const contentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{
      translateY: interpolate(contentOpacity.value, [0, 1], [20, 0])
    }]
  }))

  const commitButtonStyle = useAnimatedStyle(() => ({
    opacity: commitButtonOpacity.value,
    transform: [
      { scale: commitButtonScale.value },
      { 
        translateY: interpolate(
          commitButtonOpacity.value, 
          [0, 1], 
          [30, 0]
        ) - (commitButtonScale.value < 1 ? 8 : 0) // Bubble up effect when pressed
      }
    ]
  }))

  const progressStyle = useAnimatedStyle(() => ({
    width: `${holdProgress.value * 100}%`,
  }))

  const successStyle = useAnimatedStyle(() => ({
    opacity: successOpacity.value,
    transform: [
      { scale: interpolate(successOpacity.value, [0, 1], [0.8, 1]) }
    ]
  }))

  // Start animations on mount
  useEffect(() => {
    headerOpacity.value = withDelay(200, withSpring(1, { duration: 800 }))
    contentOpacity.value = withDelay(400, withSpring(1, { duration: 800 }))
    commitButtonOpacity.value = withDelay(600, withSpring(1, { duration: 800 }))
    commitButtonScale.value = withDelay(600, withSpring(1, { duration: 800 }))
    
    // Cleanup timeout on unmount
    return () => {
      if (progressHapticTimeoutRef.current) {
        clearTimeout(progressHapticTimeoutRef.current)
      }
    }
  }, [])

  const handleCommitmentComplete = async () => {
    setIsCommitted(true)
    updateData('hasCommitted', true)
    
    // Strong haptic feedback on completion
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    } catch (error) {
      // Fallback to vibration if haptics fail
      if (Platform.OS === 'android') {
        Vibration.vibrate(100)
      }
    }
    
    // Send notification when commitment completes (only if permission already granted)
    try {
      const { status } = await Notifications.getPermissionsAsync()
      if (status === 'granted') {
        try {
          await Notifications.presentNotificationAsync({
            title: "Done. You're all in now.",
            body: '',
            data: { type: 'onboarding', step: 'commitment_completed' },
            sound: 'default',
          })
        } catch (presentError) {
          try {
            await Notifications.scheduleNotificationAsync({
              content: {
                title: "Done. You're all in now.",
                body: '',
                data: { type: 'onboarding', step: 'commitment_completed' },
                sound: 'default',
              },
              trigger: null,
            })
          } catch (scheduleError) {
            // Silently fail
          }
        }
      }
    } catch (error) {
      // Silently fail - don't block user flow
    }
    
    // Show success animation with bubble up effect
    commitButtonScale.value = withSequence(
      withSpring(1.1, { damping: 8, stiffness: 200 }), // Bubble up
      withSpring(1, { damping: 12, stiffness: 150 }) // Settle back
    )
    successOpacity.value = withSpring(1, { duration: 800 })
    
    // Auto-proceed after success animation
    setTimeout(() => {
      onNext()
    }, 2000)
  }

  const triggerHapticFeedback = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    } catch (error) {
      // Fallback to vibration if haptics fail
      if (Platform.OS === 'android') {
        Vibration.vibrate(50)
      }
    }
  }

  const handlePressIn = () => {
    if (isCommitted) return
    
    // Haptic feedback on press
    triggerHapticFeedback()
    
    // Bubble up animation - scale down slightly then spring back up
    commitButtonScale.value = withSequence(
      withSpring(0.92, { damping: 15, stiffness: 300 }), // Press down
      withSpring(1.05, { damping: 10, stiffness: 200 }) // Bubble up
    )
    
    // Progress animation
    holdProgress.value = withTiming(1, { 
      duration: 2000,
      easing: Easing.out(Easing.quad)
    }, (finished) => {
      if (finished) {
        runOnJS(handleCommitmentComplete)()
      }
    })
    
    // Additional haptic feedback at 50% progress
    if (progressHapticTimeoutRef.current) {
      clearTimeout(progressHapticTimeoutRef.current)
    }
    progressHapticTimeoutRef.current = setTimeout(() => {
      if (!isCommitted) {
        try {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
        } catch (error) {
          if (Platform.OS === 'android') {
            Vibration.vibrate(30)
          }
        }
      }
    }, 1000)
  }

  const handlePressOut = () => {
    if (isCommitted) return
    
    // Clear haptic timeout if user releases early
    if (progressHapticTimeoutRef.current) {
      clearTimeout(progressHapticTimeoutRef.current)
      progressHapticTimeoutRef.current = null
    }
    
    // Spring back to normal with bounce
    commitButtonScale.value = withSpring(1, { 
      damping: 12, 
      stiffness: 200 
    })
    holdProgress.value = withTiming(0, { duration: 300 })
  }

  const getPersonalizedCommitment = () => {
    const timeCommitment = onboardingData.timeCommitment?.replace('_plus', '+') || '5 minutes'
    return `I commit to giving myself at least ${timeCommitment} today to dance, groove, and grow.`
  }

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Success Overlay */}
      {isCommitted && (
        <Animated.View style={[
          $successOverlay, 
          successStyle,
          { backgroundColor: 'rgba(0, 0, 0, 0.7)' }
        ]}>
          <Animated.View style={[
            $successModal,
            successStyle,
            { 
              backgroundColor: colors.background,
              borderColor: colors.tint,
              shadowColor: colors.tint,
            }
          ]}>
            <MaterialIcons name="celebration" size={64} color={colors.tint} style={$successIcon} />
            <Text 
              size="xl" 
              weight="bold" 
              style={[
                $successTitle, 
                { color: colors.tint }
              ]}
            >
              Commitment Made!
            </Text>
            <Text 
              size="md" 
              style={[
                $successSubtitle, 
                { color: colors.text }
              ]}
            >
              Your dance journey officially begins now
            </Text>
          </Animated.View>
        </Animated.View>
      )}

      <View style={$contentContainer}>
        {/* Header */}
        <Animated.View style={[headerStyle, $headerContainer]}>
          <Text 
            size="xl" 
            weight="bold" 
            style={[$title, { color: colors.text }]}
          >
            Your journey starts now 🚀
          </Text>
          <Text 
            size="sm" 
            style={[$subtitle, { color: colors.textDim }]}
          >
            Make a commitment to yourself and your growth
          </Text>
        </Animated.View>

        {/* Commitment Statement */}
        <Animated.View style={[contentStyle, $commitmentContainer]}>
          <View style={[
            $commitmentCard, 
            { 
              backgroundColor: colors.palette.neutral100,
              borderColor: colors.border,
            }
          ]}>
            <Text 
              size="md" 
              weight="medium"
              style={[
                $commitmentText, 
                { color: colors.text }
              ]}
            >
              {getPersonalizedCommitment()}
            </Text>
          </View>
        </Animated.View>

        {/* Instructions */}
        <Animated.View style={[contentStyle, $instructionsContainer]}>
          <Text 
            size="sm" 
            style={[
              $instructions, 
              { color: colors.textDim }
            ]}
          >
            Hold the button below to make your commitment
          </Text>
        </Animated.View>

        {/* Hold to Commit Button */}
        <Animated.View style={[commitButtonStyle, $commitButtonContainer]}>
          <Pressable
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            disabled={isCommitted}
            style={({ pressed }) => [
              $commitButton,
              {
                backgroundColor: colors.palette.neutral900,
                opacity: isCommitted ? 0.7 : 1,
                shadowColor: colors.palette.neutral900,
                shadowOffset: { width: 0, height: 12 },
                shadowOpacity: 0.4,
                shadowRadius: 20,
                elevation: 12,
              }
            ]}
          >
            {/* Progress Background */}
            <View style={[
              $progressBackground, 
              { backgroundColor: `${colors.palette.neutral100}20` }
            ]} />
            
            {/* Progress Fill */}
            <Animated.View style={[
              $progressFill, 
              progressStyle,
              { backgroundColor: colors.palette.neutral100 }
            ]} />
            
            {/* Button Content */}
            <View style={$buttonContent}>
              <Text 
                size="lg" 
                weight="bold"
                style={[
                  $buttonText, 
                  { color: colors.palette.neutral100 }
                ]}
              >
                {isCommitted ? 'Committed! ✓' : 'Hold to Commit'}
              </Text>
              
              {!isCommitted && (
                <Text 
                  size="xs" 
                  style={[
                    $buttonSubtext, 
                    { color: `${colors.palette.neutral100}80` }
                  ]}
                >
                  Hold for 2 seconds
                </Text>
              )}
            </View>
          </Pressable>
        </Animated.View>

        {/* Motivational Quote */}
        <Animated.View style={[contentStyle, $quoteContainer]}>
          <Text 
            size="sm" 
            style={[
              $quote, 
              { color: colors.textDim }
            ]}
          >
            "The journey of a thousand dances begins with a single step"
          </Text>
        </Animated.View>
      </View>
    </View>
  )
}

const $container: ViewStyle = {
  flex: 1,
  position: 'relative',
}

const $successOverlay: ViewStyle = {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  zIndex: 10,
  alignItems: 'center',
  justifyContent: 'center',
  paddingHorizontal: 20,
}

const $successModal: ViewStyle = {
  padding: 32,
  borderRadius: 24,
  borderWidth: 2,
  alignItems: 'center',
  maxWidth: '90%',
  shadowOffset: { width: 0, height: 16 },
  shadowOpacity: 0.3,
  shadowRadius: 24,
  elevation: 16,
}

const $successIcon: ViewStyle = {
  marginBottom: 16,
}

const $successTitle: ViewStyle = {
  textAlign: 'center',
  marginBottom: 12,
  lineHeight: 32,
}

const $successSubtitle: ViewStyle = {
  textAlign: 'center',
  lineHeight: 22,
}

const $contentContainer: ViewStyle = {
  flex: 1,
  paddingHorizontal: 20,
  paddingVertical: 40,
  justifyContent: 'space-between',
}

const $headerContainer: ViewStyle = {
  alignItems: 'center',
  marginBottom: 32,
}

const $title: ViewStyle = {
  textAlign: 'center',
  marginBottom: 12,
  lineHeight: 32,
  letterSpacing: -0.3,
}

const $subtitle: ViewStyle = {
  textAlign: 'center',
  lineHeight: 20,
  paddingHorizontal: 16,
}

const $commitmentContainer: ViewStyle = {
  alignItems: 'center',
  marginBottom: 24,
}

const $commitmentCard: ViewStyle = {
  padding: 24,
  borderRadius: 20,
  borderWidth: 1,
  maxWidth: '95%',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.1,
  shadowRadius: 12,
  elevation: 6,
}

const $commitmentText: ViewStyle = {
  textAlign: 'center',
  lineHeight: 24,
  fontStyle: 'italic',
}

const $instructionsContainer: ViewStyle = {
  alignItems: 'center',
  marginBottom: 32,
}

const $instructions: ViewStyle = {
  textAlign: 'center',
  lineHeight: 20,
}

const $commitButtonContainer: ViewStyle = {
  alignItems: 'center',
  marginBottom: 32,
}

const $commitButton: ViewStyle = {
  width: 280,
  height: 80,
  borderRadius: 40,
  position: 'relative',
  overflow: 'hidden',
  alignItems: 'center',
  justifyContent: 'center',
}

const $progressBackground: ViewStyle = {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
}

const $progressFill: ViewStyle = {
  position: 'absolute',
  top: 0,
  left: 0,
  bottom: 0,
  opacity: 0.3,
}

const $buttonContent: ViewStyle = {
  alignItems: 'center',
  zIndex: 2,
}

const $buttonText: ViewStyle = {
  marginBottom: 4,
}

const $buttonSubtext: ViewStyle = {
  // Additional styling if needed
}

const $quoteContainer: ViewStyle = {
  alignItems: 'center',
}

const $quote: ViewStyle = {
  textAlign: 'center',
  fontStyle: 'italic',
  lineHeight: 20,
}

