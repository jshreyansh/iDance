import React, { useState, useRef, useEffect } from 'react'
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Dimensions,
  Platform,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAppTheme } from '@/theme/context'
import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { AppStackParamList } from '@/navigators/AppNavigator'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { Video, ResizeMode } from 'expo-av'

import { Screen } from '@/components/Screen'
import { getVideoUploadUrl, completeSession } from '@/infra/api/endpoints/session.api'
import { getToken } from '@/infra/storage/tokenStorage'

const { width: SCREEN_WIDTH } = Dimensions.get('window')
const VIDEO_CONTAINER_WIDTH = SCREEN_WIDTH - 32

type VideoCropScreenProps = NativeStackScreenProps<AppStackParamList, 'VideoCrop'>

interface AspectRatioOption {
  label: string
  value: number
  icon: string
}

const aspectRatioOptions: AspectRatioOption[] = [
  { label: 'Square', value: 1, icon: 'crop-square' },
  { label: 'Portrait', value: 0.5625, icon: 'crop-portrait' },
  { label: 'Landscape', value: 1.7778, icon: 'crop-landscape' },
]

export const VideoCropScreen: React.FC<VideoCropScreenProps> = ({ navigation, route }) => {
  const { videoUri, sessionId, sessionData } = route.params
  const { theme } = useAppTheme()
  const insets = useSafeAreaInsets()

  // State
  const [selectedAspectRatio, setSelectedAspectRatio] = useState(1) // Default to Square
  const [videoLoading, setVideoLoading] = useState(true)
  const [processing, setProcessing] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [videoDimensions, setVideoDimensions] = useState({ width: 0, height: 0 })
  
  const videoRef = useRef<Video>(null)
  const videoElementRef = useRef<HTMLVideoElement>(null)
  const videoLoadedRef = useRef(false)

  // Calculate container style based on aspect ratio template
  const getContainerStyle = () => {
    // Fixed template sizes for each aspect ratio
    const templates = {
      1: { width: VIDEO_CONTAINER_WIDTH, height: VIDEO_CONTAINER_WIDTH }, // Square
      0.5625: { width: VIDEO_CONTAINER_WIDTH, height: VIDEO_CONTAINER_WIDTH * (16/9) }, // Portrait (9/16 = 0.5625)
      1.7778: { width: VIDEO_CONTAINER_WIDTH, height: VIDEO_CONTAINER_WIDTH * (9/16) }, // Landscape (16/9 = 1.7778)
    }
    
    const template = templates[selectedAspectRatio as keyof typeof templates] || templates[1] // fallback to square
    const maxHeight = 500
    
    return {
      width: template.width,
      height: Math.min(template.height, maxHeight),
    }
  }

  // Handle video load
  const handleVideoLoad = () => {
    if (videoLoading && !videoLoadedRef.current) { // Only process once
      videoLoadedRef.current = true
      setVideoLoading(false)
      setVideoError(false)
      
      if (Platform.OS === 'web' && videoElementRef.current) {
        const video = videoElementRef.current
        const dimensions = {
          width: video.videoWidth,
          height: video.videoHeight
        }
        
        setVideoDimensions(dimensions)
        console.log('Video loaded:', dimensions)
      }
    }
  }

  const handleVideoError = () => {
    setVideoLoading(false)
    setVideoError(true)
  }

  // Handle aspect ratio change
  const handleAspectRatioChange = (ratio: number) => {
    console.log('Aspect ratio changed to:', ratio)
    setSelectedAspectRatio(ratio)
  }

  // Calculate video style based on aspect ratio - PRODUCTION READY APPROACH
  const getVideoStyle = () => {
    if (!videoDimensions.width || !videoDimensions.height) {
      return { width: '100%', height: '100%' }
    }
    
    const videoAspect = videoDimensions.width / videoDimensions.height
    const containerAspect = selectedAspectRatio
    
    // If video aspect matches container, no adjustment needed
    if (Math.abs(videoAspect - containerAspect) < 0.01) {
      return { width: '100%', height: '100%' }
    }
    
    // Calculate how to fit video in container
    if (videoAspect > containerAspect) {
      // Video is wider than container - fit to height, crop sides
      return {
        width: `${(containerAspect / videoAspect) * 100}%`,
        height: '100%',
        marginLeft: `${((1 - (containerAspect / videoAspect)) / 2) * 100}%`,
      }
    } else {
      // Video is taller than container - fit to width, crop top/bottom
      return {
        width: '100%',
        height: `${(videoAspect / containerAspect) * 100}%`,
        marginTop: `${((1 - (videoAspect / containerAspect)) / 2) * 100}%`,
      }
    }
  }

  // Web video component
  const WebVideo = ({ uri, style }: any) => {
    if (Platform.OS === 'web') {
      const videoStyle = getVideoStyle()
      
      return (
        <video
          ref={videoElementRef}
          src={uri}
          style={{
            ...style,
            ...videoStyle,
            display: 'block',
          }}
          autoPlay
          muted
          loop
          playsInline
          controls={false}
          onLoadedMetadata={handleVideoLoad}
          onError={handleVideoError}
        />
      )
    }
    
    return (
      <Video
        ref={videoRef}
        source={{ uri }}
        style={[style, getVideoStyle()]}
        resizeMode={ResizeMode.CONTAIN}
        shouldPlay={true}
        isLooping={true}
        isMuted={true}
        useNativeControls={false}
        // iOS Safari compatibility
        shouldCorrectPitch={true}
        onLoad={handleVideoLoad}
        onError={handleVideoError}
      />
    )
  }

  // Process and upload video (Presigned URL flow like VideoUploadScreen)
  const handleCropAndUpload = async () => {
    if (videoError) {
      Alert.alert('Error', 'Please select a valid video file')
      return
    }

    setProcessing(true)
    
    try {
      // Prepare presigned upload URL
      const token = await getToken()
      if (!token) {
        Alert.alert('Error', 'Please login again')
        return
      }

      const fakeFile = { name: `video_${Date.now()}.mp4`, type: 'video/mp4', uri: videoUri, size: 25 * 1024 * 1024 }
      const uploadUrlResponse = await getVideoUploadUrl(token, {
        session_id: sessionId,
        file_extension: 'mp4',
        content_type: fakeFile.type,
        file_size_mb: fakeFile.size / (1024 * 1024),
      })

      const { upload_url, file_url, content_type } = uploadUrlResponse

      // Upload to S3
      const fileResponse = await fetch(videoUri)
      const fileBlob = await fileResponse.blob()
      
      console.log('Uploading to S3:', upload_url)
      const uploadResponse = await fetch(upload_url, {
        method: 'PUT',
        headers: { 'Content-Type': content_type },
        body: fileBlob,
      })
      
      if (!uploadResponse.ok) {
        throw new Error(`S3 upload failed: ${uploadResponse.status} ${uploadResponse.statusText}`)
      }
      
      console.log('S3 upload successful')

      // Complete session with crop data
      const completionData = {
        sessionId: sessionId,
        endTime: new Date().toISOString(),
        durationMinutes: 0,
        caloriesBurned: 0,
        videoURL: file_url,
        score: 0,
        stars: 0,
        rating: 0,
        highlightText: sessionData?.highlightText || 'Shared from Crop',
        tags: sessionData?.tags || [],
        // Add crop data for backend processing
        cropData: {
          aspectRatio: selectedAspectRatio,
          videoDimensions: videoDimensions,
          cropTemplate: selectedAspectRatio === 1 ? 'square' : selectedAspectRatio === 0.5625 ? 'portrait' : 'landscape'
        }
      }
      
      console.log('Completing session with data:', completionData)
      console.log('Calling completeSession with token:', token ? 'Present' : 'Missing')
      
      try {
        await completeSession(token, sessionId, completionData)
        console.log('Session completed successfully')
      } catch (sessionError) {
        console.error('Session completion failed:', sessionError)
        throw sessionError
      }

      // Navigate to Demo/Home
      ;(navigation as any).navigate('Demo')

    } catch (error: any) {
      console.error('Video upload error:', error)
      console.error('Error details:', {
        message: error?.message,
        name: error?.name,
        stack: error?.stack
      })
      Alert.alert('Error', `Failed to upload video: ${error?.message || 'Unknown error'}`)
    } finally {
      setProcessing(false)
    }
  }

  const handleCancel = () => {
    navigation.goBack()
  }

  // Reset video loaded ref when video URI changes
  useEffect(() => {
    videoLoadedRef.current = false
    setVideoLoading(true)
  }, [videoUri])

  return (
    <Screen preset="fixed" safeAreaEdges={["top"]}>
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { 
          paddingTop: insets.top,
          borderBottomColor: theme.colors.separator 
        }]}>
          <TouchableOpacity onPress={handleCancel} style={styles.headerButton}>
            <MaterialIcons name="arrow-back" size={24} color={theme.colors.text} />
          </TouchableOpacity>
          
          <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
            Crop
          </Text>
          
          <TouchableOpacity 
            onPress={handleCropAndUpload} 
            disabled={processing || videoError}
            style={[styles.headerButton, processing && styles.headerButtonDisabled]}
          >
            <Text style={[styles.headerButtonText, { color: theme.colors.tint }]}>
              {processing ? 'Uploading...' : 'Finish'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Scrollable Content */}
        <ScrollView 
          style={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContentContainer}
        >
          {/* Video Preview */}
          <View style={styles.videoSection}>
            <View style={[
            styles.videoContainer, 
            getContainerStyle(),
            { borderColor: theme.colors.tint }
          ]}>
              {videoError ? (
                <View style={styles.errorContainer}>
                  <MaterialIcons name="error" size={48} color={theme.colors.textDim} />
                  <Text style={[styles.errorText, { color: theme.colors.textDim }]}>
                    Failed to load video
                  </Text>
                </View>
              ) : (
                <WebVideo
                  uri={videoUri}
                  style={styles.video}
                />
              )}
              
              {videoLoading && (
                <View style={styles.loadingOverlay}>
                  <MaterialIcons name="video-library" size={32} color={theme.colors.textDim} />
                  <Text style={[styles.loadingText, { color: theme.colors.textDim }]}>
                    Loading video...
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Aspect Ratio Selector */}
          <View style={styles.aspectRatioSection}>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.aspectRatioContainer}
            >
              {aspectRatioOptions.map((option) => (
                <TouchableOpacity
                  key={option.value}
                                  style={[
                  styles.aspectRatioButton,
                  selectedAspectRatio === option.value && styles.aspectRatioButtonSelected,
                  { 
                    borderColor: selectedAspectRatio === option.value ? theme.colors.tint : theme.colors.border,
                    backgroundColor: selectedAspectRatio === option.value ? `${theme.colors.tint}20` : 'transparent'
                  }
                ]}
                  onPress={() => handleAspectRatioChange(option.value)}
                >
                  <MaterialIcons 
                    name={option.icon as any} 
                    size={24} 
                    color={selectedAspectRatio === option.value ? theme.colors.tint : theme.colors.textDim} 
                  />
                  <Text style={[
                    styles.aspectRatioLabel,
                    { color: selectedAspectRatio === option.value ? theme.colors.tint : theme.colors.textDim }
                  ]}>
                    {option.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Video Info */}
          {videoDimensions.width > 0 && (
            <View style={styles.videoInfoSection}>
              <Text style={[styles.videoInfoText, { color: theme.colors.textDim }]}>
                Original: {videoDimensions.width} × {videoDimensions.height}
              </Text>
              <Text style={[styles.videoInfoText, { color: theme.colors.textDim }]}>
                Template: {selectedAspectRatio === 1 ? '1:1 Square' : selectedAspectRatio === 0.5625 ? '9:16 Portrait' : '16:9 Landscape'}
              </Text>
            </View>
          )}

          {/* Instructions */}
          <View style={styles.instructionsSection}>
            <Text style={[styles.instructionsText, { color: theme.colors.textDim }]}>
              Choose a template to crop your video. The video will be scaled to fit the selected template.
            </Text>
          </View>
        </ScrollView>

        {/* Sticky Action Buttons */}
        <View style={[
          styles.stickyActionSection, 
          { 
            paddingBottom: insets.bottom,
            borderTopColor: theme.colors.separator,
            backgroundColor: theme.colors.background,
          }
        ]}>
          <Button
            text="Cancel"
            onPress={handleCancel}
            style={[styles.cancelButton, { borderColor: theme.colors.border }]}
            textStyle={[styles.cancelButtonText, { color: theme.colors.text }]}
          />
          
          <Button
            text={processing ? "Uploading..." : "Finish & Share"}
            onPress={handleCropAndUpload}
            disabled={processing || videoError}
            style={[styles.continueButton, { backgroundColor: theme.colors.tint }]}
            textStyle={styles.continueButtonText}
          />
        </View>
      </View>
    </Screen>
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerButton: {
    padding: 8,
  },
  headerButtonDisabled: {
    opacity: 0.5,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  headerButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  videoSection: {
    padding: 16,
    alignItems: 'center',
  },
  videoContainer: {
    backgroundColor: '#000',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
  },
  video: {
    width: '100%',
    height: '100%',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  loadingText: {
    marginTop: 8,
    fontSize: 14,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    marginTop: 8,
    fontSize: 14,
  },
  aspectRatioSection: {
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  aspectRatioContainer: {
    paddingHorizontal: 8,
    justifyContent: 'center',
  },
  aspectRatioButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    marginHorizontal: 8,
    borderRadius: 12,
    borderWidth: 2,
    minWidth: 80,
  },
  aspectRatioButtonSelected: {
    // Theme colors will be applied dynamically
  },
  aspectRatioLabel: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '500',
  },
  videoInfoSection: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
  },
  videoInfoText: {
    fontSize: 12,
    marginBottom: 4,
  },
  instructionsSection: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    alignItems: 'center',
  },
  instructionsText: {
    fontSize: 14,
    textAlign: 'center',
  },
  scrollContent: {
    flex: 1,
  },
  scrollContentContainer: {
    paddingBottom: 20,
  },
  stickyActionSection: {
    padding: 16,
    flexDirection: 'row',
    gap: 12,
    borderTopWidth: 1,
  },
  cancelButton: {
    flex: 1,
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  continueButton: {
    flex: 2,
  },
  continueButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
}) 