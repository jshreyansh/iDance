import React, { useCallback, useMemo, useRef, useState, useEffect } from 'react'
import { View, FlatList, Dimensions, StatusBar, Platform, TouchableWithoutFeedback, TouchableOpacity, ViewToken, Text, Image, Pressable, Modal, ActivityIndicator, Animated, Alert, ScrollView } from 'react-native'
import Video from 'react-native-video'
import Slider from '@react-native-community/slider'
import { PanGestureHandler, State } from 'react-native-gesture-handler'
import { LinearGradient } from 'expo-linear-gradient'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import { likeSession, unlikeSession } from '@/infra/api/endpoints/feed.api'
import {
  getDanceBreakdown,
  getSessionBreakdown,
  getBreakdownById,
  getSessionBreakdownNotGeneratedDetail,
} from '@/infra/api/endpoints/auth.api'
import { AsyncJobTimeoutError, pollAsyncJob } from '@/infra/api/asyncJobs'
import { getSessionBPM } from '@/infra/api/endpoints/session.api'
import { getToken } from '@/infra/storage/tokenStorage'
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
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
import { DanceBuddy3DPlayground } from '@/components/DanceBuddy3DPlayground'
import { PlaybackSpeedModal } from '@/components/PlaybackSpeedModal'
import { useGuestAuth } from '@/hooks/useGuestAuth'
import { GuestSignupModal } from '@/components/GuestSignupModal'
import { AddContentModal } from '@/components/AddContentModal'
import { PracticeControls } from '@/components/VideoReel/PracticeControls'
import { ViewerActionRail } from '@/components/VideoReel/ViewerActionRail'
import { VoiceVisualizerChip } from '@/components/VideoReel/VoiceVisualizerChip'
import { VoiceSessionOverlay } from '@/components/VideoReel/VoiceSessionOverlay'
import { VideoProgressBar } from '@/components/VideoReel/VideoProgressBar'
import { TrimModeTimeline } from '@/components/VideoReel/TrimModeTimeline'
import { HorizontalStepSelector } from '@/components/VideoReel/HorizontalStepSelector'
import { RecordingOptionsModal } from '@/components/RecordingOptionsModal'
import { usePracticeVoiceAssistant } from '@/hooks/usePracticeVoiceAssistant'
import { colors } from '@/theme/colors'
import { RhythmSensePrompt } from '@/components/RhythmSensePrompt'
import { Analytics } from '@/services/analytics'
import { getAsyncJobProgress, getAsyncJobStatusText } from '@/utils/asyncJobStatus'
import { clearPendingBreakdownJob, getPendingBreakdownJob, savePendingBreakdownJob } from '@/utils/pendingAsyncFlows'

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

