import React from 'react'
import { View, TouchableOpacity, StyleSheet } from 'react-native'
import { Text } from '@/components/Text'
import { useAppTheme } from '@/theme/context'
import { useNavigation } from '@react-navigation/native'
import { MaterialIcons } from '@expo/vector-icons'

export const LearnFromFavVideos: React.FC = () => {
  const { theme } = useAppTheme()
  const navigation = useNavigation()

  const handleLinkPress = () => {
    ;(navigation as any).navigate('LearnFromLink')
  }

  const handleVideoPress = () => {
    ;(navigation as any).navigate('AdminPost')
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Text style={[styles.title, { color: theme.colors.text }]}>
        Learn from your fav videos
      </Text>
      
      <View style={styles.optionsContainer}>
        {/* Link Option */}
        <TouchableOpacity
          style={[styles.optionChip, { 
            backgroundColor: theme.colors.palette.neutral200,
            borderColor: theme.colors.separator 
          }]}
          onPress={handleLinkPress}
          activeOpacity={0.7}
        >
          <MaterialIcons name="link" size={18} color={theme.colors.tint} />
          <Text style={[styles.optionText, { color: theme.colors.text }]}>
            Add Link
          </Text>
        </TouchableOpacity>

        {/* Video Option */}
        <TouchableOpacity
          style={[styles.optionChip, { 
            backgroundColor: theme.colors.palette.neutral200,
            borderColor: theme.colors.separator 
          }]}
          onPress={handleVideoPress}
          activeOpacity={0.7}
        >
          <MaterialIcons name="videocam" size={18} color={theme.colors.tint} />
          <Text style={[styles.optionText, { color: theme.colors.text }]}>
            Add Video
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    marginBottom: 10,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
    textAlign: 'left',
  },
  optionsContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  optionChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    gap: 8,
  },
  optionText: {
    fontSize: 14,
    fontWeight: '600',
  },
})

