import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react'
import { View, ActivityIndicator, Animated, LayoutAnimation, Platform, TextStyle, ViewStyle, useColorScheme, ScrollView, RefreshControl, useWindowDimensions, FlatList, Dimensions, Modal, StyleSheet, Alert, TouchableWithoutFeedback, Linking } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { FeedCard } from '@/components/FeedCard'
import { FeedHeader } from '@/components/FeedHeader'
import { Tabs } from '@/components/Toggle/Tabs'
import { Button } from '@/components/Button'
import { ListItem } from '@/components/ListItem'
import { Text } from '@/components/Text'
import { SessionActivityCard } from '@/components/SessionActivityCard'
import { BreakdownActivityCard } from '@/components/BreakdownActivityCard'
import { ChallengeActivityCard } from '@/components/ChallengeActivityCard'
import { useAuth } from '@/context/AuthContext'
import { useAppTheme } from '@/theme/context'
import { getUserData, getToken } from '@/infra/storage/tokenStorage'
import { getUserStats, getHeatmapData, getUserInfo } from '@/infra/api/endpoints/auth.api'
import { getUserHistory, getActivityCounts } from '@/infra/api/endpoints/feed.api'
import { getFollowers, getFollowing, followUser, unfollowUser } from '@/infra/api/endpoints/follow.api'
import { WeeklyActivityHeatmap } from '@/components/WeeklyActivityHeatmap'
import * as Application from 'expo-application'
import { $styles } from '@/theme/styles'
import { AutoImage } from '@/components/AutoImage'
import { Icon } from '@/components/Icon'
import { MaterialIcons } from '@expo/vector-icons'
import { useNavigation } from '@react-navigation/native'
import { TouchableOpacity } from 'react-native'
import { VideoPlayer } from '@/components/VideoPlayer.native'
import { ResizeMode, Video, AVPlaybackStatus } from 'expo-av'
import { VideoDimensions } from '@/utils/videoHelpers'
import { AutoCutJobResponse, listAutoCutJobs } from '@/infra/api/endpoints/autocut.api'

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window')
const AUTO_CUT_PAGE_SIZE = 20

// Helper function to get optimal modal size based on video dimensions (copied from FeedCard)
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

