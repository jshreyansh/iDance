import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react'
import { View, Text, Image, TouchableOpacity, StyleSheet, ToastAndroid, Platform, Alert, TextInput, Modal, ActivityIndicator, ScrollView, Dimensions } from 'react-native'
import { Icon } from './Icon'
import { useAppTheme } from '@/theme/context'
import { Video, ResizeMode } from 'expo-av'
import { likeSession, unlikeSession, getSessionLikes } from '@/infra/api/endpoints/feed.api'
import { getToken } from '@/infra/storage/tokenStorage'
import { AutoImage } from './AutoImage'
import { useGlobalBottomDrawer } from '@/context/GlobalBottomDrawerContext'
import { getDanceBreakdown } from '@/infra/api/endpoints/auth.api'
import { useNavigation } from '@react-navigation/native'
import { DanceBreakdownErrorModal } from './DanceBreakdownErrorModal'
import { VideoDimensions, getVideoContainerStyles } from '@/utils/videoHelpers'
import { VideoPlayer } from './VideoPlayer.native'
import { useLearningPlaygroundScreenName } from '@/utils/platformNavigation'
import { MaterialIcons } from '@expo/vector-icons'
import { ReportContentModal } from './ReportContentModal'
import { ContentActionsModal } from './ContentActionsModal'
import { BlockUserModal } from './BlockUserModal'
import { getAsyncJobProgress, getAsyncJobStatusText } from '@/utils/asyncJobStatus'

import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg'

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window')

// Helper function to get optimal modal size based on video dimensions
const getVideoModalStyle = (videoDimensions?: VideoDimensions) => {
  if (!videoDimensions) {
    // Fallback to default modal sizing - use numeric values for consistency
    return {
      width: SCREEN_WIDTH * 0.9,
      height: SCREEN_HEIGHT * 0.7,
    }
  }

  const { width: videoWidth, height: videoHeight, orientation } = videoDimensions
  const aspectRatio = videoWidth / videoHeight
  
  // Calculate modal size based on screen dimensions
  const maxModalWidth = SCREEN_WIDTH * 0.9  // 90% of screen width
  const maxModalHeight = SCREEN_HEIGHT * 0.8 // 80% of screen height
  
  let modalWidth: number
  let modalHeight: number
  
  if (orientation === 'portrait') {
    // For portrait videos, prioritize fitting within screen height
    modalHeight = Math.min(maxModalHeight, SCREEN_HEIGHT * 0.75)
    modalWidth = modalHeight * aspectRatio
    
    // Ensure width doesn't exceed screen bounds
    if (modalWidth > maxModalWidth) {
      modalWidth = maxModalWidth
      modalHeight = modalWidth / aspectRatio
    }
  } else if (orientation === 'landscape') {
    // For landscape videos, prioritize fitting within screen width
    modalWidth = Math.min(maxModalWidth, SCREEN_WIDTH * 0.85)
    modalHeight = modalWidth / aspectRatio
    
    // Ensure height doesn't exceed screen bounds
    if (modalHeight > maxModalHeight) {
      modalHeight = maxModalHeight
      modalWidth = modalHeight * aspectRatio
    }
  } else {
    // Square videos - use balanced sizing
    const size = Math.min(maxModalWidth, maxModalHeight, SCREEN_WIDTH * 0.8)
    modalWidth = size
    modalHeight = size
  }
  
  return {
    width: Math.round(modalWidth),
    height: Math.round(modalHeight),
  }
}

export interface FeedCardProps {
  post: {
    _id: string
    userId?: string // Add userId field for navigation
    userProfile: {
      displayName?: string
      username?: string
      avatarUrl: string
      isPro: boolean
      location?: string
    }
    createdAt: string
    highlightText: string
    style: string
    durationMinutes: number
    caloriesBurned: number
    videoThumbnailUrl?: string // Legacy field name
    thumbnailURL?: string // Actual field name from backend
    videoURL: string
    processedVideoURL?: string
    videoDuration: number
    videoDimensions?: VideoDimensions
    tags: string[]
    likesCount: number
    commentsCount: number
  },
  edgeToEdge?: boolean
  isVisible?: boolean // Whether this card is visible or within preload range (n+3)
}

