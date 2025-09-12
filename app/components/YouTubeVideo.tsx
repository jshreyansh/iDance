import React from 'react'
import { View, ViewStyle, Platform, Linking, TouchableOpacity, Image, ImageStyle } from 'react-native'
import { Text } from './Text'
import { useAppTheme } from '@/theme/context'
import type { ThemedStyle } from '@/theme/types'
import { MaterialIcons } from '@expo/vector-icons'

interface YouTubeVideoProps {
  videoId: string
  title: string
  width?: number | string
  height?: number | string
  style?: ViewStyle
  showTitle?: boolean
  fallbackImageUrl?: string
}

export const YouTubeVideo: React.FC<YouTubeVideoProps> = ({
  videoId,
  title,
  width = '100%',
  height = 300,
  style,
  showTitle = true,
  fallbackImageUrl
}) => {
  const { themed, theme } = useAppTheme()

  // Generate YouTube thumbnail URL
  const thumbnailUrl = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`
  
  // Generate YouTube embed URL
  const embedUrl = `https://www.youtube.com/embed/${videoId}`
  
  // Generate YouTube watch URL for mobile fallback
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`

  const handleVideoPress = () => {
    if (Platform.OS === 'web') {
      // On web, we can use iframe
      return
    } else {
      // On mobile, open YouTube app or browser
      Linking.openURL(watchUrl).catch(err => {
        console.error('Failed to open YouTube:', err)
      })
    }
  }

  if (Platform.OS === 'web') {
    // Web: Use iframe for embedded video
    return (
      <View style={[themed($container), style]}>
        {showTitle && (
          <Text 
            text={title} 
            style={themed($title)} 
            numberOfLines={2}
          />
        )}
        <View style={themed($videoContainer)}>
          <iframe
            width={width}
            height={height}
            src={embedUrl}
            title={title}
            frameBorder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            style={{ 
              border: 0, 
              borderRadius: 12,
              width: '100%',
              height: '100%'
            }}
          />
        </View>
      </View>
    )
  } else {
    // Mobile: Show thumbnail with play button overlay
    return (
      <View style={[themed($container), style]}>
        {showTitle && (
          <Text 
            text={title} 
            style={themed($title)} 
            numberOfLines={2}
          />
        )}
        <TouchableOpacity 
          style={themed($videoContainer)}
          onPress={handleVideoPress}
          activeOpacity={0.8}
        >
          <Image
            source={{ uri: fallbackImageUrl || thumbnailUrl }}
            style={themed($thumbnail)}
            resizeMode="cover"
          />
          
          {/* Play Button Overlay */}
          <View style={themed($playButtonOverlay)}>
            <View style={themed($playButton)}>
              <MaterialIcons 
                name="play-arrow" 
                size={48} 
                color="white" 
              />
            </View>
          </View>
          
          {/* YouTube Branding */}
          <View style={themed($youtubeBranding)}>
            <MaterialIcons 
              name="play-circle-filled" 
              size={24} 
              color="#FF0000" 
            />
            <Text 
              text="YouTube" 
              style={themed($youtubeText)} 
            />
          </View>
        </TouchableOpacity>
      </View>
    )
  }
}

// Styles
const $container: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.lg,
})

const $title: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  fontSize: 18,
  fontWeight: 'bold',
  color: colors.text,
  marginBottom: spacing.md,
  textAlign: 'center',
})

const $videoContainer: ThemedStyle<ViewStyle> = ({ colors }) => ({
  width: '100%',
  height: 300,
  backgroundColor: colors.separator,
  borderRadius: 12,
  overflow: 'hidden',
  position: 'relative',
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.1,
  shadowRadius: 8,
  elevation: 4,
})

const $thumbnail: ImageStyle = {
  width: '100%',
  height: '100%',
}

const $playButtonOverlay: ThemedStyle<ViewStyle> = () => ({
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  justifyContent: 'center',
  alignItems: 'center',
  backgroundColor: 'rgba(0, 0, 0, 0.3)',
})

const $playButton: ThemedStyle<ViewStyle> = () => ({
  width: 80,
  height: 80,
  borderRadius: 40,
  backgroundColor: 'rgba(0, 0, 0, 0.7)',
  justifyContent: 'center',
  alignItems: 'center',
  borderWidth: 3,
  borderColor: 'white',
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 8,
  elevation: 8,
})

const $youtubeBranding: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  position: 'absolute',
  bottom: 12,
  right: 12,
  flexDirection: 'row',
  alignItems: 'center',
  backgroundColor: 'rgba(0, 0, 0, 0.8)',
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.xs,
  borderRadius: 6,
  gap: spacing.xs,
})

const $youtubeText: ThemedStyle<ViewStyle> = () => ({
  color: 'white',
  fontSize: 12,
  fontWeight: '600',
})