export const ActivitiesScreen = () => {
  const windowDimensions = useWindowDimensions()
  const isDesktop = windowDimensions.width >= 1024
  const [tab, setTab] = useState(0) // 0: Progress, 1: Activities, 2: AutoCut
  const [userData, setUserData] = useState<any | null>(null)
  const [userStats, setUserStats] = useState<any | null>(null)
  const [statsError, setStatsError] = useState<string | null>(null)
  const [historyData, setHistoryData] = useState<any | null>(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [selectedActivityType, setSelectedActivityType] = useState<'all' | 'session' | 'breakdown' | 'challenge'>('session')
  const [activityCounts, setActivityCounts] = useState<any | null>(null)
  const [countsLoading, setCountsLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [heatmapData, setHeatmapData] = useState<any[]>([])
  const [heatmapLoading, setHeatmapLoading] = useState(false)
  const [heatmapError, setHeatmapError] = useState<string | null>(null)
  const [profileRefreshing, setProfileRefreshing] = useState(false)
  const [followersCount, setFollowersCount] = useState<number>(0)
  const [followingCount, setFollowingCount] = useState<number>(0)
  const [showFollowModal, setShowFollowModal] = useState(false)
  const [followModalType, setFollowModalType] = useState<'followers' | 'following'>('followers')
  const [followModalLoading, setFollowModalLoading] = useState(false)
  const [followModalError, setFollowModalError] = useState<string | null>(null)
  const [followUsers, setFollowUsers] = useState<any[]>([])
  const [autoCutJobs, setAutoCutJobs] = useState<AutoCutJobResponse[]>([])
  const [autoCutLoading, setAutoCutLoading] = useState(false)
  const [autoCutLoadingMore, setAutoCutLoadingMore] = useState(false)
  const [autoCutRefreshing, setAutoCutRefreshing] = useState(false)
  const [autoCutError, setAutoCutError] = useState<string | null>(null)
  const [autoCutHasMore, setAutoCutHasMore] = useState(true)
  const [autoCutLoaded, setAutoCutLoaded] = useState(false)
  const sheetTranslateY = useRef(new Animated.Value(0)).current
  const SHEET_MAX_HEIGHT = SCREEN_HEIGHT * 0.8 // cap at 4/5 of screen height
  const CLOSE_THRESHOLD = 100
  const panResponder = useRef(
    require('react-native').PanResponder.create({
      onMoveShouldSetPanResponder: (_: any, gesture: any) => Math.abs(gesture.dy) > 8,
      onPanResponderMove: (_: any, gesture: any) => {
        // Only allow dragging down to close; do not expand beyond max height
        const clamped = Math.max(0, Math.min(gesture.dy, SCREEN_HEIGHT))
        sheetTranslateY.setValue(clamped)
      },
      onPanResponderRelease: (_: any, gesture: any) => {
        if (gesture.dy > CLOSE_THRESHOLD) {
          // Close
          Animated.timing(sheetTranslateY, { toValue: SCREEN_HEIGHT, duration: 180, useNativeDriver: true }).start(() => {
            sheetTranslateY.setValue(0)
            setShowFollowModal(false)
          })
        } else {
          // Snap back to resting position
          Animated.spring(sheetTranslateY, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start()
        }
      },
    })
  ).current
  
  // Video modal state (copied from FeedCard)
  const [showVideo, setShowVideo] = useState(false)
  const [selectedVideo, setSelectedVideo] = useState<any | null>(null)
  const [paused, setPaused] = useState(false)
  const [muted, setMuted] = useState(false)
  const [modalVideoError, setModalVideoError] = useState(false)
  const [modalVideoLoading, setModalVideoLoading] = useState(true)
  
  const { logout } = useAuth()
  const { theme } = useAppTheme()
  const navigation = useNavigation()
  const scrollY = useRef(new Animated.Value(0)).current
  const colorScheme = useColorScheme()


  // Function to load user profile data from API (fresh data)
  const loadUserProfile = useCallback(async (showLoading = false) => {
    if (showLoading) setProfileRefreshing(true)
    
    const token = await getToken()
    if (token) {
      try {
        const userRes = await getUserInfo(token)
        setUserData(userRes.data)
      } catch (err: any) {
        // Fallback to cached data if API fails
        const cachedData = await getUserData()
        setUserData(cachedData)
      } finally {
        if (showLoading) setProfileRefreshing(false)
      }
    }
  }, [])

  // Function to load stats and heatmap data
  const loadStatsData = useCallback(async () => {
    const token = await getToken()
    if (token) {
      try {
        const statsRes = await getUserStats(token)
        setUserStats(statsRes.data)
        
      } catch (err: any) {
        setStatsError('Failed to load user stats')
      }
      
      // Load heatmap data
      try {
        setHeatmapLoading(true)
        setHeatmapError(null)
        const heatmapRes = await getHeatmapData(token, 7)
        setHeatmapData(heatmapRes.data)
      } catch (err: any) {
        setHeatmapError('Failed to load weekly activity')
      } finally {
        setHeatmapLoading(false)
      }
    }
  }, [])

  // Load activity counts for summary cards
  const loadActivityCounts = useCallback(async () => {
    const token = await getToken()
    if (token) {
      try {
        setCountsLoading(true)
        const countsRes = await getActivityCounts(token)
        setActivityCounts(countsRes.data)
      } catch (err: any) {
        // Failed to load activity counts
      } finally {
        setCountsLoading(false)
      }
    }
  }, [])

  // Load section-specific history data
  const loadSectionHistory = useCallback(async (
    activityType: 'all' | 'session' | 'breakdown' | 'challenge',
    page: number = 1,
    isRefresh: boolean = false
  ) => {
    const token = await getToken()
    if (!token) return

    try {
      setHistoryLoading(true)
      setHistoryError(null)
      
      if (isRefresh) {
        setHistoryData(null)
        setCurrentPage(1)
        setHasMore(true)
      }

      const res = await getUserHistory(token, page, 20, activityType)
      
      
      if (isRefresh || page === 1) {
        setHistoryData(res.data)
      } else {
        // Append to existing data for pagination
        setHistoryData((prev: any) => prev ? {
          ...res.data,
          activities: [...prev.activities, ...res.data.activities]
        } : res.data)
      }
      
      setCurrentPage(page)
      setHasMore(res.data.hasMore)
    } catch (err: any) {
      setHistoryError(`Failed to load ${activityType} activities`)
    } finally {
      setHistoryLoading(false)
    }
  }, [])

  // Initial load - Progress tab data
  useEffect(() => {
    loadUserProfile()
    loadStatsData()
    loadActivityCounts()
    ;(async () => {
      const token = await getToken()
      if (!token) return
      try {
        const [followersRes, followingRes] = await Promise.all([
          getFollowers(token),
          getFollowing(token),
        ])
        // Normalize counts from various possible API shapes
        const normalizeCount = (payload: any): number => {
          if (payload == null) return 0
          if (typeof payload === 'number') return payload
          // Common wrappers
          if (typeof payload.data === 'number') return payload.data
          if (typeof payload.count === 'number') return payload.count
          if (typeof payload.total === 'number') return payload.total
          // Arrays directly or under common keys
          if (Array.isArray(payload)) return payload.length
          if (Array.isArray(payload.items)) return payload.items.length
          if (Array.isArray(payload.followers)) return payload.followers.length
          if (Array.isArray(payload.following)) return payload.following.length
          if (Array.isArray(payload.data)) return payload.data.length
          return 0
        }
        setFollowersCount(normalizeCount(followersRes.data))
        setFollowingCount(normalizeCount(followingRes.data))
      } catch {}
    })()
  }, [loadUserProfile, loadStatsData, loadActivityCounts])

  // Ref to track if this is the initial focus (to skip initial refresh)
  const isInitialFocus = useRef(true)

  // Refresh user profile when screen comes into focus (e.g., returning from Profile screen)
  useFocusEffect(
    useCallback(() => {
      if (isInitialFocus.current) {
        // Skip refresh on initial focus (initial load already handled by useEffect)
        isInitialFocus.current = false
        return
      }
      
      loadUserProfile(false) // Silent refresh
    }, [loadUserProfile])
  )

  // Activities tab data
  // Load activities when tab changes to Activities tab
  useEffect(() => {
    if (tab !== 1) return undefined
    loadSectionHistory('session', 1, true)
  }, [tab, loadSectionHistory])

  useEffect(() => {
    if (tab !== 2) return
    if (!autoCutLoaded) {
      loadAutoCutJobs()
    }
  }, [tab, autoCutLoaded, loadAutoCutJobs])

  // Load more activities for current section
  const loadMoreActivities = useCallback(async () => {
    if (!hasMore || historyLoading) return
    await loadSectionHistory(selectedActivityType, currentPage + 1, false)
  }, [hasMore, historyLoading, currentPage, selectedActivityType, loadSectionHistory])

  // Open followers/following drawer and fetch list
  const openFollowList = useCallback(async (type: 'followers' | 'following') => {
    try {
      setFollowModalType(type)
      setFollowModalLoading(true)
      setFollowModalError(null)
      setShowFollowModal(true)
      const token = await getToken()
      if (!token) throw new Error('Not authenticated')
      const res = type === 'followers' ? await getFollowers(token) : await getFollowing(token)
      const data = res?.data
      const list = Array.isArray(data)
        ? data
        : (Array.isArray(data?.followers) ? data.followers : (Array.isArray(data?.following) ? data.following : (Array.isArray(data?.items) ? data.items : [])))
      // Ensure all users in following list are marked as isFollowing: true
      const mappedList = type === 'following' 
        ? list.map((user: any) => ({ ...user, isFollowing: true }))
        : list
      setFollowUsers(mappedList)
    } catch (e: any) {
      setFollowModalError(e?.message || 'Failed to load list')
      setFollowUsers([])
    } finally {
      setFollowModalLoading(false)
    }
  }, [])

  const navigateToUserProfile = useCallback((targetUserId: string) => {
    // Close the drawer before navigating
    setShowFollowModal(false)
    sheetTranslateY.setValue(0)
    ;(navigation as any).navigate('PublicUserProfile', { userId: targetUserId })
  }, [navigation, sheetTranslateY])

  const computeFollowCta = useCallback((item: any): 'Following' | 'Follow back' | 'Follow' => {
    // If viewing following list, all users are already being followed
    if (followModalType === 'following') return 'Following'
    // If viewing followers list, check if we're following them back
    if (followModalType === 'followers') {
      return item?.isFollowing ? 'Following' : 'Follow back'
    }
    // Fallback
    return item?.isFollowing ? 'Following' : 'Follow'
  }, [followModalType])

  const onPressFollowCta = useCallback(async (item: any) => {
    try {
      const token = await getToken()
      if (!token) return
      const targetUserId = item?.userId || item?.id
      if (!targetUserId) return
      const cta = computeFollowCta(item)
      if (cta === 'Following') {
        Alert.alert('Unfollow user?', `Stop following ${item?.displayName || item?.username || 'this user'}?`, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Unfollow', style: 'destructive', onPress: async () => {
            await unfollowUser(targetUserId, token)
            setFollowUsers(prev => prev.map(u => (u === item ? { ...u, isFollowing: false } : (u.userId === targetUserId ? { ...u, isFollowing: false } : u))))
            setFollowingCount(v => Math.max(0, v - 1))
          }},
        ])
      } else {
        await followUser(targetUserId, token)
        setFollowUsers(prev => prev.map(u => (u === item ? { ...u, isFollowing: true } : (u.userId === targetUserId ? { ...u, isFollowing: true } : u))))
        setFollowingCount(v => v + 1)
      }
    } catch {}
  }, [computeFollowCta])

  // Handle section type change
  const handleSectionChange = useCallback((sectionType: 'all' | 'session' | 'breakdown' | 'challenge') => {
    setSelectedActivityType(sectionType)
    loadSectionHistory(sectionType, 1, true)
  }, [loadSectionHistory])

  const openVideoModalByUrl = useCallback((videoUrl: string) => {
    if (!videoUrl) return
    if (Platform.OS === 'web') {
      window.open(videoUrl, '_blank')
      return
    }

    setSelectedVideo({ videoUrl })
    setShowVideo(true)
    setModalVideoError(false)
    setModalVideoLoading(true)
    setPaused(false)
    setMuted(false)
  }, [])

  const openExternalLink = useCallback(async (url: string, fallbackTitle: string) => {
    if (!url) return
    if (Platform.OS === 'web') {
      window.open(url, '_blank')
      return
    }

    try {
      const supported = await Linking.canOpenURL(url)
      if (supported) {
        await Linking.openURL(url)
      } else {
        Alert.alert(fallbackTitle, 'Copy this link:\n' + url)
      }
    } catch {
      Alert.alert(fallbackTitle, 'Copy this link:\n' + url)
    }
  }, [])

  const renderPreviewTile = useCallback(
    ({
      label,
      url,
    }: {
      label: string
      url?: string | null
    }) => {
      const hasVideo = !!url
      return (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => hasVideo && openVideoModalByUrl(url!)}
          disabled={!hasVideo}
          style={{
            flex: 1,
            borderRadius: 16,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: theme.colors.separator,
            backgroundColor: theme.colors.background,
          }}
        >
          <View style={{ aspectRatio: 16 / 9, backgroundColor: theme.colors.palette.neutral800 + '15' }}>
            {hasVideo ? (
              <Video
                source={{ uri: url! }}
                style={{ width: '100%', height: '100%' }}
                resizeMode={ResizeMode.COVER}
                shouldPlay={false}
                isLooping={false}
                isMuted
              />
            ) : (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <MaterialIcons name="video-library" size={28} color={theme.colors.textDim} />
                <Text style={{ color: theme.colors.textDim, fontSize: 12 }}>Preview unavailable</Text>
              </View>
            )}
            <View
              style={{
                position: 'absolute',
                top: 8,
                left: 8,
                paddingHorizontal: 8,
                paddingVertical: 4,
                borderRadius: 8,
                backgroundColor: theme.colors.background + 'CC',
              }}
            >
              <Text style={{ color: theme.colors.text, fontSize: 11, fontWeight: '600' }}>{label}</Text>
            </View>
            {hasVideo && (
              <View
                style={{
                  position: 'absolute',
                  bottom: 8,
                  right: 8,
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: theme.colors.overlay50,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <MaterialIcons name="play-arrow" size={20} color="#fff" />
              </View>
            )}
          </View>
        </TouchableOpacity>
      )
    },
    [openVideoModalByUrl, theme.colors.background, theme.colors.overlay50, theme.colors.palette.neutral800, theme.colors.separator, theme.colors.text, theme.colors.textDim]
  )

  const loadAutoCutJobs = useCallback(async ({ refresh = false }: { refresh?: boolean } = {}) => {
    if (autoCutLoading || autoCutLoadingMore || autoCutRefreshing) {
      if (!refresh) return
    }

    const skip = refresh ? 0 : autoCutJobs.length

    try {
      if (refresh) {
        setAutoCutRefreshing(true)
      } else if (skip === 0) {
        setAutoCutLoading(true)
      } else {
        setAutoCutLoadingMore(true)
      }

      setAutoCutError(null)
      const response = await listAutoCutJobs({ skip, limit: AUTO_CUT_PAGE_SIZE })
      const { jobs, total } = response

      setAutoCutJobs(prev => refresh ? jobs : [...prev, ...jobs])
      const nextCount = skip + jobs.length
      setAutoCutHasMore(nextCount < total)
      setAutoCutLoaded(true)
    } catch (err: any) {
      console.error('Failed to load AutoCut jobs:', err)
      setAutoCutError(err?.message || 'Failed to load AutoCut history')
    } finally {
      setAutoCutLoading(false)
      setAutoCutLoadingMore(false)
      setAutoCutRefreshing(false)
    }
  }, [autoCutJobs.length, autoCutLoading, autoCutLoadingMore, autoCutRefreshing])

  const loadMoreAutoCutJobs = useCallback(() => {
    if (!autoCutHasMore || autoCutLoadingMore || autoCutLoading || autoCutRefreshing) return
    loadAutoCutJobs()
  }, [autoCutHasMore, autoCutLoadingMore, autoCutLoading, autoCutRefreshing, loadAutoCutJobs])

  const refreshAutoCutJobs = useCallback(async () => {
    await loadAutoCutJobs({ refresh: true })
  }, [loadAutoCutJobs])

  // Get activities for current section - filter to only show sessions
  const filteredActivities = useMemo(() => {
    if (!historyData?.activities) return []
    
    // Filter to only show sessions (exclude breakdowns and challenges)
    // Backend sometimes returns breakdowns even when activity_type=session is requested
    const sessionsOnly = historyData.activities.filter((activity: any) => 
      activity.activityType === 'session'
    )
    
    
    return sessionsOnly
  }, [historyData?.activities, historyData?.total])

  // Handle video press for activities
  const handleActivityVideoPress = useCallback((activity: any) => {
    if (activity.videoUrl) {
      if (Platform.OS === 'web') {
        // For web, show video modal (same as FeedCard)
        setSelectedVideo(activity)
        setShowVideo(true)
        setModalVideoError(false)
        setModalVideoLoading(true)
        setPaused(false)
        setMuted(false)
      } else {
        // Navigate to VideoReel with user's activities
        const currentIndex = filteredActivities.findIndex((item: any) => item._id === activity._id)
        
        // Map activities to userContent, filtering out items without actual video URLs
        const validUserContent = filteredActivities
          .map((item: any) => {
            // Try multiple video URL sources in priority order
            const videoUrl = item.playableVideoUrl || 
                           item.processedVideoURL || 
                           item.metadata?.playableUrl || 
                           item.videoUrl ||
                           null
            
            // Only include if we have a valid video URL (not previewImage)
            // Check that it's not an image by verifying it's not previewImage
            if (!videoUrl || videoUrl === item.previewImage) {
              return null
            }
            
            return {
              id: item._id,
              sessionId: item.sessionId || item._id,
              videoUrl: videoUrl,
              thumbnail: item.previewImage || item.videoThumbnailUrl,
              caption: item.activityTitle,
              user: { id: userData?.id || 'current-user', name: userData?.displayName || userData?.username || 'You', avatar: undefined },
              metadata: item.metadata
            }
          })
          .filter((item: any) => item !== null) // Remove null entries
        
        if (validUserContent.length === 0) {
          Alert.alert('No Videos', 'This activity does not have a playable video.')
          return
        }
        
        // Find the correct index in filtered valid content
        const validIndex = validUserContent.findIndex((item: any) => item.id === activity._id)
        
        ;(navigation as any).navigate('VideoReel', {
          initialPostId: activity._id,
          userContent: validUserContent,
          currentIndex: validIndex >= 0 ? validIndex : 0,
          userId: userData?.id || 'current-user',
          userName: userData?.displayName || userData?.username || 'You',
          fromScreen: 'Activities'
        })
      }
    }
  }, [filteredActivities, userData, navigation])

  // Grid card width calculation (3 columns)
  const CARD_SPACING = 4
  const GRID_PADDING = 10
  const NUM_COLUMNS = 3
  const CARD_WIDTH = (windowDimensions.width - (GRID_PADDING * 2) - (CARD_SPACING * (NUM_COLUMNS - 1))) / NUM_COLUMNS

  // Handle edit button press
  const handleEditPress = useCallback((item: any, event: any) => {
    event.stopPropagation() // Prevent video press
    
    // Only allow editing for session activities (not breakdowns or challenges)
    if (item.activityType === 'session') {
      ;(navigation as any).navigate('EditPost', {
        sessionData: item
      })
    }
  }, [navigation])

  // Render grid card (Instagram-style)
  const renderGridCard = useCallback(({ item }: { item: any }) => {
    // Get thumbnail URL with fallback
    const thumbnailUrl = item.previewImage || item.videoThumbnailUrl || item.thumbnail || 'https://placehold.co/200x200?text=Video'
    
    // Calculate which column this card is in (0, 1, or 2)
    const itemIndex = filteredActivities.indexOf(item)
    const columnIndex = itemIndex % NUM_COLUMNS
    
    // Add margin: no margin on left edge, half spacing between cards
    const marginLeft = columnIndex === 0 ? 0 : CARD_SPACING / 2
    const marginRight = columnIndex === NUM_COLUMNS - 1 ? 0 : CARD_SPACING / 2
    
    return (
      <TouchableOpacity 
        style={{ 
          width: CARD_WIDTH, 
          marginBottom: CARD_SPACING,
          marginLeft,
          marginRight,
          borderRadius: 4,
          overflow: 'hidden',
          backgroundColor: theme.colors.palette.neutral800
        }}
        onPress={() => handleActivityVideoPress(item)}
      >
        <View style={{ position: 'relative' }}>
          <AutoImage
            source={{ uri: thumbnailUrl }}
            fallbackSource={{ uri: 'https://placehold.co/200x200?text=Video' }}
            style={{ 
              width: CARD_WIDTH, 
              height: CARD_WIDTH * 1.33, // 3:4 aspect ratio like Instagram
              borderRadius: 4
            }}
            onError={(error) => {
              // Thumbnail load error - silently continue with fallback
            }}
          />
          
          {/* Edit Button - Only for sessions */}
          {item.activityType === 'session' && (
            <TouchableOpacity
              style={{
                position: 'absolute',
                top: 4,
                right: 4,
                width: 28,
                height: 28,
                borderRadius: 14,
                backgroundColor: 'rgba(0,0,0,0.7)',
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 10,
              }}
              onPress={(e) => handleEditPress(item, e)}
            >
              <MaterialIcons name="edit" size={16} color="#fff" />
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    )
  }, [handleActivityVideoPress, handleEditPress, theme, CARD_WIDTH])

  // Refresh activities for current section
  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    try {
      await loadSectionHistory(selectedActivityType, 1, true)
      await loadActivityCounts() // Refresh counts too
    } catch (err: any) {
      console.error('Failed to refresh activities:', err)
    } finally {
      setRefreshing(false)
    }
  }, [selectedActivityType, loadSectionHistory, loadActivityCounts])

  const onAutoCutRefresh = useCallback(async () => {
    try {
      await refreshAutoCutJobs()
    } catch (err: any) {
      console.error('Failed to refresh autocut jobs:', err)
    }
  }, [refreshAutoCutJobs])

  // Navigation to settings
  const navigateToSettings = useCallback(() => {
    navigation.navigate('Settings' as never)
  }, [navigation])

  // Header animation (copied from FeedScreen)
  const headerHeight = 80
  const headerMargin = 16
  const headerOpacity = scrollY.interpolate({
    inputRange: [0, headerHeight],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  })

  return (
          <View style={{ 
            flex: 1, 
            backgroundColor: theme.colors.background,
            maxWidth: isDesktop ? 800 : undefined,
            alignSelf: isDesktop ? 'center' : undefined,
            width: isDesktop ? '100%' : undefined,
          }}>
        {/* Custom Profile Header */}
        <View style={[
          $styles.container, 
          { 
            flexDirection: 'row', 
            alignItems: 'center', 
            marginTop: Platform.OS === 'web' ? 0 : 58, 
            marginBottom: Platform.OS === 'web' ? 0 : 6,
            paddingVertical: Platform.OS === 'web' ? 0 : 0
          }
        ]}>
          <AutoImage
            source={{ uri: userData?.profile?.avatarUrl || userData?.avatarUrl || 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' }}
            fallbackSource={{ uri: 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' }}
            style={{ 
              width: Platform.OS === 'web' ? 48 : 64, 
              height: Platform.OS === 'web' ? 48 : 64, 
              borderRadius: Platform.OS === 'web' ? 24 : 32, 
              borderWidth: 3, 
              borderColor: theme.colors.tint, 
              marginRight: 16 
            }}
          />
          <View style={{ flex: 1 }}>
            <Text style={{ 
              color: theme.colors.text,
              fontSize: Platform.OS === 'web' ? 16 : 18, 
              fontWeight: 'bold' 
            }}>
              {userData?.profile?.displayName || userData?.name || 'You'}
            </Text>
            <Text style={{ 
              color: theme.colors.textDim, 
              fontSize: Platform.OS === 'web' ? 14 : 16 
            }}>
              @{userData?.profile?.username || userData?.username || 'username'}
            </Text>
            {/* <Text style={{ 
              color: theme.colors.textDim, 
              fontSize: Platform.OS === 'web' ? 9 : 10 
            }}>
              {userData?.profile?.bio || 'Add Bio'}
            </Text> */}
          </View>
          <View style={{ flexDirection: 'row' }}>
            {/* <TouchableOpacity 
              onPress={() => navigation.navigate('Profile' as never)}
              style={{ 
                backgroundColor: theme.colors.background, 
                borderRadius: 20, 
                padding: Platform.OS === 'web' ? 6 : 8, 
                marginRight: Platform.OS === 'web' ? 8 : 12,
                elevation: 2 
              }}
            >
              <MaterialIcons 
                name="edit" 
                size={Platform.OS === 'web' ? 20 : 24} 
                color={theme.colors.text} 
              />
            </TouchableOpacity> */}
            {/* <TouchableOpacity 
              onPress={() => (navigation as any).navigate('UserSearch')}
              style={{ 
                backgroundColor: theme.colors.background, 
                borderRadius: 20, 
                padding: Platform.OS === 'web' ? 6 : 8, 
                marginRight: Platform.OS === 'web' ? 8 : 12,
                elevation: 2 
              }}
            >
              <MaterialIcons 
                name="search" 
                size={Platform.OS === 'web' ? 20 : 24} 
                color={theme.colors.text} 
              />
            </TouchableOpacity> */}
            <TouchableOpacity 
              onPress={navigateToSettings}
              style={{ 
                backgroundColor: theme.colors.background, 
                borderRadius: 20, 
                padding: Platform.OS === 'web' ? 6 : 8, 
                marginRight: Platform.OS === 'web' ? 4 : 8, 
                elevation: 2 
              }}
            >
              <MaterialIcons 
                name="settings" 
                size={Platform.OS === 'web' ? 20 : 24} 
                color={theme.colors.text} 
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Stats Tiles: Sessions / Followers / Following */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 10, marginTop: 8}}>
          <View style={{ flex: 1, backgroundColor: theme.colors.background, borderRadius: 16, borderWidth: 0, alignItems: 'center', paddingVertical: 4, marginRight: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2 }}>
            <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 16, marginTop: 4 }}>{userStats?.totalSessions ?? 0}</Text>
            <Text style={{ color: theme.colors.textDim, fontSize: 12, marginTop: 2 }}>Sessions</Text>
          </View>
          <TouchableOpacity onPress={() => openFollowList('followers')} activeOpacity={0.8} style={{ flex: 1 }}>
          <View style={{ flex: 1, backgroundColor: theme.colors.background, borderRadius: 16, borderWidth: 0, alignItems: 'center', paddingVertical: 4, marginHorizontal: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2 }}>
            <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 16, marginTop: 4 }}>{followersCount}</Text>
            <Text style={{ color: theme.colors.textDim, fontSize: 12, marginTop: 2 }}>Followers</Text>
          </View>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => openFollowList('following')} activeOpacity={0.8} style={{ flex: 1 }}>
          <View style={{ flex: 1, backgroundColor: theme.colors.background, borderRadius: 16, borderWidth: 0, alignItems: 'center', paddingVertical: 4, marginLeft: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2 }}>
            <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 16, marginTop: 4 }}>{followingCount}</Text>
            <Text style={{ color: theme.colors.textDim, fontSize: 12, marginTop: 2 }}>Following</Text>
          </View>
          </TouchableOpacity>
        </View>

        {/* Followers/Following Bottom Drawer */}
        <Modal visible={showFollowModal} animationType="fade" transparent onRequestClose={() => setShowFollowModal(false)}>
          <TouchableWithoutFeedback onPress={() => setShowFollowModal(false)}>
            <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' }} />
          </TouchableWithoutFeedback>
          <Animated.View
            style={{ position: 'absolute', bottom: 0, left: 0, right: 0, transform: [{ translateY: sheetTranslateY }] }}
            {...panResponder.panHandlers}
          >
            <View style={{ backgroundColor: theme.colors.background, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 8, paddingBottom: 24, maxHeight: SHEET_MAX_HEIGHT }}>
              <View style={{ alignSelf: 'center', width: 44, height: 4, borderRadius: 2, backgroundColor: theme.colors.separator, marginBottom: 12 }} />
              <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
                <Text style={{ color: theme.colors.text, fontSize: 18, fontWeight: 'bold', textAlign: 'center' }}>{followModalType === 'followers' ? 'Followers' : 'Following'}</Text>
              </View>
              {followModalLoading ? (
                <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                  <ActivityIndicator size="small" color={theme.colors.tint} />
                </View>
              ) : followModalError ? (
                <View style={{ padding: 16 }}>
                  <Text style={{ color: theme.colors.error, textAlign: 'center' }}>{followModalError}</Text>
                </View>
              ) : (
                <FlatList
                  data={followUsers}
                  keyExtractor={(item, idx) => item.userId || item.id || String(idx)}
                  renderItem={({ item }) => (
                    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10 }}>
                      <TouchableOpacity onPress={() => navigateToUserProfile(item.userId || item.id)} activeOpacity={0.8}>
                        <AutoImage
                          source={{ uri: item.avatarUrl || 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' }}
                          fallbackSource={{ uri: 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' }}
                          style={{ width: 44, height: 44, borderRadius: 22, marginRight: 12 }}
                        />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => navigateToUserProfile(item.userId || item.id)} style={{ flex: 1 }} activeOpacity={0.7}>
                        <Text style={{ color: theme.colors.text, fontSize: 16, fontWeight: '600' }}>{item.displayName || item.username || 'User'}</Text>
                        {!!item.username && <Text style={{ color: theme.colors.textDim, fontSize: 12 }}>@{item.username}</Text>}
                      </TouchableOpacity>
                      {followModalType === 'following' && (
                        <TouchableOpacity
                          onPress={() => onPressFollowCta(item)}
                          style={{ backgroundColor: computeFollowCta(item) === 'Following' ? theme.colors.palette.neutral200 : theme.colors.tint, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 12 }}
                          activeOpacity={0.8}
                        >
                          <Text style={{ color: computeFollowCta(item) === 'Following' ? theme.colors.text : '#fff', fontWeight: '600' }}>{computeFollowCta(item)}</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}
                  ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
                  ListFooterComponent={<View style={{ height: 12 }} />}
                />
              )}
            </View>
          </Animated.View>
        </Modal>
        
        {/* Tabs */}
        <View style={{ paddingTop: 2 }}>
          <Tabs tabs={["Progress", "Activities", "AutoCut"]} current={tab} onTabPress={setTab} />
        </View>

        {/* Tab Content - Different rendering based on tab */}
        {tab === 0 ? (
          <Animated.ScrollView
            style={{ backgroundColor: theme.colors.background }}
            contentContainerStyle={{ paddingTop:12, paddingBottom: 32 }}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { y: scrollY } } }],
              { useNativeDriver: true }
            )}
            scrollEventThrottle={16}
          >
          <View style ={{paddingHorizontal:10 ,paddingTop:2}}>
            {/* Weekly Activity Heatmap */}
            <WeeklyActivityHeatmap 
              data={heatmapData} 
              loading={heatmapLoading} 
            />
            {heatmapError && (
              <Text style={{ color: 'red', marginBottom: 16, textAlign: 'center' }}>{heatmapError}</Text>
            )}
            
            {/* Stat Cards Row (Single Row, 3 Cards) */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 }}>
              {/* Sessions Card */}
              <View style={{ 
                flex: 1, 
                backgroundColor: theme.colors.background, 
                borderRadius: 20, 
                borderWidth: 0, 
                alignItems: 'center', 
                marginRight: 8, 
                padding: 20,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.1,
                shadowRadius: 8,
                elevation: 5,
              }}>
                <MaterialIcons name="emoji-people" size={28} color={theme.colors.tint} />
                <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 18, marginTop: 6 }}>{userStats?.totalSessions ?? 0}</Text>
                <Text style={{ color: theme.colors.textDim, fontSize: 14, marginTop: 2 }}>Sessions</Text>
              </View>
              
              <View style={{ 
                flex: 1, 
                backgroundColor: theme.colors.background, 
                borderRadius: 20, 
                borderWidth: 0, 
                alignItems: 'center', 
                marginRight: 8, 
                padding: 20,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.1,
                shadowRadius: 8,
                elevation: 5,
              }}>
                <MaterialIcons name="timeline" size={28} color={theme.colors.tint} />
                <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>{userStats?.currentStreakDays ?? 0} Days</Text>
                <Text style={{ color: theme.colors.textDim, fontSize: 14, textAlign: 'center' }}>Current Streak</Text>
              </View>
              
              <View style={{ 
                flex: 1, 
                backgroundColor: theme.colors.background, 
                borderRadius: 20, 
                borderWidth: 0, 
                alignItems: 'center', 
                padding: 20,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.1,
                shadowRadius: 8,
                elevation: 5,
              }}>
                <MaterialIcons name="workspace-premium" size={28} color={theme.colors.tint} />
                <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>{userStats?.maxStreakDays ?? 0} Days</Text>
                <Text style={{ color: theme.colors.textDim, fontSize: 14, textAlign: 'center' }}>Longest Streak</Text>
              </View>
            </View>
            {/* Streak Cards */}
            <View style={{ flexDirection: 'row', marginBottom: 12 }}>
              
            </View>

            {/* User Info Below Stats */}
            {/* {userData && (
              <View style={{ marginBottom: 16 }}>
                <Text preset="bold">User ID: {userData._id}</Text>
                <Text>Created At: {userData.createdAt}</Text>
                <Text>Display Name: {userData.profile?.displayName}</Text>
                <Text>Username: {userData.profile?.username}</Text>
                <Text>Bio: {userData.profile?.bio}</Text>
              </View>
            )}
            {statsError && (
              <Text style={{ color: 'red', marginBottom: 16 }}>{statsError}</Text>
            )} */}
            {/* <Text preset="bold">Current system theme: {colorScheme}</Text>
            <Text preset="bold">Current app theme: {themeContext}</Text>
            <Button onPress={resetTheme} text={`Reset`} /> */}

            {/* <View style={{ marginVertical: 24 }}>
              <ListItem
                LeftComponent={
                  <View style={{ marginBottom: 12 }}>
                    <Text preset="bold">App Id</Text>
                    <Text>{Application.applicationId}</Text>
                  </View>
                }
              />
              <ListItem
                LeftComponent={
                  <View style={{ marginBottom: 12 }}>
                    <Text preset="bold">App Name</Text>
                    <Text>{Application.applicationName}</Text>
                  </View>
                }
              />
              <ListItem
                LeftComponent={
                  <View style={{ marginBottom: 12 }}>
                    <Text preset="bold">App Version</Text>
                    <Text>{Application.nativeApplicationVersion}</Text>
                  </View>
                }
              />
              <ListItem
                LeftComponent={
                  <View style={{ marginBottom: 12 }}>
                    <Text preset="bold">App Build Version</Text>
                    <Text>{Application.nativeBuildVersion}</Text>
                  </View>
                }
              />
            </View> */}
          </View>
          </Animated.ScrollView>
        ) : tab === 1 ? (
          // Activities Tab - Using FlatList directly (not in ScrollView)
          <View style={{ flex: 1 }}>
            {/* Sub-tabs removed - directly showing sessions */}
            
            {/* Header with Filter Info */}
            <View style={{ paddingHorizontal: 10 }}>
            {/* {filteredActivities.length > 0 && (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <Text style={{ fontSize: 18, fontWeight: 'bold', color: theme.colors.text }}>
                  {selectedActivityType === 'all' ? 'All Activities' : 
                   selectedActivityType === 'session' ? 'Dance Activities' :
                   selectedActivityType === 'breakdown' ? 'Video Breakdowns' : 'Challenges'}
                </Text>
                <Text style={{ color: theme.colors.textDim, fontSize: 14 }}>
                  {filteredActivities.length} {filteredActivities.length === 1 ? 'item' : 'items'}
                </Text>
              </View>
            )} */}
            
            {historyLoading && (
              <Text preset="subheading">Loading activities...</Text>
            )}
            {historyError && (
              <Text style={{ color: 'red', marginBottom: 16 }}>{historyError}</Text>
            )}
            </View>
            
            {!historyLoading && !historyError && filteredActivities.length === 0 && (
              <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                <MaterialIcons name="inbox" size={48} color={theme.colors.textDim} />
                <Text style={{ color: theme.colors.text, fontSize: 16, fontWeight: 'bold', marginTop: 16 }}>
                  No {selectedActivityType === 'all' ? 'activities' : 
                       selectedActivityType === 'session' ? 'activities' :
                       selectedActivityType === 'breakdown' ? 'breakdowns' : 'challenges'} yet
                </Text>
                <Text style={{ color: theme.colors.textDim, fontSize: 14, textAlign: 'center', marginTop: 8 }}>
                  {selectedActivityType === 'all' ? 'Start dancing to see your activities here' :
                   selectedActivityType === 'session' ? 'Complete a dance activity to see it here' :
                   selectedActivityType === 'breakdown' ? 'Analyze a video to see breakdowns here' : 
                   'Join a challenge to see it here'}
                </Text>
              </View>
            )}
            
            {/* Activities Grid (Instagram-style) - FlatList without ScrollView wrapper */}
            {filteredActivities.length > 0 && (
              <FlatList
                data={filteredActivities}
                renderItem={renderGridCard}
                keyExtractor={(item, index) => {
                  // Debug: Log key extraction to identify missing/duplicate keys
                  if (!item._id) {
                    console.warn('⚠️ Activity missing _id at index:', index, item)
                  }
                  return item._id || `activity-${index}` // Fallback for missing IDs
                }}
                numColumns={NUM_COLUMNS}
                columnWrapperStyle={{ 
                  paddingHorizontal: GRID_PADDING
                }}
                contentContainerStyle={{ 
                  paddingBottom: 20,
                  paddingTop: 8
                }}
                showsVerticalScrollIndicator={false}
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                    colors={[theme.colors.tint]}
                    tintColor={theme.colors.tint}
                  />
                }
                onEndReached={loadMoreActivities}
                onEndReachedThreshold={0.5}
                ListFooterComponent={() => (
                  <>
                    {/* Loading More Indicator */}
                    {hasMore && filteredActivities.length > 0 && (
                      <View style={{ 
                        alignItems: 'center', 
                        paddingVertical: 16,
                        flexDirection: 'row',
                        justifyContent: 'center'
                      }}>
                        <ActivityIndicator size="small" color={theme.colors.tint} />
                        <Text style={{ color: theme.colors.textDim, fontSize: 14, marginLeft: 8 }}>
                          Loading more...
                        </Text>
                      </View>
                    )}
                    
                    {/* End of List Indicator */}
                    {!hasMore && filteredActivities.length > 0 && (
                      <View style={{ 
                        alignItems: 'center', 
                        paddingVertical: 16,
                        borderTopWidth: 1,
                        borderTopColor: theme.colors.border,
                        marginTop: 8
                      }}>
                        <Text style={{ color: theme.colors.textDim, fontSize: 14 }}>
                          You've reached the end
                        </Text>
                      </View>
                    )}
                  </>
                )}
                ListHeaderComponent={() => (
                  <View style={{ paddingHorizontal: 10 }}>
                    {historyLoading && (
                      <Text preset="subheading">Loading activities...</Text>
                    )}
                    {historyError && (
                      <Text style={{ color: 'red', marginBottom: 16 }}>{historyError}</Text>
                    )}
                  </View>
                )}
              />
            )}
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <FlatList
              data={autoCutJobs}
              keyExtractor={(item, index) => item.task_id ? `${item.task_id}-${index}` : `autocut-${index}`}
              renderItem={({ item, index }) => {
                const status = item.status || 'queued'
                const statusTheme = (() => {
                  switch (status) {
                    case 'completed':
                      return {
                        label: 'Completed',
                        text: theme.colors.success,
                        background: theme.colors.success + '20',
                        border: theme.colors.success,
                        icon: 'check-circle',
                      }
                    case 'failed':
                      return {
                        label: 'Failed',
                        text: theme.colors.error,
                        background: theme.colors.errorBackground || theme.colors.error + '15',
                        border: theme.colors.error,
                        icon: 'error-outline',
                      }
                    case 'processing':
                      return {
                        label: 'Processing',
                        text: theme.colors.tint,
                        background: theme.colors.tint + '15',
                        border: theme.colors.tint,
                        icon: 'auto-awesome-motion',
                      }
                    case 'queued':
                    default:
                      return {
                        label: 'Queued',
                        text: theme.colors.textDim,
                        background: theme.colors.background,
                        border: theme.colors.separator,
                        icon: 'schedule',
                      }
                  }
                })()

                const createdAt = item.created_at ? new Date(item.created_at) : null
                const completedAt = item.completed_at ? new Date(item.completed_at) : null
                const updatedAt = item.updated_at ? new Date(item.updated_at) : null
                const timestampLabel = createdAt
                  ? completedAt
                    ? `${createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – ${completedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                    : createdAt.toLocaleString()
                  : null
                const originalUrl = item.video_url || item.metadata?.original_url
                const processedUrl = status === 'completed' ? item.result_url : undefined
                const canViewComparison = !!originalUrl && !!processedUrl
                const cardTitle =
                  (item.metadata?.stepName as string) ||
                  (item.metadata?.title as string) ||
                  'AutoCut Clip'

                return (
                  <View
                    style={{
                      marginHorizontal: 16,
                      marginBottom: index === autoCutJobs.length - 1 ? 24 : 16,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: theme.colors.separator,
                      backgroundColor: theme.colors.background,
                      padding: 16,
                      shadowColor: theme.colors.palette.neutral900,
                      shadowOpacity: 0.05,
                      shadowRadius: 6,
                      shadowOffset: { width: 0, height: 3 },
                      elevation: 2,
                    }}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flex: 1, marginRight: 12 }}>
                        <Text style={{ color: theme.colors.text, fontWeight: '700', fontSize: 16 }} numberOfLines={1}>
                          {cardTitle}
                        </Text>
                        {timestampLabel && (
                          <Text style={{ color: theme.colors.textDim, fontSize: 12, marginTop: 4 }}>
                            {timestampLabel}
                          </Text>
                        )}
                      </View>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: statusTheme.border,
                          backgroundColor: statusTheme.background,
                        }}
                      >
                        <MaterialIcons name={statusTheme.icon as any} size={16} color={statusTheme.text} style={{ marginRight: 6 }} />
                        <Text style={{ color: statusTheme.text, fontWeight: '600', fontSize: 12 }}>
                          {statusTheme.label}
                        </Text>
                      </View>
                    </View>

                    <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
                      {renderPreviewTile({
                        label: 'Original',
                        url: originalUrl,
                      })}
                      {renderPreviewTile({
                        label: 'AutoCut',
                        url: processedUrl,
                      })}
                    </View>

                    {status === 'processing' || status === 'queued' ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 16 }}>
                        <ActivityIndicator size="small" color={theme.colors.tint} style={{ marginRight: 8 }} />
                        <Text style={{ color: theme.colors.textDim }}>
                          We’ll let you know when the AutoCut version is ready.
                        </Text>
                      </View>
                    ) : null}

                    {status === 'failed' && (
                      <View style={{ marginTop: 16, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.error }}>
                        <Text style={{ color: theme.colors.error, fontWeight: '600' }}>AutoCut failed</Text>
                        <Text style={{ color: theme.colors.error, marginTop: 4, fontSize: 12 }}>
                          {item.message || 'Try re-running this clip from the AutoCut screen.'}
                        </Text>
                      </View>
                    )}

                    <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
                      <TouchableOpacity
                        activeOpacity={0.9}
                        onPress={() => processedUrl && openExternalLink(processedUrl, 'Download AutoCut')}
                        disabled={!processedUrl}
                        style={{
                          flex: 1,
                          borderRadius: 12,
                          paddingVertical: 12,
                          paddingHorizontal: 16,
                          borderWidth: 1,
                          borderColor: processedUrl ? theme.colors.separator : theme.colors.palette.neutral400,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          backgroundColor: theme.colors.background,
                          opacity: processedUrl ? 1 : 0.6,
                        }}
                      >
                        <MaterialIcons name="file-download" size={18} color={theme.colors.text} />
                        <Text style={{ color: theme.colors.text, fontWeight: '600' }}>Download</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        activeOpacity={0.9}
                        onPress={() => originalUrl && openExternalLink(originalUrl, 'Original upload')}
                        disabled={!originalUrl}
                        style={{
                          flex: 1,
                          borderRadius: 12,
                          paddingVertical: 12,
                          paddingHorizontal: 16,
                          borderWidth: 1,
                          borderColor: originalUrl ? theme.colors.separator : theme.colors.palette.neutral400,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          backgroundColor: theme.colors.background,
                          opacity: originalUrl ? 1 : 0.6,
                        }}
                      >
                        <MaterialIcons name="link" size={18} color={theme.colors.text} />
                        <Text style={{ color: theme.colors.text, fontWeight: '600' }}>Original</Text>
                      </TouchableOpacity>
                    </View>

                    {!!item.message && status !== 'failed' && (
                      <Text style={{ color: theme.colors.textDim, fontSize: 12, marginTop: 16 }}>
                        {item.message}
                      </Text>
                    )}
                    {updatedAt && (
                      <Text style={{ color: theme.colors.textDim, fontSize: 11, marginTop: 6 }}>
                        Last updated {updatedAt.toLocaleString()}
                      </Text>
                    )}
                  </View>
                )
              }}
              contentContainerStyle={{
                paddingTop: 12,
                paddingBottom: 20,
              }}
              refreshControl={
                <RefreshControl
                  refreshing={autoCutRefreshing}
                  onRefresh={onAutoCutRefresh}
                  colors={[theme.colors.tint]}
                  tintColor={theme.colors.tint}
                />
              }
              ListHeaderComponent={() => (
                <View style={{ paddingHorizontal: 16, marginBottom: 12 }}>
                  <Text style={{ color: theme.colors.text, fontSize: 18, fontWeight: '700' }}>
                    AutoCut Jobs
                  </Text>
                  <Text style={{ color: theme.colors.textDim, marginTop: 4 }}>
                    Track every AutoCut you’ve run. Completed clips are ready to play or download.
                  </Text>
                  {autoCutError && (
                    <View
                      style={{
                        marginTop: 12,
                        padding: 12,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: theme.colors.error,
                      }}
                    >
                      <Text style={{ color: theme.colors.error, textAlign: 'center' }}>{autoCutError}</Text>
                    </View>
                  )}
                </View>
              )}
              ListEmptyComponent={() => (
                <View style={{ alignItems: 'center', paddingVertical: 80, paddingHorizontal: 32 }}>
                  {autoCutLoading ? (
                    <>
                      <ActivityIndicator size="large" color={theme.colors.tint} />
                      <Text style={{ color: theme.colors.textDim, marginTop: 16 }}>
                        Loading AutoCut history…
                      </Text>
                    </>
                  ) : (
                    <>
                      <MaterialIcons name="smart-display" size={48} color={theme.colors.textDim} />
                      <Text style={{ color: theme.colors.text, fontSize: 16, fontWeight: 'bold', marginTop: 16 }}>
                        No AutoCut jobs yet
                      </Text>
                      <Text style={{ color: theme.colors.textDim, fontSize: 14, textAlign: 'center', marginTop: 8 }}>
                        Run AutoCut on any clip to see it appear here alongside its finished version.
                      </Text>
                    </>
                  )}
                </View>
              )}
              onEndReached={loadMoreAutoCutJobs}
              onEndReachedThreshold={0.6}
              ListFooterComponent={() => (
                <>
                  {autoCutLoadingMore && (
                    <View style={{ alignItems: 'center', paddingVertical: 16 }}>
                      <ActivityIndicator size="small" color={theme.colors.tint} />
                      <Text style={{ color: theme.colors.textDim, marginTop: 8 }}>Loading more clips…</Text>
                    </View>
                  )}
                  {!autoCutHasMore && autoCutJobs.length > 0 && (
                    <View style={{ alignItems: 'center', paddingVertical: 16 }}>
                      <Text style={{ color: theme.colors.textDim }}>You’ve reached the end</Text>
                    </View>
                  )}
                </>
              )}
            />
          </View>
        )}

        {/* Video Modal - Same as FeedCard */}
        <Modal visible={showVideo} animationType="slide" transparent={true} onRequestClose={() => setShowVideo(false)}>
          <View style={styles.videoModalOverlay}>
            <View style={[styles.videoModalContent, getVideoModalStyle(selectedVideo?.videoDimensions)]}>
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
                    videoUrl={selectedVideo?.videoUrl || ''}
                    videoDimensions={selectedVideo?.videoDimensions}
                    style={styles.videoPlayer}
                    autoPlay={!paused}
                    muted={muted}
                    controls={true}
                    resizeMode={ResizeMode.CONTAIN}
                    onError={() => setModalVideoError(true)}
                    onLoad={() => setModalVideoLoading(false)}
                    onDimensionsDetected={() => {
                      // Video dimensions detected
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
    </View>
  )
}

// Video modal styles (copied from FeedCard)
const styles = StyleSheet.create({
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
  videoErrorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  videoErrorText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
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
}) 