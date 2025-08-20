import React, { useState, useRef } from 'react'
import { View, ViewStyle, TextStyle, TouchableOpacity, StyleSheet, Modal, ActivityIndicator, Platform } from 'react-native'
import { Text } from './Text'
import { Icon } from './Icon'
import { useAppTheme } from '@/theme/context'
import { Challenge } from '@/types/challenge.types'
import { Video, ResizeMode } from 'expo-av'

export interface ChallengeCardProps {
  challenge: Challenge
  onPress: (challenge: Challenge) => void
  onTryChallenge?: (challenge: Challenge) => void
}

export const ChallengeCard: React.FC<ChallengeCardProps> = ({ challenge, onPress, onTryChallenge }) => {
  const { themed, theme } = useAppTheme()
  
  // Video modal state
  const [showVideo, setShowVideo] = useState(false)
  const [paused, setPaused] = useState(false)
  const [muted, setMuted] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [videoLoading, setVideoLoading] = useState(true)
  const [previewPaused, setPreviewPaused] = useState(false)
  const [previewMuted, setPreviewMuted] = useState(true)
  const videoRef = useRef<any>(null)
  const previewVideoRef = useRef<any>(null)

  const getDifficultyColor = (difficulty: string) => {
    switch(difficulty) {
      case 'beginner': return theme.colors.palette.primary500
      case 'intermediate': return theme.colors.palette.accent500
      case 'advanced': return theme.colors.error
      default: return theme.colors.text
    }
  }

  const formatTimeRemaining = (endTime: string) => {
    const now = new Date()
    const end = new Date(endTime)
    const diff = end.getTime() - now.getTime()
    
    if (diff <= 0) return 'Expired'
    
    const hours = Math.floor(diff / (1000 * 60 * 60))
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
    
    if (hours > 24) {
      const days = Math.floor(hours / 24)
      return `${days}d left`
    } else if (hours > 0) {
      return `${hours}h ${minutes}m left`
    } else {
      return `${minutes}m left`
    }
  }

  const getChallengeStatus = (challenge: Challenge) => {
    const now = new Date()
    const start = new Date(challenge.startTime)
    const end = new Date(challenge.endTime)
    
    if (now < start) return 'upcoming'
    if (now > end) return 'expired'
    return 'active'
  }

  const status = getChallengeStatus(challenge)

    return (
    <TouchableOpacity 
      onPress={() => onPress(challenge)}
      style={[styles.card, { backgroundColor: theme.colors.background }]}
    >
      <View style={styles.cardContent}>
        {/* Horizontal Layout: Video Preview (1/3) + Content (2/3) */}
        <View style={styles.horizontalLayout}>
          
          {/* Left Section: Video Preview (1/3) */}
          <View style={styles.videoPreviewSection}>
            <View style={styles.videoPreviewContainer}>
              {challenge.demoVideoURL ? (
                <>
                  <Video
                    ref={previewVideoRef}
                    source={{ uri: challenge.demoVideoURL }}
                    style={styles.videoPreview}
                    resizeMode={ResizeMode.CONTAIN}
                    shouldPlay={!previewPaused}
                    isMuted={previewMuted}
                    isLooping={true}
                    onError={() => setVideoError(true)}
                    onLoadStart={() => setVideoLoading(true)}
                    onLoad={() => setVideoLoading(false)}
                    useNativeControls={false}
                  />
                  {videoLoading && (
                    <View style={styles.videoLoadingContainer}>
                      <ActivityIndicator size="small" color={theme.colors.tint} />
                    </View>
                  )}
                  <TouchableOpacity 
                    style={styles.videoPreviewOverlay}
                    onPress={() => {
                      setShowVideo(true)
                      setPaused(false)
                      setMuted(false)
                      setVideoError(false)
                      setVideoLoading(true)
                    }}
                  >
                    <View style={styles.playButton}>
                      <Icon icon="view" size={20} color="#fff" />
                    </View>
                  </TouchableOpacity>
                </>
              ) : (
                <View style={[styles.videoPlaceholder, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Icon icon="view" size={32} color={theme.colors.textDim} />
                  <Text text="Video Preview" style={[styles.placeholderText, { color: theme.colors.textDim }]} />
                </View>
              )}
            </View>
          </View>

          {/* Right Section: Content (2/3) */}
          <View style={styles.contentSection}>
            {/* Header Row */}
            <View style={styles.headerRow}>
              <View style={styles.titleContainer}>
                <Text preset="subheading" text={challenge.title} style={[styles.title, { color: theme.colors.text }]} />
                {status === 'active' && (
                  <View style={[styles.activeBadge, { backgroundColor: theme.colors.palette.primary500 }]}>
                    <Text preset="formLabel" text="LIVE" style={styles.activeBadgeText} />
                  </View>
                )}
              </View>
            </View>
            
            {/* Description */}
            <Text text={challenge.description} style={[styles.description, { color: theme.colors.textDim }]} />
            
            {/* Stats Row */}
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Icon icon="view" size={14} color={theme.colors.textDim} />
                <Text preset="formLabel" text={`${challenge.totalSubmissions} `} style={[styles.statText, { color: theme.colors.textDim }]} />
              </View>
              <View style={styles.statItem}>
                <Icon icon="heart" size={14} color={theme.colors.textDim} />
                <Text preset="formLabel" text={`${challenge.points} points`} style={[styles.statText, { color: theme.colors.textDim }]} />
              </View>
              <View style={[styles.difficultyBadge, { backgroundColor: getDifficultyColor(challenge.difficulty) + '20' }]}>
                <Text preset="formLabel" text={challenge.difficulty.toUpperCase()} style={[styles.difficultyText, { color: getDifficultyColor(challenge.difficulty) }]} />
              </View>
            </View>
            
            {/* Footer Row */}
            {/* <View style={styles.footerRow}>
              
              <Text preset="formLabel" text={formatTimeRemaining(challenge.endTime)} style={[styles.timeText, { color: theme.colors.textDim }]} />
            </View> */}

            {/* Try Button */}
            <TouchableOpacity 
              style={[styles.tryButtonSmall, { backgroundColor: theme.colors.tint }]}
              onPress={() => onTryChallenge?.(challenge)}
            >
              <Icon icon="heart" size={14} color={theme.colors.palette.neutral100} />
              <Text text="Try" style={[styles.tryButtonText, { color: theme.colors.palette.neutral100 }]} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Video Modal */}
      <Modal visible={showVideo} animationType="slide" transparent={true} onRequestClose={() => setShowVideo(false)}>
        <View style={styles.videoModalOverlay}>
          <View style={styles.videoModalContent}>
            <TouchableOpacity style={styles.videoModalClose} onPress={() => setShowVideo(false)}>
              <Icon icon="x" size={28} color="#fff" />
            </TouchableOpacity>
            {videoError ? (
              <View style={styles.videoErrorBox}>
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 18 }}>Video not available</Text>
              </View>
            ) : (
              <>
                <Video
                  ref={videoRef}
                  source={{ uri: challenge.demoVideoURL }}
                  style={styles.videoPlayer}
                  resizeMode={ResizeMode.CONTAIN}
                  shouldPlay={!paused}
                  isMuted={muted}
                  onError={() => setVideoError(true)}
                  onLoadStart={() => setVideoLoading(true)}
                  onLoad={() => setVideoLoading(false)}
                  useNativeControls={true}
                />
                {videoLoading && (
                  <ActivityIndicator style={styles.videoLoading} size="large" color="#fff" />
                )}
                <View style={styles.videoControls}>
                  <TouchableOpacity onPress={() => setPaused(p => !p)}>
                    <Icon icon="view" size={28} color="#fff" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setMuted(m => !m)}>
                    <Icon icon={muted ? 'hidden' : 'view'} size={28} color="#fff" />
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
  card: {
    marginBottom: 16,
    marginHorizontal: 4,
    borderRadius: 12,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    flex: 1,
  },
  cardContent: {
    padding: 12,
    paddingVertical: 16,
  },
  horizontalLayout: {
    flexDirection: 'row',
    gap: 12,
  },
  videoPreviewSection: {
    flex: 1,
    maxWidth: '33%',
    minWidth: 120,
  },
  videoPreviewContainer: {
    position: 'relative',
    borderRadius: 8,
    backgroundColor: '#000',
    aspectRatio: 16/9,
    minHeight: 120,
    maxHeight: 200,
  },
  videoPreview: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
    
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
  videoPreviewOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.7)',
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
    textAlign: 'center',
  },
  contentSection: {
    flex: 2,
    justifyContent: 'space-between',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  titleContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  title: {
    flex: 1,
    fontWeight: 'bold',
  },
  activeBadge: {
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 2,
  },
  activeBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  badgeContainer: {
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
    alignItems: 'center',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  description: {
    marginBottom: 12,
    lineHeight: 20,
    fontSize: 14,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 12,
    paddingVertical: 8,
    backgroundColor: 'rgba(0,0,0,0.03)',
    borderRadius: 4,
    marginHorizontal: -4,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 12,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  difficultyBadge: {
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
  },
  difficultyText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  timeText: {
    fontSize: 12,
  },
  ctaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
    gap: 12,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    flex: 1,
    gap: 6,
  },
  viewButton: {
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  tryButton: {
    borderWidth: 0,
  },
  tryButtonSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    alignSelf: 'flex-end',
    marginTop: 8,
    gap: 4,
  },
  tryButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },
  ctaButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  videoModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  videoModalContent: {
    width: '100%',
    maxWidth: 800,
    height: '80%',
    maxHeight: 600,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    backgroundColor: '#000',
    borderRadius: 16,
    overflow: 'hidden',
  },
  videoModalClose: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 2,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoPlayer: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000',
    borderRadius: 16,
  },
  videoLoading: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -20,
    marginTop: -20,
    zIndex: 2,
  },
  videoControls: {
    position: 'absolute',
    bottom: 24,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 32,
  },
  videoErrorBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 12,
    padding: 24,
  },
}) 