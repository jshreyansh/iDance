import React, { useState, useCallback, useMemo, useRef } from 'react'
import { View, Text, Image, TouchableOpacity, StyleSheet, ToastAndroid, Platform, Alert, TextInput, Modal, ActivityIndicator, ScrollView, Dimensions } from 'react-native'
import { Icon } from './Icon'
import { useAppTheme } from '@/theme/context'
import { Video, ResizeMode } from 'expo-av'
import { likeSession, unlikeSession, getSessionLikes } from '@/infra/api/endpoints/feed.api'
import { getToken } from '@/infra/storage/tokenStorage'
import { AutoImage } from './AutoImage'
import { useGlobalBottomDrawer } from '@/context/GlobalBottomDrawerContext'
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg'

const { width: SCREEN_WIDTH } = Dimensions.get('window')

export interface FeedCardProps {
  post: {
    _id: string
    userProfile: {
      displayName: string
      avatarUrl: string
      isPro: boolean
      location: string
    }
    createdAt: string
    highlightText: string
    style: string
    durationMinutes: number
    caloriesBurned: number
    videoThumbnailUrl: string
    videoURL: string
    videoDuration: number
    tags: string[]
    likesCount: number
    commentsCount: number
  },
  edgeToEdge?: boolean
}

function showToast(message: string) {
  if (Platform.OS === 'android') ToastAndroid.show(message, ToastAndroid.SHORT)
  else Alert.alert(message)
}

