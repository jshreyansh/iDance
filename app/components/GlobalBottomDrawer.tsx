import React, { forwardRef, useImperativeHandle, useRef, useMemo, useState, useCallback } from 'react'
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native'
import { BottomSheetModal, BottomSheetView, BottomSheetScrollView } from '@gorhom/bottom-sheet'
import { useAppTheme } from '@/theme/context'
import { Icon } from './Icon'
import { AutoImage } from './AutoImage'

export interface GlobalBottomDrawerRef {
  present: () => void
  dismiss: () => void
  setData: (data: any[], title?: string) => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
}

export interface GlobalBottomDrawerProps {
  onFollowPress?: (user: any) => void
}

export const GlobalBottomDrawer = forwardRef<GlobalBottomDrawerRef, GlobalBottomDrawerProps>(
  ({ onFollowPress }, ref) => {
    const { theme } = useAppTheme()
    const bottomSheetModalRef = useRef<BottomSheetModal>(null)
    const snapPoints = useMemo(() => ['52%', '90%'], [])

    const [data, setData] = useState<any[]>([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [title, setTitle] = useState('Likes')
    const [searchQuery, setSearchQuery] = useState('')

    // Filter data based on search query
    const filteredData = useMemo(() => {
      if (!searchQuery.trim()) return data
      return data.filter(item => 
        item.displayName?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }, [data, searchQuery])

    const present = useCallback(() => {
      bottomSheetModalRef.current?.present()
      // Ensure it opens to 50% height
      setTimeout(() => {
        bottomSheetModalRef.current?.snapToIndex(0)
      }, 100)
    }, [])

    const dismiss = useCallback(() => {
      bottomSheetModalRef.current?.dismiss()
      setSearchQuery('')
    }, [])

    const updateData = useCallback((newData: any[], newTitle = 'Likes') => {
      setData(newData)
      setTitle(newTitle)
    }, [])

    const updateLoading = useCallback((isLoading: boolean) => {
      setLoading(isLoading)
    }, [])

    const updateError = useCallback((errorMessage: string | null) => {
      setError(errorMessage)
    }, [])

    useImperativeHandle(ref, () => ({
      present,
      dismiss,
      setData: updateData,
      setLoading: updateLoading,
      setError: updateError,
    }), [present, dismiss, updateData, updateLoading, updateError])

    const handleFollowPress = useCallback((user: any) => {
      if (onFollowPress) {
        onFollowPress(user)
      }
    }, [onFollowPress])

    return (
      <BottomSheetModal
        ref={bottomSheetModalRef}
        snapPoints={snapPoints}
        index={0}
        enablePanDownToClose={true}
        enableDismissOnClose={true}
        animateOnMount={true}
        backgroundStyle={{ backgroundColor: theme.colors.background }}
        handleStyle={{ backgroundColor: theme.colors.background }}
        handleIndicatorStyle={{ backgroundColor: theme.colors.textDim }}
        backdropComponent={({ style }) => (
          <View style={[style, { backgroundColor: 'rgba(0, 0, 0, 0.5)' }]} />
        )}
        style={{ zIndex: 999999 }}
        containerStyle={{ zIndex: 999999 }}
      >
        <BottomSheetView style={[styles.content, { backgroundColor: theme.colors.background }]}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={dismiss}>
              <Text>  </Text>
            </TouchableOpacity>
            
            <Text style={[styles.title, { color: theme.colors.text }]}>{title}</Text>
            
              
              
              <TouchableOpacity onPress={dismiss}>
              <Icon icon="x" size={18} color={theme.colors.textDim} />
            </TouchableOpacity>
           
          </View>

          {/* Search Input */}
          <TextInput
            style={[styles.searchInput, { 
              backgroundColor: theme.colors.palette.neutral200,
              borderColor: theme.colors.palette.neutral300,
              color: theme.colors.text
            }]}
            placeholder="Search..."
            placeholderTextColor={theme.colors.textDim}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />

          {/* Content */}
          {loading ? (
            <View style={styles.centerContainer}>
              <Text style={{ color: theme.colors.text }}>Loading...</Text>
            </View>
          ) : error ? (
            <View style={styles.centerContainer}>
              <Text style={{ color: theme.colors.text, fontWeight: 'bold', fontSize: 16 }}>{error}</Text>
            </View>
          ) : filteredData.length === 0 ? (
            <View style={styles.centerContainer}>
              <Text style={{ color: theme.colors.text, fontSize: 16 }}>No data available.</Text>
            </View>
          ) : (
            <BottomSheetScrollView style={styles.list}>
              {filteredData.map((item, index) => (
                <View key={item.userId || index} style={[styles.listItem, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <AutoImage
                    source={{ uri: item.avatarUrl || 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' }}
                    fallbackSource={{ uri: 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' }}
                    style={styles.avatar}
                  />
                  <View style={styles.userInfo}>
                    <Text style={[styles.displayName, { color: theme.colors.text }]}>{item.displayName}</Text>
                    {item.isPro && (
                      <View style={styles.proBadge}>
                        <Text style={styles.proBadgeText}>PRO</Text>
                      </View>
                    )}
                  </View>
                  <TouchableOpacity 
                    style={[styles.followButton, { backgroundColor: theme.colors.tint }]}
                    onPress={() => handleFollowPress(item)}
                  >
                    <Text style={styles.followButtonText}>Follow</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </BottomSheetScrollView>
          )}
        </BottomSheetView>
      </BottomSheetModal>
    )
  }
)

const styles = StyleSheet.create({
  content: {
    flex: 1,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  searchInput: {
    height: 50,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 15,
    fontSize: 16,
    marginBottom: 15,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 200,
  },
  list: {
    flex: 1,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 10,
  },
  userInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  displayName: {
    fontWeight: 'bold',
    fontSize: 16,
  },
  proBadge: {
    backgroundColor: '#a259ff',
    borderRadius: 6,
    marginLeft: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  proBadgeText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 12,
  },
  followButton: {
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  followButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
}) 