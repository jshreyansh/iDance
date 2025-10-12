import React, { useEffect, useRef, useState, useCallback } from 'react'
import { View, ActivityIndicator, Animated, useWindowDimensions, Platform, Text, ViewToken } from 'react-native'
import { FeedCard } from '@/components/FeedCard'
import { FeedHeader } from '@/components/FeedHeader'
import { LearnDanceFromVideos } from '@/components/LearnDanceFromVideos'
import { useAppTheme } from '@/theme/context'
import { Screen } from '@/components/Screen'
import { useFeedPagination } from '@/hooks/useFeedPagination'
import { useNavigation } from '@react-navigation/native'

// Module-level flag to track if we've auto-navigated in this app session
// This persists across component mounts/unmounts
let hasAutoNavigatedToReels = false

// Export function to reset the flag (called on logout)
export const resetAutoNavigationFlag = () => {
  hasAutoNavigatedToReels = false
}

export const FeedScreen = () => {
  const { theme } = useAppTheme()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  const scrollY = useRef(new Animated.Value(0)).current
  const navigation = useNavigation()
  
  // Track visible video IDs for optimization (current + next 3 videos)
  const [visibleVideoIds, setVisibleVideoIds] = useState<Set<string>>(new Set())

  // Use pagination hook with limit=8 for FeedScreen
  const {
    posts: feed,
    initialLoading,
    loading: loadingMore,
    refreshing,
    hasMore,
    loadInitialPosts,
    loadMorePosts,
    refresh,
  } = useFeedPagination({ limit: 8 })

  // Auto-navigate to VideoReelScreen on native platforms when feed is loaded (only once per app session)
  useEffect(() => {
    if (Platform.OS !== 'web' && !hasAutoNavigatedToReels && feed.length > 0 && !initialLoading) {
      hasAutoNavigatedToReels = true
      const firstVideo = feed.find(item => item.videoURL || item.processedVideoURL)
      if (firstVideo) {
        // Small delay for smooth transition
        setTimeout(() => {
          ;(navigation as any).navigate('VideoReel', { 
            initialPostId: firstVideo._id 
          })
        }, 300)
      }
    }
  }, [feed, initialLoading, navigation])

  // Load initial posts on mount
  useEffect(() => {
    loadInitialPosts()
  }, [loadInitialPosts])

  // Keep a ref to current feed for stable callback
  const feedRef = useRef(feed)
  useEffect(() => {
    feedRef.current = feed
  }, [feed])

  // Track viewable items and preload next 3 videos - STABLE callback using ref
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const visible = new Set<string>()
    
    viewableItems.forEach((viewableItem) => {
      const post = viewableItem.item
      if (post && post._id) {
        visible.add(post._id)
      }
    })
    
    // Add next 3 videos for preloading (n+3 strategy)
    if (viewableItems.length > 0) {
      const lastVisibleIndex = viewableItems[viewableItems.length - 1].index
      if (typeof lastVisibleIndex === 'number') {
        const currentFeed = feedRef.current
        for (let i = 1; i <= 3; i++) {
          const nextIndex = lastVisibleIndex + i
          if (nextIndex < currentFeed.length) {
            const nextPost = currentFeed[nextIndex]
            if (nextPost && nextPost._id) {
              visible.add(nextPost._id)
            }
          }
        }
      }
    }
    
    setVisibleVideoIds(visible)
  }).current

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50, // Consider item visible when 50% is shown
    minimumViewTime: 100,
  }).current

  // Platform-specific header heights: mobile needs more space, web is fine
  const headerHeight = isDesktop ? 0 : (Platform.OS === 'web' ? 80 : 120)
  const headerMargin = isDesktop ? 0 : (Platform.OS === 'web' ? 16 : 20)
  const headerOpacity = scrollY.interpolate({
    inputRange: [0, headerHeight],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  })

  // Render footer component for loading state
  const renderFooter = () => {
    if (!loadingMore) return null
    
    return (
      <View style={{ paddingVertical: 20, alignItems: 'center' }}>
        <ActivityIndicator size="small" color={theme.colors.tint} />
      </View>
    )
  }

  // Render empty state
  const renderEmptyState = () => {
    if (initialLoading) return null
    
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 60 }}>
        <Text style={{ color: theme.colors.textDim, fontSize: 16 }}>
          No posts yet. Start dancing!
        </Text>
      </View>
    )
  }

  // Show initial loading state
  if (initialLoading) {
    return (
      <Screen preset="fixed" style={{ backgroundColor: theme.colors.background }}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16 }}>
          <ActivityIndicator size="large" color={theme.colors.tint} />
          {Platform.OS !== 'web' && (
            <Text style={{ color: theme.colors.text, fontSize: 16, marginTop: 12 }}>
              Loading your dance feed...
            </Text>
          )}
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
            <FeedHeader feed={feed} />
          </Animated.View>
        )}
        <Animated.FlatList
          data={feed}
          ItemSeparatorComponent={() => <View style={{ height: 40 }} />}
          keyExtractor={item => item._id}
          renderItem={({ item }) => (
            <FeedCard 
              post={item} 
              edgeToEdge 
              isVisible={visibleVideoIds.has(item._id)}
            />
          )}
          ListHeaderComponent={<LearnDanceFromVideos />}
          ListFooterComponent={renderFooter}
          ListEmptyComponent={renderEmptyState}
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
          // Pagination props
          onEndReached={loadMorePosts}
          onEndReachedThreshold={0.6}
          // Pull-to-refresh
          refreshing={refreshing}
          onRefresh={refresh}
          // Performance optimizations
          removeClippedSubviews={true}
          maxToRenderPerBatch={4}
          initialNumToRender={4}
          windowSize={7}
          // Visibility tracking for video optimization (using stable ref)
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
        />
      </View>
    </Screen>
  )
} 