function showToast(message: string) {
  if (Platform.OS === 'android') ToastAndroid.show(message, ToastAndroid.SHORT)
  else Alert.alert(message)
}

export const FeedCard: React.FC<FeedCardProps> = ({ post, edgeToEdge, isVisible = true }) => {
  const { themed, theme } = useAppTheme()
  const { drawerRef } = useGlobalBottomDrawer()
  const navigation = useNavigation()
  const getLearningPlaygroundScreen = useLearningPlaygroundScreenName()
  const [liked, setLiked] = useState(false)
  const [likeCount, setLikeCount] = useState(post.likesCount)
  const [likeLoading, setLikeLoading] = useState(false)
  const [showCommentBox, setShowCommentBox] = useState(false)
  const [comment, setComment] = useState('')
  const [showVideo, setShowVideo] = useState(false)
  const [paused, setPaused] = useState(false)
  const [muted, setMuted] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [videoLoading, setVideoLoading] = useState(true)
  const [modalVideoError, setModalVideoError] = useState(false)
  const [modalVideoLoading, setModalVideoLoading] = useState(true)
  const videoRef = useRef<Video>(null)
  const modalVideoRef = useRef<Video>(null)

  // Breakdown functionality state variables
  const [breakdownLoading, setBreakdownLoading] = useState(false)
  const [screenLoading, setScreenLoading] = useState(false)
  const [analysisProgress, setAnalysisProgress] = useState(0)
  const [analysisMessageIndex, setAnalysisMessageIndex] = useState(0)
  const [jobStatusText, setJobStatusText] = useState('')
  const [showErrorModal, setShowErrorModal] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [analysisMessages] = useState([
    "Analyzing dance moves...",
    "Breaking down choreography...",
    "Identifying dance steps...",
    "Processing movement patterns...",
    "Creating step-by-step guide...",
    "Finalizing breakdown..."
  ])
  
  // Report/Block state
  const [showReportModal, setShowReportModal] = useState(false)
  const [showActions, setShowActions] = useState(false)
  const [showBlockModal, setShowBlockModal] = useState(false)
  


  // Format time ago
  const timeAgo = (() => {
    const now = new Date()
    const created = new Date(post.createdAt)
    const diff = Math.floor((now.getTime() - created.getTime()) / 1000)
    if (diff < 60) return `${diff}s ago`
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
    return `${Math.floor(diff / 86400)}d ago`
  })()



  // Simple video URL validation - prefer processedVideoURL over videoURL
  const getVideoUrl = () => {
    // Prefer processedVideoURL if available, fallback to videoURL
    const videoUrl = post.processedVideoURL || post.videoURL
    if (!videoUrl) return null
    
    // Ensure HTTPS for mobile browsers (but not for localhost)
    let finalUrl = videoUrl
    if (Platform.OS === 'web' && finalUrl.startsWith('http://') && !finalUrl.includes('localhost')) {
      finalUrl = finalUrl.replace('http://', 'https://')
    }
    
    return finalUrl
  }



  // Video thumbnail fallback - Check both field names (thumbnailURL from backend, videoThumbnailUrl legacy)
  const videoThumb = post.thumbnailURL || post.videoThumbnailUrl || 'https://placehold.co/200x200?text=Video'
  
  // Debug: Log thumbnail info
  useEffect(() => {
    console.log('FeedCard thumbnail for', post._id, ':', {
      thumbnailURL: post.thumbnailURL,
      videoThumbnailUrl: post.videoThumbnailUrl,
      using: videoThumb,
      isVisible,
      platform: Platform.OS
    })
  }, [post._id])

  // Like/Unlike handler
  const handleLikePress = async () => {
    if (likeLoading) return
    setLikeLoading(true)
    const token = await getToken()
    if (!token) {
      showToast('You must be logged in to like posts')
      setLikeLoading(false)
      return
    }
    if (!liked) {
      setLiked(true)
      setLikeCount(c => c + 1)
      const res = await likeSession(post._id, token)
      if ('error' in res && res.error) {
        setLiked(false)
        setLikeCount(c => Math.max(0, c - 1))
        showToast(res.error)
      }
    } else {
      setLiked(false)
      setLikeCount(c => Math.max(0, c - 1))
      const res = await unlikeSession(post._id, token)
      if ('error' in res && res.error) {
        setLiked(true)
        setLikeCount(c => c + 1)
        showToast(res.error)
      }
    }
    setLikeLoading(false)
  }

  // Fetch likes data and show in global drawer
  const handleLikeCountPress = useCallback(async () => {
    if (!drawerRef.current) return
    
    // Show loading state in drawer
    drawerRef.current.setLoading(true)
    drawerRef.current.setError(null)
    drawerRef.current.setData([], 'Likes')
    drawerRef.current.present()
    
    const token = await getToken()
    if (!token) {
      drawerRef.current.setError('You must be logged in to view likes')
      drawerRef.current.setLoading(false)
      return
    }
    
    const res = await getSessionLikes(post._id, token, 0, 20)
    if ('error' in res && res.error) {
      drawerRef.current.setError(res.error)
    } else if ('data' in res) {
      drawerRef.current.setData(res.data || [], 'Likes')
    }
    drawerRef.current.setLoading(false)
  }, [post._id, drawerRef])

  // Handle follow button press (placeholder)
  const handleFollowPress = useCallback((user: any) => {
    showToast(`Following ${user.displayName}`)
  }, [])

  // Handle profile navigation
  const handleProfilePress = useCallback(() => {
    // For now, we'll use a placeholder userId since the feed data might not include userId
    // In a real implementation, the backend should provide userId in the feed response
    const userId = post.userId || '68a61f212aa0395f6b80b1fd' // Using the example userId from the API
    ;(navigation as any).navigate('PublicUserProfile', { userId })
  }, [post.userId, navigation])

  // Analysis progress simulation with rotating messages
  const simulateAnalysisProgress = () => {
    setAnalysisProgress(0)
    setAnalysisMessageIndex(0)
    
    const progressInterval = setInterval(() => {
      setAnalysisProgress(prev => {
        const increment = Math.random() * 8 + 3 // Random increment between 3-11%
        const newProgress = Math.min(prev + increment, 85) // Never reach 100% until complete
        
        if (newProgress >= 85) {
          clearInterval(progressInterval)
        }
        
        return newProgress
      })
    }, 1200)

    const messageInterval = setInterval(() => {
      setAnalysisMessageIndex(prev => (prev + 1) % analysisMessages.length)
    }, 2000)

    return { progressInterval, messageInterval }
  }

  // Handle dance breakdown
  const handleBreakdown = async () => {
    let progressInterval: NodeJS.Timeout | null = null
    let messageInterval: NodeJS.Timeout | null = null

    try {
      setBreakdownLoading(true)
      setScreenLoading(true)
      setJobStatusText('')
      
      // Start progress simulation
      const intervals = simulateAnalysisProgress()
      progressInterval = intervals.progressInterval
      messageInterval = intervals.messageInterval
      
      const token = await getToken()
      if (!token) {
        Alert.alert('Error', 'Please login to use this feature')
        return
      }

      const videoUrl = getVideoUrl()
      if (!videoUrl) {
        Alert.alert('Error', 'No video available for analysis')
        return
      }

      const response = await getDanceBreakdown(token, {
        video_url: videoUrl,
        target_difficulty: 'beginner',
        mode: 'manual'
      }, {
        onStatusChange: (job) => {
          setAnalysisProgress((current) => Math.max(current, getAsyncJobProgress(job.status)))
          setJobStatusText(getAsyncJobStatusText(job.status))
        },
      })

      if (response.data.success) {
        setAnalysisProgress(100)
        setAnalysisMessageIndex(analysisMessages.length - 1)
        
        // Small delay to show completion
        setTimeout(() => {
          setScreenLoading(false)
          setBreakdownLoading(false)
          setJobStatusText('')
          
          // Navigate to VideoReelScreen with breakdown data and practice mode enabled
          ;(navigation as any).navigate('VideoReel', { 
            breakdownData: response.data, 
            enablePracticeMode: true,
            analyzedVideoUrl: getVideoUrl(),
            fromScreen: 'Feed'
          })
        }, 1000)
      } else {
        throw new Error(response.data.error_message || 'Failed to analyze dance')
      }
    } catch (error: any) {
      console.error('Breakdown error:', error)
      setScreenLoading(false)
      setBreakdownLoading(false)
      
      let errorMsg = 'We couldn\'t analyze this video'
      if (error.response?.data?.message) {
        errorMsg = error.response.data.message
      } else if (error.message) {
        errorMsg = error.message
      }
      
      setErrorMessage(errorMsg)
      setShowErrorModal(true)
      setJobStatusText('')
    } finally {
      if (progressInterval) clearInterval(progressInterval)
      if (messageInterval) clearInterval(messageInterval)
    }
  }

  return (
    <View style={[
      styles.card,
      { backgroundColor: theme.colors.background },
    ]}> 
      {/* Header Section - Profile Info and Description (Threads-style) */}
      <View style={styles.headerSection}>
        <View style={styles.profileRow}>
          <TouchableOpacity onPress={handleProfilePress}>
            <AutoImage 
              source={{ uri: post.userProfile.avatarUrl || 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' }} 
              fallbackSource={{ uri: 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' }}
              style={[styles.avatar, { borderColor: theme.colors.tint }]} 
            />
          </TouchableOpacity>
          <View style={styles.userInfo}>
            <TouchableOpacity onPress={handleProfilePress}>
              <View style={styles.nameRow}>
                <Text style={[styles.displayName, { color: theme.colors.text }]}>
                  {post.userProfile.displayName || post.userProfile.username || 'User'}
                </Text>
                {post.userProfile.isPro && (
                  <View style={[styles.proBadge, { backgroundColor: theme.colors.tint }]}><Text style={styles.proBadgeText}>PRO</Text></View>
                )}
                <Text style={[styles.timeAgo, { color: theme.colors.textDim }]}> • {timeAgo}</Text>
              </View>
            </TouchableOpacity>
            {/* Description on separate line below name/time (Threads-style) */}
            <Text style={[styles.highlight, { color: theme.colors.text }]}>{post.highlightText}</Text>
          </View>
          
          {/* Actions Hamburger */}
          <TouchableOpacity 
            onPress={() => setShowActions(true)}
            style={styles.menuButton}
          >
            <MaterialIcons name="more-vert" size={24} color={theme.colors.textDim} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Video Preview - Using New VideoPlayer Component */}
      {getVideoUrl() && (
        <View style={styles.videoPreviewContainer}>
          <TouchableOpacity onPress={() => {
            if (Platform.OS !== 'web') {
              console.log('🎬 FeedCard: Navigating to VideoReel with post', { postId: post._id, postTitle: post.highlightText })
              ;(navigation as any).push('VideoReel', { 
                initialPostId: post._id,
                fromFeed: true
              })
              return
            }
            setShowVideo(true)
            setModalVideoError(false)
            setModalVideoLoading(true)
            setPaused(false)
            setMuted(false)
          }} style={styles.videoContainer}>
            {getVideoUrl() && (getVideoUrl()!.includes('.mp4') || getVideoUrl()!.includes('.mov') || getVideoUrl()!.includes('.webm')) ? (
              <>
                {/* Web: Show VideoPlayer preview | Native: Show thumbnail image */}
                {Platform.OS === 'web' && isVisible ? (
                  <>
                    <VideoPlayer
                      videoUrl={getVideoUrl()!}
                      videoDimensions={post.videoDimensions}
                      style={styles.previewVideo}
                      autoPlay={false}
                      muted={true}
                      loop={false}
                      controls={false}
                      resizeMode={ResizeMode.COVER}
                      onError={() => setVideoError(true)}
                      onLoad={() => setVideoLoading(false)}
                      showLoadingIndicator={false} // We'll handle loading with our own indicator
                      maxWidth={SCREEN_WIDTH - 40} // Account for padding
                    />
                    {videoLoading && (
                      <View style={styles.videoLoadingContainer}>
                        <ActivityIndicator size="small" color={theme.colors.tint} />
                      </View>
                    )}
                  </>
                ) : (
                  // Native: Always show thumbnail/placeholder (videos show black screen when paused)
                  <AutoImage
                    source={{ uri: post.thumbnailURL || post.videoThumbnailUrl || 'https://placehold.co/400x400?text=Video+Preview' }}
                    fallbackSource={{ uri: 'https://placehold.co/400x400?text=Video+Preview' }}
                    style={styles.previewVideo}
                  />
                )}
              </>
            ) : (
              <AutoImage
                source={{ uri: getVideoUrl()! }}
                fallbackSource={{ uri: 'https://placehold.co/400x400?text=Video+Preview' }}
                style={styles.previewVideo}
              />
            )}
            <View style={styles.videoOverlay}>
              
              <MaterialIcons 
                name={"play-arrow"} 
                size={32} 
                color="white" 
              />
            </View>
            
            
            {/* Video Duration Badge */}
            {/* {post.videoDuration > 0 && (
              <View style={styles.durationOverlay}>
                <Text style={styles.durationText}>{Math.floor(post.videoDuration / 60)}:{(post.videoDuration % 60).toString().padStart(2, '0')}</Text>
              </View>
            )} */}
          </TouchableOpacity>
        </View>
      )}
      
      {/* Fallback for posts without video content */}
      {!getVideoUrl() && !post.thumbnailURL && !post.videoThumbnailUrl && (
        <View style={styles.edgeToEdgeMedia}>
          <View style={[styles.videoContainer, { backgroundColor: theme.colors.background }]}>
            <View style={styles.noVideoOverlay}>
              <Icon icon="view" size={48} color={theme.colors.textDim} />
              <Text style={[styles.noVideoText, { color: theme.colors.textDim }]}>No video content</Text>
            </View>
          </View>
        </View>
      )}

      {/* Bottom Content with proper margins */}
      <View style={styles.bottomContent}>
        {/* Tags */}
        <View style={styles.tagsRow}>
          {post.tags.map(tag => (
            <View key={tag} style={[styles.tagChip, { backgroundColor: theme.colors.tint + '80' }]}>
              <Text style={styles.tagText}>#{tag}</Text>
            </View>
          ))}
        </View>

        {/* Actions Row with Like Button, Count, and Dance Breakdown */}
        <View style={[styles.row, { marginTop: 6, justifyContent: 'flex-start', alignItems: 'center' }]}> 
          <TouchableOpacity onPress={handleLikePress} disabled={likeLoading} style={{ marginRight: 8 }}>
            <Icon icon="heart" size={20} color={liked ? theme.colors.tint : theme.colors.textDim} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleLikeCountPress}>
            <Text style={[styles.statsText, { color: theme.colors.textDim }]}>{likeCount} likes</Text>
          </TouchableOpacity>
          
          {/* Dance Breakdown Button */}
          {/* {getVideoUrl() && (
            <TouchableOpacity 
              onPress={handleBreakdown}
              disabled={breakdownLoading}
              style={[styles.breakdownButton, { marginLeft: 1 }]}
            >
              <Icon 
                icon="view" 
                size={18} 
                color={breakdownLoading ? theme.colors.textDim : theme.colors.tint} 
              />
              <Text style={[
                styles.breakdownButtonText, 
                { 
                  color: breakdownLoading ? theme.colors.textDim : theme.colors.tint,
                  marginLeft: 4
                }
              ]}>
                {breakdownLoading ? "Analyzing..." : "Dance Breakdown"}
              </Text>
            </TouchableOpacity>
          )} */}
        </View>
      </View>

      {/* Screen Loading Modal for Breakdown */}
      <Modal
        visible={screenLoading}
        transparent={true}
        animationType="fade"
        statusBarTranslucent={true}
      >
        <View style={[styles.screenLoadingOverlay, { backgroundColor: 'rgba(0,0,0,0.6)' }]}>
          <View style={[styles.screenLoadingContent, { 
            backgroundColor: theme.colors.background,
            borderRadius: 16,
            padding: 32,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 8,
            elevation: 8,
            minWidth: 280,
            maxWidth: 320,
          }]}>
            <ActivityIndicator size="large" color={theme.colors.tint} />
            
            <Text style={[styles.screenLoadingTitle, { 
              color: theme.colors.text,
              fontSize: 20,
              fontWeight: 'bold',
              marginTop: 24,
              marginBottom: 8,
              textAlign: 'center',
            }]}>
              Analyzing Dance Moves
            </Text>
            
            <Text style={[styles.screenLoadingSubtitle, { 
              color: theme.colors.textDim,
              fontSize: 14,
              textAlign: 'center',
              marginBottom: 24,
              lineHeight: 20,
            }]}>
              {jobStatusText || analysisMessages[analysisMessageIndex]}
            </Text>
            
            <View style={[styles.analysisProgressContainer, { 
              width: '100%',
              marginBottom: 16,
            }]}>
              <View style={[styles.analysisProgressBarBackground, { 
                height: 8,
                backgroundColor: theme.colors.border,
                borderRadius: 4,
                overflow: 'hidden',
              }]}>
                <View style={[styles.analysisProgressBarFill, { 
                  height: '100%',
                  backgroundColor: theme.colors.tint,
                  width: `${analysisProgress}%`,
                  borderRadius: 4,
                }]} />
              </View>
              
              <Text style={[styles.analysisProgressText, { 
                color: theme.colors.textDim,
                fontSize: 12,
                textAlign: 'center',
                marginTop: 8,
              }]}>
                {Math.round(analysisProgress)}% Complete
              </Text>
            </View>
          </View>
        </View>
      </Modal>

      {/* Video Modal - Now with Dynamic Sizing */}
      <Modal visible={showVideo} animationType="slide" transparent={true} onRequestClose={() => setShowVideo(false)}>
        <View style={styles.videoModalOverlay}>
          <View style={[styles.videoModalContent, getVideoModalStyle(post.videoDimensions)]}>
            <TouchableOpacity style={styles.videoModalClose} onPress={() => setShowVideo(false)}>
              <Icon icon="x" size={28} color="#fff" />
            </TouchableOpacity>
            
            {modalVideoError ? (
              <View style={styles.videoErrorContainer}>
                <Icon icon="view" size={48} color="#fff" />
                <Text style={styles.videoErrorText}>Video not available</Text>
              </View>
            ) : (
              <>
                <VideoPlayer
                  videoUrl={getVideoUrl()!}
                  videoDimensions={post.videoDimensions}
                  style={styles.videoPlayer}
                  autoPlay={!paused}
                  muted={muted}
                  controls={true}
                  resizeMode={ResizeMode.CONTAIN}
                  onError={() => setModalVideoError(true)}
                  onLoad={() => setModalVideoLoading(false)}
                  onDimensionsDetected={(detected: any) => {
                    console.log('Modal video dimensions detected:', detected)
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



      {/* Comment Drawer (simple modal for now) */}
      {showCommentBox && (
        <View style={[styles.commentDrawer, { backgroundColor: theme.colors.background }]}>
          <Text style={{ fontWeight: 'bold', marginBottom: 8, color: theme.colors.text }}>Add a comment</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TextInput
              style={[styles.commentInput, { 
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.palette.neutral200,
                color: theme.colors.text
              }]}
              value={comment}
              onChangeText={setComment}
              placeholder="Type your comment..."
              placeholderTextColor={theme.colors.textDim}
            />
            <TouchableOpacity onPress={() => { showToast(comment); setShowCommentBox(false); setComment('') }}>
              <Text style={{ color: theme.colors.tint, fontWeight: 'bold', marginLeft: 8 }}>Send</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={() => setShowCommentBox(false)} style={{ position: 'absolute', top: 8, right: 8 }}>
            <Icon icon="x" size={20} color={theme.colors.textDim} />
          </TouchableOpacity>
        </View>
      )}

      {/* Error Modal */}
      <DanceBreakdownErrorModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        errorMessage={errorMessage}
      />

      {/* Actions Sheet */}
      <ContentActionsModal
        visible={showActions}
        onClose={() => setShowActions(false)}
        onReport={() => setShowReportModal(true)}
        onBlock={() => setShowBlockModal(true)}
      />

      {/* Report Content Modal */}
      <ReportContentModal
        visible={showReportModal}
        onClose={() => setShowReportModal(false)}
        contentType="post"
        contentId={post._id}
        contentOwner={post.userProfile.displayName}
      />

      {/* Block User Modal */}
      <BlockUserModal
        visible={showBlockModal}
        onClose={() => setShowBlockModal(false)}
        userName={post.userProfile.displayName}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'transparent',
    marginBottom: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    // borderColor will be set dynamically using theme.colors.tint
  },
  displayName: {
    fontWeight: 'bold',
    fontSize: 13.6, // Reduced by 15% from 16
  },
  proBadge: {
    // backgroundColor will be set dynamically using theme.colors.tint
    borderRadius: 6,
    marginLeft: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  proBadgeText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 12,
  },
  meta: {
    fontSize: 12,
    marginTop: 2,
  },
  timeAgo: {
    fontSize: 13.6, // Reduced by 15% from 16
    fontWeight: 'normal',
  },
  highlight: {
    fontSize: 13.6, // Reduced by 15% from 16
    fontWeight: 'normal',
    marginTop: 4,
    lineHeight: 18.7, // Reduced by 15% from 22
  },
  infoBlock: {
    flex: 1,
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 12,
    // color will be set dynamically using theme.colors.textDim
  },
  infoValue: {
    fontWeight: 'bold',
    fontSize: 16,
  },
  // Video Preview Styles - Copied from SessionActivityCard
  videoPreviewContainer: {
    marginHorizontal: 16,
    marginLeft: 68, // Avatar width (44) + margin (8) + padding (16) to align with username
    marginTop: 12, // Increased gap between description and video
    marginBottom: 4,
    borderRadius: 12,
    overflow: 'hidden',
    aspectRatio: 1, // Square container like SessionActivityCard
  },
  videoPreview: {
    position: 'relative',
    width: '100%',
    height: '100%',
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
  videoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  durationOverlay: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(0,0,0,0.8)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    zIndex: 3,
  },
  durationText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginVertical: 4,
  },
  tagChip: {
    // backgroundColor will be set dynamically using theme.colors.tint with opacity
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginRight: 6,
    marginBottom: 2,
  },
  tagText: {
    color: '#fff',
    fontSize: 12,
  },
  statsText: {
    fontSize: 14,
    // color will be set dynamically using theme.colors.textDim
    marginRight: 16,
  },
  commentDrawer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    // backgroundColor will be set dynamically using theme.colors.background
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
  },
  commentInput: {
    flex: 1,
    borderWidth: 1,
    // borderColor and backgroundColor will be set dynamically using theme colors
    borderRadius: 8,
    padding: 8,
    fontSize: 14,
  },
  videoModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20, // Add padding for mobile experience
  },
  videoModalContent: {
    // Dynamic width and height will be applied via getVideoModalStyle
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
  videoPlayer: {
    width: '100%',
    height: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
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
  videoLoading: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -20,
    marginTop: -20,
    zIndex: 2,
  },
  videoErrorBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 12,
    padding: 24,
  },
  statsOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 100,
    justifyContent: 'flex-end',
    zIndex: 1,
  },
  gradientSvg: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  statsContent: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    paddingHorizontal: 20,
    paddingBottom: 16,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 2,
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statLabel: {
    color: '#fff',
    fontSize: 13,
    opacity: 0.9,
    marginBottom: 4,
    fontWeight: '500',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  statValue: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  headerSection: {
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'flex-start', // Top-align like Threads
  },
  userInfo: {
    flex: 1,
    marginLeft: 8,
  },
  menuButton: {
    padding: 8,
    marginLeft: 8,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  contentSection: {
    paddingHorizontal: 16,
    paddingLeft: 68, // Avatar width (44) + margin (8) + padding (16) to align with username
    paddingBottom: 4,
  },
  edgeToEdgeMedia: {
    width: '100%',
    marginVertical: 0,
  },
  bottomContent: {
    paddingHorizontal: 16,
    paddingLeft: 68, // Avatar width (44) + margin (8) + padding (16) to align with username
    paddingTop: 6,
  },
  videoLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    zIndex: 2,
  },
  videoErrorOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    zIndex: 2,
  },
  videoErrorText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
  },
  videoLoadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
    zIndex: 2,
  },
  videoErrorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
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

  noVideoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  noVideoText: {
    fontSize: 16,
    marginTop: 8,
    textAlign: 'center',
  },
  // Breakdown button styles
  breakdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: 'transparent',
  },
  breakdownButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  // Screen loading modal styles
  screenLoadingOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  screenLoadingContent: {
    // Styles applied inline
  },
  screenLoadingTitle: {
    // Styles applied inline
  },
  screenLoadingSubtitle: {
    // Styles applied inline
  },
  analysisProgressContainer: {
    // Styles applied inline
  },
  analysisProgressBarBackground: {
    // Styles applied inline
  },
  analysisProgressBarFill: {
    // Styles applied inline
  },
  analysisProgressText: {
    // Styles applied inline
  },
}) 
