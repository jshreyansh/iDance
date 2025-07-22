import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react'
import { View, ActivityIndicator, Animated, LayoutAnimation, Platform, TextStyle, ViewStyle, useColorScheme } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { FeedCard } from '@/components/FeedCard'
import { FeedHeader } from '@/components/FeedHeader'
import { Tabs } from '@/components/Toggle/Tabs'
import { Button } from '@/components/Button'
import { ListItem } from '@/components/ListItem'
import { Text } from '@/components/Text'
import { useAuth } from '@/context/AuthContext'
import { useAppTheme } from '@/theme/context'
import { getUserData, getToken } from '@/infra/storage/tokenStorage'
import { getUserStats, getHeatmapData, getUserInfo } from '@/infra/api/endpoints/auth.api'
import { getUserSessions } from '@/infra/api/endpoints/feed.api'
import { WeeklyActivityHeatmap } from '@/components/WeeklyActivityHeatmap'
import * as Application from 'expo-application'
import { $styles } from '@/theme/styles'
import { AutoImage } from '@/components/AutoImage'
import { Icon } from '@/components/Icon'
import { MaterialIcons } from '@expo/vector-icons'
import { useNavigation } from '@react-navigation/native'
import { TouchableOpacity } from 'react-native'

export const ActivitiesScreen = () => {
  const [tab, setTab] = useState(0) // 0: Progress, 1: Activities
  const [userData, setUserData] = useState<any | null>(null)
  const [userStats, setUserStats] = useState<any | null>(null)
  const [statsError, setStatsError] = useState<string | null>(null)
  const [sessions, setSessions] = useState<any[]>([])
  const [sessionsLoading, setSessionsLoading] = useState(false)
  const [sessionsError, setSessionsError] = useState<string | null>(null)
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
        console.log('🔄 Activities: Fetching fresh user profile data...')
        const userRes = await getUserInfo(token)
        setUserData(userRes.data)
        console.log('✅ Activities: Fresh user profile loaded')
      } catch (err: any) {
        console.error('❌ Activities: Failed to load fresh user profile:', err)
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

  // Initial load - Progress tab data
  useEffect(() => {
    loadUserProfile()
    loadStatsData()
  }, [loadUserProfile, loadStatsData])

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
  useEffect(() => {
    if (tab !== 1) return undefined
    let isMounted = true
    setSessionsLoading(true)
    setSessionsError(null)
    setSessions([])
    ;(async () => {
      try {
        const token = await getToken()
        if (!token) throw new Error('No auth token')
        const res = await getUserSessions(token)
        if (isMounted) {
          setSessions(res.data)
        }
      } catch (err: any) {
        if (isMounted) setSessionsError('Failed to load activities')
      } finally {
        if (isMounted) setSessionsLoading(false)
      }
    })()
    return () => { isMounted = false }
  }, [tab])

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
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      {/* Custom Profile Header */}
      <View style={[$styles.container, { flexDirection: 'row', alignItems: 'center', marginTop: 18, marginBottom: 6 }]}>
        <AutoImage
          source={{ uri: userData?.profile?.avatarUrl || userData?.avatarUrl || 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' }}
          fallbackSource={{ uri: 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' }}
          style={{ width: 64, height: 64, borderRadius: 32, borderWidth: 3, borderColor: theme.colors.tint, marginRight: 16 }}
        />
        <View style={{ flex: 1 }}>
          <Text style={{ color: theme.colors.text,fontSize: 18, fontWeight: 'bold' }}>{userData?.profile?.displayName || userData?.name || 'You'}</Text>
          <Text style={{ color: theme.colors.textDim, fontSize: 16 }}>@{userData?.profile?.username || userData?.username || 'username'}</Text>
          <Text style={{ color: theme.colors.textDim, fontSize: 10 }}>{userData?.profile?.bio || 'Add Bio'}</Text>

        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <TouchableOpacity 
            onPress={() => navigation.navigate('Profile' as never)}
            style={{ backgroundColor: theme.colors.background, borderRadius: 20, padding: 8, elevation: 2 }}
          >
            <MaterialIcons name="edit" size={24} color={theme.colors.text} />
          </TouchableOpacity>
          <TouchableOpacity 
            onPress={navigateToSettings}
            style={{ backgroundColor: theme.colors.background, borderRadius: 20, padding: 8, marginRight: 8, elevation: 2 }}
          >
            <MaterialIcons name="settings" size={24} color={theme.colors.text} />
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
            
            {/* Stat Cards Row (Single Row, 4 Cards) */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 }}>
              {/* Sessions Card */}
              <View style={{ flex: 1, backgroundColor: theme.colors.background, borderRadius: 12, borderWidth: 2, borderColor: theme.colors.tint, alignItems: 'center', marginRight: 8, paddingVertical: 8, paddingHorizontal: 8 }}>
                <MaterialIcons name="emoji-people" size={28} color={theme.colors.tint} />
                <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 16, marginTop: 6 }}>{userStats?.totalSessions ?? 0}</Text>
                <Text style={{ color: theme.colors.textDim, fontSize: 12, marginTop: 2 }}>Sessions</Text>
              </View>
              {/* Calories Card */}
              <View style={{ flex: 1, backgroundColor: theme.colors.background, borderRadius: 12, borderWidth: 2, borderColor: theme.colors.tint, alignItems: 'center', marginRight: 8, paddingVertical: 8, paddingHorizontal: 8 }}>
                <MaterialIcons name="local-fire-department" size={28} color={theme.colors.tint} />
                <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 16, marginTop: 6 }}>{userStats?.totalKcal ?? 0}</Text>
                <Text style={{ color: theme.colors.textDim, fontSize: 12, marginTop: 2 }}>kcal</Text>
              </View>
              {/* Time Card */}
              <View style={{ flex: 1, backgroundColor: theme.colors.background, borderRadius: 12, borderWidth: 2, borderColor: theme.colors.tint, alignItems: 'center', marginRight: 8, paddingVertical: 8, paddingHorizontal: 8 }}>
                <MaterialIcons name="access-time" size={28} color={theme.colors.tint} />
                <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 16, marginTop: 6 }}>{userStats?.totalTimeMinutes ? `${Math.floor(userStats.totalTimeMinutes / 60)}h ${userStats.totalTimeMinutes % 60}m` : '0h 0m'}</Text>
                <Text style={{ color: theme.colors.textDim, fontSize: 12, marginTop: 2 }}>Minutes</Text>
              </View>
              {/* Steps Card */}
              <View style={{ flex: 1, backgroundColor: theme.colors.background, borderRadius: 12, borderWidth: 2, borderColor: theme.colors.tint, alignItems: 'center', paddingVertical: 8, paddingHorizontal: 8 }}>
                <MaterialIcons name="directions-run" size={28} color={theme.colors.tint} />
                <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 16, marginTop: 6 }}>{userStats?.totalSteps ?? 0}</Text>
                <Text style={{ color: theme.colors.textDim, fontSize: 12, marginTop: 2 }}>Steps</Text>
              </View>
            </View>
            {/* Streak Cards */}
            <View style={{ flexDirection: 'row', marginBottom: 12 }}>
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
            {/* Most Loved Style */}
            <View style={{ backgroundColor: theme.colors.background, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.tint, alignItems: 'center', padding: 16, marginBottom: 12 }}>
              <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 18 }}>{userStats?.mostPlayedStyle || 'N/A'}</Text>
              <Text style={{ color: theme.colors.textDim, fontSize: 14 }}>Most Loved Style</Text>
            </View>
            {/* Trophies Case */}
            <View style={{ backgroundColor: theme.colors.background, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.tint, alignItems: 'center', padding: 16, marginBottom: 12 }}>
              <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 18 }}>{userStats?.trophies?.length ?? 0}</Text>
              <Text style={{ color: theme.colors.textDim, fontSize: 14 }}>Trophies</Text>
              {userStats?.trophies?.length === 0 && (
                <Text style={{ color: theme.colors.textDim, fontSize: 12, marginTop: 4 }}>No trophies yet</Text>
              )}
            </View>
            {/* Level Card */}
            <View style={{ backgroundColor: theme.colors.background, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.tint, alignItems: 'center', padding: 16, marginBottom: 12 }}>
              <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 18 }}>{userStats?.level ?? 0}</Text>
              <Text style={{ color: theme.colors.textDim, fontSize: 14 }}>Level</Text>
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

            <View style={{ marginVertical: 24 }}>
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
            </View>
          </View>
        ) : (
          <View style={{ minHeight: 200 }}>
            {sessionsLoading && (
              <Text preset="subheading">Loading activities...</Text>
            )}
            {sessionsError && (
              <Text style={{ color: 'red', marginBottom: 16 }}>{sessionsError}</Text>
            )}
            {!sessionsLoading && !sessionsError && sessions.length === 0 && (
              <Text preset="subheading">No activities to show yet.</Text>
            )}
            {sessions.map((session) => (
              <FeedCard key={session._id} post={session} />
            ))}
          </View>
        )}

      </Animated.ScrollView>
    </View>
  )
} 