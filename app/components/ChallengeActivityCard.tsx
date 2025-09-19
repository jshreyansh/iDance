import React, { useState, useRef } from 'react'
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, Modal, Dimensions } from 'react-native'
import { Text } from './Text'
import { Icon } from './Icon'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import { Video, ResizeMode } from 'expo-av'
import { VideoDimensions } from '@/utils/videoHelpers'
import { VideoPlayer } from './VideoPlayer'
import { DanceBreakdownButton } from './DanceBreakdownButton'

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window')

// Helper function to get optimal modal size for challenge activity videos
const getChallengeActivityVideoModalStyle = (videoDimensions?: VideoDimensions) => {
  if (!videoDimensions) {
    return {
      width: SCREEN_WIDTH * 0.9,
      height: SCREEN_HEIGHT * 0.7,
    }
  }

  const { width: videoWidth, height: videoHeight, orientation } = videoDimensions
  const aspectRatio = videoWidth / videoHeight
  
  const maxModalWidth = SCREEN_WIDTH * 0.9
  const maxModalHeight = SCREEN_HEIGHT * 0.8
  
  let modalWidth: number
  let modalHeight: number
  
  if (orientation === 'portrait') {
    modalHeight = Math.min(maxModalHeight, SCREEN_HEIGHT * 0.75)
    modalWidth = modalHeight * aspectRatio
    
    if (modalWidth > maxModalWidth) {
      modalWidth = maxModalWidth
      modalHeight = modalWidth / aspectRatio
    }
  } else if (orientation === 'landscape') {
    modalWidth = Math.min(maxModalWidth, SCREEN_WIDTH * 0.85)
    modalHeight = modalWidth / aspectRatio
    
    if (modalHeight > maxModalHeight) {
      modalHeight = maxModalHeight
      modalWidth = modalHeight * aspectRatio
    }
  } else {
    const size = Math.min(maxModalWidth, maxModalHeight, SCREEN_WIDTH * 0.8)
    modalWidth = size
    modalHeight = size
  }
  
  return {
    width: Math.round(modalWidth),
    height: Math.round(modalHeight),
  }
}

interface ChallengeActivityCardProps {
  activity: {
    _id: string
    activityType: string
    activityTitle: string
    activitySubtitle: string
    timestamp: string
    previewImage: string
    videoUrl?: string
    thumbnailUrl?: string
    challenge?: {
      _id: string
      title: string
      demoVideoURL?: string
      thumbnailURL?: string
      difficulty?: string
      description?: string
      demoDimensions?: VideoDimensions
    }
    videoDimensions?: VideoDimensions
    metadata: {
      // Challenge specific metadata
      challengeType?: string
      difficulty?: string
      participants?: number
      rank?: number
      score?: number
      completed?: boolean
    }
  }
  onPress?: () => void
}

