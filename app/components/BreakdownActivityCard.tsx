import React, { useState, useRef } from 'react'
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, Modal } from 'react-native'
import { Text } from './Text'
import { Icon } from './Icon'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import { AutoImage } from './AutoImage'
import { Video, ResizeMode } from 'expo-av'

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
    metadata: {
      totalSteps: number
      duration: number
      difficulty: string
      originalUrl: string
      playableUrl: string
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
  const [modalPaused, setModalPaused] = useState(false)
  const [modalMuted, setModalMuted] = useState(false)
  const videoRef = useRef<Video>(null)
  const modalVideoRef = useRef<Video>(null)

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
      setModalPaused(false)
      setModalMuted(false)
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

      {/* Video Preview */}
      {getVideoUrl() && (
        <View style={styles.videoPreview}>
          <TouchableOpacity onPress={handleVideoPreview} style={styles.videoContainer}>
            {getVideoUrl().includes('.mp4') || getVideoUrl().includes('.mov') ? (
              <>
                <Video
                  ref={videoRef}
                  source={{ uri: getVideoUrl() }}
                  style={styles.previewVideo}
                  resizeMode={ResizeMode.COVER}
                  shouldPlay={false}
                  isMuted={true}
                  isLooping={false}
                  useNativeControls={false}
                  // iOS Safari compatibility
                  shouldCorrectPitch={true}
                  onError={() => setVideoError(true)}
                  onLoadStart={() => setVideoLoading(true)}
                  onLoad={() => setVideoLoading(false)}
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

      {/* Video Modal */}
      <Modal visible={showVideoModal} animationType="slide" transparent={true} onRequestClose={closeVideoModal}>
        <View style={styles.videoModalOverlay}>
          <View style={styles.videoModalContent}>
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
                <Video
                  ref={modalVideoRef}
                  source={{ uri: getVideoUrl() }}
                  style={styles.modalVideo}
                  resizeMode={undefined}
                  shouldPlay={!modalPaused}
                  isMuted={modalMuted}
                  useNativeControls={true}
                  // iOS Safari compatibility
                  shouldCorrectPitch={true}
                  onError={() => setModalVideoError(true)}
                  onLoadStart={() => setModalVideoLoading(true)}
                  onLoad={() => setModalVideoLoading(false)}
                />
                {modalVideoLoading && (
                  <View style={styles.modalVideoLoading}>
                    <ActivityIndicator size="large" color="#fff" />
                    <Text style={styles.modalLoadingText}>Loading video...</Text>
                  </View>
                )}
                
                {/* Video Controls */}
                <View style={styles.modalVideoControls}>
                  <TouchableOpacity onPress={() => setModalPaused(p => !p)}>
                    <MaterialIcons 
                      name={modalPaused ? "play-arrow" : "pause"} 
                      size={28} 
                      color="#fff" 
                    />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setModalMuted(m => !m)}>
                    <MaterialIcons 
                      name={modalMuted ? "volume-off" : "volume-up"} 
                      size={28} 
                      color="#fff" 
                    />
                  </TouchableOpacity>
                </View>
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
    width: '100%',
    height: '80%',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    maxWidth: 800,
    maxHeight: 600,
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
  modalVideoControls: {
    position: 'absolute',
    bottom: 24,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 32,
  },
}) 