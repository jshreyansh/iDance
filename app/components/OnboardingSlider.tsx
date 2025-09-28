import React from 'react'
import { View, ViewStyle } from 'react-native'
import Slider from '@react-native-community/slider'
import { MaterialIcons } from '@expo/vector-icons'
import { useAppTheme } from '@/theme/context'
import { Text } from './Text'

interface OnboardingSliderProps {
  value: number
  onValueChange: (value: number) => void
  minimumValue?: number
  maximumValue?: number
  step?: number
  leftLabel?: string
  rightLabel?: string
  leftEmoji?: string
  rightEmoji?: string
  leftIcon?: string
  rightIcon?: string
  style?: ViewStyle
}

export function OnboardingSlider({
  value,
  onValueChange,
  minimumValue = 0,
  maximumValue = 100,
  step = 1,
  leftLabel,
  rightLabel,
  leftEmoji,
  rightEmoji,
  leftIcon,
  rightIcon,
  style
}: OnboardingSliderProps) {
  const { theme: { colors, spacing } } = useAppTheme()

  return (
    <View style={[style]}>
      {/* Emoji/Icon indicators */}
      <View style={$emojiContainer}>
        {leftEmoji && (
          <Text size="xxl">{leftEmoji}</Text>
        )}
        {leftIcon && (
          <MaterialIcons name={leftIcon as any} size={32} color={colors.textDim} />
        )}
        <View style={$spacer} />
        {rightEmoji && (
          <Text size="xxl">{rightEmoji}</Text>
        )}
        {rightIcon && (
          <MaterialIcons name={rightIcon as any} size={32} color={colors.textDim} />
        )}
      </View>

      {/* Slider */}
      <View style={$sliderContainer}>
        <Slider
          style={$slider}
          minimumValue={minimumValue}
          maximumValue={maximumValue}
          value={value}
          onValueChange={onValueChange}
          step={step}
          minimumTrackTintColor={colors.tint}
          maximumTrackTintColor={colors.palette.neutral300}
          thumbStyle={{ 
            backgroundColor: colors.tint,
            width: 24,
            height: 24,
          }}
        />
      </View>

      {/* Labels */}
      <View style={$labelContainer}>
        {leftLabel && (
          <Text 
            size="xs" 
            style={{ color: colors.textDim }}
          >
            {leftLabel}
          </Text>
        )}
        <View style={$spacer} />
        {rightLabel && (
          <Text 
            size="xs" 
            style={{ color: colors.textDim }}
          >
            {rightLabel}
          </Text>
        )}
      </View>

      {/* Current value */}
      <View style={$valueContainer}>
        <Text 
          size="lg" 
          weight="medium"
          style={{ color: colors.tint }}
        >
          {Math.round(value)}%
        </Text>
      </View>
    </View>
  )
}

const $emojiContainer: ViewStyle = {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 16,
  paddingHorizontal: 8,
}

const $sliderContainer: ViewStyle = {
  paddingHorizontal: 16,
  marginBottom: 8,
}

const $slider: ViewStyle = {
  width: '100%',
  height: 40,
}

const $labelContainer: ViewStyle = {
  flexDirection: 'row',
  justifyContent: 'space-between',
  paddingHorizontal: 24,
  marginBottom: 16,
}

const $valueContainer: ViewStyle = {
  alignItems: 'center',
}

const $spacer: ViewStyle = {
  flex: 1,
}