const getSessionIdForItem = (item: ReelItem) => {
  return item.sessionId || (item.video_type === 'session' ? item.id : undefined)
}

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

  // Refs to hold latest values for onViewableItemsChanged callback
  const itemsRef = useRef<ReelItem[]>([])
  const currentIndexRef = useRef(0)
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
  const [breakdownStatusText, setBreakdownStatusText] = useState('')
  const [firstVideoReady, setFirstVideoReady] = useState(false)
  const loadingOpacity = useRef(new Animated.Value(1)).current
  const contentOpacity = useRef(new Animated.Value(0)).current
  const breakdownRequestIdRef = useRef(0)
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
    } else if (fromScreen === 'AdminPost') {
      // Navigate back to Home screen after admin post upload
      (navigation as any).navigate('Demo', { screen: 'Home' })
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
  const [showRecordingOptionsModal, setShowRecordingOptionsModal] = useState(false)
  
  // AI Record state - pose extraction before opening overlay
  const [aiRecordLoading, setAiRecordLoading] = useState(false)
  const [extractedPoses, setExtractedPoses] = useState<PoseLandmarks[] | null>(null)
  const [show3DPlayground, setShow3DPlayground] = useState(false)
  const [showAIReadyModal, setShowAIReadyModal] = useState(false)
  const [poseExtractionProgress, setPoseExtractionProgress] = useState(0)
  // Rhythm Drill state
  const [rhythmDrillLoading, setRhythmDrillLoading] = useState(false)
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
  const breakdownDataRef = useRef<any>(routeBreakdownData || null)
  const loadingBreakdownRef = useRef(false)

  const getBreakdownErrorMessage = (payload: any) => {
    if (!payload || typeof payload !== 'object') return ''

    if (payload.detail && typeof payload.detail === 'object') {
      const detailMessage = payload.detail.message
      if (typeof detailMessage === 'string' && detailMessage.trim()) {
        return detailMessage.trim()
      }
    }

    const candidates = [
      payload.error,
      payload.error_message,
      payload.message,
      payload.detail,
    ]

    const message = candidates.find((candidate) => typeof candidate === 'string' && candidate.trim())
    return typeof message === 'string' ? message.trim() : ''
  }

  const getExistingBreakdownById = useCallback(async (token: string, breakdownId: string) => {
    const response = await getBreakdownById(token, breakdownId)

    if (response.data?.success) {
      return response.data
    }

    throw new Error(getBreakdownErrorMessage(response.data) || 'Failed to fetch breakdown')
  }, [])

  const readExistingBreakdown = useCallback(async (token: string, item: ReelItem) => {
    if (item.video_type === 'breakdown') {
      const breakdownId = item.breakdown_id || item.id
      console.log('🔍 Fetching breakdown by ID (video_type=breakdown):', breakdownId)
      return getExistingBreakdownById(token, breakdownId)
    }

    const sessionId = getSessionIdForItem(item)
    if (!sessionId) {
      return null
    }

    console.log('🔍 Checking for existing session breakdown:', sessionId)

    try {
      const response = await getSessionBreakdown(token, sessionId)

      if (response.data?.success) {
        return response.data
      }

      const message = getBreakdownErrorMessage(response.data)
      if (message.toLowerCase().includes('breakdown id')) {
        return getExistingBreakdownById(token, item.breakdown_id || item.id)
      }

      throw new Error(message || 'Failed to fetch session breakdown')
    } catch (error: any) {
      const notGeneratedDetail = getSessionBreakdownNotGeneratedDetail(error)
      if (notGeneratedDetail) {
        console.log('ℹ️ Session breakdown not generated yet:', notGeneratedDetail.sessionId || sessionId)
        return null
      }

      const responseMessage = getBreakdownErrorMessage(error?.response?.data)
      if (responseMessage.toLowerCase().includes('breakdown id')) {
        return getExistingBreakdownById(token, item.breakdown_id || item.id)
      }

      throw error
    }
  }, [getExistingBreakdownById])

  const updateBreakdownJobState = useCallback((requestId: number, item: ReelItem, job: { jobId: string; status: 'queued' | 'processing' | 'completed' | 'failed' }) => {
    if (requestId !== breakdownRequestIdRef.current) return

    const sessionId = getSessionIdForItem(item)
    if (sessionId && (job.status === 'queued' || job.status === 'processing')) {
      savePendingBreakdownJob({
        sessionId,
        itemId: item.id,
        videoUrl: item.videoUrl,
        jobId: job.jobId,
        status: job.status,
      })
    }

    setAnalysisProgress((current) => Math.max(current, getAsyncJobProgress(job.status)))
    setBreakdownStatusText(getAsyncJobStatusText(job.status, {
      queued: 'Queued for breakdown',
      processing: 'Generating dance steps...',
      completed: 'Breakdown ready',
      failed: 'Breakdown failed',
    }))
  }, [])

  const resolveCompletedBreakdown = useCallback(async (
    token: string,
    item: ReelItem,
    payload?: any,
  ) => {
    if (payload?.success) {
      return payload
    }

    const existingBreakdown = await readExistingBreakdown(token, item)
    if (existingBreakdown) {
      return existingBreakdown
    }

    throw new Error(getBreakdownErrorMessage(payload) || 'Failed to load the completed breakdown.')
  }, [readExistingBreakdown])

  const generateBreakdownForItem = useCallback(async (token: string, item: ReelItem, requestId: number) => {
    if (!item.videoUrl) {
      throw new Error('Video URL is missing, so dance steps cannot be generated.')
    }

    console.log('🔍 Starting async breakdown generation for video:', item.videoUrl)
    setAnalysisProgress(10)
    setBreakdownStatusText('Starting breakdown...')

    const response = await getDanceBreakdown(token, {
      video_url: item.videoUrl,
      target_difficulty: 'beginner',
      mode: 'manual',
    }, {
      onStatusChange: (job) => {
        updateBreakdownJobState(requestId, item, job)
      },
    })

    return resolveCompletedBreakdown(token, item, response.data)
  }, [resolveCompletedBreakdown, updateBreakdownJobState])

  const resumePendingBreakdown = useCallback(async (
    token: string,
    item: ReelItem,
    requestId: number,
    pendingJob: NonNullable<ReturnType<typeof getPendingBreakdownJob>>,
  ) => {
    if (!pendingJob.jobId) {
      throw new Error('Breakdown processing is still starting. Please try again in a moment.')
    }

    setAnalysisProgress((current) => Math.max(current, getAsyncJobProgress(pendingJob.status || 'queued')))
    setBreakdownStatusText(
      pendingJob.status === 'processing'
        ? 'Resuming breakdown generation...'
        : 'Breakdown still processing in background...',
    )

    const completedJob = await pollAsyncJob<any>(pendingJob.jobId, {
      token,
      onStatusChange: (job) => updateBreakdownJobState(requestId, item, job),
    })

    if (completedJob.status === 'failed') {
      throw new Error(completedJob.error || 'Breakdown generation failed.')
    }

    return resolveCompletedBreakdown(token, item, completedJob.result)
  }, [resolveCompletedBreakdown, updateBreakdownJobState])

  const handleBreakdownRequest = useCallback(async (item: ReelItem) => {
    if (breakdownData) {
      setShowStepsList(true)
      return
    }

    const requestId = breakdownRequestIdRef.current + 1
    breakdownRequestIdRef.current = requestId

    setLoadingBreakdown(true)
    setAnalysisProgress(0)
    setBreakdownStatusText(
      item.sessionId || item.video_type === 'session'
        ? 'Checking for existing breakdown...'
        : 'Preparing breakdown...',
    )

    try {
      const token = await getToken()
      if (!token) throw new Error('Please login to use this feature')

      const existingBreakdown = await readExistingBreakdown(token, item)
      if (requestId !== breakdownRequestIdRef.current) return

      if (existingBreakdown) {
        clearPendingBreakdownJob(getSessionIdForItem(item))
        setBreakdownData(existingBreakdown)
        setShowStepsList(true)
        setAnalysisProgress(100)
        setBreakdownStatusText('')
        return
      }

      const pendingBreakdownJob = getPendingBreakdownJob(getSessionIdForItem(item))
      const generatedBreakdown = pendingBreakdownJob
        ? await resumePendingBreakdown(token, item, requestId, pendingBreakdownJob)
        : await generateBreakdownForItem(token, item, requestId)

      if (requestId !== breakdownRequestIdRef.current) return

      clearPendingBreakdownJob(getSessionIdForItem(item))
      setBreakdownData(generatedBreakdown)
      setShowStepsList(true)
      setAnalysisProgress(100)
      setBreakdownStatusText('')
    } catch (error: any) {
      if (requestId !== breakdownRequestIdRef.current) return

      console.error('❌ Breakdown API error:', error)

      if (error instanceof AsyncJobTimeoutError) {
        const sessionId = getSessionIdForItem(item)
        if (sessionId) {
          savePendingBreakdownJob({
            sessionId,
            itemId: item.id,
            videoUrl: item.videoUrl,
            jobId: error.job.jobId,
            status: error.job.status,
          })
        }
        setBreakdownStatusText('Still processing in background. You can leave and come back later.')
        Alert.alert(
          'Breakdown Still Processing',
          'The dance steps are still being generated in the background. You can leave this screen and come back later.',
        )
        return
      }

      clearPendingBreakdownJob(getSessionIdForItem(item))
      const message = getBreakdownErrorMessage(error?.response?.data) || error?.message || 'Failed to load dance steps.'
      setBreakdownStatusText('')
      Alert.alert('Breakdown Failed', message)
    } finally {
      if (requestId === breakdownRequestIdRef.current) {
        setLoadingBreakdown(false)
      }
    }
  }, [breakdownData, generateBreakdownForItem, readExistingBreakdown, resumePendingBreakdown])

  useEffect(() => {
    breakdownDataRef.current = breakdownData
  }, [breakdownData])

  useEffect(() => {
    loadingBreakdownRef.current = loadingBreakdown
  }, [loadingBreakdown])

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

  // Keep refs in sync with state for onViewableItemsChanged callback
  useEffect(() => {
    itemsRef.current = items
  }, [items])

  useEffect(() => {
    currentIndexRef.current = currentIndex
  }, [currentIndex])

  const viewConfig = useMemo(() => ({ itemVisiblePercentThreshold: 80 }), [])

  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    if (viewableItems && viewableItems.length > 0) {
      const top = viewableItems[0]
      if (typeof top.index === 'number') {
        const newIndex = top.index
        const newItem = itemsRef.current[newIndex]  // Use ref instead of closure
        const currentIndex = currentIndexRef.current   // Use ref instead of closure

        // Track reel swipe
        if (newItem && newIndex !== currentIndex) {
          const direction = newIndex > currentIndex ? 'up' : 'down'
          Analytics.reelSwipe(direction, newItem.id, newIndex)
        }

        setCurrentIndex(newIndex)
        // Keep practice mode on when switching videos (don't turn it off)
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
        
        // Reset practice mode settings when switching videos (but keep practice mode on)
        setPlaybackSpeed(1.0)
        setShowTrimMode(false)
        setIsLooping(false)
        setIsMirrored(false)
        setShowSpeedModal(false)
        // Reset seeking state (drag states are managed inside ReelCard and reset via useEffect)
        setIsSeeking(false)
        // Ensure voice assistant is stopped when switching videos
        stopVoiceAssistant()
        // Reset breakdown data when switching videos
        breakdownRequestIdRef.current += 1
        setBreakdownData(null)
        setShowStepsList(false)
        setLoadingBreakdown(false)
        setBreakdownStatusText('')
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

  // High-precision seeking - optimized for smooth performance
  const seekToTimestamp = useCallback((timestamp: number, tolerance: number = 0, videoRef?: any, playbackSpeed?: number) => {
    if (seekTimeout.current) {
      clearTimeout(seekTimeout.current)
    }

    // Immediate visual update for responsiveness
    const clampedTimestamp = Math.max(0, timestamp)
    setCurrentTime(clampedTimestamp)

    // Small delay for actual video seek to batch operations
    seekTimeout.current = setTimeout(() => {
      try {
        if (videoRef && videoRef.current) {
          // For react-native-video, the rate prop handles speed changes automatically
          // We don't need to manually reapply rate after seeking - the component's rate prop will handle it
          // However, we need to ensure the seek happens cleanly
          if (Platform.OS === 'ios') {
            videoRef.current.seek(clampedTimestamp, tolerance)
          } else {
            videoRef.current.seek(clampedTimestamp)
          }
          
          // Note: react-native-video automatically maintains the rate prop value
          // No need to manually reapply rate - the Video component's rate prop will handle it
          // The rate prop is already set on the Video component, so it will persist after seek
        }
      } catch (error) {
        console.error('❌ Seek failed:', error)
      }
    }, 5) // Reduced from 10ms for faster response
  }, [])

  // Enhanced seek handlers for slider - optimized for smooth dragging
  const onSeek = useCallback((value: number) => {
    // Update time immediately for smooth visual feedback
    setCurrentTime(value)
  }, [])

  const onSeekStart = useCallback(() => {
    setIsSeeking(true)
  }, [])

  const onSeekComplete = useCallback((value: number, videoRef?: any) => {
    setIsSeeking(false)
    // Seek immediately on complete for responsive feel
    if (videoRef && videoRef.current) {
      try {
        const clampedValue = Math.max(0, Math.min(value, videoDuration))
        if (Platform.OS === 'ios') {
          videoRef.current.seek(clampedValue, 0)
        } else {
          videoRef.current.seek(clampedValue)
        }
        setCurrentTime(clampedValue)
      } catch (error) {
        console.error('❌ Seek failed:', error)
      }
    }
  }, [videoDuration])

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
        seekToTimestamp(loopStartTime, 0, { current: currentVideoRef }, playbackSpeed)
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
      // Poses already extracted - open AI recording overlay directly
      setShowAIRecordingOverlay(true)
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
      
      // Open AI recording overlay directly (no need for ready modal anymore)
      setShowAIRecordingOverlay(true)
      // Close recording options modal if it's open
      setShowRecordingOptionsModal(false)
      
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
      // Track Learn button click
      const currentItem = items[currentIndex]
      Analytics.learnButtonClick(currentItem?.id, fromScreen || 'video_reel')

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
    // Track AI recording button click
    Analytics.aiRecordingClick('video_reel')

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
    
    // In practice mode, show options modal
    if (practiceOn) {
      setShowRecordingOptionsModal(true)
    } else {
      // In non-practice mode, directly open recording overlay
      Analytics.recordingClick('video_reel')
      setShowRecordingOverlay(true)
    }
  }, [handleGuestRestriction, practiceOn])

  // Handler for "Just Record" option
  const handleJustRecord = useCallback(() => {
    Analytics.recordingClick('video_reel')
    setShowRecordingOverlay(true)
  }, [])

  // Handler for "Record with AI Feedback" option
  const handleRecordWithAIFeedback = useCallback(async () => {
    if (aiRecordLoading) return
    
    // Track AI recording button click
    Analytics.aiRecordingClick('video_reel')

    // If we already have poses, open AI recording overlay directly
    if (extractedPoses && extractedPoses.length > 0) {
      setShowAIRecordingOverlay(true)
      setShowRecordingOptionsModal(false)
      return
    }
    
    // Start pose extraction (modal will show loading state)
    // Don't close modal yet - let it show loading
    await handleAIRecordPress()
    // After extraction completes, handleAIRecordPress will open the overlay
    // Close modal when overlay opens (handled in handleAIRecordPress via setShowAIRecordingOverlay)
    setShowRecordingOptionsModal(false)
  }, [aiRecordLoading, extractedPoses, handleAIRecordPress])

  // 3D mode toggle — silently extracts poses, never opens the AI recording overlay
  const toggle3DPlayground = useCallback(async () => {
    // If poses are ready, just toggle visibility
    if (extractedPoses && extractedPoses.length > 0) {
      setShow3DPlayground(!show3DPlayground)
      return
    }
    if (aiRecordLoading) return
    const currentVideo = items[currentIndex]
    if (!currentVideo?.videoUrl) return
    try {
      setAiRecordLoading(true)
      const poses = await extractPosesFromNativeVideo(currentVideo.videoUrl, {
        segmentStart: 0,
        segmentEnd: videoDuration > 0 ? videoDuration : undefined,
        frameRate: 30,
      })
      if (poses.length > 0) {
        setExtractedPoses(poses)
        setShow3DPlayground(true)
      }
    } catch {
      // silent — user can retry
    } finally {
      setAiRecordLoading(false)
    }
  }, [aiRecordLoading, items, currentIndex, extractedPoses, show3DPlayground, videoDuration, setExtractedPoses, setAiRecordLoading, setShow3DPlayground])

  // Rhythm Drill handler - Get BPM from API and navigate to RhythmSense
  const handleRhythmDrillPress = useCallback(async () => {
    if (rhythmDrillLoading) return // Prevent multiple calls
    if (handleGuestRestriction()) return

    const currentVideo = items[currentIndex]
    if (!currentVideo?.sessionId) {
      Alert.alert('Session ID Missing', 'Unable to start rhythm drill. Session ID not available.')
      return
    }

    try {
      setRhythmDrillLoading(true)
      
      const token = await getToken()
      if (!token) {
        Alert.alert('Authentication Required', 'Please log in to use rhythm drill.')
        setRhythmDrillLoading(false)
        return
      }

      console.log('🎵 Starting rhythm drill for session:', currentVideo.sessionId)
      const response = await getSessionBPM(token, currentVideo.sessionId)
      
      if (response?.success && response?.bpm) {
        console.log('✅ BPM received:', response.bpm)
        // Track Rhythm Sense click
        Analytics.rhythmSenseClick('rhythm_drill_video_reel')
        // Navigate to RhythmSense with BPM parameter
        ;(navigation as any).navigate('RhythmSense', { bpm: response.bpm })
      } else {
        throw new Error(response?.error_message || 'Failed to get BPM')
      }
    } catch (error: any) {
      console.error('❌ Error getting session BPM:', error)
      Alert.alert(
        'Rhythm Drill Error',
        error.message || 'Failed to start rhythm drill. Please try again.',
        [{ text: 'OK' }]
      )
    } finally {
      setRhythmDrillLoading(false)
    }
  }, [rhythmDrillLoading, handleGuestRestriction, items, currentIndex, navigation])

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

  useFocusEffect(
    useCallback(() => {
      if (!currentItem || breakdownDataRef.current || loadingBreakdownRef.current) {
        return undefined
      }

      const sessionId = getSessionIdForItem(currentItem)
      const pendingBreakdownJob = getPendingBreakdownJob(sessionId)
      if (!pendingBreakdownJob) {
        return undefined
      }

      setAnalysisProgress((current) => Math.max(current, getAsyncJobProgress(pendingBreakdownJob.status || 'queued')))
      setBreakdownStatusText(
        pendingBreakdownJob.status === 'processing'
          ? 'Resuming breakdown generation...'
          : 'Breakdown still processing in background...',
      )

      const timeoutId = setTimeout(() => {
        void handleBreakdownRequest(currentItem)
      }, 0)

      return () => {
        clearTimeout(timeoutId)
      }
    }, [currentItem, handleBreakdownRequest]),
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

  // Handler for step selection that updates loop times
  const handleStepsSelect = useCallback((stepNumbers: number[]) => {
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
          seekToTimestamp(startTime, 0, { current: currentVideoRef }, playbackSpeed)
        }
      }
    } else if (stepNumbers.length === 0) {
      // Clear loop settings when no steps selected
      setShowTrimMode(false)
      setIsLooping(false)
      setLoopStartTime(0)
      setLoopEndTime(videoDuration)
    }
  }, [breakdownData, items, currentIndex, videoDuration, playbackSpeed, seekToTimestamp])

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
        // Always update currentTime from video progress for smooth slider/badge updates
        // Only skip if actively seeking (user is dragging slider thumb)
        // Note: Drag state is checked inside onVideoProgressWithLoop via isDraggingRef
        if (!isSeeking) {
          const newTime = data?.currentTime || 0
          // Use requestAnimationFrame for smoother UI updates
          if (typeof requestAnimationFrame !== 'undefined') {
            requestAnimationFrame(() => {
              // Ensure we have valid duration before updating
              if (videoDuration > 0 && newTime >= 0 && newTime <= videoDuration) {
                setCurrentTime(newTime)
              } else if (videoDuration === 0 && newTime >= 0) {
                // Allow updates even if duration not yet loaded
                setCurrentTime(newTime)
              }
            })
          } else {
            // Fallback for platforms without requestAnimationFrame
            if (videoDuration > 0 && newTime >= 0 && newTime <= videoDuration) {
              setCurrentTime(newTime)
            } else if (videoDuration === 0 && newTime >= 0) {
              setCurrentTime(newTime)
            }
          }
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
      breakdownStatusText={breakdownStatusText}
      loadingBreakdown={loadingBreakdown}
      selectedSteps={selectedSteps}
      onStepsSelect={handleStepsSelect}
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
        void handleBreakdownRequest(item)
      }}
      theme={theme}
      fromScreen={fromScreen}
      aiRecordLoading={aiRecordLoading}
      extractedPoses={extractedPoses}
      setShowAIReadyModal={setShowAIReadyModal}
      handleAIRecordPress={handleAIRecordPress}
      handleAIRecordButtonPress={handleAIRecordButtonPress}
      rhythmDrillLoading={rhythmDrillLoading}
      handleRhythmDrillPress={handleRhythmDrillPress}
      handleRecordButtonPress={handleRecordButtonPress}
      show3DPlayground={show3DPlayground}
      onToggle3DPlayground={toggle3DPlayground}
      />
    )
  }, [currentIndex, pausedByUser, showRecordingOverlay, showAIRecordingOverlay, setShowAIRecordingOverlay, muted, showMuteIcon, practiceOn, playbackSpeed, showSpeedModal, videoDuration, currentTime, isSeeking, showTrimMode, isLooping, loopStartTime, loopEndTime, isMirrored, navigation, theme, getLearningPlaygroundScreen, likeBusy, likedMap, likeCountMap, breakdownData, loadingBreakdown, fromScreen, firstVideoReady, isCallActive, isUserSpeaking, isAssistantSpeaking, isConnecting, handleToggleMute, handleTogglePause, stopVoiceAssistant, toggleVoiceAssistant, aiRecordLoading, extractedPoses, setShowAIReadyModal, handleAIRecordPress, handleAIRecordButtonPress, rhythmDrillLoading, handleRhythmDrillPress, selectedSteps, handleStepsSelect, show3DPlayground, toggle3DPlayground])

  // Generate random "tried this" count for each video (based on item ID for consistency)
  const getTriedThisCount = useCallback((itemId: string) => {
    // Use item ID as seed for consistent count per video
    const hash = itemId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
    return Math.floor((hash % 40) + 1) // Return 1-100
  }, [])

  // Format selected steps text for display
  const formatSelectedStepsText = useCallback((steps: number[]) => {
    if (steps.length === 0) return ''
    if (steps.length === 1) return `Step ${steps[0]}`
    
    // Sort steps to get min and max
    const sortedSteps = [...steps].sort((a, b) => a - b)
    const firstStep = sortedSteps[0]
    const lastStep = sortedSteps[sortedSteps.length - 1]
    
    // Check if steps are consecutive
    const isConsecutive = sortedSteps.every((step, index) => {
      return index === 0 || step === sortedSteps[index - 1] + 1
    })
    
    if (isConsecutive) {
      return `Steps ${firstStep} - ${lastStep}`
    } else {
      // Non-consecutive steps - show range
      return `Steps ${firstStep} - ${lastStep}`
    }
  }, [])

  // Show loading screen while fetching feed OR waiting for first video
  // For user content mode, also check if we have items - if no items, don't show loading
  const isLoading = (!isUserContentMode && feedInitialLoading) || (isUserContentMode && items.length > 0 && !firstVideoReady)

  return (
    <View style={{ flex: 1, backgroundColor: 'black' }}>
      <StatusBar barStyle="light-content" hidden />
      {/* <RhythmSensePrompt onLaunch={() => (navigation as any).navigate('RhythmSense')} /> */}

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

      {/* Step Indicator Chip - shown when practice mode is on and steps are selected */}
      {practiceOn && !isLoading && selectedSteps.length > 0 && (
        <View style={{ 
          position: 'absolute', 
          top: 96, 
          left: 0,
          right: 0,
          zIndex: 10,
          alignItems: 'center',
        }}>
          <BlurView
            intensity={80}
            tint="dark"
            style={{
              paddingHorizontal: 16,
              paddingVertical: 8,
              borderRadius: 20,
              overflow: 'hidden',
              backgroundColor: 'rgba(0, 0, 0, 0.6)',
            }}
          >
            <Text style={{
              color: '#FFFFFF',
              fontSize: 14,
              fontWeight: '700',
              letterSpacing: 0.3,
            }}>
              {formatSelectedStepsText(selectedSteps)}
            </Text>
          </BlurView>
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
        scrollEnabled={!show3DPlayground}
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
        onStepsSelect={handleStepsSelect}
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
            seekToTimestamp(startTime, 0, { current: currentVideoRef }, playbackSpeed)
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
                  setShowRecordingOptionsModal(false)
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

      {/* Recording Options Modal */}
      <RecordingOptionsModal
        visible={showRecordingOptionsModal}
        onClose={() => setShowRecordingOptionsModal(false)}
        onSelectJustRecord={handleJustRecord}
        onSelectWithAIFeedback={handleRecordWithAIFeedback}
        aiFeedbackLoading={aiRecordLoading}
        theme={theme}
      />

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
          Analytics.rhythmSenseClick('add_content_modal')
          ;(navigation as any).navigate('RhythmSense')
        }}
      />
    </View>
  )
}

