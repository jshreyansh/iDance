import React, { useCallback, useMemo, useRef, useState, useEffect } from 'react'
import { View, FlatList, Dimensions, StatusBar, Platform, TouchableWithoutFeedback, TouchableOpacity, ViewToken, Text, Image, Pressable, Modal, ActivityIndicator, Animated, Alert, ScrollView } from 'react-native'
import Video from 'react-native-video'
import Slider from '@react-native-community/slider'
import { PanGestureHandler, State } from 'react-native-gesture-handler'
import { LinearGradient } from 'expo-linear-gradient'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import { likeSession, unlikeSession } from '@/infra/api/endpoints/feed.api'
import { getDanceBreakdown, getSessionBreakdown, getBreakdownById } from '@/infra/api/endpoints/auth.api'
import { getToken } from '@/infra/storage/tokenStorage'
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native'
import { useDesktopNavigation } from '@/context/DesktopNavigationContext'
import { useWindowDimensions } from 'react-native'
import { Icon } from '@/components/Icon'
import { Switch } from '@/components/Toggle/Switch'
import { useLearningPlaygroundScreenName } from '@/utils/platformNavigation'
import { useFeedPagination } from '@/hooks/useFeedPagination'
import { RecordingOverlay } from '@/components/RecordingOverlay'
import { AIRecordingOverlay } from '@/components/AIRecordingOverlay'
import { BlurView } from 'expo-blur'
import { extractPosesFromNativeVideo } from '@/utils/nativeVideoPoseExtraction'
import { PoseLandmarks } from '@/services/poseDetection'
import { ReportContentModal } from '@/components/ReportContentModal'
import { ContentActionsModal } from '@/components/ContentActionsModal'
import { BlockUserModal } from '@/components/BlockUserModal'
import { StepsListModal } from '@/components/StepsListModal'
import { PlaybackSpeedModal } from '@/components/PlaybackSpeedModal'
import { useGuestAuth } from '@/hooks/useGuestAuth'
import { GuestSignupModal } from '@/components/GuestSignupModal'
import { AddContentModal } from '@/components/AddContentModal'
import { PracticeControls } from '@/components/VideoReel/PracticeControls'
import { ViewerActionRail } from '@/components/VideoReel/ViewerActionRail'
import { VoiceVisualizerChip } from '@/components/VideoReel/VoiceVisualizerChip'
import { VoiceSessionOverlay } from '@/components/VideoReel/VoiceSessionOverlay'
import { usePracticeVoiceAssistant } from '@/hooks/usePracticeVoiceAssistant'
import { colors } from '@/theme/colors'
import { RhythmSensePrompt } from '@/components/RhythmSensePrompt'

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get('window')

type ReelItem = {
  id: string
  sessionId?: string  // NEW: Session ID for unified breakdown architecture
  videoUrl: string
  thumbnail?: string
  caption?: string
  user?: { id?: string; name?: string; avatar?: string }
  likes?: number
  video_type?: 'session' | 'breakdown'  // NEW: Video type to determine which API to use
  breakdown_id?: string  // NEW: Breakdown ID for video_type === "breakdown"
}

const getTintHighlight = (_tint?: string) => 'rgba(0, 0, 0, 0.25)'

