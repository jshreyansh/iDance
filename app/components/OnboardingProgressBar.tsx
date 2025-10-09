import React from 'react'
import { View, ViewStyle } from 'react-native'
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated'
import { MaterialIcons } from '@expo/vector-icons'
import { useAppTheme } from '@/theme/context'
import { Text } from './Text'

interface OnboardingProgressBarProps {
  progress: number // 0-100
  currentStep: number
  totalSteps: number
  style?: ViewStyle
}

export function OnboardingProgressBar({ 
  progress, 
  currentStep, 
  totalSteps, 
  style 
}: OnboardingProgressBarProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  const progressWidth = useSharedValue(progress)

  React.useEffect(() => {
    progressWidth.value = withSpring(progress, {
      damping: 15,
      stiffness: 150,
    })
  }, [progress, progressWidth])

  const animatedStyle = useAnimatedStyle(() => ({
    width: `${progressWidth.value}%`,
  }))

  return (
    <View style={[$container, style]}>
      {/* Step indicator */}
      <View style={$stepIndicator}>
        <Text 
          size="sm" 
          weight="medium" 
          style={{ color: colors.textDim }}
        >
          {currentStep}/{totalSteps}
        </Text>
        <Text 
          size="xs" 
          style={{ color: colors.textDim }}
        >
          {Math.round(progress)}% complete
        </Text>
      </View>

      {/* Progress bar */}
      <View style={[$progressTrack, { backgroundColor: colors.palette.neutral300 }]}>
        <Animated.View 
          style={[
            $progressFill, 
            { backgroundColor: colors.tint }, 
            animatedStyle
          ]} 
        />
      </View>

      {/* AI tuning hint */}
      {/* <View style={$nudgeContainer}>
        <View style={$aiHintContainer}>
          <MaterialIcons name="smart-toy" size={16} color={colors.textDim} />
          <Text 
            size="xs" 
            style={{ color: colors.textDim, textAlign: 'center', marginLeft: 4 }}
          >
            AI is tuning your studio with this info
          </Text>
        </View>
      </View> */}
    </View>
  )
}

const $container: ViewStyle = {
  paddingVertical: 12,
  paddingHorizontal: 16,
}

const $stepIndicator: ViewStyle = {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 6,
}

const $progressTrack: ViewStyle = {
  height: 4,
  borderRadius: 2,
  overflow: 'hidden',
}

const $progressFill: ViewStyle = {
  height: '100%',
  borderRadius: 2,
}

const $nudgeContainer: ViewStyle = {
  marginTop: 6,
  paddingHorizontal: 12,
}

const $aiHintContainer: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
}
