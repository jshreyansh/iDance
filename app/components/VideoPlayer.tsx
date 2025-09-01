import React, { useState, useRef, useCallback } from 'react'
import { View, StyleSheet, ActivityIndicator, Platform, ViewStyle } from 'react-native'
import { Video, ResizeMode, AVPlaybackStatus } from 'expo-av'
import { useAppTheme } from '@/theme/context'
import { 
  VideoDimensions, 
  getVideoContainerStyles, 
  needsDimensionDetection, 
  createVideoDimensions,
  getFallbackDimensions 
} from '@/utils/videoHelpers'

export interface VideoPlayerProps {
  videoUrl: string
  videoDimensions?: VideoDimensions
  style?: ViewStyle | ViewStyle[]
  autoPlay?: boolean
  loop?: boolean
  muted?: boolean
  controls?: boolean
  resizeMode?: ResizeMode
  onLoad?: (data: any) => void
  onError?: (error: any) => void
  onPlaybackStatusUpdate?: (status: AVPlaybackStatus) => void
  onDimensionsDetected?: (dimensions: VideoDimensions) => void
  showLoadingIndicator?: boolean
  maxWidth?: number
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  videoUrl,
  videoDimensions,
  style,
  autoPlay = false,
  loop = false,
  muted = true,
  controls = false,
  resizeMode = ResizeMode.COVER,
  onLoad,
  onError,
  onPlaybackStatusUpdate,
  onDimensionsDetected,
  showLoadingIndicator = true,
  maxWidth
}) => {
  const { theme } = useAppTheme()
  const videoRef = useRef<Video>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [detectedDimensions, setDetectedDimensions] = useState<VideoDimensions | null>(null)

  // Use provided dimensions or fallback
  const effectiveDimensions = videoDimensions || detectedDimensions || getFallbackDimensions()
  
  // Get container styles based on dimensions
  const containerStyles = getVideoContainerStyles(effectiveDimensions, maxWidth)

  const handleVideoLoad = useCallback((data: any) => {
    setLoading(false)
    setError(false)
    
    // If dimensions need detection and we have natural size data
    if (needsDimensionDetection(videoDimensions) && data?.naturalSize) {
      const detected = createVideoDimensions(
        data.naturalSize.width,
        data.naturalSize.height
      )
      setDetectedDimensions(detected)
      onDimensionsDetected?.(detected)
      console.log('Detected video dimensions:', detected)
    }
    
    onLoad?.(data)
  }, [videoDimensions, onLoad, onDimensionsDetected])

  const handleVideoError = useCallback((errorData: any) => {
    setLoading(false)
    setError(true)
    console.error('Video load error:', errorData)
    onError?.(errorData)
  }, [onError])

  // For web platform, use HTML5 video
  if (Platform.OS === 'web') {
    return (
      <View style={[styles.container, containerStyles, style]}>
        {loading && showLoadingIndicator && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={theme.colors.tint} />
          </View>
        )}
        <video
          src={videoUrl}
          style={{
            width: '100%',
            height: '100%',
            objectFit: resizeMode === ResizeMode.COVER ? 'cover' : 'contain',
            borderRadius: 8,
          }}
          autoPlay={autoPlay}
          loop={loop}
          muted={muted}
          controls={controls}
          playsInline
          onLoadedMetadata={(e) => {
            const video = e.target as HTMLVideoElement
            handleVideoLoad({
              naturalSize: {
                width: video.videoWidth,
                height: video.videoHeight
              }
            })
          }}
          onError={handleVideoError}
        />
      </View>
    )
  }

  // For native platforms, use Expo AV
  return (
    <View style={[styles.container, containerStyles, style]}>
      {loading && showLoadingIndicator && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={theme.colors.tint} />
        </View>
      )}
      <Video
        ref={videoRef}
        source={{ uri: videoUrl }}
        style={styles.video}
        resizeMode={resizeMode}
        shouldPlay={autoPlay}
        isLooping={loop}
        isMuted={muted}
        useNativeControls={controls}
        shouldCorrectPitch={true} // iOS Safari compatibility
        onLoad={handleVideoLoad}
        onError={handleVideoError}
        onPlaybackStatusUpdate={onPlaybackStatusUpdate}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#000',
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  loadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    zIndex: 1,
  },
})

