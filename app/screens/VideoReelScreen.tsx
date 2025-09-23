import React, { useCallback, useMemo, useRef, useState, useEffect } from 'react'
import { View, FlatList, Dimensions, StatusBar, Platform, TouchableWithoutFeedback, TouchableOpacity, ViewToken, Text, Image } from 'react-native'
import Video from 'react-native-video'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import { getFeed, likeSession, unlikeSession } from '@/infra/api/endpoints/feed.api'
import { getDanceBreakdown } from '@/infra/api/endpoints/auth.api'
import { getToken } from '@/infra/storage/tokenStorage'
import { useNavigation, useRoute } from '@react-navigation/native'
import { Icon } from '@/components/Icon'
import { useLearningPlaygroundScreenName } from '@/utils/platformNavigation'

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get('window')

type ReelItem = {
  id: string
  videoUrl: string
  thumbnail?: string
  caption?: string
  user?: { id?: string; name?: string; avatar?: string }
  likes?: number
}

export const VideoReelScreen = () => {
  const { theme } = useAppTheme()
  const navigation = useNavigation()
  const route = useRoute<any>()
  const getLearningPlaygroundScreen = useLearningPlaygroundScreenName()

  // Guard: only render on native
  if (Platform.OS === 'web') {
    return <View style={{ flex: 1, backgroundColor: theme.colors.background }} />
  }

  const [items, setItems] = useState<ReelItem[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [pausedByUser, setPausedByUser] = useState(false)
  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({})
  const [likeBusy, setLikeBusy] = useState<Record<string, boolean>>({})
  const [likeCountMap, setLikeCountMap] = useState<Record<string, number>>({})
  const [screenLoading, setScreenLoading] = useState(false)
  const [analysisProgress, setAnalysisProgress] = useState(0)
  const [analysisMessageIndex, setAnalysisMessageIndex] = useState(0)
  const analysisMessages = [
    'Analyzing dance moves...',
    'Breaking down choreography...',
    'Identifying dance steps...',
    'Processing movement patterns...',
    'Creating step-by-step guide...',
    'Finalizing breakdown...'
  ]

  const initialPostId: string | undefined = route.params?.initialPostId

  useEffect(() => {
    ;(async () => {
      try {
        const token = await getToken()
        const res = token ? await getFeed(token) : { data: [] }
        const mapped: ReelItem[] = (res.data || []).map((p: any) => ({
          id: p._id,
          videoUrl: p.processedVideoURL || p.videoURL,
          thumbnail: p.videoThumbnailUrl,
          caption: p.highlightText,
          user: { name: p.userProfile?.displayName, avatar: p.userProfile?.avatarUrl },
          likes: p.likesCount,
        })).filter((i: ReelItem) => !!i.videoUrl)
        setItems(mapped)
        const counts: Record<string, number> = {}
        mapped.forEach(m => { counts[m.id] = typeof m.likes === 'number' ? m.likes! : 0 })
        setLikeCountMap(counts)
        if (initialPostId) {
          const idx = mapped.findIndex(i => i.id === initialPostId)
          if (idx >= 0) setCurrentIndex(idx)
        }
      } catch (e) {
        setItems([])
      }
    })()
  }, [initialPostId])

  const viewConfig = useMemo(() => ({ itemVisiblePercentThreshold: 80 }), [])

  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    if (viewableItems && viewableItems.length > 0) {
      const top = viewableItems[0]
      if (typeof top.index === 'number') {
        setCurrentIndex(top.index)
      }
    }
  })

  const getItemLayout = useCallback((_: any, index: number) => ({
    length: SCREEN_HEIGHT,
    offset: SCREEN_HEIGHT * index,
    index,
  }), [])

  const renderItem = useCallback(({ item, index }: { item: ReelItem; index: number }) => (
    <ReelCard
      key={item.id}
      item={item}
      isActive={index === currentIndex && !pausedByUser}
      onTogglePause={() => setPausedByUser(v => !v)}
      likeCount={likeCountMap[item.id] ?? 0}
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
        // Show modal + call breakdown API similar to FeedCard
        ;(async () => {
          setScreenLoading(true)
          setAnalysisProgress(0)
          setAnalysisMessageIndex(0)
          const progressInterval = setInterval(() => {
            setAnalysisProgress(prev => {
              const inc = Math.random() * 8 + 3
              const next = Math.min(prev + inc, 85)
              if (next >= 85) clearInterval(progressInterval)
              return next
            })
          }, 1200)

          const msgInterval = setInterval(() => {
            setAnalysisMessageIndex(prev => (prev + 1) % analysisMessages.length)
          }, 2000)

          try {
            const token = await getToken()
            if (!token) throw new Error('Please login to use this feature')
            const response = await getDanceBreakdown(token, {
              video_url: item.videoUrl,
              target_difficulty: 'beginner',
              mode: 'manual'
            })
            clearInterval(progressInterval)
            clearInterval(msgInterval)
            if (response.data?.success) {
              setAnalysisProgress(100)
              setAnalysisMessageIndex(analysisMessages.length - 1)
              setTimeout(() => {
                setScreenLoading(false)
                ;(navigation as any).navigate(getLearningPlaygroundScreen, { breakdownData: response.data })
              }, 800)
            } else {
              setScreenLoading(false)
            }
          } catch (e) {
            setScreenLoading(false)
          }
        })()
      }}
      theme={theme}
    />
  ), [currentIndex, pausedByUser, navigation, theme, getLearningPlaygroundScreen, likeBusy, likedMap, likeCountMap])

  return (
    <View style={{ flex: 1, backgroundColor: 'black' }}>
      <StatusBar barStyle="light-content" hidden />
      {/* Floating Back Button */}
      <View style={{ position: 'absolute', top: 96, left: 22, zIndex: 10 }}>
        <TouchableOpacity
          onPress={() => (navigation as any).goBack()}
          activeOpacity={0.8}
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: 'rgba(0,0,0,0.45)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <MaterialIcons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
      </View>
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
        removeClippedSubviews
        windowSize={3}
        maxToRenderPerBatch={3}
        initialNumToRender={2}
        initialScrollIndex={currentIndex}
      />
      {screenLoading && (
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 50 }}>
          <View style={{ backgroundColor: theme.colors.background, borderRadius: 16, padding: 32, alignItems: 'center', minWidth: 280, maxWidth: 320 }}>
            <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: 'bold', marginTop: 0, marginBottom: 8, textAlign: 'center' }}>Analyzing Dance Moves</Text>
            <Text style={{ color: theme.colors.textDim, fontSize: 14, textAlign: 'center', marginBottom: 24, lineHeight: 20 }}>{analysisMessages[analysisMessageIndex]}</Text>
            <View style={{ width: '100%', marginBottom: 16 }}>
              <View style={{ width: '100%', height: 8, backgroundColor: theme.colors.border, borderRadius: 4, overflow: 'hidden' }}>
                <View style={{ height: '100%', backgroundColor: theme.colors.tint, width: `${analysisProgress}%`, borderRadius: 4 }} />
              </View>
              <Text style={{ color: theme.colors.textDim, fontSize: 12, textAlign: 'center', marginTop: 8 }}>{Math.round(analysisProgress)}% Complete</Text>
            </View>
          </View>
        </View>
      )}
    </View>
  )
}

