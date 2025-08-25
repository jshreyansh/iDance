import React, { useState, useRef } from 'react'
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, Modal } from 'react-native'
import { Text } from './Text'
import { Icon } from './Icon'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import { Video, ResizeMode } from 'expo-av'

interface SessionActivityCardProps {
  activity: {
    _id: string
    startTime: string
    endTime: string
    durationMinutes: number
    caloriesBurned: number
    score: number | null
    activityType: string
    activityTitle: string
    activitySubtitle: string
    timestamp: string
    previewImage: string
    videoUrl?: string
    thumbnailUrl?: string
    metadata: {
      duration: number
      calories: number
      style: string
      score: number | null
      level: number
    }
  }
  onPress?: () => void
}

export const SessionActivityCard: React.FC<SessionActivityCardProps> = ({ activity, onPress }) => {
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

  // Get the video URL to use
  const getVideoUrl = () => {
    return activity.videoUrl || activity.previewImage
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
  const formatDuration = (minutes: number) => {
    if (minutes < 60) return `${minutes}m`
    const hours = Math.floor(minutes / 60)
    const remainingMinutes = minutes % 60
    return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`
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
            <MaterialIcons name="emoji-people" size={24} color={theme.colors.tint} />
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
              <View style={[styles.videoPlaceholder, { backgroundColor: theme.colors.palette.neutral200 }]}>
                <MaterialIcons name="videocam" size={32} color={theme.colors.textDim} />
                <Text style={[styles.placeholderText, { color: theme.colors.textDim }]}>Session Video</Text>
              </View>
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
          <Text style={[styles.statValue, { color: theme.colors.text }]}>{formatDuration(activity.durationMinutes)}</Text>
        </View>
        
        <View style={styles.statItem}>
          <MaterialIcons name="local-fire-department" size={16} color={theme.colors.textDim} />
          <Text style={[styles.statValue, { color: theme.colors.text }]}>{activity.caloriesBurned} cal</Text>
        </View>
        
        {activity.score !== null && (
          <View style={styles.statItem}>
            <MaterialIcons name="star" size={16} color={theme.colors.textDim} />
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{activity.score}</Text>
          </View>
        )}
        
        <View style={styles.statItem}>
          <MaterialIcons name="fitness-center" size={16} color={theme.colors.textDim} />
          <Text style={[styles.statValue, { color: theme.colors.text }]}>Level {activity.metadata.level}</Text>
        </View>
      </View>

      {/* Style Badge */}
      {activity.metadata.style !== 'Unknown' && (
        <View style={styles.styleContainer}>
          <Text style={[styles.styleText, { color: theme.colors.tint }]}>{activity.metadata.style}</Text>
        </View>
      )}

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
                  onError={() => setModalVideoError(true)}
                  onLoadStart={() => setModalVideoLoading(true)}
                  onLoad={() => setModalVideoLoading(false)}
                  useNativeControls={true}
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
  styleContainer: {
    alignSelf: 'flex-start',
  },
  styleText: {
    fontSize: 12,
    fontWeight: '500',
    textTransform: 'uppercase',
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