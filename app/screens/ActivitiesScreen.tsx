import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react'
import { View, ActivityIndicator, Animated, LayoutAnimation, Platform, TextStyle, ViewStyle, useColorScheme, ScrollView, RefreshControl, useWindowDimensions } from 'react-native'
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
  const [tab, setTab] = useState(0) // 0: Progress, 1: Activities
  const [userData, setUserData] = useState<any | null>(null)
  const [userStats, setUserStats] = useState<any | null>(null)
  const [statsError, setStatsError] = useState<string | null>(null)
  const [historyData, setHistoryData] = useState<any | null>(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [selectedActivityType, setSelectedActivityType] = useState<'all' | 'session' | 'breakdown' | 'challenge'>('all')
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

  // Activities tab data
  // Load activities when tab changes to Activities tab
  useEffect(() => {
    if (tab !== 1) return undefined
    loadSectionHistory('all', 1, true)
  }, [tab, loadSectionHistory])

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

  // Handle video press for activities
  const handleActivityVideoPress = useCallback((activity: any) => {
    if (activity.videoUrl) {
      if (Platform.OS === 'web') {
        // For web, we could show a modal or handle differently
        console.log('Web video press:', activity)
        // TODO: Implement web video modal if needed
      } else {
        // Navigate to VideoReel with user's activities
        const currentIndex = filteredActivities.findIndex((item: any) => item._id === activity._id)
        
        ;(navigation as any).navigate('VideoReel', {
          initialPostId: activity._id,
          userContent: filteredActivities.map((item: any) => ({
            id: item._id,
            videoUrl: item.videoUrl,
            previewImage: item.previewImage,
            title: item.activityTitle,
            subtitle: item.activitySubtitle,
            metadata: item.metadata
          })),
          currentIndex: currentIndex,
          userId: userData?.id || 'current-user',
          userName: userData?.displayName || userData?.username || 'You',
          fromScreen: 'Activities'
        })
      }
    }
  }, [filteredActivities, userData, navigation])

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
        <Tabs tabs={["Progress", "Activities"]} current={tab} onTabPress={setTab} />
        {tab === 0 ? (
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
              {/* Activities Card */}
              <View style={{ flex: 1, backgroundColor: theme.colors.background, borderRadius: 12, borderWidth: 2, borderColor: theme.colors.tint, alignItems: 'center', marginRight: 8, paddingVertical: 8, paddingHorizontal: 8 }}>
                <MaterialIcons name="emoji-people" size={28} color={theme.colors.tint} />
                <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 16, marginTop: 6 }}>{userStats?.totalActivities ?? 0}</Text>
                <Text style={{ color: theme.colors.textDim, fontSize: 12, marginTop: 2 }}>Activities</Text>
              </View>
              {/* Calories Card */}
              {/* <View style={{ flex: 1, backgroundColor: theme.colors.background, borderRadius: 12, borderWidth: 2, borderColor: theme.colors.tint, alignItems: 'center', marginRight: 8, paddingVertical: 8, paddingHorizontal: 8 }}>
                <MaterialIcons name="local-fire-department" size={28} color={theme.colors.tint} />
                <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 16, marginTop: 6 }}>{userStats?.totalKcal ?? 0}</Text>
                <Text style={{ color: theme.colors.textDim, fontSize: 12, marginTop: 2 }}>kcal</Text>
              </View> */}
              {/* Time Card */}
              {/* <View style={{ flex: 1, backgroundColor: theme.colors.background, borderRadius: 12, borderWidth: 2, borderColor: theme.colors.tint, alignItems: 'center', paddingVertical: 8, paddingHorizontal: 8 }}>
                <MaterialIcons name="access-time" size={28} color={theme.colors.tint} />
                <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 16, marginTop: 6 }}>{userStats?.totalTimeMinutes ? `${Math.floor(userStats.totalTimeMinutes / 60)}h ${userStats.totalTimeMinutes % 60}m` : '0h 0m'}</Text>
                <Text style={{ color: theme.colors.textDim, fontSize: 12, marginTop: 2 }}>Minutes</Text>
              </View> */}
              <View style={{ flex: 1, backgroundColor: theme.colors.background, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.tint, alignItems: 'center', marginRight: 8, padding: 12 }}>
                <MaterialIcons name="timeline" size={28} color={theme.colors.tint} />
                <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 18 }}>{userStats?.currentStreakDays ?? 0} Days</Text>
                <Text style={{ color: theme.colors.textDim, fontSize: 14 }}>Current Streak</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: theme.colors.background, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.tint, alignItems: 'center', padding: 12 }}>
                <MaterialIcons name="workspace-premium" size={28} color={theme.colors.tint} />
                <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 18 }}>{userStats?.maxStreakDays ?? 0} Days</Text>
                <Text style={{ color: theme.colors.textDim, fontSize: 14 }}>Longest Streak</Text>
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
        ) : (
          <View style={{ flex: 1, paddingHorizontal: 10 }}>
            {/* Activity Summary - Clickable Tabs */}
            {activityCounts && (
              <View style={{ 
                flexDirection: 'row', 
                justifyContent: 'space-between', 
                marginBottom: 20,
                paddingHorizontal: 8
              }}>
                <TouchableOpacity 
                  style={{ 
                    alignItems: 'center', 
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 8,
                    backgroundColor: selectedActivityType === 'all' ? theme.colors.tint + '20' : 'transparent'
                  }}
                  onPress={() => handleSectionChange('all')}
                >
                  <MaterialIcons 
                    name="list" 
                    size={24} 
                    color={selectedActivityType === 'all' ? theme.colors.tint : theme.colors.textDim} 
                  />
                  <Text style={{ 
                    color: selectedActivityType === 'all' ? theme.colors.tint : theme.colors.text, 
                    fontWeight: 'bold', 
                    fontSize: 16, 
                    marginTop: 4 
                  }}>
                    {activityCounts.all}
                  </Text>
                  <Text style={{ 
                    color: selectedActivityType === 'all' ? theme.colors.tint : theme.colors.textDim, 
                    fontSize: 12 
                  }}>
                    All
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={{ 
                    alignItems: 'center', 
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 8,
                    backgroundColor: selectedActivityType === 'session' ? theme.colors.tint + '20' : 'transparent'
                  }}
                  onPress={() => handleSectionChange('session')}
                >
                  <MaterialIcons 
                    name="emoji-people" 
                    size={24} 
                    color={selectedActivityType === 'session' ? theme.colors.tint : theme.colors.textDim} 
                  />
                  <Text style={{ 
                    color: selectedActivityType === 'session' ? theme.colors.tint : theme.colors.text, 
                    fontWeight: 'bold', 
                    fontSize: 16, 
                    marginTop: 4 
                  }}>
                    {activityCounts.activities}
                  </Text>
                  <Text style={{ 
                    color: selectedActivityType === 'session' ? theme.colors.tint : theme.colors.textDim, 
                    fontSize: 12 
                  }}>
                    Activities
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={{ 
                    alignItems: 'center', 
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 8,
                    backgroundColor: selectedActivityType === 'breakdown' ? theme.colors.tint + '20' : 'transparent'
                  }}
                  onPress={() => handleSectionChange('breakdown')}
                >
                  <MaterialIcons 
                    name="video-library" 
                    size={24} 
                    color={selectedActivityType === 'breakdown' ? theme.colors.tint : theme.colors.textDim} 
                  />
                  <Text style={{ 
                    color: selectedActivityType === 'breakdown' ? theme.colors.tint : theme.colors.text, 
                    fontWeight: 'bold', 
                    fontSize: 16, 
                    marginTop: 4 
                  }}>
                    {activityCounts.breakdowns}
                  </Text>
                  <Text style={{ 
                    color: selectedActivityType === 'breakdown' ? theme.colors.tint : theme.colors.textDim, 
                    fontSize: 12 
                  }}>
                    Breakdowns
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={{ 
                    alignItems: 'center', 
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 8,
                    backgroundColor: selectedActivityType === 'challenge' ? theme.colors.tint + '20' : 'transparent'
                  }}
                  onPress={() => handleSectionChange('challenge')}
                >
                  <MaterialIcons 
                    name="emoji-events" 
                    size={24} 
                    color={selectedActivityType === 'challenge' ? theme.colors.tint : theme.colors.textDim} 
                  />
                  <Text style={{ 
                    color: selectedActivityType === 'challenge' ? theme.colors.tint : theme.colors.text, 
                    fontWeight: 'bold', 
                    fontSize: 16, 
                    marginTop: 4 
                  }}>
                    {activityCounts.challenges}
                  </Text>
                  <Text style={{ 
                    color: selectedActivityType === 'challenge' ? theme.colors.tint : theme.colors.textDim, 
                    fontSize: 12 
                  }}>
                    Challenges
                  </Text>
                </TouchableOpacity>
              </View>
            )}
            
            {/* Header with Filter Info */}
            {filteredActivities.length > 0 && (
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
                {filteredActivities.map((activity: any) => {
                  switch (activity.activityType) {
                    case 'session':
                      return (
                        <SessionActivityCard
                          key={activity._id}
                          activity={activity}
                          onPress={() => handleActivityVideoPress(activity)}
                        />
                      )
                    case 'breakdown':
                      return (
                        <BreakdownActivityCard
                          key={activity._id}
                          activity={activity}
                          onPress={() => handleActivityVideoPress(activity)}
                        />
                      )
                    // case 'challenge':
                    //   return (
                    //     <ChallengeActivityCard
                    //       key={activity._id}
                    //       activity={activity}
                    //       onPress={() => handleActivityVideoPress(activity)}
                    //     />
                    //   )
                    default:
                      return null
                  }
                })}
                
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
        )}

      </Animated.ScrollView>
    </View>
  )
} 