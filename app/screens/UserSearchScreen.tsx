import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { View, TextInput, FlatList, ViewStyle, Text, TouchableOpacity, ActivityIndicator, Platform, Keyboard } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { useAppTheme } from '@/theme/context'
import { Screen } from '@/components/Screen'
import { Icon } from '@/components/Icon'
import { AutoImage } from '@/components/AutoImage'
import { getToken } from '@/infra/storage/tokenStorage'
import { searchUsers } from '@/infra/api/endpoints/user.api'

export const UserSearchScreen = () => {
  const { theme } = useAppTheme()
  const navigation = useNavigation()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const debounceRef = useRef<NodeJS.Timeout | null>(null)
  const isLoadingRef = useRef(false)

  const doSearch = useCallback(async (q: string, p: number = 1, append: boolean = false) => {
    if (!q || q.trim().length === 0) {
      setResults([])
      setHasMore(false)
      setPage(1)
      return
    }
    if (isLoadingRef.current) return
    isLoadingRef.current = true
    try {
      if (append) {
        setLoadingMore(true)
      } else {
        setLoading(true)
      }
      setError(null)
      const token = await getToken()
      if (!token) throw new Error('Authentication required')
      const res = await searchUsers(token, q.trim(), p, 20)
      const data = res?.data
      const users = Array.isArray(data?.users) ? data.users : []
      setResults(prev => append ? [...prev, ...users] : users)
      setHasMore(!!data?.hasMore)
      setPage(p)
    } catch (e: any) {
      setError(e?.message || 'Search failed')
    } finally {
      if (append) {
        setLoadingMore(false)
      } else {
        setLoading(false)
      }
      isLoadingRef.current = false
    }
  }, [])

  useEffect(() => {
    return () => {
      Keyboard.dismiss()
    }
  }, [])

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => doSearch(query, 1, false), 350)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [query, doSearch])

  const loadMore = useCallback(() => {
    if (!hasMore || loading || loadingMore || isLoadingRef.current) return
    doSearch(query, page + 1, true)
  }, [hasMore, loading, loadingMore, query, page, doSearch])

  const openProfile = useCallback((userId: string) => {
    ;(navigation as any).navigate('PublicUserProfile', { userId })
  }, [navigation])

  const renderItem = useCallback(({ item }: { item: any }) => (
    <TouchableOpacity onPress={() => openProfile(item.userId)} activeOpacity={0.8} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 }}>
      <AutoImage
        source={{ uri: item.avatarUrl || 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' }}
        fallbackSource={{ uri: 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' }}
        style={{ width: 44, height: 44, borderRadius: 22, marginRight: 12 }}
      />
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.colors.text, fontSize: 16, fontWeight: '600' }}>{item.displayName || 'User'}</Text>
        <Text style={{ color: theme.colors.textDim, fontSize: 12 }}>@{item.username}</Text>
      </View>
    </TouchableOpacity>
  ), [openProfile, theme.colors.text, theme.colors.textDim])

  const keyExtractor = useCallback((item: any, idx: number) => item.userId || `user-${idx}`, [])

  const ListFooter = useCallback(() => {
    if (!loadingMore) return null
    return (
      <View style={{ paddingVertical: 16, alignItems: 'center' }}>
        <ActivityIndicator size="small" color={theme.colors.tint} />
      </View>
    )
  }, [loadingMore, theme.colors.tint])

  return (
    <Screen preset="fixed" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ paddingTop: Platform.OS === 'web' ? 20 : 66, paddingHorizontal: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'center' }}>
        <TouchableOpacity
          onPress={() => {
            Keyboard.dismiss()
            navigation.goBack()
          }}
          activeOpacity={0.7}
        >
          <Icon icon="back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <TextInput
          placeholder="Search users by name or username"
          placeholderTextColor={theme.colors.textDim}
          value={query}
          onChangeText={setQuery}
          autoFocus
          selectionColor={theme.colors.tint}
          cursorColor={Platform.OS === 'ios' ? undefined : theme.colors.tint}
          style={{ flex: 1, marginLeft: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#ffffff', color: '#000000' }}
        />
      </View>

      <View style={{ flex: 1 }}>
        {error && (
          <Text style={{ color: theme.colors.error, textAlign: 'center', marginTop: 8 }}>{error}</Text>
        )}

        {loading && results.length === 0 ? (
          <View style={{ alignItems: 'center', marginTop: 24 }}>
            <ActivityIndicator size="small" color={theme.colors.tint} />
          </View>
        ) : (
          <FlatList
            data={results}
            keyExtractor={keyExtractor}
            renderItem={renderItem}
            onEndReached={loadMore}
            onEndReachedThreshold={0.6}
            maxToRenderPerBatch={10}
            updateCellsBatchingPeriod={50}
            getItemLayout={(data, index) => ({
              length: 68,
              offset: 68 * index,
              index,
            })}
            ItemSeparatorComponent={() => <View style={{ height: 6 }} />}
            ListFooterComponent={ListFooter}
            ListEmptyComponent={!loading ? (
              <View style={{ alignItems: 'center', marginTop: 40 }}>
                <Text style={{ color: theme.colors.textDim }}>Start typing to search users</Text>
              </View>
            ) : null}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            removeClippedSubviews={true}
            initialNumToRender={15}
            windowSize={10}
            contentContainerStyle={{ paddingBottom: 24 }}
            style={{ flex: 1 }}
          />
        )}
      </View>
    </Screen>
  )
}