function ReelCard({ item, isActive, onTogglePause, onLike, onBreakdown, likeCount, theme }: { item: ReelItem; isActive: boolean; onTogglePause: () => void; onLike: () => void; onBreakdown: () => void; likeCount: number; theme: any }) {
  const lastTap = useRef<number>(0)

  const handleTap = () => {
    const now = Date.now()
    if (now - lastTap.current < 250) {
      onLike()
    } else {
      onTogglePause()
    }
    lastTap.current = now
  }

  return (
    <View style={{ height: SCREEN_HEIGHT, width: SCREEN_WIDTH, backgroundColor: 'black' }}>
      <TouchableWithoutFeedback onPress={handleTap}>
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
          <Video
            source={{ uri: item.videoUrl }}
            style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}
            resizeMode={'cover'}
            paused={!isActive}
            repeat
            muted
            playInBackground={false}
            playWhenInactive={false}
            ignoreSilentSwitch={'obey'}
          />
        </View>
      </TouchableWithoutFeedback>

      {/* Right action rail (raised a bit) */}
      <View style={{ position: 'absolute', right: 20, bottom: 120, alignItems: 'center' }}>
        <TouchableOpacity onPress={onLike as any} activeOpacity={0.8}>
          <Icon icon="heart" size={26} color={theme.colors.palette.neutral100} />
        </TouchableOpacity>
        <Text style={{ color: '#fff', marginTop: 6, fontWeight: '600' }}>{likeCount}</Text>
        <View style={{ height: 18 }} />
        <TouchableWithoutFeedback onPress={onBreakdown as any}>
          <View>
            <Text style={{ color: theme.colors.tint, fontWeight: '700' }}>See Breakdown</Text>
          </View>
        </TouchableWithoutFeedback>
      </View>

      {/* Bottom-left info with extra bottom padding */}
      <View style={{ position: 'absolute', left: 12, right: 84, bottom: 48 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
          {item.user?.avatar ? (
            <Image source={{ uri: item.user.avatar }} style={{ width: 36, height: 36, borderRadius: 18, marginRight: 8 }} />
          ) : null}
          <Text style={{ color: 'white', fontWeight: '700' }}>{item.user?.name || 'dancer'}</Text>
        </View>
        {!!item.caption && (
          <Text style={{ color: 'white' }} numberOfLines={3}>{item.caption}</Text>
        )}
      </View>
    </View>
  )
}

export default VideoReelScreen


