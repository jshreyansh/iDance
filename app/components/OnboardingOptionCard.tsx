import React from 'react'
import { View, ViewStyle, TouchableOpacity, TextStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { MaterialIcons } from '@expo/vector-icons'
import { useAppTheme } from '@/theme/context'
import { Text } from './Text'
import { OnboardingOption } from '@/types/onboarding.types'

interface OnboardingOptionCardProps {
  option: OnboardingOption
  isSelected: boolean
  onPress: (optionId: string) => void
  style?: ViewStyle
  size?: 'small' | 'medium' | 'large'
}

export function OnboardingOptionCard({ 
  option, 
  isSelected, 
  onPress, 
  style,
  size = 'medium'
}: OnboardingOptionCardProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  const scale = useSharedValue(1)

  const handlePress = () => {
    // Bounce animation
    scale.value = withSpring(0.95, { duration: 100 }, () => {
      scale.value = withSpring(1, { duration: 100 })
    })
    onPress(option.id)
  }

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }))

  const cardSize = {
    small: { minHeight: 70, padding: spacing.sm },
    medium: { minHeight: 100, padding: spacing.sm },
    large: { minHeight: 120, padding: spacing.md },
  }[size]

  return (
    <Animated.View style={[animatedStyle, style]}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={handlePress}
        style={[
          $cardContainer,
          cardSize,
        {
          borderColor: isSelected ? colors.tint : colors.border,
          backgroundColor: isSelected ? colors.palette.neutral200 : colors.background,
          borderWidth: isSelected ? 2 : 1,
          shadowOpacity: isSelected ? 0.15 : 0.1,
          shadowRadius: isSelected ? 6 : 4,
          elevation: isSelected ? 5 : 3,
        }
        ]}
      >
        {/* Emoji/Icon */}
        {option.emoji && (
          <Text 
            size={size === 'large' ? 'xl' : 'lg'} 
            style={$emoji}
          >
            {option.emoji}
          </Text>
        )}
        {option.icon && (
          <MaterialIcons 
            name={option.icon as any} 
            size={size === 'large' ? 32 : 24} 
            color={isSelected ? colors.tint : colors.textDim}
            style={$icon}
          />
        )}

        {/* Label */}
        <Text 
          size={size === 'small' ? 'xs' : size === 'medium' ? 'sm' : 'md'}
          weight="medium"
          style={[
            $label,
            { color: isSelected ? colors.text : colors.text }
          ]}
        >
          {option.label}
        </Text>

        {/* Description */}
        {option.description && (
          <Text 
            size="xs"
            style={[
              $description,
              { color: isSelected ? colors.textDim : colors.textDim }
            ]}
            numberOfLines={2}
          >
            {option.description}
          </Text>
        )}

        {/* Selection indicator */}
        {isSelected && (
          <View style={[$selectionIndicator, { backgroundColor: colors.tint }]}>
            <Text size="xs" style={{ color: colors.palette.neutral100 }}>
              ✓
            </Text>
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
  )
}

const $cardContainer: ViewStyle = {
  borderRadius: 16,
  justifyContent: 'center',
  alignItems: 'center',
  position: 'relative',
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.1,
  shadowRadius: 4,
  elevation: 3,
}

const $emoji: TextStyle = {
  marginBottom: 6,
}

const $icon: ViewStyle = {
  marginBottom: 6,
}

const $label: TextStyle = {
  textAlign: 'center',
  marginBottom: 3,
}

const $description: TextStyle = {
  textAlign: 'center',
  lineHeight: 14,
  paddingHorizontal: 4,
}

const $selectionIndicator: ViewStyle = {
  position: 'absolute',
  top: 8,
  right: 8,
  width: 24,
  height: 24,
  borderRadius: 12,
  justifyContent: 'center',
  alignItems: 'center',
}
