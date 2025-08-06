import React, { useState, useRef } from 'react'
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, Modal, ActivityIndicator } from 'react-native'
import { useAppTheme } from '@/theme/context'
import { Icon } from '@/components/Icon'
import { useNavigation } from '@react-navigation/native'
import { Button } from '@/components/Button'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Video, ResizeMode } from 'expo-av'

interface ChallengeResultsProps {
  visible: boolean
  analysisResult: any
  challengeData: any
  userVideo?: any
  challengeVideo?: any
  onClose: () => void
  onShare: () => void
  onNewChallenge: () => void
}

export const ChallengeResultsScreen: React.FC<ChallengeResultsProps> = ({
  visible,
  analysisResult,
  challengeData,
  userVideo,
  challengeVideo,
  onClose,
  onShare,
  onNewChallenge
}) => {
  const { theme } = useAppTheme()
  const navigation = useNavigation()
  const insets = useSafeAreaInsets()
  
  // Video preview modal state
  const [showVideoModal, setShowVideoModal] = useState(false)
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string | null>(null)
  const [previewVideoTitle, setPreviewVideoTitle] = useState<string>('')
  const [videoPaused, setVideoPaused] = useState(false)
  const [videoMuted, setVideoMuted] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [videoLoading, setVideoLoading] = useState(true)
  const videoRef = useRef<any>(null)

  const handleClose = () => {
    onClose()
    // Navigate to home
    navigation.navigate('Welcome')
  }

  const handleShare = () => {
    onShare()
    // Navigate to home after sharing
    navigation.navigate('Welcome')
  }

  const handleNewChallenge = () => {
    onNewChallenge()
    // Navigate to home
    navigation.navigate('Welcome')
  }

  const handleVideoPreview = (videoUrl: string, title: string) => {
    setPreviewVideoUrl(videoUrl)
    setPreviewVideoTitle(title)
    setShowVideoModal(true)
    setVideoPaused(false)
    setVideoMuted(false)
    setVideoError(false)
    setVideoLoading(true)
  }

  const closeVideoModal = () => {
    setShowVideoModal(false)
    setPreviewVideoUrl(null)
    setPreviewVideoTitle('')
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
          <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
            Challenge Results
          </Text>
          <TouchableOpacity 
            style={styles.closeButton}
            onPress={handleClose}
          >
            <Icon icon="x" size={24} color={theme.colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Challenge Info */}
          <View style={styles.section}>
            <Text style={[styles.challengeTitle, { color: theme.colors.text }]}>
              {challengeData?.title || 'Challenge'}
            </Text>
            <Text style={[styles.challengeDescription, { color: theme.colors.textDim }]}>
              {challengeData?.description || 'Complete this challenge to see your results'}
            </Text>
          </View>

          {/* Video Comparison Section */}
          {(userVideo || challengeVideo) && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                Video Comparison
              </Text>
              <View style={styles.videoComparisonGrid}>
                {/* Challenge Video */}
                <View style={styles.videoContainer}>
                  <Text style={[styles.videoLabel, { color: theme.colors.textDim }]}>
                    Challenge Video
                  </Text>
                  {challengeVideo ? (
                    <TouchableOpacity 
                      style={[styles.videoCard, { backgroundColor: theme.colors.palette.neutral200 }]}
                      onPress={() => handleVideoPreview(challengeVideo, 'Challenge Video')}
                    >
                      <Video
                        source={{ uri: challengeVideo }}
                        style={styles.comparisonVideo}
                        resizeMode="cover"
                        shouldPlay={false}
                        useNativeControls={false}
                      />
                      <View style={styles.videoOverlay}>
                        <Icon icon="view" size={24} color="#fff" />
                      </View>
                    </TouchableOpacity>
                  ) : (
                    <View style={[styles.videoPlaceholder, { backgroundColor: theme.colors.palette.neutral200 }]}>
                      <Icon icon="view" size={32} color={theme.colors.textDim} />
                      <Text style={[styles.videoPlaceholderText, { color: theme.colors.textDim }]}>
                        No Challenge Video
                      </Text>
                    </View>
                  )}
                </View>

                {/* User Video */}
                <View style={styles.videoContainer}>
                  <Text style={[styles.videoLabel, { color: theme.colors.textDim }]}>
                    Your Video
                  </Text>
                  {userVideo ? (
                    <TouchableOpacity 
                      style={[styles.videoCard, { backgroundColor: theme.colors.palette.neutral200 }]}
                      onPress={() => handleVideoPreview(userVideo, 'Your Video')}
                    >
                      <Video
                        source={{ uri: userVideo }}
                        style={styles.comparisonVideo}
                        resizeMode="cover"
                        shouldPlay={false}
                        useNativeControls={false}
                      />
                      <View style={styles.videoOverlay}>
                        <Icon icon="view" size={24} color="#fff" />
                      </View>
                    </TouchableOpacity>
                  ) : (
                    <View style={[styles.videoPlaceholder, { backgroundColor: theme.colors.palette.neutral200 }]}>
                      <Icon icon="view" size={32} color={theme.colors.textDim} />
                      <Text style={[styles.videoPlaceholderText, { color: theme.colors.textDim }]}>
                        No User Video
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </View>
          )}

          {/* No Results Message */}
          {!analysisResult && (
            <View style={styles.section}>
              <View style={[styles.noResultsCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                <Icon icon="view" size={48} color={theme.colors.textDim} />
                <Text style={[styles.noResultsTitle, { color: theme.colors.text }]}>
                  No Results Yet
                </Text>
                <Text style={[styles.noResultsText, { color: theme.colors.textDim }]}>
                  Upload a video and complete the analysis to see your results here.
                </Text>
              </View>
            </View>
          )}

          {/* Overall Score */}
          {analysisResult && (
            <View style={styles.section}>
              <View style={[styles.scoreCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                <Text style={[styles.scoreTitle, { color: theme.colors.text }]}>
                  Your Score
                </Text>
                <Text style={[styles.scoreValue, { color: theme.colors.tint }]}>
                  {analysisResult.score}/100
                </Text>
                <View style={styles.scoreBar}>
                  <View 
                    style={[
                      styles.scoreProgress, 
                      { 
                        backgroundColor: theme.colors.tint,
                        width: `${analysisResult.score}%`
                      }
                    ]} 
                  />
                </View>
              </View>
            </View>
          )}

          {/* Performance Metrics */}
          {analysisResult && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                Performance Breakdown
              </Text>
              <View style={styles.metricsGrid}>
                <View style={[styles.metricCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>Balance</Text>
                  <Text style={[styles.metricValue, { color: theme.colors.text }]}>
                    {analysisResult.breakdown?.balance || 0}%
                  </Text>
                </View>
                <View style={[styles.metricCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>Rhythm</Text>
                  <Text style={[styles.metricValue, { color: theme.colors.text }]}>
                    {analysisResult.breakdown?.rhythm || 0}%
                  </Text>
                </View>
                <View style={[styles.metricCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>Smoothness</Text>
                  <Text style={[styles.metricValue, { color: theme.colors.text }]}>
                    {analysisResult.breakdown?.smoothness || 0}%
                  </Text>
                </View>
                <View style={[styles.metricCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>Creativity</Text>
                  <Text style={[styles.metricValue, { color: theme.colors.text }]}>
                    {analysisResult.breakdown?.creativity || 0}%
                  </Text>
                </View>
              </View>
            </View>
          )}

          {/* Feedback */}
          {analysisResult && analysisResult.feedback && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                Feedback
              </Text>
              {analysisResult.feedback.map((item: string, index: number) => (
                <View key={index} style={styles.feedbackItem}>
                  <Icon icon="check" size={16} color={theme.colors.tint} />
                  <Text style={[styles.feedbackText, { color: theme.colors.text }]}>
                    {item}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Badges */}
          {analysisResult && analysisResult.badges && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                Badges Earned
              </Text>
              <View style={styles.badgesContainer}>
                {analysisResult.badges.map((badge: string, index: number) => (
                  <View key={index} style={[styles.badge, { backgroundColor: theme.colors.tint }]}>
                    <Text style={[styles.badgeText, { color: theme.colors.palette.neutral100 }]}>
                      {badge}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Stats Summary */}
          {analysisResult && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                Session Summary
              </Text>
              <View style={styles.statsGrid}>
                <View style={[styles.statCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Text style={[styles.statValue, { color: theme.colors.tint }]}>
                    {analysisResult.totalTime || 0}s
                  </Text>
                  <Text style={[styles.statLabel, { color: theme.colors.textDim }]}>
                    Duration
                  </Text>
                </View>
                <View style={[styles.statCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Text style={[styles.statValue, { color: theme.colors.tint }]}>
                    {analysisResult.caloriesBurned || 0}
                  </Text>
                  <Text style={[styles.statLabel, { color: theme.colors.textDim }]}>
                    Calories
                  </Text>
                </View>
                <View style={[styles.statCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Text style={[styles.statValue, { color: theme.colors.tint }]}>
                    {analysisResult.confidence || 0}%
                  </Text>
                  <Text style={[styles.statLabel, { color: theme.colors.textDim }]}>
                    Confidence
                  </Text>
                </View>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Action Buttons */}
        <View style={[styles.actionButtons, { paddingBottom: insets.bottom + 20 }]}>
          <Button
            text="Share Results"
            onPress={handleShare}
            style={[styles.actionButton, { backgroundColor: theme.colors.tint }]}
          />
          <Button
            text="New Challenge"
            onPress={handleNewChallenge}
            style={[styles.actionButton, { backgroundColor: theme.colors.palette.neutral300 }]}
            textStyle={{ color: theme.colors.text }}
          />
        </View>
      </View>

      {/* Video Preview Modal */}
      <Modal visible={showVideoModal} animationType="slide" transparent={true} onRequestClose={closeVideoModal}>
        <View style={styles.videoModalOverlay}>
          <View style={styles.videoModalContent}>
            <TouchableOpacity style={styles.videoModalClose} onPress={closeVideoModal}>
              <Icon icon="x" size={28} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.videoModalTitle}>{previewVideoTitle}</Text>
            {videoError ? (
              <View style={styles.videoErrorBox}>
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 18 }}>Video not available</Text>
              </View>
            ) : (
              <>
                <Video
                  ref={videoRef}
                  source={{ uri: previewVideoUrl || '' }}
                  style={styles.videoPlayer}
                  resizeMode={ResizeMode.CONTAIN}
                  shouldPlay={!videoPaused}
                  isMuted={videoMuted}
                  onError={() => setVideoError(true)}
                  onLoadStart={() => setVideoLoading(true)}
                  onLoad={() => setVideoLoading(false)}
                  useNativeControls={false}
                />
                {videoLoading && (
                  <ActivityIndicator style={styles.videoLoading} size="large" color="#fff" />
                )}
                <View style={styles.videoControls}>
                  <TouchableOpacity onPress={() => setVideoPaused(p => !p)}>
                    <Icon icon={videoPaused ? 'view' : 'hidden'} size={28} color="#fff" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setVideoMuted(m => !m)}>
                    <Icon icon={videoMuted ? 'hidden' : 'view'} size={28} color="#fff" />
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </Modal>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  closeButton: {
    padding: 8,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    marginBottom: 24,
  },
  challengeTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  challengeDescription: {
    fontSize: 14,
    lineHeight: 20,
  },
  scoreCard: {
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  scoreTitle: {
    fontSize: 16,
    marginBottom: 8,
  },
  scoreValue: {
    fontSize: 36,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  scoreBar: {
    width: '100%',
    height: 8,
    backgroundColor: 'rgba(0,0,0,0.1)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  scoreProgress: {
    height: '100%',
    borderRadius: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  metricCard: {
    width: '48%',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  metricLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  feedbackItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  feedbackText: {
    fontSize: 14,
    marginLeft: 8,
    flex: 1,
  },
  badgesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statCard: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    textAlign: 'center',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 12,
  },
  actionButton: {
    flex: 1,
  },
  noResultsCard: {
    padding: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noResultsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  noResultsText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  videoComparisonGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  videoContainer: {
    flex: 1,
  },
  videoLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  videoCard: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  comparisonVideo: {
    width: '100%',
    height: 120,
  },
  videoPlaceholder: {
    height: 120,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoPlaceholderText: {
    fontSize: 12,
    marginTop: 8,
    textAlign: 'center',
  },
  videoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoModalContent: {
    width: '90%',
    height: '80%',
    backgroundColor: '#000',
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  videoModalClose: {
    position: 'absolute',
    top: 20,
    right: 20,
    zIndex: 10,
    padding: 8,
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
  videoPlayer: {
    width: '100%',
    height: '100%',
  },
  videoLoading: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -20,
    marginTop: -20,
  },
  videoControls: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
  },
  videoErrorBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
}) 