// Voice Visualizer Chip Component - Shows at top when voice AI is active
function ReelCard({ item, isActive, showRecordingOverlay, setShowRecordingOverlay, setShowAIRecordingOverlay, onTogglePause, onLike, onBreakdown, likeCount, liked, onToggleMute, muted, showMuteIcon, onShowMuteIcon, practiceOn, onPracticeToggle, playbackSpeed, showSpeedModal, videoDuration, currentTime, isSeeking, onSpeedChange, onToggleSpeedModal, onVideoProgress, onVideoLoad, onSeek, onSeekStart, onSeekComplete, formatTime, formatCurrentTime, formatTotalDuration, seekToTimestamp, showTrimMode, isLooping, loopStartTime, loopEndTime, toggleTrimMode, toggleLoop, updateTrimRange, isMirrored, toggleMirror, isCallActive, isUserSpeaking, isAssistantSpeaking, isConnecting, sessionState, toggleVoiceAssistant, shouldDuckVideoAudio, duckingLevel, videoRefs, navigation, theme, breakdownData, breakdownStatusText, loadingBreakdown, fromScreen, handleGuestRestriction, onRecordPress, showGuestModal, setShowGuestModal, profileUserIdFromRoute, triedThisCount, aiRecordLoading, extractedPoses, setShowAIReadyModal, handleAIRecordPress, handleAIRecordButtonPress, rhythmDrillLoading, handleRhythmDrillPress, selectedSteps, onStepsSelect, handleRecordButtonPress, show3DPlayground, onToggle3DPlayground }: { item: ReelItem; isActive: boolean; showRecordingOverlay: boolean; setShowRecordingOverlay: (show: boolean) => void; setShowAIRecordingOverlay: (show: boolean) => void; onTogglePause: () => void; onLike: () => void; onBreakdown: () => void; likeCount: number; liked: boolean; onToggleMute: () => void; muted: boolean; showMuteIcon: boolean; onShowMuteIcon: (show: boolean) => void; practiceOn: boolean; onPracticeToggle: () => void; playbackSpeed: number; showSpeedModal: boolean; videoDuration: number; currentTime: number; isSeeking: boolean; onSpeedChange: (speed: number) => void; onToggleSpeedModal: () => void; onVideoProgress: (data: any) => void; onVideoLoad: (data: any) => void; onSeek: (value: number) => void; onSeekStart: () => void; onSeekComplete: (value: number, videoRef?: any) => void; formatTime: (seconds: number) => string; formatCurrentTime: (seconds: number) => string; formatTotalDuration: (seconds: number) => string; seekToTimestamp: (timestamp: number, tolerance?: number, videoRef?: any, playbackSpeed?: number) => void; showTrimMode: boolean; isLooping: boolean; loopStartTime: number; loopEndTime: number; toggleTrimMode: () => void; toggleLoop: () => void; updateTrimRange: (start: number, end: number) => void; isMirrored: boolean; toggleMirror: () => void; isCallActive: boolean; isUserSpeaking: boolean; isAssistantSpeaking: boolean; isConnecting: boolean; sessionState: import('@/hooks/usePracticeVoiceAssistant').VoiceSessionState; toggleVoiceAssistant: () => Promise<void>; shouldDuckVideoAudio: boolean; duckingLevel: number; videoRefs: React.MutableRefObject<{ [key: string]: any }>; navigation: any; theme: any; breakdownData: any; breakdownStatusText: string; loadingBreakdown: boolean; fromScreen?: string; handleGuestRestriction: () => boolean; onRecordPress: () => void; showGuestModal: boolean; setShowGuestModal: (show: boolean) => void; profileUserIdFromRoute?: string; triedThisCount: number; aiRecordLoading: boolean; extractedPoses: PoseLandmarks[] | null; setShowAIReadyModal: (show: boolean) => void; handleAIRecordPress: () => Promise<void>; handleAIRecordButtonPress: () => Promise<void>; rhythmDrillLoading: boolean; handleRhythmDrillPress: () => Promise<void>; selectedSteps: number[]; onStepsSelect: (stepNumbers: number[]) => void; handleRecordButtonPress: () => void; show3DPlayground: boolean; onToggle3DPlayground: () => Promise<void> }) {
  const { bottom: safeAreaBottom } = useSafeAreaInsets()
  // Tab bar height matches DemoNavigator: safeAreaBottom + 48
  // iOS: safeAreaBottom is typically 34, so tab bar = 34 + 48 = 82px
  // Android: safeAreaBottom is typically 0, so tab bar = 0 + 48 = 48px
  const tabBarHeight = safeAreaBottom + 48
  // Bottom offset for buttons: use fixed 56px on Android (just above 48px tab bar + 8px padding)
  // On iOS, use tabBarHeight + 4 to account for safe area
  const bottomButtonsOffset = Platform.OS === 'ios' ? (tabBarHeight + 4) : 24
  // Bottom offset for user info (avatar, name, description): above the buttons
  // Buttons are ~52px tall, so add that plus some spacing
  const bottomUserInfoOffset = bottomButtonsOffset + 60
  // Bottom offset for practice mode controls: above the buttons
  const bottomPracticeControlsOffset = bottomButtonsOffset + 56
  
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

  // Note: Video rate is handled by the rate prop on the Video component
  // No need for manual rate updates - react-native-video handles this automatically
  // The rate prop change will trigger the video to update its playback speed

  // Reset drag state when video changes
  useEffect(() => {
    isDraggingRef.current = false
  }, [item.id])


  // UI state
  const [showPlayPauseIcon, setShowPlayPauseIcon] = useState(false)
  const [reportVisible, setReportVisible] = useState(false)
  const [actionsVisible, setActionsVisible] = useState(false)
  const [blockVisible, setBlockVisible] = useState(false)

  // Track drag state for progress handler (used by TrimModeTimeline)
  const isDraggingRef = useRef(false)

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

  // Enhanced video progress handler with loop logic - optimized for smooth updates
  const onVideoProgressWithLoop = useCallback((data: any) => {
    // Don't update progress while dragging current time or seeking to prevent glitches
    if (isDraggingRef.current || isSeeking) {
      return
    }
    
    // Always update currentTime from video progress for smooth updates
    // This ensures slider and badges update smoothly during playback
    const newCurrentTime = data?.currentTime || 0
    
    // Call the parent's onVideoProgress to update currentTime
    onVideoProgress(data)
    
    // Handle looping logic with segment boundary awareness
    if (isLooping && loopEndTime > 0 && loopStartTime >= 0 && videoDuration > 0) {
      // Dynamic tolerance based on playback speed - faster speeds need larger tolerance
      // to account for progress callback delays and potential overshoot
      const baseTolerance = 0.15 // 150ms base tolerance
      const speedMultiplier = Math.max(1, playbackSpeed) // At least 1x
      const tolerance = baseTolerance * speedMultiplier
      
      // Case 1: We're past the segment end → loop back to start
      // Check both: approaching end (within tolerance) and overshoot (past end)
      if (newCurrentTime >= loopEndTime - tolerance || newCurrentTime > loopEndTime) {
        // Immediately seek back to start to prevent video from continuing past end
        seekToTimestamp(loopStartTime, 0, videoRef, playbackSpeed)
        return // Exit early to prevent multiple seeks
      }
      // Case 2: We're before the segment start → seek forward to start
      // Special handling when loopStartTime is 0: only seek if significantly before 0
      // (to avoid getting stuck in seek loop due to floating point precision issues)
      else if (loopStartTime === 0) {
        // Only seek if we're significantly negative (more than just rounding error)
        // This prevents infinite seek loops when video reports -0.001 or similar
        if (newCurrentTime < -0.05) {
          seekToTimestamp(loopStartTime, 0, videoRef, playbackSpeed)
          return // Exit early to prevent multiple seeks
        }
      } else if (newCurrentTime < loopStartTime - tolerance) {
        // For non-zero start times, use normal tolerance check
        seekToTimestamp(loopStartTime, 0, videoRef, playbackSpeed)
        return // Exit early to prevent multiple seeks
      }
      // Case 3: We're within the segment → continue playing normally
    }
  }, [isSeeking, isLooping, loopStartTime, loopEndTime, videoDuration, onVideoProgress, seekToTimestamp, playbackSpeed])

  // Callback to notify when dragging starts/stops (used by TrimModeTimeline)
  const handleDragStateChange = useCallback((isDragging: boolean) => {
    isDraggingRef.current = isDragging
  }, [])

  // Handle video end event - safety net for looping with speed changes
  // This catches edge cases where progress callbacks might miss the end time
  // Note: onEnd fires when video reaches actual end, but we check loopEndTime to be safe
  const handleVideoEnd = useCallback(() => {
    // Only handle end if we're in looping mode with a trimmed section
    // This is a safety net - the progress handler should catch this first
    if (isLooping && loopEndTime > 0 && loopStartTime >= 0 && videoDuration > 0) {
      // Check if we're past the loop end time (safety check)
      // If currentTime is past loopEndTime, seek back to start
      if (currentTime >= loopEndTime) {
        seekToTimestamp(loopStartTime, 0, videoRef, playbackSpeed)
      }
    }
  }, [isLooping, loopStartTime, loopEndTime, videoDuration, currentTime, seekToTimestamp, playbackSpeed])

  return (
    <View style={{ height: SCREEN_HEIGHT, width: SCREEN_WIDTH, backgroundColor: 'black' }}>
      {/* 3D Playground — replaces video when 3D mode is active */}
      {show3DPlayground && extractedPoses && extractedPoses.length > 0 && (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 2 }}>
          <DanceBuddy3DPlayground
            poses={extractedPoses}
            currentTime={currentTime}
            isPlaying={isActive}
            playbackSpeed={playbackSpeed}
            isLooping={isLooping}
            loopStart={loopStartTime}
            loopEnd={loopEndTime}
            isMirrored={isMirrored}
          />
        </View>
      )}

      {/* Video fills the entire card - tab bar overlays on top */}
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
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
          onEnd={handleVideoEnd}
        />
      </View>
      
      {/* Touch overlay for play/pause - positioned above video but below UI controls */}
      {/* On Android, TouchableWithoutFeedback is more reliable than Pressable */}
      <TouchableWithoutFeedback onPress={handleTap}>
        <View 
          style={{ 
            position: 'absolute', 
            top: 0, 
            left: 0, 
            right: 0, 
            bottom: 0,
            zIndex: Platform.OS === 'android' ? 5 : 1, // Higher on Android to ensure it's above video
          }}
        />
      </TouchableWithoutFeedback>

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
      {/* {practiceOn && showTrimMode && (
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
              Loop Mode On
            </Text>
          </BlurView>
        </View>
      )} */}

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

      {/* Floating L and R indicators - shown when practice mode is on */}
      {practiceOn && (
        <>
          {/* Left indicator - shows L when mirrored, R when not mirrored */}
          <View
            style={{
              position: 'absolute',
              left: 22,
              top: SCREEN_HEIGHT * 0.6, // Position above the middle of the screen
              zIndex: 1, // Behind controls but above video
              pointerEvents: 'none',
              

            }}
          >
            <Text
              style={{
                fontSize: 52,
                fontWeight: '900',
                color: '#FFFFFF',
                textShadowColor: 'rgba(0, 0, 0, 0.75)',
                textShadowOffset: { width: 2, height: 2 },
                textShadowRadius: 4,
                letterSpacing: 2,
              }}
            >
              {isMirrored ? 'L' : 'R'}
            </Text>
            
          </View>

          {/* Right indicator - shows R when mirrored, L when not mirrored */}
          <View
            style={{
              position: 'absolute',
              right: 22,
              top: SCREEN_HEIGHT * 0.6, // Position above the middle of the screen
              zIndex: 0, // Behind controls but above video
              pointerEvents: 'none',
            }}
          >
            <Text
              style={{
                fontSize: 52,
                fontWeight: '900',
                color: '#FFFFFF',
                textShadowColor: 'rgba(0, 0, 0, 0.75)',
                textShadowOffset: { width: 2, height: 2 },
                textShadowRadius: 4,
                letterSpacing: 2,
              }}
            >
              {isMirrored ? 'R' : 'L'}
            </Text>
          </View>
        </>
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
          onRecordPress={onRecordPress}
          onRhythmDrillPress={handleRhythmDrillPress}
          rhythmDrillLoading={rhythmDrillLoading}
          on3DPress={onToggle3DPlayground}
          is3DActive={show3DPlayground}
          is3DLoading={aiRecordLoading}
          theme={theme}
        />
      )}

      {/* Practice Mode Video Controls and Progress Bar - Always show when practice mode is on */}
      {practiceOn && (
        <View style={{ position: 'absolute', left: 12, right: 12, bottom: bottomPracticeControlsOffset }}>
          {/* Show normal progress bar when not in trim mode */}
          {!showTrimMode && (
            <VideoProgressBar
              currentTime={currentTime}
              videoDuration={videoDuration}
              isSeeking={isSeeking}
              onSeek={onSeek}
              onSeekStart={onSeekStart}
              onSeekComplete={onSeekComplete}
              formatCurrentTime={formatCurrentTime}
              formatTotalDuration={formatTotalDuration}
              theme={theme}
              videoRef={videoRef}
            />
          )}

          {/* Professional Trim Handles - shown when in trim mode */}
          {showTrimMode && (
            <TrimModeTimeline
              currentTime={currentTime}
              videoDuration={videoDuration}
              loopStartTime={loopStartTime}
              loopEndTime={loopEndTime}
              isSeeking={isSeeking}
              onSeek={onSeek}
              updateTrimRange={updateTrimRange}
              formatCurrentTime={formatCurrentTime}
              formatTotalDuration={formatTotalDuration}
              theme={theme}
              videoRef={videoRef}
              onTogglePause={onTogglePause}
              isActive={isActive}
              onDragStateChange={handleDragStateChange}
            />
          )}
        </View>
      )}

      {/* Unified bottom buttons - 2 buttons in non-practice mode (Rhythm Drill + Learn), 2 buttons in practice mode (Select Steps + AI Record) */}
      <View style={{ position: 'absolute', left: 12, right: 12, bottom: bottomButtonsOffset, flexDirection: 'row', gap: practiceOn ? 8 : 12, zIndex: 100 }}>
        {/* Rhythm Drill button - only shown in non-practice mode */}
        {!practiceOn && (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={handleRhythmDrillPress}
            disabled={rhythmDrillLoading}
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              paddingVertical: 14,
              borderRadius: 12,
              backgroundColor: 'rgba(76, 76, 76, 0.25)',
              flexDirection: 'row',
              gap: 8,
              opacity: rhythmDrillLoading ? 0.8 : 1,
            }}
          >
            <MaterialIcons name="music-note" size={20} color='#FFFFFF' />

            {rhythmDrillLoading ? (
              <>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 14 }}>
                  Setting Up
                </Text>
              </>
            ) : (
              <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 14 }}>
                Rhythm Drill
              </Text>
            )}
          </TouchableOpacity>
        )}

        {/* Speed button - only shown in practice mode */}
        {practiceOn && (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={onToggleSpeedModal}
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              paddingVertical: 10,
              borderRadius: 12,
              backgroundColor: playbackSpeed !== 1.0 ? theme.colors.tint : 'rgba(76, 76, 76, 0.25)',
              flexDirection: 'row',
              gap: 6,
            }}
          >
            <MaterialIcons name="timer" size={16} color='#FFFFFF' />
            <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 12 }}>
              {playbackSpeed}x
            </Text>
          </TouchableOpacity>
        )}

        {/* Record/Learn button - different behavior in practice vs non-practice mode */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={practiceOn ? onRecordPress : handleAIRecordButtonPress}
          disabled={aiRecordLoading}
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: practiceOn ? 10 : 14,
            borderRadius: 12,
            backgroundColor: aiRecordLoading ? 'rgba(76, 76, 76, 0.25)' : (practiceOn ? 'rgba(0, 0, 0, 0.8)' : colors.tint),
            flexDirection: 'row',
            gap: practiceOn ? 6 : 8,
            opacity: aiRecordLoading ? 0.8 : 1,
            overflow: practiceOn ? 'visible' : 'hidden',
          }}
        >
          {/* Shimmer overlay - only in non-practice mode */}
          {!practiceOn && (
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
          )}
          
          {aiRecordLoading ? (
            <>
              <ActivityIndicator size="small" color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: practiceOn ? 12 : 14 }}>
              Setting Up..
              </Text>
            </>
          ) : (
            <>
              <MaterialIcons 
                name={practiceOn ? "fiber-manual-record" : "auto-awesome"} 
                size={practiceOn ? 16 : 20} 
                color={practiceOn ? '#E1002D' : '#FFFFFF'} 
              />
              <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: practiceOn ? 12 : 14 }}>
                {!practiceOn ? "Learn" : "Record"}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Step Selector or Select Steps Button - shown when practice mode is on */}
      {practiceOn && (
        <View style={{ 
          position: 'absolute', 
          left: 12, 
          right: 12, 
          bottom: bottomButtonsOffset - 60, // Position above the bottom buttons
          zIndex: 100,
        }}>
          {/* Show Horizontal Step Selector when breakdown data exists */}
          {breakdownData?.steps && breakdownData.steps.length > 0 ? (
            <HorizontalStepSelector
              steps={breakdownData.steps}
              selectedSteps={selectedSteps}
              onStepsSelect={onStepsSelect}
              theme={theme}
            />
          ) : (
            /* Show Select Steps button when breakdown data is not available */
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={onBreakdown}
              disabled={loadingBreakdown}
              style={{
                width: '100%',
                alignItems: 'center',
                justifyContent: 'center',
                paddingVertical: 12,
                borderRadius: 12,
                backgroundColor: theme.colors.tint,
                flexDirection: 'row',
                gap: 6,
                opacity: loadingBreakdown ? 0.8 : 1,
              }}
            >
              {loadingBreakdown ? (
                <>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 14 }}>
                    {breakdownStatusText || 'Loading...'}
                  </Text>
                </>
              ) : (
                <>
                  <MaterialIcons name="format-list-numbered" size={18} color='#FFFFFF' />
                  <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 14 }}>
                    Select Steps
                  </Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Bottom-left info raised a bit above CTAs - hidden in practice mode */}
      {!practiceOn && (
        <View style={{ 
          position: 'absolute', 
          left: 12, 
          right: 84, 
          bottom: bottomUserInfoOffset,
          zIndex: 10,
          elevation: Platform.OS === 'android' ? 10 : 0,
        }}>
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
