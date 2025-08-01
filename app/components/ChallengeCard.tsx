import React, { useState, useRef } from 'react'
import { View, ViewStyle, TextStyle, TouchableOpacity, StyleSheet, Modal, ActivityIndicator } from 'react-native'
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
  const videoRef = useRef<any>(null)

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
          <View style={[styles.badgeContainer, { backgroundColor: theme.colors.palette.neutral200 }]}>
            <Text preset="formLabel" text={challenge.badgeName} style={[styles.badgeText, { color: theme.colors.text }]} />
          </View>
        </View>
        
        {/* Description */}
        <Text text={challenge.description} style={[styles.description, { color: theme.colors.textDim }]} />
        
        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Icon icon="view" size={16} color={theme.colors.textDim} />
            <Text preset="formLabel" text={`${challenge.totalSubmissions} submissions`} style={[styles.statText, { color: theme.colors.textDim }]} />
          </View>
          <View style={styles.statItem}>
            <Icon icon="heart" size={16} color={theme.colors.textDim} />
            <Text preset="formLabel" text={`${challenge.points} points`} style={[styles.statText, { color: theme.colors.textDim }]} />
          </View>
          {challenge.topScore > 0 && (
            <View style={styles.statItem}>
              <Icon icon="check" size={16} color={theme.colors.textDim} />
              <Text preset="formLabel" text={`${challenge.topScore} top score`} style={[styles.statText, { color: theme.colors.textDim }]} />
            </View>
          )}
        </View>
        
        {/* Footer Row */}
        <View style={styles.footerRow}>
          <View style={[styles.difficultyBadge, { backgroundColor: getDifficultyColor(challenge.difficulty) + '20' }]}>
            <Text preset="formLabel" text={challenge.difficulty.toUpperCase()} style={[styles.difficultyText, { color: getDifficultyColor(challenge.difficulty) }]} />
          </View>
          <Text preset="formLabel" text={formatTimeRemaining(challenge.endTime)} style={[styles.timeText, { color: theme.colors.textDim }]} />
        </View>

        {/* CTA Buttons Row */}
        <View style={styles.ctaRow}>
          <TouchableOpacity 
            style={[styles.ctaButton, styles.viewButton, { borderColor: theme.colors.palette.neutral300 }]}
            onPress={() => {
              setShowVideo(true)
              setPaused(false)
              setMuted(false)
              setVideoError(false)
              setVideoLoading(true)
            }}
          >
            <Icon icon="view" size={16} color={theme.colors.text} />
            <Text text="View" style={[styles.ctaButtonText, { color: theme.colors.text }]} />
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.ctaButton, styles.tryButton, { backgroundColor: theme.colors.tint }]}
            onPress={() => onTryChallenge?.(challenge)}
          >
            <Icon icon="heart" size={16} color={theme.colors.palette.neutral100} />
            <Text text="Try" style={[styles.ctaButtonText, { color: theme.colors.palette.neutral100 }]} />
          </TouchableOpacity>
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
                  useNativeControls={false}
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
    marginHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardContent: {
    padding: 16,
    paddingVertical: 20,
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
  ctaButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  videoModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoModalContent: {
    width: '100%',
    height: '60%',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  videoModalClose: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 2,
  },
  videoPlayer: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000',
    borderRadius: 12,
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