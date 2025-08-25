import React, { useState, useRef } from 'react'
import { View, ViewStyle, TextStyle, TouchableOpacity, StyleSheet, Modal, ActivityIndicator, Platform, useWindowDimensions } from 'react-native'
import { Text } from './Text'
import { Icon } from './Icon'
import { useAppTheme } from '@/theme/context'
import { Challenge } from '@/types/challenge.types'
import { Video, ResizeMode } from 'expo-av'
import { MaterialIcons } from '@expo/vector-icons'


export interface ChallengeCardProps {
  challenge: Challenge
  onPress: (challenge: Challenge) => void
  onTryChallenge?: (challenge: Challenge) => void
}

export const ChallengeCard: React.FC<ChallengeCardProps> = ({ challenge, onPress, onTryChallenge }) => {
  const { themed, theme } = useAppTheme()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  const isMobile = width < 768
  const isTablet = width >= 768 && width < 1024
  const isLargeMobile = width >= 390 && width < 768 // iPhone 14 Pro and similar
  
  // Video modal state - Updated to match SessionActivityCard pattern
  const [showVideoModal, setShowVideoModal] = useState(false)
  const [modalVideoError, setModalVideoError] = useState(false)
  const [modalVideoLoading, setModalVideoLoading] = useState(true)
  const [modalPaused, setModalPaused] = useState(false)
  const [modalMuted, setModalMuted] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [videoLoading, setVideoLoading] = useState(true)
  const videoRef = useRef<Video>(null)
  const modalVideoRef = useRef<Video>(null)

  // Get the video URL to use
  const getVideoUrl = () => {
    return challenge.demoVideoURL
  }

  // Handle video preview tap - matching SessionActivityCard pattern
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

  // Close video modal - matching SessionActivityCard pattern
  const closeVideoModal = () => {
    setShowVideoModal(false)
    setModalVideoError(false)
    setModalVideoLoading(true)
  }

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
      style={[
        styles.card, 
        { backgroundColor: theme.colors.background },
        isDesktop && styles.desktopCard,
        isMobile && styles.mobileCard
      ]}
    >
      <View style={[
        styles.cardContent, 
        isDesktop && styles.desktopCardContent,
        isMobile && styles.mobileCardContent
      ]}>
        {/* Desktop Layout: Vertical Card Design */}
        {isDesktop ? (
          <View style={styles.desktopLayout}>
            {/* Top Section: Video Preview */}
            <View style={styles.desktopVideoSection}>
              <TouchableOpacity onPress={handleVideoPreview} style={styles.desktopVideoContainer}>
                {getVideoUrl() && (getVideoUrl()!.includes('.mp4') || getVideoUrl()!.includes('.mov') || getVideoUrl()!.includes('.webm')) ? (
                  <>
                    <Video
                      ref={videoRef}
                      source={{ uri: getVideoUrl()! }}
                      style={styles.desktopVideoPreview}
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
                      <View style={styles.desktopVideoLoadingContainer}>
                        <ActivityIndicator size="small" color={theme.colors.tint} />
                      </View>
                    )}
                  </>
                ) : (
                  <View style={[styles.desktopVideoPlaceholder, { backgroundColor: theme.colors.palette.neutral200 }]}>
                    <Icon icon="view" size={40} color={theme.colors.textDim} />
                    <Text text="Video Preview" style={[styles.desktopPlaceholderText, { color: theme.colors.textDim }]} />
                  </View>
                )}
                <View style={styles.desktopVideoOverlay}>
                  <View style={styles.desktopPlayButton}>
                    <Icon icon="view" size={24} color="#fff" />
                  </View>
                </View>
              </TouchableOpacity>
              
              {/* Live Badge */}
              {status === 'active' && (
                <View style={[styles.desktopLiveBadge, { backgroundColor: theme.colors.palette.primary500 }]}>
                  <Text preset="formLabel" text="LIVE" style={styles.desktopLiveBadgeText} />
                </View>
              )}
            </View>

            {/* Bottom Section: Content */}
            <View style={styles.desktopContentSection}>
              {/* Title and Difficulty */}
              <View style={styles.desktopHeaderRow}>
                <Text preset="subheading" text={challenge.title} style={[styles.desktopTitle, { color: theme.colors.text }]} />
                <View style={[styles.desktopDifficultyBadge, { backgroundColor: getDifficultyColor(challenge.difficulty) + '20' }]}>
                  <Text preset="formLabel" text={challenge.difficulty.toUpperCase()} style={[styles.desktopDifficultyText, { color: getDifficultyColor(challenge.difficulty) }]} />
                </View>
              </View>
              
              {/* Description */}
              <Text text={challenge.description} style={[styles.desktopDescription, { color: theme.colors.textDim }]} />
              
              {/* Stats Row */}
              <View style={styles.desktopStatsRow}>
                <View style={styles.desktopStatItem}>
                  <Icon icon="view" size={16} color={theme.colors.textDim} />
                  <Text preset="formLabel" text={`${challenge.totalSubmissions}`} style={[styles.desktopStatText, { color: theme.colors.textDim }]} />
                </View>
                <View style={styles.desktopStatItem}>
                  <Icon icon="heart" size={16} color={theme.colors.textDim} />
                  <Text preset="formLabel" text={`${challenge.points} pts`} style={[styles.desktopStatText, { color: theme.colors.textDim }]} />
                </View>
              </View>
              
              {/* Try Button */}
              <TouchableOpacity 
                style={[styles.desktopTryButton, { backgroundColor: theme.colors.tint }]}
                onPress={() => onTryChallenge?.(challenge)}
              >
                <Icon icon="heart" size={16} color={theme.colors.text} />
                <Text text="Try Challenge" style={[styles.desktopTryButtonText, { color: theme.colors.text }]} />
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          /* Mobile/Tablet Layout: Horizontal Design */
          <View style={[styles.horizontalLayout, isMobile && styles.mobileHorizontalLayout]}>
            {/* Left Section: Video Preview */}
            <View style={[
              styles.videoPreviewSection, 
              isMobile && styles.mobileVideoPreviewSection,
              isLargeMobile && styles.largeMobileVideoPreviewSection
            ]}>
              <TouchableOpacity onPress={handleVideoPreview} style={[
                styles.videoPreviewContainer, 
                isMobile && styles.mobileVideoPreviewContainer,
                isLargeMobile && styles.largeMobileVideoPreviewContainer
              ]}>
                {getVideoUrl() && (getVideoUrl()!.includes('.mp4') || getVideoUrl()!.includes('.mov') || getVideoUrl()!.includes('.webm')) ? (
                  <>
                    <Video
                      ref={videoRef}
                      source={{ uri: getVideoUrl()! }}
                      style={styles.videoPreview}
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
                    <Icon icon="view" size={isMobile ? 24 : 32} color={theme.colors.textDim} />
                    <Text text="Video Preview" style={[styles.placeholderText, { color: theme.colors.textDim, fontSize: isMobile ? 10 : 12 }]} />
                  </View>
                )}
                <View style={styles.videoPreviewOverlay}>
                  <View style={[styles.playButton, isMobile && styles.mobilePlayButton]}>
                    <Icon icon="view" size={isMobile ? 16 : 20} color="#fff" />
                  </View>
                </View>
              </TouchableOpacity>
            </View>

            {/* Right Section: Content */}
            <View style={[styles.contentSection, isMobile && styles.mobileContentSection]}>
              {/* Header Row */}
              <View style={[styles.headerRow, isMobile && styles.mobileHeaderRow]}>
                <View style={styles.titleContainer}>
                  <Text 
                    preset="subheading" 
                    text={challenge.title} 
                    style={[
                      styles.title, 
                      { color: theme.colors.text },
                      isMobile && styles.mobileTitle
                    ]} 
                    numberOfLines={isMobile ? 2 : 3}
                    adjustsFontSizeToFit={isMobile}
                    minimumFontScale={0.8}
                  />
                  {status === 'active' && (
                    <View style={[styles.activeBadge, { backgroundColor: theme.colors.palette.primary500 }, isMobile && styles.mobileActiveBadge]}>
                      <Text preset="formLabel" text="LIVE" style={[styles.activeBadgeText, isMobile && styles.mobileActiveBadgeText]} />
                    </View>
                  )}
                </View>
              </View>
              
              {/* Description */}
              <Text 
                text={challenge.description} 
                style={[
                  styles.description, 
                  { color: theme.colors.textDim },
                  isMobile && styles.mobileDescription
                ]} 
                numberOfLines={isMobile ? 2 : 3}
              />
              
              {/* Stats Row */}
              <View style={[styles.statsRow, isMobile && styles.mobileStatsRow]}>
                <View style={styles.statItem}>
                  <Icon icon="view" size={isMobile ? 12 : 14} color={theme.colors.textDim} />
                  <Text 
                    preset="formLabel" 
                    text={`${challenge.totalSubmissions}`} 
                    style={[
                      styles.statText, 
                      { color: theme.colors.textDim },
                      isMobile && styles.mobileStatText
                    ]} 
                  />
                </View>
                <View style={styles.statItem}>
                  <Icon icon="heart" size={isMobile ? 12 : 14} color={theme.colors.textDim} />
                  <Text 
                    preset="formLabel" 
                    text={`${challenge.points} pts`} 
                    style={[
                      styles.statText, 
                      { color: theme.colors.textDim },
                      isMobile && styles.mobileStatText
                    ]} 
                  />
                </View>
                <View style={[
                  styles.difficultyBadge, 
                  { backgroundColor: getDifficultyColor(challenge.difficulty) + '20' },
                  isMobile && styles.mobileDifficultyBadge
                ]}>
                  <Text 
                    preset="formLabel" 
                    text={challenge.difficulty.toUpperCase()} 
                    style={[
                      styles.difficultyText, 
                      { color: getDifficultyColor(challenge.difficulty) },
                      isMobile && styles.mobileDifficultyText
                    ]} 
                  />
                </View>
              </View>

              {/* Try Button */}
              <TouchableOpacity 
                style={[
                  styles.tryButtonSmall, 
                  { backgroundColor: theme.colors.tint },
                  isMobile && styles.mobileTryButton
                ]}
                onPress={() => onTryChallenge?.(challenge)}
              >
                <Icon icon="heart" size={isMobile ? 12 : 14} color={theme.colors.text} />
                <Text 
                  text="Try" 
                  style={[
                    styles.tryButtonText, 
                    { color: theme.colors.text },
                    isMobile && styles.mobileTryButtonText
                  ]} 
                />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {/* Video Modal */}
      {/* Video Modal - Updated to match SessionActivityCard pattern */}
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
                  source={{ uri: getVideoUrl()! }}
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
  card: {
    marginBottom: 16,
    marginHorizontal: 4,
    borderRadius: 12,
    borderWidth: 1.6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    flex: 1,
    borderColor: 'rgba(152, 152, 152, 0.2)',
   
  },
  desktopCard: {
    marginHorizontal: 8,
    borderRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 104, 104, 0.08)',
    backgroundColor: 'rgba(255, 79, 79, 0.08)',
    padding: 12,
    width: '100%',
    maxWidth: 400,
    minWidth: 320,
  },
  cardContent: {
    padding: 12,
    paddingVertical: 16,
  },
  desktopCardContent: {
    padding: 0,
  },
  horizontalLayout: {
    flexDirection: 'row',
    gap: 12,
  },
  desktopLayout: {
    flexDirection: 'column',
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
    aspectRatio: 10/16,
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
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  activeBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  description: {
    fontSize: 14,
    marginBottom: 12,
    lineHeight: 20,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 12,
  },
  difficultyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginLeft: 'auto',
  },
  difficultyText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  tryButtonSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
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
  // Desktop-specific styles
  desktopVideoSection: {
    position: 'relative',
  },
  desktopVideoContainer: {
    position: 'relative',
    borderRadius: 16,
    backgroundColor: '#000',
    aspectRatio: 16/9,
    overflow: 'hidden',
  },
  desktopVideoPreview: {
    width: '100%',
    height: '100%',
    borderRadius: 16,
  },
  desktopVideoLoadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  desktopVideoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  desktopPlayButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  desktopVideoPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  desktopPlaceholderText: {
    fontSize: 14,
    marginTop: 12,
    textAlign: 'center',
  },
  desktopLiveBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  desktopLiveBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: 'bold',
  },
  desktopContentSection: {
    padding: 20,
    gap: 16,
  },
  desktopHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  desktopTitle: {
    flex: 1,
    fontWeight: 'bold',
    fontSize: 18,
    lineHeight: 24,
  },
  desktopDifficultyBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    marginLeft: 12,
  },
  desktopDifficultyText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  desktopDescription: {
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  desktopStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  desktopStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  desktopStatText: {
    fontSize: 13,
    fontWeight: '500',
  },
  desktopTryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
    marginTop: 8,
  },
  desktopTryButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  // Mobile-specific styles
  mobileCard: {
    marginBottom: 12,
    marginHorizontal: 0, // Remove horizontal margin for full width
    borderRadius: 10,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
    flex: 0, // Override flex: 1 from base style
    width: '100%', // Ensure full width usage
    alignSelf: 'stretch', // Stretch to fill container
  },
  mobileCardContent: {
    padding: 10,
    paddingVertical: 12,
  },
  mobileHorizontalLayout: {
    gap: 10,
  },
  mobileVideoPreviewSection: {
    flex: 1,
    maxWidth: '35%',
    minWidth: 100,
  },
  mobileVideoPreviewContainer: {
    aspectRatio: 9/16,
    minHeight: 100,
    maxHeight: 130,
    borderRadius: 6,
  },
  mobilePlayButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  mobileContentSection: {
    flex: 2.2,
    justifyContent: 'space-between',
    paddingLeft: 2,
  },
  mobileHeaderRow: {
    marginBottom: 8,
  },
  mobileTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    lineHeight: 18,
  },
  mobileActiveBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
  },
  mobileActiveBadgeText: {
    fontSize: 8,
    fontWeight: 'bold',
  },
  mobileDescription: {
    fontSize: 12,
    marginBottom: 8,
    lineHeight: 16,
  },
  mobileStatsRow: {
    gap: 8,
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  mobileStatText: {
    fontSize: 10,
  },
  mobileDifficultyBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
  },
  mobileDifficultyText: {
    fontSize: 8,
    fontWeight: 'bold',
  },
  mobileTryButton: {
    paddingHorizontal: 24,
    paddingVertical: 4,
    borderRadius: 5,
    marginTop: 4,
    gap: 3,
  },
  mobileTryButtonText: {
    fontSize: 11,
    fontWeight: '600',
  },
  // Large mobile-specific styles (iPhone 14 Pro, etc.)
  largeMobileVideoPreviewSection: {
    maxWidth: '40%', // Slightly larger video section
    minWidth: 120,
  },
  largeMobileVideoPreviewContainer: {
    minHeight: 120,
    maxHeight: 150, // Slightly taller for better proportions
  },
}) 