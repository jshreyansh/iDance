import React, { useState, useRef } from 'react'
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, Modal, Dimensions, Alert } from 'react-native'
import { Text } from './Text'
import { Icon } from './Icon'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import { AutoImage } from './AutoImage'
import { Video, ResizeMode } from 'expo-av'
import { VideoDimensions } from '@/utils/videoHelpers'
import { VideoPlayer } from './VideoPlayer'
import { DanceBreakdownButton } from './DanceBreakdownButton'

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window')

// Helper function to get optimal modal size for breakdown activity videos
const getBreakdownActivityVideoModalStyle = (videoDimensions?: VideoDimensions) => {
  if (!videoDimensions) {
    // Fallback to default modal sizing
    return {
      width: SCREEN_WIDTH * 0.9,
      height: SCREEN_HEIGHT * 0.7,
    }
  }

  const { width: videoWidth, height: videoHeight, orientation } = videoDimensions
  const aspectRatio = videoWidth / videoHeight
  
  // Calculate modal size based on screen dimensions
  const maxModalWidth = SCREEN_WIDTH * 0.9
  const maxModalHeight = SCREEN_HEIGHT * 0.8
  
  let modalWidth: number
  let modalHeight: number
  
  if (orientation === 'portrait') {
    // For portrait breakdown videos, prioritize fitting within screen height
    modalHeight = Math.min(maxModalHeight, SCREEN_HEIGHT * 0.75)
    modalWidth = modalHeight * aspectRatio
    
    // Ensure width doesn't exceed screen bounds
    if (modalWidth > maxModalWidth) {
      modalWidth = maxModalWidth
      modalHeight = modalWidth / aspectRatio
    }
  } else if (orientation === 'landscape') {
    // For landscape breakdown videos, prioritize fitting within screen width
    modalWidth = Math.min(maxModalWidth, SCREEN_WIDTH * 0.85)
    modalHeight = modalWidth / aspectRatio
    
    // Ensure height doesn't exceed screen bounds
    if (modalHeight > maxModalHeight) {
      modalHeight = maxModalHeight
      modalWidth = modalHeight * aspectRatio
    }
  } else {
    // Square breakdown videos - use balanced sizing
    const size = Math.min(maxModalWidth, maxModalHeight, SCREEN_WIDTH * 0.8)
    modalWidth = size
    modalHeight = size
  }
  
  return {
    width: Math.round(modalWidth),
    height: Math.round(modalHeight),
  }
}

interface BreakdownActivityCardProps {
  activity: {
    _id: string
    videoUrl: string
    title: string
    duration: number
    difficultyLevel: string
    totalSteps: number
    success: boolean
    createdAt: string
    activityType: string
    activityTitle: string
    activitySubtitle: string
    timestamp: string
    previewImage: string
    playableVideoUrl?: string
    videoDimensions?: VideoDimensions
    metadata: {
      totalSteps: number
      duration: number
      difficulty: string
      originalUrl: string
      playableUrl: string
      videoDimensions?: VideoDimensions
    }
  }
  onPress?: () => void
}

