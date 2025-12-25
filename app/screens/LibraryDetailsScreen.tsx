import React, { useState, useEffect } from 'react'
import { View, FlatList, ActivityIndicator, TouchableOpacity, Image, useWindowDimensions } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { LibrarySession } from '@/types/danceLibrary.types'
import { getLibrarySessions } from '@/infra/api/endpoints/library.api'
import { getToken } from '@/infra/storage/tokenStorage'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'

interface LibraryDetailsScreenProps {
  navigation: any
  route: {
    params: {
      categoryId: string
      categoryName: string
    }
  }
}

export const LibraryDetailsScreen: React.FC<LibraryDetailsScreenProps> = () => {
  const { theme } = useAppTheme()
  const navigation = useNavigation()
  const route = useRoute<any>()
  const { top } = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  
  const { categoryId, categoryName } = route.params || {}
  
  const [sessions, setSessions] = useState<LibrarySession[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)

  useEffect(() => {
    if (categoryId) {
      fetchSessions()
    }
  }, [categoryId, page])

  const fetchSessions = async () => {
    try {
      setLoading(true)
      setError(null)
      const token = await getToken()
      if (!token) {
        setError('Please log in to view library sessions')
        setLoading(false)
        return
      }
      
      const response = await getLibrarySessions(token, categoryId, page, 20)
      if (response.data?.items) {
        if (page === 1) {
          setSessions(response.data.items)
        } else {
          setSessions(prev => [...prev, ...response.data.items])
        }
        setHasMore(response.data.hasMore || false)
      } else {
        setError('Failed to load sessions')
      }
    } catch (err: any) {
      console.error('Error fetching library sessions:', err)
      setError(err?.response?.data?.message || err?.message || 'Failed to load library sessions')
    } finally {
      setLoading(false)
    }
  }

  const handleSessionPress = (session: LibrarySession, index: number) => {
    // Map sessions to userContent format for VideoReelScreen
    const userContent = sessions.map(s => ({
      id: s.id,
      videoUrl: s.processedVideoURL || s.videoUrl,
      previewImage: s.thumbnailUrl || s.videoThumbnailUrl,
      userId: s.userId,
      userName: s.style,
      caption: s.highlightText,
    }))

    ;(navigation as any).navigate('VideoReel', {
      initialPostId: session.id,
      userContent: userContent,
      currentIndex: index,
      userId: session.userId,
      userName: session.style,
    })
  }

  const loadMore = () => {
    if (!loading && hasMore) {
      setPage(prev => prev + 1)
    }
  }

  const renderSessionItem = ({ item, index }: { item: LibrarySession; index: number }) => {
    // Extract step name from highlightText (format: "Step Name - Reject \nStyle - Hip Hop")
    const stepName = item.highlightText?.split('\n')[0]?.split(' - ')[1] || item.highlightText || 'Dance Step'
    
    return (
      <TouchableOpacity
        style={{
          flexDirection: 'row',
          
          marginBottom: theme.spacing.sm,
          backgroundColor: theme.colors.globalBackground,
          borderRadius: 12,
          paddingLeft:10,
          borderColor: theme.colors.separator,
        }}
        onPress={() => handleSessionPress(item, index)}
        activeOpacity={0.7}
      >
        {/* Thumbnail on the left */}
        <Image
          source={{ uri: item.thumbnailUrl || item.videoThumbnailUrl }}
          style={{
            width: 80,
            height: 130,
            borderRadius: 8,
            backgroundColor: theme.colors.palette.neutral300,
          }}
          resizeMode="cover"
        />
        
        {/* Content on the right */}
        <View style={{ flex: 1, marginLeft: theme.spacing.md, justifyContent: 'space-between' ,padding: theme.spacing.md  }}>
          <View>
            {/* Style Name */}
            {/* <Text
              style={{
                fontSize: 18,
                fontWeight: 'bold',
                color: theme.colors.text,
                marginBottom: theme.spacing.xs,
              }}
              numberOfLines={1}
            >
              {item.style}
            </Text> */}
            
            {/* Step Name */}
            <Text
              style={{
                fontSize: 20,
                fontWeight: '600',
                color: theme.colors.text,
                marginBottom: theme.spacing.xs,
              }}
              numberOfLines={2}
            >
              {stepName}
            </Text>
            
            {/* Tags */}
            {item.tags && item.tags.length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: theme.spacing.xs }}>
                {item.tags.slice(0, 3).map((tag, tagIndex) => (
                  <View
                    key={tagIndex}
                    style={{
                      backgroundColor: theme.colors.tint + '20',
                      paddingHorizontal: theme.spacing.sm,
                      paddingVertical: theme.spacing.xxs,
                      borderRadius: 12,
                      marginRight: theme.spacing.xs,
                      marginBottom: theme.spacing.xxs,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        color: theme.colors.tint,
                        fontWeight: '500',
                      }}
                    >
                      {tag}
                    </Text>
                  </View>
                ))}
                {item.tags.length > 3 && (
                  <Text
                    style={{
                      fontSize: 12,
                      color: theme.colors.textDim,
                      marginLeft: theme.spacing.xs,
                    }}
                  >
                    +{item.tags.length - 3} more
                  </Text>
                )}
              </View>
            )}
          </View>
          
          {/* Play icon indicator */}
          {/* <View style={{ alignSelf: 'flex-end', marginTop: theme.spacing.sm }}>
            <MaterialIcons name="play-circle-filled" size={32} color={theme.colors.tint} />
          </View> */}
        </View>
      </TouchableOpacity>
    )
  }

  const renderFooter = () => {
    if (!loading || page === 1) return null
    
    return (
      <View style={{ paddingVertical: theme.spacing.lg, alignItems: 'center' }}>
        <ActivityIndicator size="small" color={theme.colors.tint} />
      </View>
    )
  }

  const renderEmpty = () => {
    if (loading) return null
    
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: theme.spacing.xl }}>
        <Text style={{ color: theme.colors.textDim, fontSize: 16, textAlign: 'center' }}>
          No sessions found for this category
        </Text>
      </View>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      {/* Header */}
      <View style={{ 
        paddingTop: top + theme.spacing.lg, 
        paddingHorizontal: theme.spacing.lg,
        paddingBottom: theme.spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
      }}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={{ marginRight: theme.spacing.md }}
        >
          <MaterialIcons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={{
          fontSize: 22,
          fontWeight: 'bold',
          color: theme.colors.text,
          textAlign: 'left',
          fontFamily: theme.typography.primary.bold,
          flex: 1,
        }}>
          {categoryName || 'Library'}
        </Text>
      </View>

      {/* Content */}
      <View style={{ flex: 1, paddingHorizontal: theme.spacing.lg , marginTop: theme.spacing.lg}}>
        {loading && page === 1 ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <ActivityIndicator size="large" color={theme.colors.tint} />
          </View>
        ) : error ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
            <Text style={{ color: theme.colors.text, fontSize: 16, textAlign: 'center' }}>
              {error}
            </Text>
          </View>
        ) : (
          <FlatList
            data={sessions}
            renderItem={renderSessionItem}
            keyExtractor={(item) => item.id}
            ListEmptyComponent={renderEmpty}
            ListFooterComponent={renderFooter}
            onEndReached={loadMore}
            onEndReachedThreshold={0.5}
            showsVerticalScrollIndicator={true}
            contentContainerStyle={{
              paddingBottom: theme.spacing.xl,
            }}
          />
        )}
      </View>
    </View>
  )
}

