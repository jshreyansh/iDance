import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react'
import { View, ActivityIndicator, Animated, LayoutAnimation, Platform, TextStyle, ViewStyle, useColorScheme, ScrollView, RefreshControl, useWindowDimensions } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { FeedCard } from '@/components/FeedCard'
import { FeedHeader } from '@/components/FeedHeader'
// Tabs removed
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
import { WeeklyActivityHeatmap } from '@/components/WeeklyActivityHeatmap'
import * as Application from 'expo-application'
import { $styles } from '@/theme/styles'
import { AutoImage } from '@/components/AutoImage'
import { Icon } from '@/components/Icon'
import { MaterialIcons } from '@expo/vector-icons'
import { useNavigation } from '@react-navigation/native'
import { TouchableOpacity } from 'react-native'

export const ActivitiesScreen = () => {
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  // Tabs removed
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
      
      console.log('🔄 Activities: Screen focused, refreshing user profile...')
      loadUserProfile(false) // Silent refresh
    }, [loadUserProfile])
  )

  // Initial load (sessions only)
  useEffect(() => {
    loadSectionHistory('session', 1, true)
  }, [loadSectionHistory])

  // Load more activities for current section
  const loadMoreActivities = useCallback(async () => {
    if (!hasMore || historyLoading) return
    await loadSectionHistory(selectedActivityType, currentPage + 1, false)
  }, [hasMore, historyLoading, currentPage, selectedActivityType, loadSectionHistory])

  // Handle section type change
  const handleSectionChange = useCallback((sectionType: 'all' | 'session' | 'breakdown' | 'challenge') => {
    setSelectedActivityType(sectionType)
    loadSectionHistory(sectionType, 1, true)
  }, [loadSectionHistory])

  // Get activities for current section (no filtering needed since API returns section-specific data)
  const filteredActivities = useMemo(() => {
    if (!historyData?.activities) return []
    return historyData.activities
  }, [historyData?.activities])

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
            <Text style={{ 
              color: theme.colors.textDim, 
              fontSize: Platform.OS === 'web' ? 9 : 10 
            }}>
              {userData?.profile?.bio || 'Add Bio'}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: Platform.OS === 'web' ? 8 : 12 }}>
            <TouchableOpacity 
              onPress={() => navigation.navigate('Profile' as never)}
              style={{ 
                backgroundColor: theme.colors.background, 
                borderRadius: 20, 
                padding: Platform.OS === 'web' ? 6 : 8, 
                elevation: 2 
              }}
            >
              <MaterialIcons 
                name="edit" 
                size={Platform.OS === 'web' ? 20 : 24} 
                color={theme.colors.text} 
              />
            </TouchableOpacity>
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
      <Animated.ScrollView
        style={{ backgroundColor: theme.colors.background }}
        contentContainerStyle={{ paddingTop:12, paddingBottom: 32 }}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
        scrollEventThrottle={16}
      >
        <View style={{ flex: 1, paddingHorizontal: 10 }}>
            {/* Header */}
            <Text style={{ fontSize: 18, fontWeight: 'bold', color: theme.colors.text, marginBottom: 12 }}>Your Sessions</Text>
            {filteredActivities.length > 0 && (
              <Text style={{ color: theme.colors.textDim, fontSize: 14, marginBottom: 8 }}>
                {filteredActivities.length} {filteredActivities.length === 1 ? 'session' : 'sessions'}
              </Text>
            )}
 
            {historyLoading && (
              <Text preset="subheading">Loading activities...</Text>
            )}
            {historyError && (
              <Text style={{ color: 'red', marginBottom: 16 }}>{historyError}</Text>
            )}
            {!historyLoading && !historyError && filteredActivities.length === 0 && (
              <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                <MaterialIcons name="inbox" size={48} color={theme.colors.textDim} />
                <Text style={{ color: theme.colors.text, fontSize: 16, fontWeight: 'bold', marginTop: 16 }}>No sessions yet</Text>
                <Text style={{ color: theme.colors.textDim, fontSize: 14, textAlign: 'center', marginTop: 8 }}>
                  Complete a dance activity to see it here
                </Text>
              </View>
            )}
             
             {/* Activities List with ScrollView for Pagination */}
             <View style={{ flex: 1 }}>
               <ScrollView 
                 style={{ flex: 1 }}
                 contentContainerStyle={{ paddingBottom: 20 }}
                 showsVerticalScrollIndicator={false}
                 refreshControl={
                   <RefreshControl
                     refreshing={refreshing}
                     onRefresh={onRefresh}
                     colors={[theme.colors.tint]}
                     tintColor={theme.colors.tint}
                   />
                 }
                 onScroll={({ nativeEvent }: any) => {
                   const { layoutMeasurement, contentOffset, contentSize } = nativeEvent
                   const paddingToBottom = 20
                   if (layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom) {
                     loadMoreActivities()
                   }
                 }}
                 scrollEventThrottle={400}
               >
                 {filteredActivities.map((activity: any) => (
                   <View key={activity._id} style={{ marginBottom: 16 }}>
                    <SessionActivityCard
                      activity={activity}
                      onPress={() => {
                        ;(navigation as any).navigate('LearningPlayground' as never, {
                          sessionId: activity._id,
                          playable_video_url: activity.videoUrl,
                        } as never)
                      }}
                    />
                   </View>
                 ))}
 
                 {/* Loading More Indicator */}
                 {hasMore && filteredActivities.length > 0 && (
                   <View style={{ 
                     alignItems: 'center', 
                     paddingVertical: 16,
                     flexDirection: 'row',
                     justifyContent: 'center',
                     gap: 8
                   }}>
                     <ActivityIndicator size="small" color={theme.colors.tint} />
                     <Text style={{ color: theme.colors.textDim, fontSize: 14 }}>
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
               </ScrollView>
             </View>
          </View>
 
      </Animated.ScrollView>
    </View>
  )
} 