export const BreakdownActivityCard: React.FC<BreakdownActivityCardProps> = ({ activity, onPress }) => {
  const { theme } = useAppTheme()
  
  const [videoError, setVideoError] = useState(false)
  const [videoLoading, setVideoLoading] = useState(true)
  const [showVideoModal, setShowVideoModal] = useState(false)
  const [modalVideoError, setModalVideoError] = useState(false)
  const [modalVideoLoading, setModalVideoLoading] = useState(true)
  const videoRef = useRef<Video>(null)

  // Get the video URL to use (prefer playableVideoUrl from API response or metadata)
  const getVideoUrl = () => {
    return activity.playableVideoUrl || activity.metadata?.playableUrl || activity.previewImage
  }

  // Handle video preview tap
  const handleVideoPreview = () => {
    const videoUrl = getVideoUrl()
    if (videoUrl) {
      setShowVideoModal(true)
      setModalVideoError(false)
      setModalVideoLoading(true)
    }
  }

  // Close video modal
  const closeVideoModal = () => {
    setShowVideoModal(false)
    setModalVideoError(false)
    setModalVideoLoading(true)
  }

  // Format timestamp
  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp)
    const now = new Date()
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60))
    
    if (diffInHours < 1) return 'Just now'
    if (diffInHours < 24) return `${diffInHours}h ago`
    if (diffInHours < 168) return `${Math.floor(diffInHours / 24)}d ago`
    return date.toLocaleDateString()
  }

  // Format duration
  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  // Get difficulty color
  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty.toLowerCase()) {
      case 'beginner':
        return '#4CAF50'
      case 'intermediate':
        return '#FF9800'
      case 'advanced':
        return '#F44336'
      default:
        return theme.colors.tint
    }
  }


  return (
    <TouchableOpacity 
      style={[styles.container, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]} 
      onPress={onPress}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.iconContainer, { backgroundColor: theme.colors.tint + '20' }]}>
            <MaterialIcons name="video-library" size={24} color={theme.colors.tint} />
          </View>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: theme.colors.text }]}>{activity.activityTitle}</Text>
            <Text style={[styles.subtitle, { color: theme.colors.textDim }]}>{activity.activitySubtitle}</Text>
          </View>
        </View>
        <Text style={[styles.timeAgo, { color: theme.colors.textDim }]}>{formatTime(activity.timestamp)}</Text>
      </View>

      {/* Video Preview - Now with Dynamic Sizing like FeedCard */}
      {getVideoUrl() && (
        <View style={styles.videoPreview}>
          <TouchableOpacity onPress={handleVideoPreview} style={styles.videoContainer}>
            {getVideoUrl().includes('.mp4') || getVideoUrl().includes('.mov') ? (
              <>
                <VideoPlayer
                  videoUrl={getVideoUrl()}
                  videoDimensions={activity.videoDimensions || activity.metadata?.videoDimensions}
                  style={styles.previewVideo}
                  autoPlay={false}
                  muted={true}
                  loop={false}
                  controls={false}
                  resizeMode={ResizeMode.COVER}
                  onError={() => setVideoError(true)}
                  onLoad={() => setVideoLoading(false)}
                  showLoadingIndicator={false}
                  maxWidth={SCREEN_WIDTH - 40}
                />
                {videoLoading && (
                  <View style={styles.videoLoadingContainer}>
                    <ActivityIndicator size="small" color={theme.colors.tint} />
                  </View>
                )}
              </>
            ) : (
              <AutoImage
                source={{ uri: getVideoUrl() }}
                fallbackSource={{ uri: 'https://placehold.co/400x200?text=Video+Analysis' }}
                style={styles.previewImage}
              />
            )}
            <View style={styles.videoOverlay}>
              <MaterialIcons name="play-circle-outline" size={32} color="#fff" />
            </View>
          </TouchableOpacity>
        </View>
      )}

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <MaterialIcons name="access-time" size={16} color={theme.colors.textDim} />
          <Text style={[styles.statValue, { color: theme.colors.text }]}>{formatDuration(activity.duration)}</Text>
        </View>
        
        <View style={styles.statItem}>
          <MaterialIcons name="list" size={16} color={theme.colors.textDim} />
          <Text style={[styles.statValue, { color: theme.colors.text }]}>{activity.totalSteps} steps</Text>
        </View>
        
        <View style={styles.statItem}>
          <MaterialIcons name="trending-up" size={16} color={getDifficultyColor(activity.difficultyLevel)} />
          <Text style={[styles.statValue, { color: theme.colors.text }]}>{activity.difficultyLevel}</Text>
        </View>
        
        {/* <View style={styles.statItem}>
          <MaterialIcons 
            name={activity.success ? "check-circle" : "error"} 
            size={16} 
            color={activity.success ? '#4CAF50' : '#F44336'} 
          />
          <Text style={[styles.statValue, { color: activity.success ? '#4CAF50' : '#F44336' }]}>
            {activity.success ? 'Success' : 'Failed'}
          </Text>
        </View> */}
      </View>

      {/* Difficulty Badge */}
      <View style={[styles.difficultyContainer, { backgroundColor: getDifficultyColor(activity.difficultyLevel) + '20' }]}>
        <Text style={[styles.difficultyText, { color: getDifficultyColor(activity.difficultyLevel) }]}>
          {activity.difficultyLevel}
        </Text>
      </View>

      {/* Dance Breakdown Button */}
      <DanceBreakdownButton videoUrl={getVideoUrl()} />

      {/* Video Modal */}
      <Modal visible={showVideoModal} animationType="slide" transparent={true} onRequestClose={closeVideoModal}>
        <View style={styles.videoModalOverlay}>
          <View style={[styles.videoModalContent, getBreakdownActivityVideoModalStyle(activity.videoDimensions || activity.metadata?.videoDimensions)]}>
            <TouchableOpacity style={styles.videoModalClose} onPress={closeVideoModal}>
              <MaterialIcons name="close" size={28} color="#fff" />
            </TouchableOpacity>
            
            {modalVideoError ? (
              <View style={styles.videoErrorContainer}>
                <MaterialIcons name="error" size={48} color="#fff" />
                <Text style={styles.videoErrorText}>Video not available</Text>
              </View>
            ) : (
              <>
                <VideoPlayer
                  videoUrl={getVideoUrl()}
                  videoDimensions={activity.videoDimensions || activity.metadata?.videoDimensions}
                  style={styles.modalVideo}
                  autoPlay={false}
                  muted={false}
                  controls={true}
                  resizeMode={ResizeMode.CONTAIN}
                  onError={() => setModalVideoError(true)}
                  onLoad={() => setModalVideoLoading(false)}
                  onDimensionsDetected={(detected) => {
                    console.log('Breakdown activity video dimensions detected:', detected)
                  }}
                />
                {modalVideoLoading && (
                  <View style={styles.modalVideoLoading}>
                    <ActivityIndicator size="large" color="#fff" />
                    <Text style={styles.modalLoadingText}>Loading video...</Text>
                  </View>
                )}
              </>
            )}
          </View>
        </View>
      </Modal>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    marginBottom: 24, // Increased from 12 to 24 for more spacing like FeedCard
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 14,
  },
  timeAgo: {
    fontSize: 12,
  },
  videoPreview: {
    position: 'relative',
    marginBottom: 16, // Increased from 12 to 16 for more spacing
    borderRadius: 12, // Increased from 8 to 12 for more rounded corners like FeedCard
    overflow: 'hidden',
    aspectRatio: 1, // Square container like FeedCard
    backgroundColor: '#000',
  },
  videoContainer: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: 120,
    borderRadius: 8,
  },
  previewVideo: {
    width: '100%',
    height: '100%',
  },
  videoLoadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  videoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 12,
    marginTop: 8,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: 14,
    fontWeight: '500',
  },
  difficultyContainer: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  difficultyText: {
    fontSize: 12,
    fontWeight: '500',
    textTransform: 'uppercase',
  },
  // Video Modal Styles
  videoModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoModalContent: {
    // Dynamic width and height will be applied via getBreakdownActivityVideoModalStyle
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    backgroundColor: '#000',
    borderRadius: 16,
    overflow: 'hidden',
  },
  videoModalClose: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 2,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalVideo: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000',
    borderRadius: 16,
  },
  modalVideoLoading: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -50,
    marginTop: -50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalLoadingText: {
    color: '#fff',
    marginTop: 8,
    fontSize: 14,
  },
  videoErrorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoErrorText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
  },
  // modalVideoControls removed - VideoPlayer component handles controls internally
}) 