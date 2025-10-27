import React, { useEffect } from 'react'
import { View, ViewStyle, ActivityIndicator } from 'react-native'
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withRepeat, 
  withTiming,
  Easing
} from 'react-native-reanimated'
import { useAppTheme } from '@/theme/context'
import type { ThemedStyle } from '@/theme/types'

interface LoadingSpinnerProps {
  size?: 'small' | 'large'
  color?: string
  style?: ViewStyle
  showRing?: boolean
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 'large',
  color,
  style,
  showRing = true
}) => {
  const { theme } = useAppTheme()
  const rotation = useSharedValue(0)

  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, {
        duration: 1000,
        easing: Easing.linear,
      }),
      -1,
      false
    )
  }, [rotation])

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }))

  const spinnerColor = color || theme.colors.tint

  const { themed } = useAppTheme()

  return (
    <View style={[themed($spinnerContainer), style]}>
      <ActivityIndicator size={size} color={spinnerColor} />
      {showRing && (
        <Animated.View 
          style={[
            themed($spinnerRing), 
            { borderColor: spinnerColor + '20' },
            animatedStyle
          ]} 
        />
      )}
    </View>
  )
}

const $spinnerContainer: ThemedStyle<ViewStyle> = () => ({
  position: 'relative',
  justifyContent: 'center',
  alignItems: 'center',
})

const $spinnerRing: ThemedStyle<ViewStyle> = () => ({
  position: 'absolute',
  top: -8,
  left: -8,
  right: -8,
  bottom: -8,
  borderWidth: 2,
  borderRadius: 50,
  borderStyle: 'dashed',
})