export const ChallengeActivityCard: React.FC<ChallengeActivityCardProps> = ({ activity, onPress }) => {
  const { theme } = useAppTheme()
  const [videoError, setVideoError] = useState(false)
  const [videoLoading, setVideoLoading] = useState(true)
  const [showVideoModal, setShowVideoModal] = useState(false)
  const [modalVideoError, setModalVideoError] = useState(false)
  const [modalVideoLoading, setModalVideoLoading] = useState(true)
  const [modalPaused, setModalPaused] = useState(false)
  const [modalMuted, setModalMuted] = useState(false)
  const [modalVideoUrl, setModalVideoUrl] = useState<string | null>(null)
  const [modalVideoTitle, setModalVideoTitle] = useState<string>('')
  const videoRef = useRef<Video>(null)
  const modalVideoRef = useRef<Video>(null)

  // Get the demo video URL from challenge object
  const getDemoVideoUrl = () => {
    return activity.challenge?.demoVideoURL || activity.previewImage
  }

  // Get the user's video URL from main activity object
  const getUserVideoUrl = () => {
    return activity.videoUrl || activity.previewImage
  }

  // Handle demo video preview tap
  const handleDemoVideoPreview = () => {
    const videoUrl = getDemoVideoUrl()
    if (videoUrl) {
      setModalVideoUrl(videoUrl)
      setModalVideoTitle('Challenge Demo Video')
      setShowVideoModal(true)
      setModalVideoError(false)
      setModalVideoLoading(true)
      setModalPaused(false)
      setModalMuted(false)
    }
  }

  // Handle user video preview tap
  const handleUserVideoPreview = () => {
    const videoUrl = getUserVideoUrl()
    if (videoUrl) {
      setModalVideoUrl(videoUrl)
      setModalVideoTitle('Your Challenge Video')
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
    setModalVideoUrl(null)
    setModalVideoTitle('')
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

  return (
    <TouchableOpacity 
      style={[styles.container, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]} 
      onPress={onPress}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.iconContainer, { backgroundColor: theme.colors.tint + '20' }]}>
            <MaterialIcons name="emoji-events" size={24} color={theme.colors.tint} />
          </View>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: theme.colors.text }]}>{activity.activityTitle}</Text>
            <Text style={[styles.subtitle, { color: theme.colors.textDim }]}>{activity.activitySubtitle}</Text>
          </View>
        </View>
        <Text style={[styles.timeAgo, { color: theme.colors.textDim }]}>{formatTime(activity.timestamp)}</Text>
      </View>

      {/* Dual Video Preview */}
      {(getDemoVideoUrl() || getUserVideoUrl()) && (
        <View style={styles.videosContainer}>
          {/* Demo Video */}
          {getDemoVideoUrl() && (
            <View style={styles.videoPreview}>
              <TouchableOpacity onPress={handleDemoVideoPreview} style={styles.videoContainer}>
                {getDemoVideoUrl().includes('.mp4') || getDemoVideoUrl().includes('.mov') ? (
                  <>
                    <VideoPlayer
                      videoUrl={getDemoVideoUrl()}
                      videoDimensions={activity.challenge?.demoDimensions}
                      style={styles.previewVideo}
                      autoPlay={false}
                      muted={true}
                      loop={false}
                      controls={false}
                      resizeMode={ResizeMode.COVER}
                      onError={() => setVideoError(true)}
                      onLoad={() => setVideoLoading(false)}
                      showLoadingIndicator={false}
                      maxWidth={(SCREEN_WIDTH - 60) / 2}
                    />
                    {videoLoading && (
                      <View style={styles.videoLoadingContainer}>
                        <ActivityIndicator size="small" color={theme.colors.tint} />
                      </View>
                    )}
                  </>
                ) : (
                  <View style={[styles.videoPlaceholder, { backgroundColor: theme.colors.palette.neutral200 }]}>
                    <MaterialIcons name="emoji-events" size={32} color={theme.colors.textDim} />
                    <Text style={[styles.placeholderText, { color: theme.colors.textDim }]}>Demo Video</Text>
                  </View>
                )}
                <View style={styles.videoOverlay}>
                  <MaterialIcons name="play-circle-outline" size={32} color="#fff" />
                </View>
                <View style={styles.videoLabel}>
                  <Text style={styles.videoLabelText}>Demo</Text>
                </View>
              </TouchableOpacity>
            </View>
          )}

          {/* User Video */}
          {getUserVideoUrl() && (
            <View style={styles.videoPreview}>
              <TouchableOpacity onPress={handleUserVideoPreview} style={styles.videoContainer}>
                {getUserVideoUrl().includes('.mp4') || getUserVideoUrl().includes('.mov') ? (
                  <>
                    <VideoPlayer
                      videoUrl={getUserVideoUrl()}
                      videoDimensions={activity.videoDimensions}
                      style={styles.previewVideo}
                      autoPlay={false}
                      muted={true}
                      loop={false}
                      controls={false}
                      resizeMode={ResizeMode.COVER}
                      onError={() => setVideoError(true)}
                      onLoad={() => setVideoLoading(false)}
                      showLoadingIndicator={false}
                      maxWidth={(SCREEN_WIDTH - 60) / 2}
                    />
                    {videoLoading && (
                      <View style={styles.videoLoadingContainer}>
                        <ActivityIndicator size="small" color={theme.colors.tint} />
                      </View>
                    )}
                  </>
                ) : (
                  <View style={[styles.videoPlaceholder, { backgroundColor: theme.colors.palette.neutral200 }]}>
                    <MaterialIcons name="emoji-events" size={32} color={theme.colors.textDim} />
                    <Text style={[styles.placeholderText, { color: theme.colors.textDim }]}>Your Video</Text>
                  </View>
                )}
                <View style={styles.videoOverlay}>
                  <MaterialIcons name="play-circle-outline" size={32} color="#fff" />
                </View>
                <View style={styles.videoLabel}>
                  <Text style={styles.videoLabelText}>Your Video</Text>
                </View>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* Challenge Stats */}
      <View style={styles.statsRow}>
        {activity.metadata.challengeType && (
          <View style={styles.statItem}>
            <MaterialIcons name="category" size={16} color={theme.colors.textDim} />
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{activity.metadata.challengeType}</Text>
          </View>
        )}
        
        {activity.metadata.difficulty && (
          <View style={styles.statItem}>
            <MaterialIcons name="trending-up" size={16} color={theme.colors.textDim} />
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{activity.metadata.difficulty}</Text>
          </View>
        )}
        
        {activity.metadata.participants && (
          <View style={styles.statItem}>
            <MaterialIcons name="group" size={16} color={theme.colors.textDim} />
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{activity.metadata.participants} participants</Text>
          </View>
        )}
        
        {activity.metadata.rank && (
          <View style={styles.statItem}>
            <MaterialIcons name="leaderboard" size={16} color={theme.colors.tint} />
            <Text style={[styles.statValue, { color: theme.colors.tint }]}>#{activity.metadata.rank}</Text>
          </View>
        )}
      </View>

      {/* Status Badge */}
      {activity.metadata.completed !== undefined && (
        <View style={[
          styles.statusContainer, 
          { backgroundColor: activity.metadata.completed ? '#4CAF50' + '20' : '#F44336' + '20' }
        ]}>
          <MaterialIcons 
            name={activity.metadata.completed ? "check-circle" : "cancel"} 
            size={16} 
            color={activity.metadata.completed ? '#4CAF50' : '#F44336'} 
          />
          <Text style={[
            styles.statusText, 
            { color: activity.metadata.completed ? '#4CAF50' : '#F44336' }
          ]}>
            {activity.metadata.completed ? 'Completed' : 'Failed'}
          </Text>
        </View>
      )}

      {/* Score Display */}
      {activity.metadata.score && (
        <View style={styles.scoreContainer}>
          <Text style={[styles.scoreText, { color: theme.colors.tint }]}>{activity.metadata.score} pts</Text>
        </View>
      )}

      {/* Dance Breakdown Button */}
      <DanceBreakdownButton videoUrl={getVideoUrl()} />

      {/* Video Modal */}
      <Modal visible={showVideoModal} animationType="slide" transparent={true} onRequestClose={closeVideoModal}>
        <View style={styles.videoModalOverlay}>
          <View style={styles.videoModalContent}>
            <TouchableOpacity style={styles.videoModalClose} onPress={closeVideoModal}>
              <MaterialIcons name="close" size={28} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.videoModalTitle}>{modalVideoTitle}</Text>
            
            {modalVideoError ? (
              <View style={styles.videoErrorContainer}>
                <MaterialIcons name="error" size={48} color="#fff" />
                <Text style={styles.videoErrorText}>Video not available</Text>
              </View>
            ) : (
              <>
                <Video
                  ref={modalVideoRef}
                  source={{ uri: modalVideoUrl || '' }}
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
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
  },
  scoreContainer: {
    alignSelf: 'flex-end',
    marginTop: 8,
  },
  scoreText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  videosContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  videoPreview: {
    flex: 1,
    position: 'relative',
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
  videoModalTitle: {
    position: 'absolute',
    top: 20,
    left: 20,
    zIndex: 10,
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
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
  videoLabel: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  videoLabelText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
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