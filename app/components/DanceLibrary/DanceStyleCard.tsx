import React from 'react'
import { View, TouchableOpacity, Image, ViewStyle, ImageStyle } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { Text } from '@/components/Text'
import { useAppTheme } from '@/theme/context'
import { DanceStyle } from '@/types/danceLibrary.types'

interface DanceStyleCardProps {
  danceStyle: DanceStyle
  onPress: (danceStyle: DanceStyle) => void
  style?: ViewStyle
}

export const DanceStyleCard: React.FC<DanceStyleCardProps> = ({ 
  danceStyle, 
  onPress, 
  style 
}) => {
  const { theme: { colors, spacing } } = useAppTheme()

  const handlePress = () => {
    onPress(danceStyle)
  }

  return (
    <TouchableOpacity
      style={[
        {
          height: 160,
          borderRadius: 12,
          overflow: 'hidden',
          marginBottom: spacing.sm,
          shadowColor: colors.text,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.1,
          shadowRadius: 8,
          elevation: 4,
        },
        style
      ]}
      onPress={handlePress}
      activeOpacity={0.8}
      accessible={true}
      accessibilityLabel={`${danceStyle.name} dance style`}
      accessibilityHint={`Tap to explore ${danceStyle.name} dance style`}
      accessibilityRole="button"
    >
      <LinearGradient
        colors={danceStyle.gradientColors as [string, string] || [danceStyle.backgroundColor, danceStyle.backgroundColor]}
        style={{
          flex: 1,
          padding: spacing.md,
          justifyContent: 'space-between',
        }}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        {/* Top section with title */}
        <View style={{ flex: 1 }}>
          <Text
            style={{
              color: 'white',
              fontSize: 20,
              fontWeight: 'bold',
              marginBottom: spacing.xs,
              textShadowColor: 'rgba(0, 0, 0, 0.3)',
              textShadowOffset: { width: 0, height: 1 },
              textShadowRadius: 2,
            }}
            numberOfLines={2}
          >
            {danceStyle.name}
          </Text>
          
          <Text
            style={{
              color: 'rgba(255, 255, 255, 0.9)',
              fontSize: 12,
              fontWeight: '500',
              textShadowColor: 'rgba(0, 0, 0, 0.3)',
              textShadowOffset: { width: 0, height: 1 },
              textShadowRadius: 2,
            }}
            numberOfLines={2}
          >
            {danceStyle.description}
          </Text>
        </View>

        {/* Bottom section with embedded image */}
        <View style={{ 
          alignSelf: 'flex-end', 
          marginTop: spacing.sm,
          transform: [{ rotate: '15deg' }],
          shadowColor: 'rgba(0, 0, 0, 0.3)',
          shadowOffset: { width: 2, height: 2 },
          shadowOpacity: 0.5,
          shadowRadius: 4,
        }}>
          <Image
            source={{ uri: danceStyle.imageUrl }}
            style={{
              width: 60,
              height: 60,
              borderRadius: 8,
              borderWidth: 2,
              borderColor: 'rgba(255, 255, 255, 0.3)',
            }}
            resizeMode="cover"
          />
        </View>
      </LinearGradient>
    </TouchableOpacity>
  )
} 