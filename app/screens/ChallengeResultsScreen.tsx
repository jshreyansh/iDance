import React, { useState, useRef } from 'react'
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, Modal, ActivityIndicator, useWindowDimensions } from 'react-native'
import { useAppTheme } from '@/theme/context'
import { Icon } from '@/components/Icon'
import { useNavigation } from '@react-navigation/native'
import { Button } from '@/components/Button'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Video, ResizeMode } from 'expo-av'
import { LinearGradient } from 'expo-linear-gradient'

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
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  
  // Video preview modal state
  const [showVideoModal, setShowVideoModal] = useState(false)
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string | null>(null)
  const [previewVideoTitle, setPreviewVideoTitle] = useState<string>('')
  const [videoPaused, setVideoPaused] = useState(false)
  const [videoMuted, setVideoMuted] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [videoLoading, setVideoLoading] = useState(true)
  const videoRef = useRef<any>(null)
  const analysisStatus = analysisResult?.status
  const isPendingAnalysis = analysisStatus === 'queued' || analysisStatus === 'processing'
  const isFailedAnalysis = analysisStatus === 'failed'
  const hasFinalAnalysis = !!analysisResult && !isPendingAnalysis && !isFailedAnalysis && typeof analysisResult.score === 'number'
  const canShare = hasFinalAnalysis

  const handleClose = () => {
    onClose()
    // Navigate to home
    ;(navigation as any).navigate('Demo')
  }

  const handleShare = () => {
    if (!canShare) return
    onShare()
  }

  const handleNewChallenge = () => {
    onNewChallenge()
    // Navigate to home
    ;(navigation as any).navigate('Demo')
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

  // Desktop 3-panel layout
  if (isDesktop) {
    return (
      <Modal
        visible={visible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={handleClose}
      >
        <View style={[styles.desktopContainer, { backgroundColor: theme.colors.background }]}>
          {/* Desktop Header */}
          <View style={[styles.desktopHeader, { paddingTop: insets.top + 20 }]}>
            <View style={styles.desktopHeaderContent}>
              
              <TouchableOpacity 
                style={styles.closeButton}
                onPress={handleClose}
              >
                <Icon icon="x" size={24} color={theme.colors.text} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Desktop 3-Panel Layout */}
          <View style={styles.desktopPanelsContainer}>
            {/* Panel 1: Challenge Video */}
            <View style={[styles.desktopPanel, styles.videoPanel]}>
              <Text style={[styles.panelTitle, { color: theme.colors.text }]}>
                Challenge Video
              </Text>
              {challengeVideo ? (
                <TouchableOpacity 
                  style={[styles.desktopVideoCard, { backgroundColor: theme.colors.palette.neutral200 }]}
                  onPress={() => handleVideoPreview(challengeVideo, 'Challenge Video')}
                >
                  <Video
                    source={{ uri: challengeVideo }}
                    style={styles.desktopVideo}
                    resizeMode={ResizeMode.COVER}
                    shouldPlay={false}
                    isMuted={true}
                    isLooping={false}
                    useNativeControls={false}
                    // iOS Safari compatibility
                    shouldCorrectPitch={true}
                  />
                  <View style={styles.videoOverlay}>
                    <Icon icon="view" size={32} color="#fff" />
                  </View>
                </TouchableOpacity>
              ) : (
                <View style={[styles.desktopVideoPlaceholder, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Icon icon="view" size={48} color={theme.colors.textDim} />
                  <Text style={[styles.videoPlaceholderText, { color: theme.colors.textDim }]}>
                    No Demo Video
                  </Text>
                </View>
              )}
              

            </View>

            {/* Panel 2: Your Video */}
            <View style={[styles.desktopPanel, styles.videoPanel]}>
              <Text style={[styles.panelTitle, { color: theme.colors.text }]}>
                Your Performance
              </Text>
              {userVideo ? (
                <TouchableOpacity 
                  style={[styles.desktopVideoCard, { backgroundColor: theme.colors.palette.neutral200 }]}
                  onPress={() => handleVideoPreview(userVideo, 'Your Video')}
                >
                  <Video
                    source={{ uri: userVideo }}
                    style={styles.desktopVideo}
                    resizeMode={ResizeMode.COVER}
                    shouldPlay={false}
                    isMuted={true}
                    isLooping={false}
                    useNativeControls={false}
                    // iOS Safari compatibility
                    shouldCorrectPitch={true}
                  />
                  <View style={styles.videoOverlay}>
                    <Icon icon="view" size={32} color="#fff" />
                  </View>
                </TouchableOpacity>
              ) : (
                <View style={[styles.desktopVideoPlaceholder, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Icon icon="view" size={48} color={theme.colors.textDim} />
                  <Text style={[styles.videoPlaceholderText, { color: theme.colors.textDim }]}>
                    No User Video
                  </Text>
                </View>
              )}
              
              {/* No Results Message */}
              {!analysisResult && (
                <View style={[styles.noResultsCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Icon icon="view" size={48} color={theme.colors.textDim} />
                  <Text style={[styles.noResultsTitle, { color: theme.colors.text }]}>
                    No Results Yet
                  </Text>
                  <Text style={[styles.noResultsText, { color: theme.colors.textDim }]}>
                    Upload a video and complete the analysis to see your results here.
                  </Text>
                </View>
              )}

              {analysisResult && !hasFinalAnalysis && (
                <View style={[styles.noResultsCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <ActivityIndicator size="large" color={isFailedAnalysis ? theme.colors.error : theme.colors.tint} />
                  <Text style={[styles.noResultsTitle, { color: theme.colors.text }]}>
                    {isFailedAnalysis ? 'Analysis failed' : analysisResult.pendingMessage || 'Processing in background'}
                  </Text>
                  <Text style={[styles.noResultsText, { color: theme.colors.textDim }]}>
                    {analysisResult.error || 'Your submission is saved. You can leave this screen and check back shortly.'}
                  </Text>
                </View>
              )}
            </View>

            {/* Panel 3: Scores & Data */}
            <View style={[styles.desktopPanel, styles.dataPanel]}>
              <Text style={[styles.panelTitle, { color: theme.colors.text }]}>
                Performance Analysis
              </Text>
              
              <ScrollView style={styles.dataScrollView} showsVerticalScrollIndicator={false}>
                {/* Overall Score */}
                {hasFinalAnalysis && (
                  <View style={[styles.scoreCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                    <LinearGradient
                      colors={['rgba(244, 63, 94, 0.1)', 'rgba(244, 63, 94, 0.05)', 'transparent']}
                      style={styles.scoreGradient}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                    />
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
                )}

                {/* Performance Metrics */}
                {hasFinalAnalysis && (
                  <View style={styles.section}>
                    <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                      Performance Breakdown
                    </Text>
                    <View style={styles.metricsGrid}>
                      <View style={[styles.metricCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                        <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>Balance</Text>
                        <Text style={[styles.metricValue, { color: theme.colors.text }]}>
                          {(analysisResult.breakdown?.balance || 0).toFixed(1)}%
                        </Text>
                      </View>
                      <View style={[styles.metricCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                        <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>Rhythm</Text>
                        <Text style={[styles.metricValue, { color: theme.colors.text }]}>
                          {(analysisResult.breakdown?.rhythm || 0).toFixed(1)}%
                        </Text>
                      </View>
                      <View style={[styles.metricCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                        <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>Smoothness</Text>
                        <Text style={[styles.metricValue, { color: theme.colors.text }]}>
                          {(analysisResult.breakdown?.smoothness || 0).toFixed(1)}%
                        </Text>
                      </View>
                      <View style={[styles.metricCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                        <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>Creativity</Text>
                        <Text style={[styles.metricValue, { color: theme.colors.text }]}>
                          {(analysisResult.breakdown?.creativity || 0).toFixed(1)}%
                        </Text>
                      </View>
                    </View>
                  </View>
                )}

                {/* Feedback */}
                {hasFinalAnalysis && analysisResult.feedback && (
                  <View style={styles.section}>
                    <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                      Feedback
                    </Text>
                    <View style={[styles.feedbackCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                      {analysisResult.feedback.map((item: string, index: number) => (
                        <View key={index} style={styles.feedbackItem}>
                          <Icon icon="check" size={16} color={theme.colors.tint} />
                          <Text style={[styles.feedbackText, { color: theme.colors.text }]}>
                            {item}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {/* Badges */}
                {hasFinalAnalysis && analysisResult.badges && (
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
                {hasFinalAnalysis && (
                  <View style={styles.section}>
                    <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                      Session Summary
                    </Text>
                    <View style={styles.statsGrid}>
                      <View style={[styles.statCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                        <Text style={[styles.statValue, { color: theme.colors.tint }]} numberOfLines={1}>
                          {(analysisResult.totalTime || 0).toFixed(1)}s
                        </Text>
                        <Text style={[styles.statLabel, { color: theme.colors.textDim }]}>
                          Duration
                        </Text>
                      </View>
                      <View style={[styles.statCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                        <Text style={[styles.statValue, { color: theme.colors.tint }]} numberOfLines={1}>
                          {(analysisResult.caloriesBurned || 0).toFixed(1)}
                        </Text>
                        <Text style={[styles.statLabel, { color: theme.colors.textDim }]}>
                          Calories
                        </Text>
                      </View>
                      <View style={[styles.statCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                        <Text style={[styles.statValue, { color: theme.colors.tint }]} numberOfLines={1}>
                          {(analysisResult.confidence || 0).toFixed(1)}%
                        </Text>
                        <Text style={[styles.statLabel, { color: theme.colors.textDim }]}>
                          Confidence
                        </Text>
                      </View>
                    </View>
                  </View>
                )}
              </ScrollView>
            </View>
          </View>

          {/* Desktop Action Buttons */}
          <View style={[styles.desktopActionButtons, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.desktopActionButtonsContent}>
              <Button
                text="Share Results"
                onPress={handleShare}
                style={[styles.actionButton, { backgroundColor: theme.colors.tint }]}
                disabled={!canShare}
              />
              <Button
                text="New Challenge"
                onPress={handleNewChallenge}
                style={[styles.actionButton, { backgroundColor: theme.colors.palette.neutral300 }]}
                textStyle={{ color: theme.colors.text }}
              />
            </View>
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

  // Mobile layout (existing code)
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
          <View style={[styles.headerContent, isDesktop && styles.desktopHeaderContent]}>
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
        </View>

        <ScrollView 
          style={styles.content} 
          contentContainerStyle={[styles.contentContainer, isDesktop && styles.desktopContentContainer]}
          showsVerticalScrollIndicator={false}
        >
          {/* Challenge Info */}
          <View style={styles.section}>
            <View style={[styles.challengeInfoCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
              <Text style={[styles.challengeTitle, { color: theme.colors.text }]}>
                {challengeData?.title || 'Challenge'}
              </Text>
              <Text style={[styles.challengeDescription, { color: theme.colors.textDim }]}>
                {challengeData?.description || 'Complete this challenge to see your results'}
              </Text>
            </View>
          </View>

          {/* Video Comparison Section */}
          {(userVideo || challengeVideo) && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                Video Comparison
              </Text>
              <View style={[styles.videoComparisonGrid, isDesktop && styles.desktopVideoGrid]}>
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
                        resizeMode={ResizeMode.COVER}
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
                        resizeMode={ResizeMode.COVER}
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

          {analysisResult && !hasFinalAnalysis && (
            <View style={styles.section}>
              <View style={[styles.noResultsCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                <ActivityIndicator size="large" color={isFailedAnalysis ? theme.colors.error : theme.colors.tint} />
                <Text style={[styles.noResultsTitle, { color: theme.colors.text }]}>
                  {isFailedAnalysis ? 'Analysis failed' : analysisResult.pendingMessage || 'Processing in background'}
                </Text>
                <Text style={[styles.noResultsText, { color: theme.colors.textDim }]}>
                  {analysisResult.error || 'Your submission is saved. You can leave this screen and check back shortly.'}
                </Text>
              </View>
            </View>
          )}

          {/* Overall Score */}
          {hasFinalAnalysis && (
            <View style={styles.section}>
              <View style={[styles.scoreCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                <LinearGradient
                  colors={['rgba(244, 63, 94, 0.1)', 'rgba(244, 63, 94, 0.05)', 'transparent']}
                  style={styles.scoreGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                />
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
          {hasFinalAnalysis && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                Performance Breakdown
              </Text>
              <View style={[styles.metricsGrid, isDesktop && styles.desktopMetricsGrid]}>
                <View style={[styles.metricCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>Balance</Text>
                  <Text style={[styles.metricValue, { color: theme.colors.text }]}>
                    {(analysisResult.breakdown?.balance || 0).toFixed(1)}%
                  </Text>
                </View>
                <View style={[styles.metricCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>Rhythm</Text>
                  <Text style={[styles.metricValue, { color: theme.colors.text }]}>
                    {(analysisResult.breakdown?.rhythm || 0).toFixed(1)}%
                  </Text>
                </View>
                <View style={[styles.metricCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>Smoothness</Text>
                  <Text style={[styles.metricValue, { color: theme.colors.text }]}>
                    {(analysisResult.breakdown?.smoothness || 0).toFixed(1)}%
                  </Text>
                </View>
                <View style={[styles.metricCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>Creativity</Text>
                  <Text style={[styles.metricValue, { color: theme.colors.text }]}>
                    {(analysisResult.breakdown?.creativity || 0).toFixed(1)}%
                  </Text>
                </View>
              </View>
            </View>
          )}

          {/* Feedback */}
          {hasFinalAnalysis && analysisResult.feedback && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                Feedback
              </Text>
              <View style={[styles.feedbackCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                {analysisResult.feedback.map((item: string, index: number) => (
                  <View key={index} style={styles.feedbackItem}>
                    <Icon icon="check" size={16} color={theme.colors.tint} />
                    <Text style={[styles.feedbackText, { color: theme.colors.text }]}>
                      {item}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Badges */}
          {hasFinalAnalysis && analysisResult.badges && (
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
          {hasFinalAnalysis && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                Session Summary
              </Text>
              <View style={[styles.statsGrid, isDesktop && styles.desktopStatsGrid]}>
                <View style={[styles.statCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Text style={[styles.statValue, { color: theme.colors.tint }]} numberOfLines={1}>
                    {(analysisResult.totalTime || 0).toFixed(1)}s
                  </Text>
                  <Text style={[styles.statLabel, { color: theme.colors.textDim }]}>
                    Duration
                  </Text>
                </View>
                <View style={[styles.statCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Text style={[styles.statValue, { color: theme.colors.tint }]} numberOfLines={1}>
                    {(analysisResult.caloriesBurned || 0).toFixed(1)}
                  </Text>
                  <Text style={[styles.statLabel, { color: theme.colors.textDim }]}>
                    Calories
                  </Text>
                </View>
                <View style={[styles.statCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Text style={[styles.statValue, { color: theme.colors.tint }]} numberOfLines={1}>
                    {(analysisResult.confidence || 0).toFixed(1)}%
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
          <View style={[styles.actionButtonsContent, isDesktop && styles.desktopActionButtons]}>
            <Button
              text="Share Results"
              onPress={handleShare}
              style={[styles.actionButton, { backgroundColor: theme.colors.tint }]}
              disabled={!canShare}
            />
            <Button
              text="New Challenge"
              onPress={handleNewChallenge}
              style={[styles.actionButton, { backgroundColor: theme.colors.palette.neutral300 }]}
              textStyle={{ color: theme.colors.text }}
            />
          </View>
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
  // Desktop 3-panel layout styles
  desktopContainer: {
    flex: 1,
  },
  desktopHeader: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  desktopHeaderContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingBottom: 20,
    maxWidth: 1400,
    alignSelf: 'center',
    width: '100%',
    /* Force cache refresh */
  },
  desktopHeaderTitle: {
    fontSize: 28,
    fontWeight: '900',
  },
  desktopPanelsContainer: {
    flex: 1,
    flexDirection: 'row',
    paddingHorizontal: 40,
    paddingVertical: 30,
    gap: 24,
    maxWidth: 1400,
    alignSelf: 'center',
    width: '100%',
  },
  desktopPanel: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  videoPanel: {
    maxWidth: 420,
    minWidth: 380,
  },
  dataPanel: {
    maxWidth: 520,
    minWidth: 460,
  },
  panelTitle: {
    fontSize: 22,
    fontWeight: '900',
    padding: 24,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    letterSpacing: -0.5,
  },
  desktopVideoCard: {
    margin: 24,
    marginTop: 0,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#000',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  desktopVideo: {
    width: '100%',
    aspectRatio: 10/16,
    minHeight: 320,
  },
  desktopVideoPlaceholder: {
    margin: 24,
    marginTop: 0,
    aspectRatio: 10/16,
    minHeight: 320,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  dataScrollView: {
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 8,
  },
  desktopActionButtons: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
    paddingTop: 20,
  },
  desktopActionButtonsContent: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingHorizontal: 40,
    gap: 16,
    maxWidth: 600,
    alignSelf: 'center',
  },

  // Mobile layout styles (existing)
  container: {
    flex: 1,
  },
  header: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  desktopHeaderContentAlt: {
    maxWidth: 1200,
    alignSelf: 'center',
    width: '100%',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
  },
  closeButton: {
    padding: 8,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  desktopContentContainer: {
    maxWidth: 1200,
    alignSelf: 'center',
    width: '100%',
  },
  section: {
    marginBottom: 32,
  },
  challengeInfoCard: {
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  challengeTitle: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 8,
  },
  challengeDescription: {
    fontSize: 16,
    lineHeight: 24,
    opacity: 0.8,
  },
  scoreCard: {
    padding: 28,
    borderRadius: 20,
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  scoreGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 16,
  },
  scoreTitle: {
    fontSize: 18,
    marginBottom: 8,
    fontWeight: '600',
  },
  scoreValue: {
    fontSize: 48,
    fontWeight: '900',
    marginBottom: 16,
  },
  scoreBar: {
    width: '100%',
    height: 12,
    backgroundColor: 'rgba(0,0,0,0.1)',
    borderRadius: 6,
    overflow: 'hidden',
  },
  scoreProgress: {
    height: '100%',
    borderRadius: 6,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 16,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  desktopMetricsGrid: {
    justifyContent: 'flex-start',
  },
  metricCard: {
    width: '48%',
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  metricLabel: {
    fontSize: 14,
    marginBottom: 8,
    fontWeight: '600',
  },
  metricValue: {
    fontSize: 24,
    fontWeight: '900',
  },
  feedbackCard: {
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  feedbackItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  feedbackText: {
    fontSize: 16,
    marginLeft: 12,
    flex: 1,
    lineHeight: 22,
  },
  badgesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badge: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  badgeText: {
    fontSize: 14,
    fontWeight: '700',
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  desktopStatsGrid: {
    justifyContent: 'flex-start',
  },
  statCard: {
    flex: 1,
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  statValue: {
    fontSize: 24,
    fontWeight: '900',
    marginBottom: 8,
    textAlign: 'center',
    flexShrink: 1,
  },
  statLabel: {
    fontSize: 14,
    textAlign: 'center',
    fontWeight: '600',
  },
  actionButtons: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
    paddingTop: 20,
  },
  actionButtonsContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    gap: 12,
  },
  desktopActionButtonsAlt: {
    maxWidth: 1200,
    alignSelf: 'center',
    width: '100%',
  },
  actionButton: {
    flex: 1,
  },
  noResultsCard: {
    padding: 40,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  noResultsTitle: {
    fontSize: 20,
    fontWeight: '800',
    marginTop: 16,
    marginBottom: 8,
  },
  noResultsText: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    opacity: 0.8,
  },
  videoComparisonGrid: {
    flexDirection: 'row',
    gap: 16,
  },
  desktopVideoGrid: {
    justifyContent: 'center',
  },
  videoContainer: {
    flex: 1,
  },
  videoLabel: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
    textAlign: 'center',
  },
  videoCard: {
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#000',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  comparisonVideo: {
    width: '100%',
    aspectRatio: 14/16,
    minHeight: 160,
  },
  videoPlaceholder: {
    aspectRatio: 14/16,
    minHeight: 160,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  videoPlaceholderText: {
    fontSize: 14,
    marginTop: 12,
    textAlign: 'center',
    fontWeight: '600',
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
    borderRadius: 16,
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