export const FeedCard: React.FC<FeedCardProps> = ({ post, edgeToEdge }) => {
  const { themed, theme } = useAppTheme()
  const { drawerRef } = useGlobalBottomDrawer()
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
  
  const videoRef = React.useRef<any>(null)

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

  // Mobile-specific video component for web
  const MobileVideo = ({ uri, style, onError, onLoad, onLoadStart }: any) => {
    if (Platform.OS === 'web') {
      return (
        <video
          src={uri}
          style={style}
          autoPlay
          muted
          loop
          playsInline
          controls={false}
          preload="metadata"
          onLoadStart={onLoadStart}
          onLoadedMetadata={onLoad}
          onError={onError}
        />
      )
    }
    
    return (
      <Video
        source={{ uri }}
        style={style}
        resizeMode={ResizeMode.COVER}
        shouldPlay={true}
        isLooping={true}
        isMuted={true}
        useNativeControls={false}
        shouldCorrectPitch={true}
        progressUpdateIntervalMillis={100}
        onError={onError}
        onLoadStart={onLoadStart}
        onLoad={onLoad}
      />
    )
  }

  // Video URL validation and fallback
  const getVideoUrl = () => {
    if (!post.videoURL) {
      console.log('FeedCard: No videoURL provided for post:', post._id)
      return null
    }
    
    // Log the video URL for debugging
    console.log('FeedCard: Video URL for post:', post._id, ':', post.videoURL)
    console.log('FeedCard: Platform:', Platform.OS)
    
    // Handle mobile browser issues with S3 URLs
    let finalUrl = post.videoURL
    
    // Ensure HTTPS for mobile browsers (but not for localhost)
    if (Platform.OS === 'web' && finalUrl.startsWith('http://') && !finalUrl.includes('localhost')) {
      finalUrl = finalUrl.replace('http://', 'https://')
      console.log('FeedCard: Converted to HTTPS for mobile:', finalUrl)
    }
    
    // Add cache-busting parameter for mobile browsers to prevent caching issues
    if (Platform.OS === 'web' && finalUrl.includes('s3.amazonaws.com')) {
      const separator = finalUrl.includes('?') ? '&' : '?'
      finalUrl = `${finalUrl}${separator}_cb=${Date.now()}`
      console.log('FeedCard: Added cache-busting for mobile:', finalUrl)
    }
    
    // More permissive video URL validation
    const videoExtensions = ['.mp4', '.mov', '.avi', '.webm', '.mkv', '.m4v', '.3gp']
    const isVideoUrl = videoExtensions.some(ext => finalUrl.toLowerCase().includes(ext)) || 
                      finalUrl.includes('blob:') ||
                      finalUrl.startsWith('data:video') ||
                      finalUrl.includes('video') ||
                      finalUrl.includes('media') ||
                      finalUrl.includes('s3.amazonaws.com')
    
    if (!isVideoUrl) {
      console.log('FeedCard: Invalid video URL format:', finalUrl, 'for post:', post._id)
    }
    
    // If it's a relative URL, make it absolute (but don't modify S3 URLs)
    if (isVideoUrl && !finalUrl.startsWith('http') && !finalUrl.startsWith('data:') && !finalUrl.includes('s3.amazonaws.com')) {
      // Use HTTP for localhost development
      const apiBaseUrl = 'http://localhost:8000'
      finalUrl = `${apiBaseUrl}${finalUrl.startsWith('/') ? '' : '/'}${finalUrl}`
      console.log('FeedCard: Converted relative URL to absolute:', finalUrl)
    }
    
    // For testing purposes, if no valid video URL, try a sample video
    if (!isVideoUrl && !post.videoThumbnailUrl) {
      console.log('FeedCard: Using test video URL for post:', post._id)
      return 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'
    }
    
    return isVideoUrl ? finalUrl : null
  }

  // Video thumbnail fallback
  const videoThumb = post.videoThumbnailUrl || 'https://placehold.co/200x200?text=Video'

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

  return (
    <View style={[
      styles.card,
      { backgroundColor: theme.colors.background },
    ]}> 
      {/* Top Content with Padding */}
      <View style={styles.topContent}>
        {/* User Info Row */}
        <View style={styles.row}>
          <AutoImage 
            source={{ uri: post.userProfile.avatarUrl || 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' }} 
            fallbackSource={{ uri: 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' }}
            style={[styles.avatar, { borderColor: theme.colors.tint }]} 
          />
          <View style={{ flex: 1, marginLeft: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={[styles.displayName, { color: theme.colors.text }]}>{post.userProfile.displayName}</Text>
              {post.userProfile.isPro && (
                <View style={[styles.proBadge, { backgroundColor: theme.colors.tint }]}><Text style={styles.proBadgeText}>PRO</Text></View>
              )}
            </View>
            <Text style={[styles.meta, { color: theme.colors.textDim }]}>{post.userProfile.location} • {timeAgo}</Text>
          </View>
          {/* <TouchableOpacity>
            <Icon icon="more" size={20} color={theme.colors.textDim} />
          </TouchableOpacity> */}
        </View>

        {/* Highlight Text */}
        <Text style={[styles.highlight, { color: theme.colors.text }]}>{post.highlightText}</Text>
      </View>

      {/* Edge-to-Edge Video Container */}
      {(getVideoUrl() || post.videoThumbnailUrl) && (
        <View style={styles.edgeToEdgeMedia}>
          <TouchableOpacity 
            style={[styles.videoThumbContainer, { backgroundColor: theme.colors.background }]} 
            onPress={() => { 
              if (getVideoUrl()) {
                setShowVideo(true); 
                setPaused(false); 
                setMuted(false); 
                setVideoError(false); 
                setVideoLoading(true);
              }
            }}
            activeOpacity={getVideoUrl() ? 0.8 : 1}
          >
            {getVideoUrl() ? (
              <MobileVideo
                uri={getVideoUrl()!}
                style={styles.videoThumb}
                onError={(error: any) => {
                  console.error('FeedCard: Video error for post:', post._id, error)
                  console.error('FeedCard: Video URL that failed:', getVideoUrl())
                  console.error('FeedCard: Platform:', Platform.OS)
                  console.error('FeedCard: User Agent:', navigator?.userAgent)
                  setVideoError(true)
                  setVideoLoading(false)
                  
                  // Try to reload video for mobile browsers after a delay
                  if (Platform.OS === 'web') {
                    console.log('FeedCard: Attempting to reload video for mobile browser')
                    setTimeout(() => {
                      if (videoRef.current && getVideoUrl()) {
                        videoRef.current.loadAsync({ uri: getVideoUrl() })
                      }
                    }, 2000)
                  }
                }}
                onLoadStart={() => {
                  console.log('FeedCard: Video loading started for post:', post._id)
                  console.log('FeedCard: Loading video URL:', getVideoUrl())
                  console.log('FeedCard: Platform:', Platform.OS)
                  setVideoLoading(true)
                  setVideoError(false)
                }}
                onLoad={() => {
                  console.log('FeedCard: Video loaded successfully for post:', post._id)
                  console.log('FeedCard: Successfully loaded video URL:', getVideoUrl())
                  setVideoLoading(false)
                  setVideoError(false)
                }}
              />
            ) : (
              <AutoImage
                source={{ uri: post.videoThumbnailUrl || 'https://placehold.co/400x400?text=Video+Preview' }}
                fallbackSource={{ uri: 'https://placehold.co/400x400?text=Video+Preview' }}
                style={styles.videoThumb}
              />
            )}
            {videoLoading && (
              <View style={styles.videoLoadingOverlay}>
                <ActivityIndicator size="large" color="#fff" />
              </View>
            )}
            {videoError && (
              <View style={styles.videoErrorOverlay}>
                <Icon icon="view" size={32} color="#fff" />
                <Text style={styles.videoErrorText}>Video unavailable</Text>
              </View>
            )}
            
            {/* Play button overlay for thumbnail images */}
            {!getVideoUrl() && (
              <View style={styles.playButtonOverlay}>
                <Icon icon="view" size={32} color="#fff" />
              </View>
            )}

            {/* Gradient Overlay for Stats - Only show if calories > 0 */}

            
            {/* {post.caloriesBurned > 0 && (
              <View style={styles.statsOverlay}>
                <Svg 
                  height={100} 
                  width="100%" 
                  style={styles.gradientSvg}
                >
                  <Defs>
                    <LinearGradient id="statsGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                      <Stop offset="0%" stopColor="transparent" stopOpacity="0" />
                      <Stop offset="50%" stopColor="rgba(0,0,0,0.3)" stopOpacity="1" />
                      <Stop offset="100%" stopColor="rgba(0,0,0,0.8)" stopOpacity="1" />
                    </LinearGradient>
                  </Defs>
                  <Rect 
                    x="0"
                    y="0"
                    width="100%" 
                    height="100" 
                    fill="url(#statsGradient)" 
                  />
                </Svg>
                
                
                <View style={styles.statsContent}>
                  <View style={styles.statItem}>
                    <Text style={styles.statLabel}>Style</Text>
                    <Text style={styles.statValue}>{post.style}</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statLabel}>Kcal</Text>
                    <Text style={styles.statValue}>{post.caloriesBurned}</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statLabel}>Time</Text>
                    <Text style={styles.statValue}>{post.durationMinutes} Min</Text>
                  </View>
                </View>
              </View>
            )} */}

            {/* Video Duration Badge */}
            {post.videoDuration > 0 && (
              <View style={styles.durationOverlay}>
                <Text style={styles.durationText}>{Math.floor(post.videoDuration / 60)}:{(post.videoDuration % 60).toString().padStart(2, '0')}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      )}
      
      {/* Fallback for posts without video content */}
      {!getVideoUrl() && !post.videoThumbnailUrl && (
        <View style={styles.edgeToEdgeMedia}>
          <View style={[styles.videoThumbContainer, { backgroundColor: theme.colors.background }]}>
            <View style={styles.noVideoOverlay}>
              <Icon icon="view" size={48} color={theme.colors.textDim} />
              <Text style={[styles.noVideoText, { color: theme.colors.textDim }]}>No video content</Text>
            </View>
          </View>
        </View>
      )}

      {/* Bottom Content with Padding */}
      <View style={styles.bottomContent}>
        {/* Tags */}
        <View style={styles.tagsRow}>
          {post.tags.map(tag => (
            <View key={tag} style={[styles.tagChip, { backgroundColor: theme.colors.tint + '80' }]}>
              <Text style={styles.tagText}>#{tag}</Text>
            </View>
          ))}
        </View>

        {/* Actions Row with Like Button and Count */}
        <View style={[styles.row, { marginTop: 8, justifyContent: 'flex-start', alignItems: 'center' }]}> 
          <TouchableOpacity onPress={handleLikePress} disabled={likeLoading} style={{ marginRight: 8 }}>
            <Icon icon="heart" size={20} color={liked ? theme.colors.tint : theme.colors.textDim} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleLikeCountPress}>
            <Text style={[styles.statsText, { color: theme.colors.textDim }]}>{likeCount} likes</Text>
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
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 18 }}>Something Wrong, comeback later</Text>
              </View>
            ) : (
              <>
                <Video
                  ref={videoRef}
                  source={{ uri: getVideoUrl()! }}
                  style={styles.videoPlayer}
                  resizeMode={ResizeMode.CONTAIN}
                  shouldPlay={!paused}
                  isMuted={muted}
                  onError={(error) => {
                    console.error('FeedCard: Modal video error:', error)
                    console.error('FeedCard: Modal video URL that failed:', getVideoUrl())
                    console.error('FeedCard: Platform:', Platform.OS)
                    setVideoError(true)
                    setVideoLoading(false)
                    
                    // Try to reload video for mobile browsers
                    if (Platform.OS === 'web') {
                      console.log('FeedCard: Attempting to reload modal video for mobile browser')
                      setTimeout(() => {
                        if (videoRef.current && getVideoUrl()) {
                          videoRef.current.loadAsync({ uri: getVideoUrl() })
                        }
                      }, 2000)
                    }
                  }}
                  onLoadStart={() => {
                    console.log('FeedCard: Modal video loading started')
                    console.log('FeedCard: Modal video URL:', getVideoUrl())
                    console.log('FeedCard: Platform:', Platform.OS)
                    setVideoLoading(true)
                    setVideoError(false)
                  }}
                  onLoad={(data) => {
                    console.log('FeedCard: Modal video loaded successfully:', data)
                    setVideoLoading(false)
                    setVideoError(false)
                  }}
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
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'transparent',
    marginBottom: 24,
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
    fontSize: 16,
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
  highlight: {
    fontSize: 18,
    fontWeight: 'bold',
    marginVertical: 8,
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
      videoThumbContainer: {
      width: '100%',
      display: 'flex',
      aspectRatio: 14/16, // More flexible aspect ratio for various video formats
      borderRadius: 0,
      overflow: 'hidden',
      position: 'relative',
      justifyContent: 'center',
      alignItems: 'center',
    },
  videoThumb: {
    width: '100%',
    height: '100%',
    borderRadius: 0,
    alignSelf: 'center',
    display: 'flex',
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
    marginBottom: 4,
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
  },
  videoModalContent: {
    width: '100%',
    height: '80%',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    maxWidth: 800,
    maxHeight: 600,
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
    alignSelf: 'center',
    // Optimize for large videos
    maxWidth: 800,
    maxHeight: 600,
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
  topContent: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  edgeToEdgeMedia: {
    width: '100%',
    marginVertical: 0,
  },
  bottomContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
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
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  playButtonOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
    zIndex: 1,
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
}) 