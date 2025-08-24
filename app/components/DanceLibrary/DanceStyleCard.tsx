import React from 'react'
import { View, TouchableOpacity, Image, ViewStyle, ImageStyle, useWindowDimensions } from 'react-native'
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
  const { width } = useWindowDimensions()
  
  // Responsive sizing based on screen width
  const isMobile = width < 768
  const isTablet = width >= 768 && width < 1024
  
  // Dynamic sizing for mobile optimization
  const cardHeight = isMobile ? 140 : isTablet ? 150 : 160
  const titleFontSize = isMobile ? 16 : isTablet ? 18 : 20
  const descriptionFontSize = isMobile ? 10 : isTablet ? 11 : 12
  const imageSize = isMobile ? 45 : isTablet ? 52 : 60
  const cardPadding = isMobile ? spacing.sm : spacing.md

  const handlePress = () => {
    onPress(danceStyle)
  }

  return (
    <TouchableOpacity
      style={[
        {
          height: cardHeight,
          borderRadius: isMobile ? 10 : 12,
          overflow: 'hidden',
          marginBottom: spacing.sm,
          shadowColor: colors.text,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.1,
          shadowRadius: isMobile ? 6 : 8,
          elevation: isMobile ? 3 : 4,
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
          padding: cardPadding,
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
              fontSize: titleFontSize,
              fontWeight: 'bold',
              marginBottom: isMobile ? spacing.xxs : spacing.xs,
              textShadowColor: 'rgba(0, 0, 0, 0.3)',
              textShadowOffset: { width: 0, height: 1 },
              textShadowRadius: 2,
              lineHeight: titleFontSize * 1.2,
            }}
            numberOfLines={isMobile ? 2 : 2}
            adjustsFontSizeToFit={true}
            minimumFontScale={0.8}
          >
            {danceStyle.name}
          </Text>
          
          <Text
            style={{
              color: 'rgba(255, 255, 255, 0.9)',
              fontSize: descriptionFontSize,
              fontWeight: '500',
              textShadowColor: 'rgba(0, 0, 0, 0.3)',
              textShadowOffset: { width: 0, height: 1 },
              textShadowRadius: 2,
              lineHeight: descriptionFontSize * 1.3,
            }}
            numberOfLines={isMobile ? 3 : 2}
            adjustsFontSizeToFit={true}
            minimumFontScale={0.8}
          >
            {danceStyle.description}
          </Text>
        </View>

        {/* Bottom section with embedded image */}
        <View style={{ 
          alignSelf: 'flex-end', 
          marginTop: isMobile ? spacing.xs : spacing.sm,
          transform: [{ rotate: '15deg' }],
          shadowColor: 'rgba(0, 0, 0, 0.3)',
          shadowOffset: { width: 2, height: 2 },
          shadowOpacity: 0.5,
          shadowRadius: 4,
        }}>
          <Image
            source={{ uri: danceStyle.imageUrl }}
            style={{
              width: imageSize,
              height: imageSize,
              borderRadius: isMobile ? 6 : 8,
              borderWidth: isMobile ? 1.5 : 2,
              borderColor: 'rgba(255, 255, 255, 0.3)',
            }}
            resizeMode="cover"
          />
        </View>
      </LinearGradient>
    </TouchableOpacity>
  )
} 