export const VideoReelScreen = () => {
  const { theme } = useAppTheme()
  const navigation = useNavigation()
  const route = useRoute<any>()
  const getLearningPlaygroundScreen = useLearningPlaygroundScreenName()
  const { isGuest } = useGuestAuth()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  
  // Try to get desktop navigation, fallback to mobile navigation
  let desktopNavigation: any = null
  try {
    desktopNavigation = useDesktopNavigation()
  } catch (error) {
    // Not in desktop context, use mobile navigation
  }

  const [items, setItems] = useState<ReelItem[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isUserContentMode, setIsUserContentMode] = useState(false)
  const [pausedByUser, setPausedByUser] = useState(false)
  const [muted, setMuted] = useState(true)
  const [showMuteIcon, setShowMuteIcon] = useState(false)
  
  const handleTogglePause = useCallback(() => {
    setPausedByUser((prev) => !prev)
  }, [])

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => !prev)
  }, [])
  
  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({})
  const [likeBusy, setLikeBusy] = useState<Record<string, boolean>>({})
  const [likeCountMap, setLikeCountMap] = useState<Record<string, number>>({})
  const [screenLoading, setScreenLoading] = useState(false)
  const [analysisProgress, setAnalysisProgress] = useState(0)
  const [analysisMessageIndex, setAnalysisMessageIndex] = useState(0)
  const [firstVideoReady, setFirstVideoReady] = useState(false)
  const loadingOpacity = useRef(new Animated.Value(1)).current
  const contentOpacity = useRef(new Animated.Value(0)).current
  const analysisMessages = [
    'Analyzing dance moves...',
    'Breaking down choreography...',
    'Identifying dance steps...',
    'Processing movement patterns...',
    'Creating step-by-step guide...',
    'Finalizing breakdown...'
  ]

  const initialPostId: string | undefined = route.params?.initialPostId
  const userContent: any[] | undefined = route.params?.userContent
  const initialIndex: number | undefined = route.params?.currentIndex
  const userId: string | undefined = route.params?.userId
  const userName: string | undefined = route.params?.userName
  const fromScreen: string | undefined = route.params?.fromScreen
  const routeBreakdownData: any | undefined = route.params?.breakdownData
  const enablePracticeMode: boolean | undefined = route.params?.enablePracticeMode
  const analyzedVideoUrl: string | undefined = route.params?.analyzedVideoUrl
  const fromFeed: boolean | undefined = route.params?.fromFeed
  const routeSessionId: string | undefined = route.params?.sessionId // NEW: Session ID from navigation

  // Use pagination hook with limit based on source
  // If from feed, load more posts initially to ensure the clicked post is included
  const {
    posts: feedPosts,
    initialLoading: feedInitialLoading,
    loading: feedLoadingMore,
    hasMore: feedHasMore,
    loadInitialPosts,
    loadMorePosts,
  } = useFeedPagination({ limit: fromFeed ? 20 : 5 })

  // Handle back navigation based on originating screen
  const handleBackNavigation = useCallback(() => {
    if (fromScreen === 'PublicUserProfile') {
      // Go back to the previous screen (which should be PublicUserProfile)
      navigation.goBack()
    } else if (fromScreen === 'Activities') {
      // Navigate back to Activities screen (which is DemoDebug tab)
      (navigation as any).navigate('Demo', { screen: 'DemoDebug' })
    } else {
      // Default behavior - navigate to Home screen
      (navigation as any).navigate('Demo', { screen: 'Home' })
    }
  }, [fromScreen, navigation])

  // Handle search navigation
  const handleSearchPress = useCallback(() => {
    // Navigate to UserSearch screen
    if (isDesktop && desktopNavigation) {
      desktopNavigation.navigate('UserSearch')
    } else {
      (navigation as any).navigate('UserSearch')
    }
  }, [isDesktop, desktopNavigation, navigation])

  // Handle guest navigation restrictions
  const handleGuestRestriction = () => {
    if (isGuest) {
      setShowGuestModal(true)
      return true
    }
    return false
  }

  // Practice toggle and video controls
  const [practiceOn, setPracticeOn] = useState(enablePracticeMode || fromScreen === 'LearnDanceFromVideos')
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0)
  const [showSpeedModal, setShowSpeedModal] = useState(false)
  const [isMirrored, setIsMirrored] = useState(false)
  const [videoVolume, setVideoVolume] = useState(1.0)
  const [showFullVoiceOverlay, setShowFullVoiceOverlay] = useState(false)
  
  // Enhanced voice assistant with audio ducking
  const {
    isCallActive,
    isConnecting,
    isUserSpeaking,
    isAssistantSpeaking,
    sessionState,
    toggleVoiceAssistant,
    stopVoiceAssistant,
    shouldDuckVideoAudio,
    duckingLevel,
  } = usePracticeVoiceAssistant({
    enabled: practiceOn,
    paused: pausedByUser,
    muted,
    onTogglePause: handleTogglePause,
    onToggleMute: handleToggleMute,
    videoVolume,
    onVideoVolumeChange: setVideoVolume,
  })
  
  // Handle back navigation for learn mode - exits learn mode and resets all settings
  const handleBackNavigationForPracticeOn = useCallback(() => {
    setPracticeOn(false)
    setPlaybackSpeed(1.0)
    setIsMirrored(false)
    setShowTrimMode(false)
    setIsLooping(false)
    setLoopStartTime(0)
    setLoopEndTime(0)
    setShowSpeedModal(false)
    stopVoiceAssistant()
  }, [stopVoiceAssistant])
  
  // Video progress and seeking
  const [videoDuration, setVideoDuration] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [isSeeking, setIsSeeking] = useState(false)
  // Store durations per video ID to ensure correct duration for each video
  const videoDurationsMap = useRef<{ [videoId: string]: number }>({})
  
  // Recording overlay state
  const [showRecordingOverlay, setShowRecordingOverlay] = useState(false)
  const [showAIRecordingOverlay, setShowAIRecordingOverlay] = useState(false)
  const [showGuestModal, setShowGuestModal] = useState(false)
  const [showAddContentModal, setShowAddContentModal] = useState(false)
  
  // AI Record state - pose extraction before opening overlay
  const [aiRecordLoading, setAiRecordLoading] = useState(false)
  const [extractedPoses, setExtractedPoses] = useState<PoseLandmarks[] | null>(null)
  const [showAIReadyModal, setShowAIReadyModal] = useState(false)
  const [poseExtractionProgress, setPoseExtractionProgress] = useState(0)
  // Practice warmup state
  const warmupAbortRef = useRef<AbortController | null>(null)
  const [isWarmupActive, setIsWarmupActive] = useState(false)
  
  // Track all video refs for cleanup
  const videoRefs = useRef<{ [key: string]: any }>({})
  const seekTimeout = useRef<NodeJS.Timeout | null>(null)

  // Trim/Range functionality (from AppLearningPlayground core)
  const [showTrimMode, setShowTrimMode] = useState(false)
  const [isLooping, setIsLooping] = useState(false)
  const [loopStartTime, setLoopStartTime] = useState(0)
  const [loopEndTime, setLoopEndTime] = useState(0)

  // Steps/Breakdown data state
  const [breakdownData, setBreakdownData] = useState<any>(routeBreakdownData || null)
  const [showStepsList, setShowStepsList] = useState(false)
  const [loadingBreakdown, setLoadingBreakdown] = useState(false)
  const [selectedSteps, setSelectedSteps] = useState<number[]>([])

  // Initialize practice mode and speed when breakdown data is provided or when enablePracticeMode is true
  useEffect(() => {
    if (enablePracticeMode || fromScreen === 'LearnDanceFromVideos') {
      setPracticeOn(true)
      setPlaybackSpeed(1.0) // Default to 1x speed instead of 0.75x
      // Enable trim mode when practice mode is enabled for LearnDanceFromVideos
      if (routeBreakdownData || fromScreen === 'LearnDanceFromVideos') {
        setShowTrimMode(true)
      }
    }
  }, [routeBreakdownData, enablePracticeMode, fromScreen])

  // Report functionality state
  const [showReportModal, setShowReportModal] = useState(false)

  // Get current item
  const currentItem = items[currentIndex]

  // Restore video duration when current video changes and we have stored duration
  useEffect(() => {
    if (currentItem && videoDurationsMap.current[currentItem.id]) {
      const storedDuration = videoDurationsMap.current[currentItem.id]
      setVideoDuration(storedDuration)
      setLoopStartTime(0)
      setLoopEndTime(storedDuration)
    }
  }, [currentItem?.id])

  useEffect(() => {
    let isMounted = true
    
    const loadReels = async () => {
      try {
        // If analyzed video URL is provided (from LearnDanceFromVideos with YouTube/Instagram),
        // create a single video item using the playable_video_url for learning mode
        if (analyzedVideoUrl) {
          setIsUserContentMode(true)
          
          const analyzedVideoItem: ReelItem = {
            id: `analyzed-${Date.now()}`,
            sessionId: routeSessionId, // Session ID from API response for breakdown fetching
            videoUrl: analyzedVideoUrl, // playable_video_url from API response
            thumbnail: undefined,
            caption: "Your Dance Breakdown",
            user: { name: "You", avatar: undefined },
            likes: 0,
          }
          
          if (isMounted) {
            setItems([analyzedVideoItem])
            setLikeCountMap({ [analyzedVideoItem.id]: 0 })
            setCurrentIndex(0) // Always show the analyzed video first
          }
        }
        // If userContent is provided, use it instead of fetching feed
        else if (userContent && userContent.length > 0) {
          setIsUserContentMode(true)
          
          const mapped: ReelItem[] = userContent
            .map((p: any) => ({
              id: p.id,
              sessionId: p.sessionId || p.id, // NEW: Extract sessionId from user content
              videoUrl: p.videoUrl || p.processedVideoUrl || p.processedVideoURL,
              thumbnail: p.previewImage,
              caption: p.title,
              user: { id: userId, name: userName, avatar: undefined },
              likes: typeof p.likesCount === 'number' ? p.likesCount : 0,
            }))
            .filter((i: ReelItem) => !!i.videoUrl)
          
          if (isMounted) {
            setItems(mapped)
            const counts: Record<string, number> = {}
            const liked: Record<string, boolean> = {}
            mapped.forEach((m, idx) => {
              counts[m.id] = typeof m.likes === 'number' ? m.likes : 0
              liked[m.id] = userContent[idx]?.isLiked === true
            })
            setLikeCountMap(counts)
            setLikedMap(prev => ({ ...prev, ...liked }))
            
            if (initialIndex !== undefined && initialIndex >= 0) {
              setCurrentIndex(initialIndex)
            } else if (initialPostId) {
              const idx = mapped.findIndex(i => i.id === initialPostId)
              if (idx >= 0) setCurrentIndex(idx)
            }
          }
        } else {
          // Use pagination hook for feed content
          setIsUserContentMode(false)
          loadInitialPosts()
        }
      } catch (e) {
        console.error('VideoReelScreen: Error loading reels:', e)
        if (isMounted) {
          setItems([])
        }
      }
    }
    
    loadReels()
    
    return () => {
      isMounted = false
    }
  }, [initialPostId, userContent, initialIndex, userId, userName, loadInitialPosts, analyzedVideoUrl])

  // Map feed posts to reel items when not in user content mode
  useEffect(() => {
    if (!isUserContentMode && feedPosts.length > 0) {
      
      const mapped: ReelItem[] = feedPosts
        .map((p: any) => ({
          id: p._id,
          sessionId: p.sessionId || p._id, // NEW: Extract sessionId from feed post
          videoUrl: p.processedVideoURL || p.videoURL,
          thumbnail: p.videoThumbnailUrl || p.thumbnailURL || p.thumbnail_url || p.previewImage,
          caption: p.highlightText,
          user: { id: p.userId || p.userProfile?.id, name: p.userProfile?.displayName, avatar: p.userProfile?.avatarUrl },
          likes: p.likesCount,
          video_type: p.video_type || p.videoType, // NEW: Extract video_type from feed post
          breakdown_id: p.breakdown_id || p.breakdownId, // NEW: Extract breakdown_id from feed post
        }))
        .filter((i: ReelItem) => !!i.videoUrl)
      
      setItems(mapped)
      const counts: Record<string, number> = {}
      const liked: Record<string, boolean> = {}
      mapped.forEach(m => { 
        counts[m.id] = typeof m.likes === 'number' ? m.likes! : 0
        // NEW: Initialize liked state from API response
        const post = feedPosts.find((p: any) => p._id === m.id)
        liked[m.id] = post?.isLiked === true
      })
      setLikeCountMap(counts)
      // Merge with existing likedMap to preserve states from previously loaded posts
      setLikedMap(prev => ({ ...prev, ...liked }))
      
      // Set initial index if provided
      if (initialPostId) {
        const idx = mapped.findIndex(i => i.id === initialPostId)
        if (idx >= 0) {
          setCurrentIndex(idx)
        } else {
          console.warn('⚠️ VideoReelScreen: initialPostId not found in feed', initialPostId)
        }
      }
    }
  }, [feedPosts, isUserContentMode, initialPostId])

  // Load more posts when user reaches video N-2 (for smooth preloading)
  useEffect(() => {
    if (!isUserContentMode && !feedLoadingMore && feedHasMore) {
      // Trigger load when user is 2 videos away from the end
      if (currentIndex >= items.length - 2) {
        loadMorePosts()
      }
    }
  }, [currentIndex, items.length, isUserContentMode, feedLoadingMore, feedHasMore, loadMorePosts])

  // Reset firstVideoReady when items change
  useEffect(() => {
    if (items.length === 0) {
      setFirstVideoReady(false)
      loadingOpacity.setValue(1)
      contentOpacity.setValue(0)
    }
  }, [items])
  
  // Add timeout fallback: if first video doesn't load within 10 seconds, mark as ready
  useEffect(() => {
    if (isUserContentMode && items.length > 0 && !firstVideoReady && currentIndex === 0) {
      const timeoutId = setTimeout(() => {
        setFirstVideoReady(true)
      }, 10000) // 10 second timeout
      
      return () => clearTimeout(timeoutId)
    }
    return undefined
  }, [isUserContentMode, items.length, firstVideoReady, currentIndex])

  // Animate transition when first video is ready
  useEffect(() => {
    if (firstVideoReady) {
      // Fade out loading overlay
      Animated.timing(loadingOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true
      }).start()

      // Fade in content
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true
      }).start()
    }
  }, [firstVideoReady])

  // Preload initial videos in the background for smoother playback
  useEffect(() => {
    if (items.length === 0) {
      return
    }

    const preloadInitialVideos = async () => {

      // Preload first 3 videos (or less if fewer items available)
      const videosToPreload = Math.min(3, items.length)

      for (let i = 0; i < videosToPreload; i++) {
        const video = items[i]
        if (video?.videoUrl) {
          // Preload each video in sequence with timeout
          try {
            const controller = new AbortController()
            const timeoutId = setTimeout(() => controller.abort(), 5000) // 5 second timeout per video

            const response = await fetch(video.videoUrl, {
              method: 'GET',
              headers: {
                'Range': 'bytes=0-1048575', // Preload first 1MB for better initial buffering
              },
              signal: controller.signal
            })

            clearTimeout(timeoutId)

            // Actually consume the response body to trigger download and caching
            if (response.ok) {
              await response.blob()
            }
          } catch (error: any) {
            // Continue to next video even if one fails
          }
        }
      }

    }

    // Start preloading in background without blocking UI
    preloadInitialVideos()
  }, [items])

  const viewConfig = useMemo(() => ({ itemVisiblePercentThreshold: 80 }), [])

  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    if (viewableItems && viewableItems.length > 0) {
      const top = viewableItems[0]
      if (typeof top.index === 'number') {
        const newIndex = top.index
        const newItem = items[newIndex]
        setCurrentIndex(newIndex)
        // Turn off practice mode when scrolling to new video
        if (practiceOn) {
          setPracticeOn(false)
        }
        // Reset video progress for new video
        setCurrentTime(0)
        
        // Restore duration from stored map if available, otherwise reset to 0
        if (newItem && videoDurationsMap.current[newItem.id]) {
          const storedDuration = videoDurationsMap.current[newItem.id]
          setVideoDuration(storedDuration)
          setLoopStartTime(0)
          setLoopEndTime(storedDuration)
        } else {
          // Reset duration - will be set when video loads
          setVideoDuration(0)
          setLoopStartTime(0)
          setLoopEndTime(0)
        }
        
        // Reset all practice mode settings to default when switching videos
        setPlaybackSpeed(1.0)
        setShowTrimMode(false)
        setIsLooping(false)
        setIsMirrored(false)
        setShowSpeedModal(false)
        // Ensure voice assistant is stopped when switching videos
        stopVoiceAssistant()
        // Reset breakdown data when switching videos
        setBreakdownData(null)
        setShowStepsList(false)
        setLoadingBreakdown(false)
        setSelectedSteps([])
        // Reset AI Record state when switching videos
        setExtractedPoses(null)
        setAiRecordLoading(false)
        setShowAIReadyModal(false)
        setPoseExtractionProgress(0)
      }
    }
  })

  // Utility function for time formatting (from AppLearningPlayground)
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    const milliseconds = Math.floor((seconds % 1) * 1000)
    
    if (mins === 0) {
      return `${secs}.${milliseconds.toString().padStart(3, '0')}s`
    }
    
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // Format current time with 2 decimal places
  const formatCurrentTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    const milliseconds = Math.floor((seconds % 1) * 100) // Get 2 decimal places (hundredths)
    
    if (mins === 0) {
      return `${secs}.${milliseconds.toString().padStart(2, '0')}s`
    }
    
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // Format total duration with 1 decimal place (rounded up)
  const formatTotalDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    
    if (mins === 0) {
      // Round up to 1 decimal place: multiply by 10, round up using Math.ceil, then format
      const roundedUp = Math.ceil(seconds * 10) / 10
      const roundedSecs = Math.floor(roundedUp)
      const roundedTenths = Math.floor((roundedUp % 1) * 10)
      
      return `${roundedSecs}.${roundedTenths}s`
    }
    
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // High-precision seeking (from AppLearningPlayground)
  const seekToTimestamp = (timestamp: number, tolerance: number = 0, videoRef?: any) => {
    if (seekTimeout.current) {
      clearTimeout(seekTimeout.current)
    }

    seekTimeout.current = setTimeout(() => {
      try {
        // Actually seek the video if videoRef is provided
        if (videoRef && videoRef.current) {
          if (Platform.OS === 'ios') {
            videoRef.current.seek(timestamp, tolerance)
          } else {
            videoRef.current.seek(timestamp)
          }
        }
        
        setCurrentTime(timestamp)
      } catch (error) {
        console.error('❌ Seek failed:', error)
      }
    }, 10)
  }

  // Enhanced seek handlers for slider (from AppLearningPlayground)
  const onSeek = (value: number) => {
    if (!isSeeking) {
      setIsSeeking(true)
    }
    setCurrentTime(value)
  }

  const onSeekStart = () => {
    setIsSeeking(true)
  }

  const onSeekComplete = (value: number, videoRef?: any) => {
    setIsSeeking(false)
    seekToTimestamp(value, 0, videoRef)
  }

  // Trim/Loop functionality (from AppLearningPlayground core)
  const toggleTrimMode = () => {
    const newTrimMode = !showTrimMode
    setShowTrimMode(newTrimMode)

    if (newTrimMode) {
      // Initialize trim range and enable looping automatically when entering trim mode
      setLoopStartTime(0)
      setLoopEndTime(videoDuration)
      setIsLooping(true)
    } else {
      // Clear trim settings when exiting
      setIsLooping(false)
      setLoopStartTime(0)
      setLoopEndTime(0)
    }
  }

  const toggleLoop = () => {
    if (isLooping) {
      setIsLooping(false)
    } else {
      setIsLooping(true)
      // Initialize loop range if not set
      if (loopEndTime === 0 && videoDuration > 0) {
        setLoopStartTime(0)
        setLoopEndTime(videoDuration)
      }
      // Seek to loop start position when enabling loop (if trim mode is active)
      const currentVideoRef = videoRefs.current[items[currentIndex]?.id]
      if (currentVideoRef && showTrimMode && loopStartTime >= 0) {
        seekToTimestamp(loopStartTime, 0, { current: currentVideoRef })
      }
    }
  }

  const updateTrimRange = (startTime: number, endTime: number) => {
    setLoopStartTime(startTime)
    setLoopEndTime(endTime)
  }

  const toggleMirror = () => {
    setIsMirrored(prev => !prev)
  }

  // AI Record handler - Extract poses before opening overlay
  const handleAIRecordPress = useCallback(async () => {
    if (aiRecordLoading) return // Prevent multiple calls
    
    const currentVideo = items[currentIndex]
    if (!currentVideo?.videoUrl) {
      console.error('❌ No video URL available for AI Record')
      return
    }

    // Check if we already have extracted poses for this video
    if (extractedPoses && extractedPoses.length > 0) {
      // Poses already extracted - show ready modal
      setShowAIReadyModal(true)
      return
    }

    try {
      setAiRecordLoading(true)
      setPoseExtractionProgress(0)
      
      console.log('🎯 Starting pose extraction for AI Record...')
      console.log(`   Video URL: ${currentVideo.videoUrl}`)
      console.log(`   Segment: ${practiceOn && showTrimMode ? loopStartTime : 0}s - ${practiceOn && showTrimMode ? loopEndTime : videoDuration}`)
      
      // Extract poses from reference video
      const poses = await extractPosesFromNativeVideo(currentVideo.videoUrl, {
        segmentStart: practiceOn && showTrimMode ? loopStartTime : 0,
        segmentEnd: practiceOn && showTrimMode ? loopEndTime : (videoDuration > 0 ? videoDuration : undefined),
        frameRate: 30,
        onProgress: (progress) => {
          setPoseExtractionProgress(progress)
          console.log(`📊 Pose extraction progress: ${Math.round(progress)}%`)
        }
      })

      if (poses.length === 0) {
        console.warn('⚠️ No poses extracted - AI features will be disabled')
        Alert.alert(
          'Pose Extraction Failed',
          'Could not extract poses from the video. AI features will not be available.',
          [{ text: 'OK' }]
        )
        setAiRecordLoading(false)
        return
      }

      console.log(`✅ Successfully extracted ${poses.length} poses`)
      
      // Store extracted poses
      setExtractedPoses(poses)
      setAiRecordLoading(false)
      
      // Show ready modal
      setShowAIReadyModal(true)
      
    } catch (error: any) {
      console.error('❌ Error extracting poses:', error)
      setAiRecordLoading(false)
      Alert.alert(
        'Pose Extraction Error',
        error.message || 'Failed to extract poses. Please try again.',
        [{ text: 'OK' }]
      )
    }
  }, [aiRecordLoading, items, currentIndex, extractedPoses, practiceOn, showTrimMode, loopStartTime, loopEndTime, videoDuration])

  // AI Record button handler - Enables trim/practice mode first if needed
  const handleAIRecordButtonPress = useCallback(async () => {
    // Check guest restrictions first
    if (handleGuestRestriction()) return
    if (aiRecordLoading) return // Prevent multiple clicks during loading
    
    // If trim mode or practice mode is not enabled, enable both and return
    // This allows user to select which part they want to practice first
    if (!showTrimMode || !practiceOn) {
      setShowTrimMode(true)
      setPracticeOn(true)
      // Initialize trim range and enable looping automatically (matching toggleTrimMode behavior)
      if (videoDuration > 0) {
        setLoopStartTime(0)
        setLoopEndTime(videoDuration)
        setIsLooping(true)
      }
      return
    }
    
    // Both trim mode and practice mode are enabled - proceed with AI Record flow
    // If we already have poses, show ready modal
    if (extractedPoses && extractedPoses.length > 0) {
      setShowAIReadyModal(true)
      return
    }
    
    // Start pose extraction
    await handleAIRecordPress()
  }, [handleGuestRestriction, aiRecordLoading, showTrimMode, practiceOn, videoDuration, extractedPoses, setShowTrimMode, setPracticeOn, setLoopStartTime, setLoopEndTime, setIsLooping, setShowAIReadyModal, handleAIRecordPress])

  const handleRecordButtonPress = useCallback(() => {
    if (handleGuestRestriction()) return
    setShowRecordingOverlay(true)
  }, [handleGuestRestriction])

  // Cleanup effect to pause all videos when screen loses focus or unmounts
  useFocusEffect(
    useCallback(() => {
      // Screen is focused - resume videos
      setPausedByUser(false)

      return () => {
        // Screen is losing focus - pause all videos
        setPausedByUser(true)
        
        // Also directly pause all video refs
        Object.values(videoRefs.current).forEach((videoRef) => {
          if (videoRef && videoRef.seek) {
            try {
              videoRef.seek(0) // Reset to beginning
            } catch (error) {
            }
          }
        })
        
      }
    }, [])
  )

  // Additional cleanup on unmount
  useEffect(() => {
    return () => {
      // Component is unmounting - ensure all videos are paused
      setPausedByUser(true)
      
      // Clear any pending seeks
      if (seekTimeout.current) {
        clearTimeout(seekTimeout.current)
      }
      
      // Directly pause all video refs
      Object.values(videoRefs.current).forEach((videoRef) => {
        if (videoRef && videoRef.seek) {
          try {
            videoRef.seek(0) // Reset to beginning
          } catch (error) {
          }
        }
      })
      
    }
  }, [])

  // Handle navigation events to pause videos when leaving screen
  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e: any) => {
      // Pause all videos before navigation
      setPausedByUser(true)
      
      // Directly pause all video refs
      Object.values(videoRefs.current).forEach((videoRef) => {
        if (videoRef && videoRef.seek) {
          try {
            videoRef.seek(0) // Reset to beginning
          } catch (error) {
          }
        }
      })
      
    })

    return unsubscribe
  }, [navigation])

  const getItemLayout = useCallback((_: any, index: number) => ({
    length: SCREEN_HEIGHT,
    offset: SCREEN_HEIGHT * index,
    index,
  }), [])

  const renderItem = useCallback(({ item, index }: { item: ReelItem; index: number }) => {
    return (
      <ReelCard
      key={item.id}
      item={item}
      isActive={index === currentIndex && !pausedByUser && !showRecordingOverlay && !showAIRecordingOverlay}
      showRecordingOverlay={showRecordingOverlay || showAIRecordingOverlay}
      setShowRecordingOverlay={setShowRecordingOverlay}
      setShowAIRecordingOverlay={setShowAIRecordingOverlay}
      onTogglePause={handleTogglePause}
      onToggleMute={handleToggleMute}
      muted={muted}
      showMuteIcon={showMuteIcon}
      onShowMuteIcon={setShowMuteIcon}
      handleGuestRestriction={handleGuestRestriction}
      onRecordPress={handleRecordButtonPress}
      showGuestModal={showGuestModal}
      setShowGuestModal={setShowGuestModal}
      practiceOn={practiceOn}
      onPracticeToggle={() => {
        const newPracticeMode = !practiceOn
        setPracticeOn(newPracticeMode)
        // Warmup overlay resources when practice mode is enabled
        try {
          if (newPracticeMode) {
            // Abort any previous warmup
            if (warmupAbortRef.current) {
              warmupAbortRef.current.abort()
            }
            const controller = new AbortController()
            warmupAbortRef.current = controller
            setIsWarmupActive(true)

            // 1) Prime camera permission/device (no UI). RecordingOverlay handles this deeply,
            // but a permission request here reduces overlay latency if permission wasn't granted.
            // We avoid importing camera APIs here to keep deps light; this is an intentional no-op placeholder
            // since permission is already managed app-wide.

            // 2) Light network warmup: small range request to warm DNS/TLS and cache first chunk.
            // Only on native + http/https URL.
            const url = item.videoUrl
            if (typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'))) {
              fetch(url, {
                method: 'GET',
                headers: { Range: 'bytes=0-262143' }, // 256KB
                signal: controller.signal,
              }).catch(() => {}) // best-effort warmup
            }

            // Auto-cancel warmup after 5s to prevent leaks
            setTimeout(() => {
              if (warmupAbortRef.current === controller) {
                controller.abort()
                setIsWarmupActive(false)
              }
            }, 5000)
            
            // Set default practice mode settings when enabling
            setPlaybackSpeed(1)
            // Initialize trim range if not already set
            if (loopEndTime === 0 && videoDuration > 0) {
              setLoopStartTime(0)
              setLoopEndTime(videoDuration)
            }
          } else {
            // Turning practice off: cancel any warmup
            if (warmupAbortRef.current) {
              warmupAbortRef.current.abort()
              warmupAbortRef.current = null
            }
            setIsWarmupActive(false)
          }
        } catch {}
        
        // Reset all practice mode settings to default when turning off practice mode
        if (!newPracticeMode) {
          setPlaybackSpeed(1.0)
          setIsMirrored(false)
          setShowTrimMode(false)
          setIsLooping(false)
          setLoopStartTime(0)
          setLoopEndTime(0)
          setShowSpeedModal(false)
          // Stop voice assistant when leaving practice mode
          stopVoiceAssistant()
        }
      }}
      playbackSpeed={playbackSpeed}
      showSpeedModal={showSpeedModal}
      videoDuration={videoDuration}
      currentTime={currentTime}
      isSeeking={isSeeking}
      onSpeedChange={(speed) => setPlaybackSpeed(speed)}
      onToggleSpeedModal={() => setShowSpeedModal(v => !v)}
      onVideoProgress={(data) => {
        if (!isSeeking) {
          setCurrentTime(data.currentTime)
        }
      }}
      onVideoLoad={(data) => {
        // Validate duration comes from video (must be a positive number)
        const duration = data?.duration
        if (!duration || duration <= 0 || !isFinite(duration)) {
          console.warn('⚠️ Invalid video duration from onLoad:', duration, 'Video ID:', item.id)
          return
        }
        
        // Always store duration for this video ID (from actual video, not data)
        videoDurationsMap.current[item.id] = duration
        // Only update current videoDuration if this video is currently active
        // This prevents stale duration from inactive videos overwriting the current video's duration
        if (index === currentIndex) {
          setVideoDuration(duration)
          // Initialize trim range when video loads
          setLoopStartTime(0)
          setLoopEndTime(duration)
        } else {
        }
        
        // Mark the initially requested video as ready when it loads (for loading overlay)
        if (!firstVideoReady && index === currentIndex) {
          setFirstVideoReady(true)
        }
      }}
      onSeek={onSeek}
      onSeekStart={onSeekStart}
      onSeekComplete={onSeekComplete}
      formatTime={formatTime}
      formatCurrentTime={formatCurrentTime}
      formatTotalDuration={formatTotalDuration}
      seekToTimestamp={seekToTimestamp}
      // Trim functionality
      showTrimMode={showTrimMode}
      isLooping={isLooping}
      loopStartTime={loopStartTime}
      loopEndTime={loopEndTime}
      toggleTrimMode={toggleTrimMode}
      toggleLoop={toggleLoop}
      updateTrimRange={updateTrimRange}
      isMirrored={isMirrored}
      toggleMirror={toggleMirror}
      isCallActive={isCallActive}
      isUserSpeaking={isUserSpeaking}
      isAssistantSpeaking={isAssistantSpeaking}
      isConnecting={isConnecting}
      sessionState={sessionState}
      toggleVoiceAssistant={toggleVoiceAssistant}
      shouldDuckVideoAudio={shouldDuckVideoAudio}
      duckingLevel={duckingLevel}
      videoRefs={videoRefs}
      navigation={navigation}
      profileUserIdFromRoute={userId}
      triedThisCount={getTriedThisCount(item.id)}
      likeCount={likeCountMap[item.id] ?? 0}
      liked={likedMap[item.id] ?? false}
      breakdownData={breakdownData}
      loadingBreakdown={loadingBreakdown}
      onLike={async () => {
        if (likeBusy[item.id]) return
        setLikeBusy(prev => ({ ...prev, [item.id]: true }))
        const token = await getToken()
        if (!token) {
          setLikeBusy(prev => ({ ...prev, [item.id]: false }))
          return
        }
        try {
          if (!likedMap[item.id]) {
            await likeSession(item.id, token)
            setLikedMap(prev => ({ ...prev, [item.id]: true }))
            setLikeCountMap(prev => ({ ...prev, [item.id]: (prev[item.id] ?? 0) + 1 }))
          } else {
            await unlikeSession(item.id, token)
            setLikedMap(prev => ({ ...prev, [item.id]: false }))
            setLikeCountMap(prev => ({ ...prev, [item.id]: Math.max(0, (prev[item.id] ?? 1) - 1) }))
          }
        } catch {}
        setLikeBusy(prev => ({ ...prev, [item.id]: false }))
      }}
      onBreakdown={() => {
        // If breakdown already loaded, show steps list
        if (breakdownData) {
          setShowStepsList(true)
          return
        }

        // Otherwise, fetch breakdown data using video_type to route to correct API
        ;(async () => {
          setLoadingBreakdown(true)

          try {
            const token = await getToken()
            if (!token) throw new Error('Please login to use this feature')
            
            // Route based on video_type
            // When video_type === "breakdown", the video_id IS the breakdown_id
            // When video_type === "session", use sessionId (or id as fallback)
            if (item.video_type === 'breakdown') {
              // NEW: Use breakdown ID API for video_type === "breakdown"
              // The item.id (video_id) IS the breakdown_id when video_type === "breakdown"
              const breakdownId = item.breakdown_id || item.id
              console.log('🔍 Fetching breakdown by ID (video_type=breakdown):', breakdownId)
              const response = await getBreakdownById(token, breakdownId)
              
              if (response.data?.success) {
                setLoadingBreakdown(false)
                setBreakdownData(response.data)
                // Auto-open steps list after loading
                setShowStepsList(true)
              } else {
                setLoadingBreakdown(false)
                console.error('❌ Breakdown by ID failed:', response.data?.error_message)
              }
            } else if (item.video_type === 'session') {
              // NEW: Use session-based breakdown API for video_type === "session"
              // Use sessionId if available, otherwise fallback to id
              const sessionId = item.sessionId || item.id
              console.log('🔍 Fetching session breakdown (video_type=session):', sessionId)
              const response = await getSessionBreakdown(token, sessionId)
              
              if (response.data?.success) {
                setLoadingBreakdown(false)
                setBreakdownData(response.data)
                // Auto-open steps list after loading
                setShowStepsList(true)
              } else {
                setLoadingBreakdown(false)
                console.error('❌ Session breakdown failed:', response.data?.error_message)
                // Check if backend returned helpful error about wrong endpoint
                if (response.data?.message?.includes('breakdown ID')) {
                  console.warn('⚠️ Backend suggests this might be a breakdown ID. Trying breakdown endpoint...')
                  // Try breakdown endpoint as fallback
                  try {
                    const breakdownResponse = await getBreakdownById(token, item.id)
                    if (breakdownResponse.data?.success) {
                      setLoadingBreakdown(false)
                      setBreakdownData(breakdownResponse.data)
                      setShowStepsList(true)
                      return
                    }
                  } catch (e) {
                    console.error('❌ Breakdown endpoint also failed:', e)
                  }
                }
              }
            } else if (item.sessionId) {
              // FALLBACK: If no video_type but has sessionId, use session API
              console.log('🔍 Fallback: Fetching session breakdown (no video_type, has sessionId):', item.sessionId)
              const response = await getSessionBreakdown(token, item.sessionId)
              
              if (response.data?.success) {
                setLoadingBreakdown(false)
                setBreakdownData(response.data)
                // Auto-open steps list after loading
                setShowStepsList(true)
              } else {
                setLoadingBreakdown(false)
                console.error('❌ Session breakdown failed:', response.data?.error_message)
                // Check if backend returned helpful error about wrong endpoint
                if (response.data?.message?.includes('breakdown ID')) {
                  console.warn('⚠️ Backend suggests this might be a breakdown ID. Trying breakdown endpoint...')
                  // Try breakdown endpoint as fallback
                  try {
                    const breakdownResponse = await getBreakdownById(token, item.id)
                    if (breakdownResponse.data?.success) {
                      setLoadingBreakdown(false)
                      setBreakdownData(breakdownResponse.data)
                      setShowStepsList(true)
                      return
                    }
                  } catch (e) {
                    console.error('❌ Breakdown endpoint also failed:', e)
                  }
                }
              }
            } else {
              // FALLBACK: Use old video URL-based API for backward compatibility
              console.log('🔍 Fallback: Using video URL-based breakdown API')
              const response = await getDanceBreakdown(token, {
                video_url: item.videoUrl,
                target_difficulty: 'beginner',
                mode: 'manual'
              })
              
              if (response.data?.success) {
                setLoadingBreakdown(false)
                setBreakdownData(response.data)
                // Auto-open steps list after loading
                setShowStepsList(true)
              } else {
                setLoadingBreakdown(false)
                console.error('❌ Video breakdown failed:', response.data?.error_message)
              }
            }
          } catch (e) {
            setLoadingBreakdown(false)
            console.error('❌ Breakdown API error:', e)
          }
        })()
      }}
      theme={theme}
      fromScreen={fromScreen}
      aiRecordLoading={aiRecordLoading}
      extractedPoses={extractedPoses}
      setShowAIReadyModal={setShowAIReadyModal}
      handleAIRecordPress={handleAIRecordPress}
      handleAIRecordButtonPress={handleAIRecordButtonPress}
      />
    )
  }, [currentIndex, pausedByUser, showRecordingOverlay, showAIRecordingOverlay, setShowAIRecordingOverlay, muted, showMuteIcon, practiceOn, playbackSpeed, showSpeedModal, videoDuration, currentTime, isSeeking, showTrimMode, isLooping, loopStartTime, loopEndTime, isMirrored, navigation, theme, getLearningPlaygroundScreen, likeBusy, likedMap, likeCountMap, breakdownData, loadingBreakdown, fromScreen, firstVideoReady, isCallActive, isUserSpeaking, isAssistantSpeaking, isConnecting, handleToggleMute, handleTogglePause, stopVoiceAssistant, toggleVoiceAssistant, aiRecordLoading, extractedPoses, setShowAIReadyModal, handleAIRecordPress, handleAIRecordButtonPress])

  // Generate random "tried this" count for each video (based on item ID for consistency)
  const getTriedThisCount = useCallback((itemId: string) => {
    // Use item ID as seed for consistent count per video
    const hash = itemId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
    return Math.floor((hash % 40) + 1) // Return 1-100
  }, [])

  // Show loading screen while fetching feed OR waiting for first video
  // For user content mode, also check if we have items - if no items, don't show loading
  const isLoading = (!isUserContentMode && feedInitialLoading) || (isUserContentMode && items.length > 0 && !firstVideoReady)

  return (
    <View style={{ flex: 1, backgroundColor: 'black' }}>
      <StatusBar barStyle="light-content" hidden />
      <RhythmSensePrompt onLaunch={() => (navigation as any).navigate('RhythmSense')} />

      {/* Full Voice Session Overlay - Shows when user taps voice chip for full experience */}
      {showFullVoiceOverlay && isCallActive && practiceOn && (
        <VoiceSessionOverlay
          sessionState={sessionState}
          isUserSpeaking={isUserSpeaking}
          isAssistantSpeaking={isAssistantSpeaking}
          onClose={() => setShowFullVoiceOverlay(false)}
          theme={theme}
        />
      )}

      {/* Voice Visualizer Chip - Compact top indicator when not in full overlay */}
      {!showFullVoiceOverlay && isCallActive && practiceOn && (
        <TouchableOpacity
          onPress={() => setShowFullVoiceOverlay(true)}
          activeOpacity={0.8}
        >
          <VoiceVisualizerChip
            isUserSpeaking={isUserSpeaking}
            isAssistantSpeaking={isAssistantSpeaking}
            theme={theme}
          />
        </TouchableOpacity>
      )}

      {/* Floating Back Button - only show when not loading */}
      {(fromScreen || practiceOn) && !isLoading && (
        <View style={{ position: 'absolute', top: 96, left: 22, zIndex: 10 }}>
          <TouchableOpacity
            onPress={() => {
              if (practiceOn) {
                handleBackNavigationForPracticeOn()
              } else {
                handleBackNavigation()
              }
            }}
            activeOpacity={0.8}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MaterialIcons
              name="arrow-back"
              size={24}
              color="#fff"
            />
          </TouchableOpacity>
        </View>
      )}

      {/* Floating Search and Add Buttons - top right with blur effect */}
      {!isLoading && !practiceOn && (
        <View style={{ position: 'absolute', top: 96, right: 22, zIndex: 10, alignItems: 'flex-end' }}>
          {/* Search Button */}
          <TouchableOpacity
            onPress={handleSearchPress}
            activeOpacity={0.8}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              overflow: 'hidden',
              marginBottom: 12,
            }}
          >
            <BlurView
              intensity={80}
              tint="dark"
              style={{
                width: '100%',
                height: '100%',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
              }}
            >
              <MaterialIcons
                name="search"
                size={24}
                color="#fff"
              />
            </BlurView>
          </TouchableOpacity>

          {/* Add Button */}
          <TouchableOpacity
            onPress={() => {
              if (isGuest) {
                setShowGuestModal(true)
              } else {
                setShowAddContentModal(true)
              }
            }}
            activeOpacity={0.8}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              overflow: 'hidden',
            }}
          >
            <BlurView
              intensity={80}
              tint="dark"
              style={{
                width: '100%',
                height: '100%',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
              }}
            >
              <MaterialIcons
                name="add"
                size={24}
                color="#fff"
              />
            </BlurView>
          </TouchableOpacity>
        </View>
      )}
      <FlatList
        data={items}
        renderItem={renderItem}
        keyExtractor={(it) => it.id}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        decelerationRate="fast"
        snapToAlignment="start"
        onViewableItemsChanged={onViewableItemsChanged.current}
        viewabilityConfig={viewConfig}
        getItemLayout={getItemLayout}
        removeClippedSubviews={false}
        windowSize={5}
        maxToRenderPerBatch={2}
        initialNumToRender={3}
        initialScrollIndex={currentIndex > 0 ? currentIndex : undefined}
      />
      
      {/* Steps List Modal */}
      <StepsListModal
        visible={showStepsList}
        onClose={() => setShowStepsList(false)}
        steps={breakdownData?.steps || []}
        selectedSteps={selectedSteps}
        onStepsSelect={(stepNumbers) => {
          setSelectedSteps(stepNumbers)
          
          // If steps are selected, auto-configure loop for the selected range
          if (stepNumbers.length > 0 && breakdownData?.steps) {
            const sortedSteps = [...stepNumbers].sort((a, b) => a - b)
            const firstStepNumber = sortedSteps[0]
            const lastStepNumber = sortedSteps[sortedSteps.length - 1]
            
            // Find the actual step objects
            const firstStep = breakdownData.steps.find((s: any) => s.step_number === firstStepNumber)
            const lastStep = breakdownData.steps.find((s: any) => s.step_number === lastStepNumber)
            
            if (firstStep && lastStep) {
              const parseTimestamp = (timestamp: string): number => {
                const parts = timestamp.split(':')
                if (parts.length === 2) {
                  const mins = parseInt(parts[0])
                  const secs = parseFloat(parts[1])
                  return mins * 60 + secs
                }
                return parseFloat(timestamp)
              }
              
              const startTime = firstStep.start_time ?? parseTimestamp(firstStep.start_timestamp)
              const endTime = lastStep.end_time ?? parseTimestamp(lastStep.end_timestamp)
              
              
              setLoopStartTime(startTime)
              setLoopEndTime(endTime)
              setShowTrimMode(true)
              setIsLooping(true)
              
              // Seek to the start of the selected range
              const currentVideoRef = videoRefs.current[items[currentIndex]?.id]
              if (currentVideoRef && startTime >= 0) {
                seekToTimestamp(startTime, 0, { current: currentVideoRef })
              }
            }
          }
        }}
        onSelectStep={(step) => {
          // Single step tap - play that step and select it
          const startTime = step.start_time ?? 0
          const endTime = step.end_time ?? 0
          
          
          // Select only this step
          setSelectedSteps([step.step_number])
          
          setLoopStartTime(startTime)
          setLoopEndTime(endTime)
          setShowTrimMode(true)
          setIsLooping(true)
          
          // Always seek to step start, regardless of current position
          const currentVideoRef = videoRefs.current[items[currentIndex]?.id]
          if (currentVideoRef && startTime >= 0) {
            seekToTimestamp(startTime, 0, { current: currentVideoRef })
          }
        }}
      />

      {/* Recording Overlay - shown instead of navigating to DanceRecord screen */}
      <RecordingOverlay
        visible={showRecordingOverlay}
        videoUrl={items[currentIndex]?.videoUrl || ''}
        initialTimestamp={currentTime}
        practiceMode={
          practiceOn
            ? {
                isActive: true,
                segmentStart: showTrimMode ? loopStartTime : 0,
                segmentEnd: showTrimMode ? loopEndTime : videoDuration,
                playbackSpeed: playbackSpeed,
                isLooping: isLooping,
              }
            : undefined
        }
        onClose={() => setShowRecordingOverlay(false)}
        onSave={(videoUri, duration) => {
          // TODO: Handle save - upload to server, navigate to review, etc.
          setShowRecordingOverlay(false)
        }}
      />

      {/* AI Recording Overlay - Enhanced recording with real-time AI feedback */}
      <AIRecordingOverlay
        visible={showAIRecordingOverlay}
        videoUrl={items[currentIndex]?.videoUrl || ''}
        initialTimestamp={currentTime}
        practiceMode={
          practiceOn
            ? {
                isActive: true,
                segmentStart: showTrimMode ? loopStartTime : 0,
                segmentEnd: showTrimMode ? loopEndTime : videoDuration,
                playbackSpeed: playbackSpeed,
                isLooping: isLooping,
              }
            : undefined
        }
        preExtractedPoses={extractedPoses || undefined}
        onClose={() => {
          setShowAIRecordingOverlay(false)
          // Keep extracted poses in memory for quick re-open
        }}
        onSave={(videoUri, duration) => {
          // TODO: Handle save - upload to server, navigate to review, etc.
          setShowAIRecordingOverlay(false)
        }}
      />

      {/* AI Dance Studio Ready Modal */}
      <Modal
        visible={showAIReadyModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowAIReadyModal(false)}
      >
        <View style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.7)',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 20,
        }}>
          <View style={{
            backgroundColor: theme.colors.background,
            borderRadius: 24,
            padding: 24,
            width: '100%',
            maxWidth: 380,
            alignItems: 'center',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 12,
            elevation: 12,
          }}>
            {/* Success Icon */}
            <View style={{
              width: 80,
              height: 80,
              borderRadius: 40,
              backgroundColor: 'rgba(16, 185, 129, 0.1)',
              justifyContent: 'center',
              alignItems: 'center',
              marginBottom: 20,
            }}>
              <MaterialIcons name="check-circle" size={48} color="#10B981" />
            </View>

            {/* Title */}
            <Text style={{
              fontSize: 24,
              fontWeight: 'bold',
              color: theme.colors.text,
              textAlign: 'center',
              marginBottom: 12,
            }}>
              AI Dance Studio is Ready for Practice
            </Text>

            {/* Practice Details */}
            {practiceOn && (
              <View style={{
                width: '100%',
                backgroundColor: theme.colors.palette.neutral100,
                borderRadius: 12,
                padding: 16,
                marginBottom: 24,
                gap: 12,
              }}>
                <View style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}>
                  <Text style={{
                    fontSize: 14,
                    color: theme.colors.textDim,
                    fontWeight: '600',
                  }}>
                    Speed:
                  </Text>
                  <View style={{
                    backgroundColor: theme.colors.tint,
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 16,
                  }}>
                    <Text style={{
                      fontSize: 14,
                      color: '#FFFFFF',
                      fontWeight: '700',
                    }}>
                      {playbackSpeed}x
                    </Text>
                  </View>
                </View>
                <View style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}>
                  <Text style={{
                    fontSize: 14,
                    color: theme.colors.textDim,
                    fontWeight: '600',
                  }}>
                    Segment:
                  </Text>
                  <View style={{
                    backgroundColor: theme.colors.tint,
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 16,
                  }}>
                    <Text style={{
                      fontSize: 14,
                      color: '#FFFFFF',
                      fontWeight: '700',
                    }}>
                      {Math.floor(showTrimMode ? loopStartTime : 0)}s - {Math.floor(showTrimMode ? loopEndTime : videoDuration)}s
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* Info Text */}
            <Text style={{
              fontSize: 14,
              color: theme.colors.textDim,
              textAlign: 'center',
              marginBottom: 24,
              lineHeight: 20,
            }}>
              {extractedPoses?.length || 0} poses extracted and ready for real-time feedback
            </Text>

            {/* Action Buttons */}
            <View style={{
              flexDirection: 'row',
              gap: 12,
              width: '100%',
            }}>
              <TouchableOpacity
                onPress={() => setShowAIReadyModal(false)}
                style={{
                  flex: 1,
                  paddingVertical: 14,
                  borderRadius: 12,
                  backgroundColor: theme.colors.palette.neutral100,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  alignItems: 'center',
                }}
              >
                <Text style={{
                  fontSize: 16,
                  fontWeight: '600',
                  color: theme.colors.text,
                }}>
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setShowAIReadyModal(false)
                  setShowAIRecordingOverlay(true)
                }}
                style={{
                  flex: 1,
                  paddingVertical: 14,
                  borderRadius: 12,
                  backgroundColor: theme.colors.tint,
                  alignItems: 'center',
                }}
              >
                <Text style={{
                  fontSize: 16,
                  fontWeight: '600',
                  color: '#FFFFFF',
                }}>
                  Start
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Loading overlay - animated fade out when ready */}
      <Animated.View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'black',
          justifyContent: 'center',
          alignItems: 'center',
          opacity: loadingOpacity
        }}
        pointerEvents={isLoading ? 'auto' : 'none'}
      >
        <ActivityIndicator size="large" color={theme.colors.tint} />
      </Animated.View>

      {/* Guest Signup Modal */}
      <GuestSignupModal
        visible={showGuestModal}
        onClose={() => setShowGuestModal(false)}
        message="Sign up or log in to add content!"
      />

      {/* Add Content Modal */}
      <AddContentModal
        visible={showAddContentModal}
        onClose={() => setShowAddContentModal(false)}
        onVideoPress={() => {
          if (handleGuestRestriction()) return
          ;(navigation as any).navigate('AdminPost')
        }}
        onLinkPress={() => {
          if (handleGuestRestriction()) return
          ;(navigation as any).navigate('LearnFromLink')
        }}
        onAutoCutPress={() => {
          if (handleGuestRestriction()) return
          ;(navigation as any).navigate('AutoCut')
        }}
        onRhythmSensePress={() => {
          if (handleGuestRestriction()) return
          ;(navigation as any).navigate('RhythmSense')
        }}
      />
    </View>
  )
}

