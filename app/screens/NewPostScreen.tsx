import React, { useState } from 'react'
import { View, StyleSheet, TouchableOpacity, Alert, Platform } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAppTheme } from '@/theme/context'
import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { AppStackParamList } from '@/navigators/AppNavigator'
import { Text } from '@/components/Text'
import * as ImagePicker from 'expo-image-picker'

type NewPostScreenProps = NativeStackScreenProps<AppStackParamList, 'NewPost'>

export const NewPostScreen: React.FC<NewPostScreenProps> = ({ navigation }) => {
  const { theme } = useAppTheme()
  const insets = useSafeAreaInsets()

  const [isPickingVideo, setIsPickingVideo] = useState(false)

  const pickVideoFromGallery = async () => {
    setIsPickingVideo(true)
    try {
      // Request permissions
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync()
      
      if (permissionResult.granted === false) {
        Alert.alert('Permission Required', 'Permission to access media library is required!')
        return
      }

      // Launch video picker
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        allowsEditing: false,
        quality: 1,
      })

      if (!result.canceled && result.assets[0]) {
        const video = result.assets[0]
        
        // Navigate to metadata screen with video data
        navigation.navigate('NewPostMetadata', {
          videoUri: video.uri,
          videoName: `video_${Date.now()}.mp4`,
          videoType: 'video/mp4',
          videoSize: video.fileSize || 25 * 1024 * 1024, // Default size if not available
        })
      }
    } catch (error) {
      console.error('Video picker error:', error)
      Alert.alert('Error', 'Failed to pick video')
    } finally {
      setIsPickingVideo(false)
    }
  }

  const pickVideoFromCamera = async () => {
    setIsPickingVideo(true)
    try {
      // Request camera permissions
      const permissionResult = await ImagePicker.requestCameraPermissionsAsync()
      
      if (permissionResult.granted === false) {
        Alert.alert('Permission Required', 'Permission to access camera is required!')
        return
      }

      // Launch camera for video recording
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        allowsEditing: false,
        quality: 1,
        videoMaxDuration: 60, // 60 seconds max
      })

      if (!result.canceled && result.assets[0]) {
        const video = result.assets[0]
        
        // Navigate to metadata screen with video data
        navigation.navigate('NewPostMetadata', {
          videoUri: video.uri,
          videoName: `video_${Date.now()}.mp4`,
          videoType: 'video/mp4',
          videoSize: video.fileSize || 25 * 1024 * 1024, // Default size if not available
        })
      }
    } catch (error) {
      console.error('Camera error:', error)
      Alert.alert('Error', 'Failed to record video')
    } finally {
      setIsPickingVideo(false)
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { 
        paddingTop: insets.top,
        borderBottomColor: theme.colors.separator 
      }]}> 
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={() => navigation.goBack()}
        >
          <MaterialIcons 
            name="arrow-back" 
            size={24} 
            color={theme.colors.text} 
          />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>New Post</Text>
        <View style={styles.placeholder} />
      </View>

      {/* Content */}
      <View style={styles.content}>
        <View style={styles.titleSection}>
          <Text style={[styles.title, { color: theme.colors.text }]}>
            Share your dance
          </Text>
          <Text style={[styles.subtitle, { color: theme.colors.textDim }]}>
            Choose how you want to create your post
          </Text>
        </View>

        {/* Video Selection Options */}
        <View style={styles.optionsContainer}>
          {/* Gallery Option */}
          <TouchableOpacity 
            style={[styles.optionCard, { 
              backgroundColor: theme.colors.palette.neutral200,
              borderColor: theme.colors.separator 
            }]}
            onPress={pickVideoFromGallery}
            disabled={isPickingVideo}
          >
            <View style={[styles.iconContainer, { backgroundColor: theme.colors.tint }]}>
              <MaterialIcons 
                name="video-library" 
                size={32} 
                color={theme.colors.background} 
              />
            </View>
            <Text style={[styles.optionTitle, { color: theme.colors.text }]}>
              Choose from Gallery
            </Text>
            <Text style={[styles.optionDescription, { color: theme.colors.textDim }]}>
              Select an existing video from your device
            </Text>
          </TouchableOpacity>

          {/* Camera Option */}
          <TouchableOpacity 
            style={[styles.optionCard, { 
              backgroundColor: theme.colors.palette.neutral200,
              borderColor: theme.colors.separator 
            }]}
            onPress={pickVideoFromCamera}
            disabled={isPickingVideo}
          >
            <View style={[styles.iconContainer, { backgroundColor: theme.colors.tint }]}>
              <MaterialIcons 
                name="videocam" 
                size={32} 
                color={theme.colors.background} 
              />
            </View>
            <Text style={[styles.optionTitle, { color: theme.colors.text }]}>
              Record Video
            </Text>
            <Text style={[styles.optionDescription, { color: theme.colors.textDim }]}>
              Use your camera to record a new video
            </Text>
          </TouchableOpacity>
        </View>

        {/* Loading State */}
        {isPickingVideo && (
          <View style={styles.loadingContainer}>
            <Text style={[styles.loadingText, { color: theme.colors.textDim }]}>
              Opening...
            </Text>
          </View>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  titleSection: {
    marginBottom: 40,
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
  },
  optionsContainer: {
    gap: 20,
  },
  optionCard: {
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
  },
  iconContainer: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  optionTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  optionDescription: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  loadingContainer: {
    alignItems: 'center',
    marginTop: 20,
  },
  loadingText: {
    fontSize: 16,
  },
}) 