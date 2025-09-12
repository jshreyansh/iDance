import React, { useEffect, useState, useRef } from 'react'
import { View, ActivityIndicator, Animated, useWindowDimensions, Platform } from 'react-native'
import { getFeed } from '@/infra/api/endpoints/feed.api'
import { getToken } from '@/infra/storage/tokenStorage'
import { FeedCard } from '@/components/FeedCard'
import { FeedHeader } from '@/components/FeedHeader'
import { LearnDanceFromVideos } from '@/components/LearnDanceFromVideos'
import { useAppTheme } from '@/theme/context'
import { Screen } from '@/components/Screen'

export const FeedScreen = () => {
  const [feed, setFeed] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const { theme } = useAppTheme()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  const scrollY = useRef(new Animated.Value(0)).current

  useEffect(() => {
    (async () => {
      setLoading(true)
      const token = await getToken()
      if (token) {
        try {
          const res = await getFeed(token)
          
          // Log video URLs for debugging
          if (res.data && Array.isArray(res.data)) {
            res.data.forEach((post, index) => {
              // console.log(`FeedScreen: Post ${index} - videoURL:`, post.videoURL)
              // console.log(`FeedScreen: Post ${index} - videoThumbnailUrl:`, post.videoThumbnailUrl)
            })
          }
          
          setFeed(res.data)
        } catch (e) {
          console.error('FeedScreen: Error fetching feed:', e)
          setFeed([])
        }
      }
      setLoading(false)
    })()
  }, [])

  // Platform-specific header heights: mobile needs more space, web is fine
  const headerHeight = isDesktop ? 0 : (Platform.OS === 'web' ? 80 : 120)
  const headerMargin = isDesktop ? 0 : (Platform.OS === 'web' ? 16 : 20)
  const headerOpacity = scrollY.interpolate({
    inputRange: [0, headerHeight],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  })

  if (loading) {
    return (
      <Screen preset="fixed" style={{ backgroundColor: theme.colors.background }}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={theme.colors.tint} />
        </View>
      </Screen>
    )
  }

  return (
    <Screen preset="fixed" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ 
        flex: 1, 
        alignItems: 'center',
        maxWidth: 600,
        alignSelf: 'center',
        width: '100%',
      }}>
        {!isDesktop && (
          <Animated.View style={{ 
            position: 'absolute', 
            top: 0, 
            left: 0, 
            right: 0, 
            zIndex: 10, 
            opacity: headerOpacity,
            maxWidth: 600,
            alignSelf: 'center',
          }}>
            <FeedHeader />
          </Animated.View>
        )}
        <Animated.FlatList
          data={feed}
          ItemSeparatorComponent={() => <View style={{ height: 40 }} />}
          keyExtractor={item => item._id}
          renderItem={({ item }) => <FeedCard post={item} edgeToEdge />}
          ListHeaderComponent={<LearnDanceFromVideos />}
          contentContainerStyle={{ 
            paddingTop: isDesktop ? 30 : headerHeight + headerMargin + 30, 
            paddingBottom: 32 
          }}
          style={{ 
            backgroundColor: theme.colors.background, 
            flex: 1,
            maxWidth: 600,
            width: '100%',
          }}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: true }
          )}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={true}
          bounces={true}
          overScrollMode="always"
        />
      </View>
    </Screen>
  )
} 