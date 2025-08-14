import React, { useEffect, useState, useRef } from 'react'
import { View, ActivityIndicator, Animated } from 'react-native'
import { getFeed } from '@/infra/api/endpoints/feed.api'
import { getToken } from '@/infra/storage/tokenStorage'
import { FeedCard } from '@/components/FeedCard'
import { FeedHeader } from '@/components/FeedHeader'
import { ActionCards } from '@/components/ActionCards'
import { useAppTheme } from '@/theme/context'
import { Screen } from '@/components/Screen'

export const FeedScreen = () => {
  const [feed, setFeed] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const { theme } = useAppTheme()
  const scrollY = useRef(new Animated.Value(0)).current

  useEffect(() => {
    (async () => {
      setLoading(true)
      const token = await getToken()
      if (token) {
        try {
          const res = await getFeed(token)
          setFeed(res.data)
        } catch (e) {
          setFeed([])
        }
      }
      setLoading(false)
    })()
  }, [])

  const headerHeight = 80
  const headerMargin = 16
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
    <Screen preset="fixed" style={{ backgroundColor: theme.colors.globalBackground }}>
      <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, opacity: headerOpacity }}>
        <FeedHeader />
      </Animated.View>
      <Animated.FlatList
        data={feed}
        ItemSeparatorComponent={() => <View style={{ height: 40 }} />}
        keyExtractor={item => item._id}
        renderItem={({ item }) => <FeedCard post={item} edgeToEdge />}
        ListHeaderComponent={<ActionCards />}
        contentContainerStyle={{ paddingTop: headerHeight + headerMargin + 30, paddingBottom: 32 }}
        style={{ backgroundColor: theme.colors.background, flex: 1 }}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={true}
        bounces={true}
        overScrollMode="always"
      />
    </Screen>
  )
} 