// Voice Visualizer Chip Component - Shows at top when voice AI is active
function ReelCard({ item, isActive, showRecordingOverlay, setShowRecordingOverlay, setShowAIRecordingOverlay, onTogglePause, onLike, onBreakdown, likeCount, liked, onToggleMute, muted, showMuteIcon, onShowMuteIcon, practiceOn, onPracticeToggle, playbackSpeed, showSpeedModal, videoDuration, currentTime, isSeeking, onSpeedChange, onToggleSpeedModal, onVideoProgress, onVideoLoad, onSeek, onSeekStart, onSeekComplete, formatTime, formatCurrentTime, formatTotalDuration, seekToTimestamp, showTrimMode, isLooping, loopStartTime, loopEndTime, toggleTrimMode, toggleLoop, updateTrimRange, isMirrored, toggleMirror, isCallActive, isUserSpeaking, isAssistantSpeaking, isConnecting, sessionState, toggleVoiceAssistant, shouldDuckVideoAudio, duckingLevel, videoRefs, navigation, theme, breakdownData, loadingBreakdown, fromScreen, handleGuestRestriction, onRecordPress, showGuestModal, setShowGuestModal, profileUserIdFromRoute, triedThisCount, aiRecordLoading, extractedPoses, setShowAIReadyModal, handleAIRecordPress, handleAIRecordButtonPress }: { item: ReelItem; isActive: boolean; showRecordingOverlay: boolean; setShowRecordingOverlay: (show: boolean) => void; setShowAIRecordingOverlay: (show: boolean) => void; onTogglePause: () => void; onLike: () => void; onBreakdown: () => void; likeCount: number; liked: boolean; onToggleMute: () => void; muted: boolean; showMuteIcon: boolean; onShowMuteIcon: (show: boolean) => void; practiceOn: boolean; onPracticeToggle: () => void; playbackSpeed: number; showSpeedModal: boolean; videoDuration: number; currentTime: number; isSeeking: boolean; onSpeedChange: (speed: number) => void; onToggleSpeedModal: () => void; onVideoProgress: (data: any) => void; onVideoLoad: (data: any) => void; onSeek: (value: number) => void; onSeekStart: () => void; onSeekComplete: (value: number, videoRef?: any) => void; formatTime: (seconds: number) => string; formatCurrentTime: (seconds: number) => string; formatTotalDuration: (seconds: number) => string; seekToTimestamp: (timestamp: number, tolerance?: number, videoRef?: any) => void; showTrimMode: boolean; isLooping: boolean; loopStartTime: number; loopEndTime: number; toggleTrimMode: () => void; toggleLoop: () => void; updateTrimRange: (start: number, end: number) => void; isMirrored: boolean; toggleMirror: () => void; isCallActive: boolean; isUserSpeaking: boolean; isAssistantSpeaking: boolean; isConnecting: boolean; sessionState: import('@/hooks/usePracticeVoiceAssistant').VoiceSessionState; toggleVoiceAssistant: () => Promise<void>; shouldDuckVideoAudio: boolean; duckingLevel: number; videoRefs: React.MutableRefObject<{ [key: string]: any }>; navigation: any; theme: any; breakdownData: any; loadingBreakdown: boolean; fromScreen?: string; handleGuestRestriction: () => boolean; onRecordPress: () => void; showGuestModal: boolean; setShowGuestModal: (show: boolean) => void; profileUserIdFromRoute?: string; triedThisCount: number; aiRecordLoading: boolean; extractedPoses: PoseLandmarks[] | null; setShowAIReadyModal: (show: boolean) => void; handleAIRecordPress: () => Promise<void>; handleAIRecordButtonPress: () => Promise<void> }) {
  const lastTap = useRef<number>(0)
  const videoRef = useRef<any>(null)
  const shimmerAnim = useRef(new Animated.Value(0)).current
  const shimmerHighlight = useMemo(() => getTintHighlight(theme?.colors?.tint), [theme?.colors?.tint])
  
  // Shimmer animation effect
  useEffect(() => {
    const shimmerAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    )
    shimmerAnimation.start()
    return () => shimmerAnimation.stop()
  }, [shimmerAnim])
  
  const shimmerTranslateX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-200, 200],
  })
  
  // Register this video ref in the parent's videoRefs object
  useEffect(() => {
    if (videoRef.current) {
      videoRefs.current[item.id] = videoRef.current
    }
    return () => {
      delete videoRefs.current[item.id]
    }
  }, [item.id])

  // Update video rate when playbackSpeed changes to ensure timeline updates correctly
  useEffect(() => {
    if (videoRef.current && isActive && playbackSpeed) {
      try {
        // Ensure video rate is updated when speed changes
        if (Platform.OS === 'web') {
          // Web video element
          if (videoRef.current && videoRef.current.setStatusAsync) {
            videoRef.current.setStatusAsync({ rate: playbackSpeed, shouldCorrectPitch: true }).catch(() => {})
          }
        } else {
          // Native video
          if (videoRef.current && videoRef.current.setRateAsync) {
            videoRef.current.setRateAsync(playbackSpeed, true).catch(() => {})
          }
        }
      } catch (error) {
        // Silently handle errors - rate prop should handle this anyway
      }
    }
  }, [playbackSpeed, isActive])


  // Trim handles state
  const [isDragging, setIsDragging] = useState(false)
  const [draggingHandle, setDraggingHandle] = useState<'start' | 'end' | null>(null)
  const [showPlayPauseIcon, setShowPlayPauseIcon] = useState(false)
  const timelineWidth = SCREEN_WIDTH - 24 // Account for margins

  const [reportVisible, setReportVisible] = useState(false)
  const [actionsVisible, setActionsVisible] = useState(false)
  const [blockVisible, setBlockVisible] = useState(false)

  const handleTap = () => {
    const now = Date.now()
    if (now - lastTap.current < 250) {
      // Double tap = like (only if not from LearnDanceFromVideos)
      if (fromScreen !== 'LearnDanceFromVideos') {
        onLike()
      }
    } else {
      // Single tap = play/pause
      onTogglePause()
      // Show play/pause icon briefly
      setShowPlayPauseIcon(true)
      setTimeout(() => {
        setShowPlayPauseIcon(false)
      }, 600)
    }
    lastTap.current = now
  }

  // Enhanced video progress handler with loop logic (from AppLearningPlayground)
  const onVideoProgressWithLoop = (data: any) => {
    // Call the parent's onVideoProgress to update currentTime
    onVideoProgress(data)
    
    // Handle looping logic with segment boundary awareness
    if (isLooping && loopEndTime > 0 && loopStartTime >= 0) {
      const currentTime = data.currentTime
      const tolerance = 0.1 // 100ms tolerance for better detection
      
      // Case 1: We're past the segment end → loop back to start
      if (currentTime >= loopEndTime - tolerance) {
        seekToTimestamp(loopStartTime, 0, videoRef)
      }
      // Case 2: We're before the segment start → seek forward to start
      else if (currentTime < loopStartTime - tolerance) {
        seekToTimestamp(loopStartTime, 0, videoRef)
      }
      // Case 3: We're within the segment → continue playing normally
    }
  }

  // Trim handles gesture handlers with improved precision
  const [dragStartPosition, setDragStartPosition] = useState(0)
  const [dragStartTime, setDragStartTime] = useState(0)
  
  // Current time badge drag handlers
  const [isDraggingCurrentTime, setIsDraggingCurrentTime] = useState(false)
  const [currentTimeDragStartPosition, setCurrentTimeDragStartPosition] = useState(0)
  const [currentTimeDragStartTime, setCurrentTimeDragStartTime] = useState(0)
  const [currentTimeDragPosition, setCurrentTimeDragPosition] = useState(0) // Track current drag position

  const handleStartDrag = (handle: 'start' | 'end') => {
    setIsDragging(true)
    setDraggingHandle(handle)
    
    // Record the starting position and time for precise dragging
    if (handle === 'start') {
      setDragStartPosition(startPosition)
      setDragStartTime(loopStartTime)
    } else {
      setDragStartPosition(endPosition)
      setDragStartTime(loopEndTime)
    }
  }

  const handleDrag = (event: any) => {
    if (!isDragging || !draggingHandle) return
    
    const { translationX } = event.nativeEvent
    
    // Calculate new position based on starting position + translation
    const newPosition = Math.max(0, Math.min(timelineWidth, dragStartPosition + translationX))
    const progress = newPosition / timelineWidth
    const time = progress * videoDuration
    
    // Add minimum step size for less sensitivity (0.1 seconds)
    const stepSize = 0.1
    const snappedTime = Math.round(time / stepSize) * stepSize
    
    if (draggingHandle === 'start') {
      const newStartTime = Math.min(snappedTime, loopEndTime - 0.1) // Ensure start < end
      updateTrimRange(newStartTime, loopEndTime)
    } else {
      const newEndTime = Math.max(snappedTime, loopStartTime + 0.1) // Ensure end > start
      updateTrimRange(loopStartTime, newEndTime)
    }
  }

  const handleEndDrag = () => {
    setIsDragging(false)
    setDraggingHandle(null)
    setDragStartPosition(0)
    setDragStartTime(0)
  }
  
  // Current time badge drag handlers
  const handleStartCurrentTimeDrag = () => {
    setIsDraggingCurrentTime(true)
    setCurrentTimeDragStartPosition(currentPosition)
    setCurrentTimeDragStartTime(currentTime)
    setCurrentTimeDragPosition(currentPosition)
    // Pause video when starting to drag
    if (isActive) {
      onTogglePause()
    }
  }
  
  const handleCurrentTimeDrag = (event: any) => {
    if (!isDraggingCurrentTime) return
    
    const { translationX } = event.nativeEvent
    
    // Calculate new position based on starting position + translation
    const newPosition = Math.max(0, Math.min(timelineWidth, currentTimeDragStartPosition + translationX))
    setCurrentTimeDragPosition(newPosition) // Update drag position for smooth badge movement
    
    const progress = newPosition / timelineWidth
    const time = progress * videoDuration
    
    // Add minimum step size for less sensitivity (0.1 seconds)
    const stepSize = 0.1
    const snappedTime = Math.round(time / stepSize) * stepSize
    
    // Clamp to video duration
    const clampedTime = Math.max(0, Math.min(snappedTime, videoDuration))
    
    // Update current time and seek video
    onSeek(clampedTime)
    seekToTimestamp(clampedTime, 0, videoRef)
  }
  
  const handleEndCurrentTimeDrag = () => {
    setIsDraggingCurrentTime(false)
    setCurrentTimeDragStartPosition(0)
    setCurrentTimeDragStartTime(0)
    setCurrentTimeDragPosition(0)
  }

  // Calculate positions for trim handles (prevent division by zero and clamp values)
  const startPosition = videoDuration > 0 ? (loopStartTime / videoDuration) * timelineWidth : 0
  const endPosition = videoDuration > 0 ? (loopEndTime / videoDuration) * timelineWidth : timelineWidth
  // Calculate current position - use drag position if actively dragging, otherwise use currentTime
  const currentPosition = isDraggingCurrentTime && currentTimeDragPosition > 0
    ? currentTimeDragPosition
    : (videoDuration > 0 ? Math.min(Math.max(currentTime / videoDuration, 0), 1) * timelineWidth : 0)

  return (
    <View style={{ height: SCREEN_HEIGHT, width: SCREEN_WIDTH, backgroundColor: 'black' }}>
      {/* Bottom spacer for tab bar - creates gap between videos like TikTok */}
      <View style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: 84,
        backgroundColor: 'black',
        zIndex: 0
      }} />

      <Pressable
        onPress={handleTap}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
      >
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 84 }}>
          <Video
            ref={videoRef}
            source={{ uri: item.videoUrl }}
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              transform: [{ scaleX: isMirrored ? -1 : 1 }]
            }}
            resizeMode={'cover'}
            paused={!isActive}
            repeat
            muted={muted}
            rate={playbackSpeed}
            playInBackground={false}
            playWhenInactive={false}
            ignoreSilentSwitch="ignore"
            volume={shouldDuckVideoAudio ? duckingLevel : 1.0}
            onLoad={onVideoLoad}
            onProgress={onVideoProgressWithLoop}
          />
        </View>
      </Pressable>

      {/* Play/Pause Icon Indicator */}
      {showPlayPauseIcon && (
        <View style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: [{ translateX: -40 }, { translateY: -40 }],
          backgroundColor: 'rgba(0, 0, 0, 0.7)',
          borderRadius: 40,
          width: 80,
          height: 80,
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000,
        }}>
          <MaterialIcons 
            name={isActive ? "pause" : "play-arrow"} 
            size={48} 
            color="white" 
          />
        </View>
      )}

      {/* Trim Mode Chip - shown when trim mode is enabled */}
      {practiceOn && showTrimMode && (
        <View style={{ position: 'absolute', top: 96, alignSelf: 'center', zIndex: 10 }}>
          <BlurView
            intensity={30}
            tint="light"
            style={{
              paddingHorizontal: 16,
              paddingVertical: 8,
              borderRadius: 20,
              overflow: 'hidden',
              backgroundColor: 'rgba(0, 0, 0, 0)',
            }}
          >
            <Text style={{
              color: '#fff',
              fontSize: 13,
              fontWeight: '600',
              letterSpacing: 0.3,
            }}>
              Trim & Loop Mode On
            </Text>
          </BlurView>
        </View>
      )}

      {/* Loop Mode Chip - shown when loop mode is enabled */}
      

      {!practiceOn && (
        <ViewerActionRail
          muted={muted}
          onToggleMute={onToggleMute}
          liked={liked}
          likeCount={likeCount}
          onLike={onLike}
          onOpenActions={() => setActionsVisible(true)}
          showEngagement={fromScreen !== 'LearnDanceFromVideos'}
          theme={theme}
        />
      )}

      {/* Practice mode controls - shown when practice toggle is on */}
      {practiceOn && (
        <PracticeControls
          muted={muted}
          onToggleMute={onToggleMute}
          isMirrored={isMirrored}
          onToggleMirror={toggleMirror}
          showTrimMode={showTrimMode}
          onToggleTrimMode={toggleTrimMode}
          playbackSpeed={playbackSpeed}
          onToggleSpeedModal={onToggleSpeedModal}
          onToggleVoiceAssistant={toggleVoiceAssistant}
          isVoiceActive={isCallActive}
          isVoiceConnecting={isConnecting}
          isUserSpeaking={isUserSpeaking}
          isAssistantSpeaking={isAssistantSpeaking}
          sessionState={sessionState}
          onStepsPress={onBreakdown as any}
          loadingSteps={loadingBreakdown}
          hasBreakdownData={Boolean(breakdownData)}
          onAIRecordPress={async () => {
            if (handleGuestRestriction()) return
            if (aiRecordLoading) return // Prevent multiple clicks during loading
            
            // If we already have poses, show ready modal
            if (extractedPoses && extractedPoses.length > 0) {
              setShowAIReadyModal(true)
              return
            }
            
            // Start pose extraction
            await handleAIRecordPress()
          }}
          aiRecordLoading={aiRecordLoading}
          onRecordPress={onRecordPress}
          theme={theme}
        />
      )}

      {/* Practice Mode Video Controls and Progress Bar - Always show when practice mode is on */}
      {practiceOn && (
        <View style={{ position: 'absolute', left: 12, right: 12, bottom: 150 }}>
          {/* Show normal progress bar when not in trim mode */}
          {!showTrimMode && (
            <View style={{ position: 'relative' }}>
              {/* Current time badge - positioned above the slider thumb */}
              <View style={{
                position: 'absolute',
                left: videoDuration > 0 
                  ? Math.max(0, Math.min((currentTime / videoDuration) * (SCREEN_WIDTH - 48) - 30, SCREEN_WIDTH - 108))
                  : 0,
                top: -32,
                backgroundColor: 'rgba(0,0,0,0.85)',
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 12,
                zIndex: 10
              }}>
                <Text style={{ color: 'white', fontSize: 12, fontWeight: '700' }}>
                  {formatCurrentTime(currentTime)}
                </Text>
              </View>

              {/* Total duration badge - positioned on the right */}
              <View style={{
                position: 'absolute',
                right: 0,
                top: -32,
                backgroundColor: 'rgba(0,0,0,0.75)',
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 12,
                zIndex: 10
              }}>
                <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: '600' }}>
                  {videoDuration > 0 ? formatTotalDuration(videoDuration) : '--:--'}
                </Text>
              </View>

              <Slider
                style={{ width: '100%', height: 20 }}
                minimumValue={0}
                maximumValue={videoDuration > 0 ? videoDuration : 1}
                value={Math.min(currentTime, videoDuration > 0 ? videoDuration : 1)}
                onValueChange={onSeek}
                onSlidingStart={onSeekStart}
                onSlidingComplete={(value) => onSeekComplete(value, videoRef)}
                minimumTrackTintColor={theme.colors.tint}
                maximumTrackTintColor="rgba(255, 255, 255, 0.3)"
                thumbTintColor="white"
                disabled={videoDuration <= 0}
              />
            </View>
          )}

          {/* Professional Trim Handles - shown when in trim mode */}
          {showTrimMode && (
            <View style={{ position: 'relative' }}>
              {/* Current time badge - draggable to seek video */}
              <PanGestureHandler
                onHandlerStateChange={(event: any) => {
                  if (event.nativeEvent.state === State.BEGAN) {
                    handleStartCurrentTimeDrag()
                  } else if (event.nativeEvent.state === State.END || event.nativeEvent.state === State.CANCELLED) {
                    handleEndCurrentTimeDrag()
                  }
                }}
                onGestureEvent={handleCurrentTimeDrag}
              >
                <View style={{
                  position: 'absolute',
                  left: Math.max(0, Math.min(currentPosition - 30, timelineWidth - 60)),
                  top: -32,
                  backgroundColor: isDraggingCurrentTime ? 'rgba(0,0,0,0.95)' : 'rgba(0,0,0,0.85)',
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 12,
                  zIndex: 10,
                  minWidth: 60,
                  alignItems: 'center',
                }}>
                  <Text style={{ color: 'white', fontSize: 12, fontWeight: '700' }}>
                    {formatCurrentTime(currentTime)}
                  </Text>
                </View>
              </PanGestureHandler>

              {/* Total duration badge - positioned on the right */}
              <View style={{
                position: 'absolute',
                right: 0,
                top: -32,
                backgroundColor: 'rgba(0,0,0,0.75)',
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 12,
                zIndex: 10
              }}>
                <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: '600' }}>
                  {videoDuration > 0 ? formatTotalDuration(videoDuration) : '--:--'}
                </Text>
              </View>

              {/* Professional Trim Timeline with Video Thumbnails */}
              <View style={{ height: 50, justifyContent: 'center', position: 'relative' }}>
                {/* Video Thumbnail Strip */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  scrollEnabled={false}
                  style={{ 
                    height: 40,
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: 5,
                  }}
                  contentContainerStyle={{
                    flexDirection: 'row',
                    height: 40,
                  }}
                >
                  {/* {(() => {
                    // Calculate number of thumbnails needed to fill timeline width
                    const thumbnailWidth = 40 // Each thumbnail is 40px wide
                    const numThumbnails = Math.ceil(timelineWidth / thumbnailWidth) + 1 // Add 1 for safety
                    const thumbnailUrl = item.thumbnail || 'https://placehold.co/200x200?text=Video'
                    
                    return Array.from({ length: numThumbnails }, (_, index) => (
                      <Image
                        key={index}
                        source={{ uri: thumbnailUrl }}
                        style={{
                          width: thumbnailWidth,
                          height: 40,
                          backgroundColor: 'rgba(255,255,255,0.1)',
                        }}
                        resizeMode="cover"
                      />
                    ))
                  })()} */}
                </ScrollView>
                
                {/* Selected range highlight overlay */}
                <View style={{
                  position: 'absolute',
                  left: startPosition,
                  width: endPosition - startPosition,
                  height: 40,
                  backgroundColor: 'rgba(0, 0, 0, 0.38)',
                  borderRadius: 4,
                  top: 5,
                  borderLeftWidth: 3,
                  borderRightWidth: 3,
                  borderTopWidth: 1,
                  borderBottomWidth: 1,
                  borderColor: theme.colors.white,
                }} />
                
                {/* Current time indicator */}
                <View style={{
                  position: 'absolute',
                  left: currentPosition - 1.5,
                  width: 3,
                  height: 40,
                  backgroundColor: 'white',
                  borderRadius: 1.5,
                  top: 5,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 1 },
                  shadowOpacity: 0.5,
                  shadowRadius: 3,
                  elevation: 3,
                  zIndex: 5
                }} />
                
                {/* Start trim handle */}
                <PanGestureHandler
                  onHandlerStateChange={(event: any) => {
                    if (event.nativeEvent.state === State.BEGAN) {
                      handleStartDrag('start')
                    } else if (event.nativeEvent.state === State.END) {
                      handleEndDrag()
                    }
                  }}
                  onGestureEvent={handleDrag}
                >
                  <View style={{
                    position: 'absolute',
                    left: startPosition - 12,
                    top: 13,
                    width: 24,
                    height: 24,
                    backgroundColor: theme.colors.white,
                    borderRadius: 4,
                    justifyContent: 'center',
                    alignItems: 'center',
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.4,
                    shadowRadius: 4,
                    elevation: 6,
                    zIndex: 10
                  }}>
                    <View style={{
                      width: 6,
                      height: 12,
                      backgroundColor: 'black',
                      borderRadius: 1
                    }} />
                    <Text style={{
                      position: 'absolute',
                      top: -18,
                      fontSize: 9,
                      color: 'white',
                      fontWeight: '600'
                    }}>
                      IN
                    </Text>
                  </View>
                </PanGestureHandler>
                
                {/* End trim handle */}
                <PanGestureHandler
                  onHandlerStateChange={(event: any) => {
                    if (event.nativeEvent.state === State.BEGAN) {
                      handleStartDrag('end')
                    } else if (event.nativeEvent.state === State.END) {
                      handleEndDrag()
                    }
                  }}
                  onGestureEvent={handleDrag}
                >
                  <View style={{
                    position: 'absolute',
                    left: endPosition - 12,
                    top: 13,
                    width: 24,
                    height: 24,
                    backgroundColor: theme.colors.white,
                    borderRadius: 4,
                    justifyContent: 'center',
                    alignItems: 'center',
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.4,
                    shadowRadius: 4,
                    elevation: 6,
                    zIndex: 10
                  }}>
                    <View style={{
                      width: 6,
                      height: 12,
                      backgroundColor: 'black',
                      borderRadius: 1
                    }} />
                    <Text style={{
                      position: 'absolute',
                      top: -18,
                      fontSize: 9,
                      color: 'white',
                      fontWeight: '600'
                    }}>
                      OUT
                    </Text>
                  </View>
                </PanGestureHandler>
              </View>
            </View>
          )}
        </View>
      )}

      {/* Unified bottom buttons - always shown (Tools + AI Record) */}
      <View style={{ position: 'absolute', left: 12, right: 12, bottom: 94, flexDirection: 'row', gap: 12, zIndex: 100 }}>
        {/* Tools button with toggle switch */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={onPracticeToggle}
          style={{
            flex: 3,
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: 6,
            borderRadius: 24,
            backgroundColor: 'rgba(76, 76, 76, 0.8)' ,
            flexDirection: 'row',
            gap: 12,
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.08)',
          }}
        >
          
          <Text style={{ color: '#ffffff', fontWeight: '800' }}>Tools</Text>
          <Switch
            value={practiceOn}
            onValueChange={onPracticeToggle}
          />
        </TouchableOpacity>

        {/* AI Record button with shimmer effect */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={handleAIRecordButtonPress}
          disabled={aiRecordLoading}
          style={{
            flex: 4.5,
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: 14,
            borderRadius: 24,
            backgroundColor: aiRecordLoading ? 'rgba(76, 76, 76, 0.25)' : colors.tint,
            flexDirection: 'row',
            gap: 8,
            opacity: aiRecordLoading ? 0.8 : 1,
            overflow: 'hidden',
          }}
        >
          {/* Shimmer overlay */}
          <Animated.View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              transform: [{ translateX: shimmerTranslateX }],
            }}
            pointerEvents="none"
          >
            <LinearGradient
              colors={['transparent', shimmerHighlight, 'transparent']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{
                width: 200,
                height: '100%',
              }}
            />
          </Animated.View>
          
          {aiRecordLoading ? (
            <>
              <ActivityIndicator size="small" color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>
              Setting Up..
              </Text>
            </>
          ) : (
            <>
              <MaterialIcons name="auto-awesome" size={20} color='#FFFFFF' />
              <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>
                AI Record
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>


      {/* Bottom-left info raised a bit above CTAs - hidden in practice mode */}
      {!practiceOn && (
        <View style={{ position: 'absolute', left: 12, right: 84, bottom: 156 }}>
          {/* Live counter chip - moved from Learn button */}
          {fromScreen !== 'LearnDanceFromVideos' && (
            <View style={{ marginBottom: 8 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  marginBottom :10 ,
                  borderRadius: 999,
                  backgroundColor: 'rgba(0, 0, 0, 0.45)',
                  gap: 8,
                  alignSelf: 'flex-start',
                }}
              >
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: '#E1002D',
                  }}
                />
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <MaterialIcons name="visibility" size={14} color="#FFFFFF" style={{ marginRight: 4 }} />
                  <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12 }}>
                    {triedThisCount}
                  </Text>
                </View>
              </View>
            </View>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
            <TouchableOpacity
              onPress={() => {
                const targetUserId = item.user?.id || profileUserIdFromRoute
                if (targetUserId) (navigation as any).navigate('PublicUserProfile', { userId: targetUserId })
              }}
              activeOpacity={0.8}
            >
              <Image 
                source={{ 
                  uri: item.user?.avatar || 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' 
                }} 
                style={{ width: 36, height: 36, borderRadius: 18, marginRight: 8 }} 
              />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                const targetUserId = item.user?.id || profileUserIdFromRoute
                if (targetUserId) (navigation as any).navigate('PublicUserProfile', { userId: targetUserId })
              }}
              activeOpacity={0.7}
            >
              <Text style={{ color: 'white', fontWeight: '700' }}>{item.user?.name || 'dancer'}</Text>
            </TouchableOpacity>
          </View>
          {!!item.caption && (
            <Text style={{ color: 'white' }} numberOfLines={3}>{item.caption}</Text>
          )}
        </View>
      )}

      {/* Speed Control Modal */}
      <PlaybackSpeedModal
        visible={showSpeedModal}
        onClose={onToggleSpeedModal}
        currentSpeed={playbackSpeed}
        onSpeedChange={onSpeedChange}
      />

      {/* Actions */}
      <ContentActionsModal
        visible={actionsVisible}
        onClose={() => setActionsVisible(false)}
        onReport={() => setReportVisible(true)}
        onBlock={() => setBlockVisible(true)}
      />

      {/* Report Content Modal (scoped to this card) */}
      <ReportContentModal
        visible={reportVisible}
        onClose={() => setReportVisible(false)}
        contentType="post"
        contentId={item.id}
        contentOwner={item.user?.name || ''}
      />

      {/* Block User Modal */}
      <BlockUserModal
        visible={blockVisible}
        onClose={() => setBlockVisible(false)}
        userName={item.user?.name}
      />

    </View>
  )
}

export default VideoReelScreen


