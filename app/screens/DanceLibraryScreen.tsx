import React, { useState, useEffect, useCallback, useRef } from 'react'
import { View, Alert, useWindowDimensions, ScrollView, TouchableOpacity, ActivityIndicator, Platform } from 'react-native'
import { Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { DanceStyleGrid } from '@/components/DanceLibrary/DanceStyleGrid'
import { danceStyles } from '@/data/danceStyles'
import { hipHopDetail } from '@/data/danceStyleDetails'
import { DanceStyle } from '@/types/danceLibrary.types'
import { useAppTheme } from '@/theme/context'
import { useDesktopNavigation } from '@/context/DesktopNavigationContext'
import { useNavigation } from '@react-navigation/native'
import { MaterialIcons } from '@expo/vector-icons'
import { AutoImage } from '@/components/AutoImage'
import { getToken } from '@/infra/storage/tokenStorage'
import { searchUsers } from '@/infra/api/endpoints/user.api'

interface DanceLibraryScreenProps {
  navigation: any
  route: any
}

export const DanceLibraryScreen: React.FC<DanceLibraryScreenProps> = ({ 
  navigation, 
  route 
}) => {
  const { theme: { colors, spacing, typography } } = useAppTheme()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  const isMobile = width < 768
  const nav = useNavigation()
  
  // Search state
  const [searchResults, setSearchResults] = useState<any[]>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const isLoadingRef = useRef(false)
  
  // Try to get desktop navigation, fallback to mobile navigation
  let desktopNavigation: any = null
  try {
    desktopNavigation = useDesktopNavigation()
  } catch (error) {
    // Not in desktop context, use mobile navigation
  }

  // Search users function - load default results
  const doSearch = useCallback(async (q: string = '') => {
    if (isLoadingRef.current) return
    isLoadingRef.current = true
    try {
      setSearchLoading(true)
      const token = await getToken()
      if (!token) {
        setSearchLoading(false)
        return
      }
      // Search with empty/minimal query to get default results
      const res = await searchUsers(token, q || 'z', 1, 10) // Use 'a' as default to get some results
      const data = res?.data
      const users = Array.isArray(data?.users) ? data.users : []
      setSearchResults(users)
    } catch (e: any) {
      console.error('Search error:', e)
      setSearchResults([])
    } finally {
      setSearchLoading(false)
      isLoadingRef.current = false
    }
  }, [])

  // Load default search results on mount
  useEffect(() => {
    doSearch('')
  }, [doSearch])

  const handleSearchBarPress = () => {
    // Navigate to UserSearch screen
    if (isDesktop && desktopNavigation) {
      desktopNavigation.navigate('UserSearch')
    } else {
      (nav as any).navigate('UserSearch')
    }
  }

  const handleUserCardPress = (userId: string) => {
    if (isDesktop && desktopNavigation) {
      desktopNavigation.navigate('PublicUserProfile', { userId })
    } else {
      (nav as any).navigate('PublicUserProfile', { userId })
    }
  }

  const handleDanceStylePress = (danceStyle: DanceStyle) => {
    // For now, only Hip Hop has detail page
    if (danceStyle.id === 'hip-hop') {
      if (isDesktop && desktopNavigation) {
        // Use desktop navigation
        desktopNavigation.navigate('DanceStyleDetail', { danceStyle: hipHopDetail })
      } else {
        // Use mobile navigation
        navigation.navigate('DanceStyleDetail', { danceStyle: hipHopDetail })
      }
    } else {
      Alert.alert(
        danceStyle.name,
        `You selected ${danceStyle.name} dance style!\n\n${danceStyle.description}\n\nDifficulty: ${danceStyle.difficulty}\nCategory: ${danceStyle.category}\n\nDetail page coming soon!`,
        [
          { text: 'OK', style: 'default' }
        ]
      )
    }
  }

  // Calculate card width for carousel (2-3 cards visible)
  const CARD_WIDTH = width * 0.35 // ~35% width so 2-3 cards visible
  const CARD_SPACING = spacing.md

  return (
    <Screen
      preset="fixed"
      contentContainerStyle={{
        flex: 1,
        backgroundColor: colors.background,
      }}
      safeAreaEdges={['top']}
    >
      <View style={{ flex: 1 }}>
        {/* Header */}
        <View style={{
          paddingHorizontal: isMobile ? spacing.md : spacing.lg,
          paddingTop: isMobile ? spacing.md : spacing.lg,
          paddingBottom: spacing.md,
          backgroundColor: colors.background,
        }}>
          {/* <Text
            style={{
              fontSize: isMobile ? 24 : 32,
              fontWeight: 'bold',
              color: colors.text,
              marginBottom: spacing.xs,
            }}
          >
            Explore
          </Text> */}
          {/* <Text
            style={{
              fontSize: isMobile ? 14 : 16,
              color: colors.textDim,
              marginBottom: spacing.md,
            }}
          >
            Search dancers and discover new styles
          </Text> */}
        </View>

        {/* Search Bar */}
        <View style={{
          paddingHorizontal: isMobile ? spacing.md : spacing.lg,
          paddingBottom: spacing.md,
        }}>
          <TouchableOpacity
            onPress={handleSearchBarPress}
            activeOpacity={0.7}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: colors.palette.neutral100,
              borderRadius: 12,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
              borderWidth: 1,
              borderColor: colors.separator,
            }}
          >
            <MaterialIcons 
              name="search" 
              size={20} 
              color={colors.textDim} 
              style={{ marginRight: spacing.sm }}
            />
            <Text style={{
              color: colors.textDim,
              fontSize: 16,
              flex: 1,
            }}>
              Search dancers
            </Text>
          </TouchableOpacity>
        </View>

        {/* Search Results Carousel */}
        {searchResults.length > 0 && (
          <View style={{
            marginBottom: spacing.lg,
          }}>
            <Text style={{
              fontSize: 18,
              fontWeight: '600',
              color: colors.text,
              paddingHorizontal: isMobile ? spacing.md : spacing.lg,
              marginBottom: spacing.sm,
            }}>
              Discover Dancers
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                paddingHorizontal: isMobile ? spacing.md : spacing.lg,
                paddingRight: spacing.lg,
              }}
              style={{ flexGrow: 0 }}
            >
              {searchResults.map((user, index) => (
                <TouchableOpacity
                  key={user.userId || index}
                  onPress={() => handleUserCardPress(user.userId || user.id)}
                  activeOpacity={0.8}
                  style={{
                    width: CARD_WIDTH,
                    marginRight: CARD_SPACING,
                    backgroundColor: colors.palette.neutral100,
                    borderRadius: 16,
                    overflow: 'hidden',
                    borderWidth: 1,
                    borderColor: colors.separator,
                  }}
                >
                  <View style={{
                    padding: spacing.md,
                    alignItems: 'center',
                  }}>
                    <AutoImage
                      source={{ 
                        uri: user.avatarUrl || 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' 
                      }}
                      fallbackSource={{ 
                        uri: 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' 
                      }}
                      style={{
                        width: CARD_WIDTH * 0.5,
                        height: CARD_WIDTH * 0.5,
                        borderRadius: (CARD_WIDTH * 0.5) / 2,
                        marginBottom: spacing.sm,
                      }}
                    />
                    <Text style={{
                      color: colors.text,
                      fontSize: 16,
                      fontWeight: '600',
                      textAlign: 'center',
                      marginBottom: spacing.xs,
                    }} numberOfLines={1}>
                      {user.displayName || 'User'}
                    </Text>
                    <Text style={{
                      color: colors.textDim,
                      fontSize: 14,
                      textAlign: 'center',
                    }} numberOfLines={1}>
                      @{user.username || 'username'}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Loading indicator for search */}
        {searchLoading && (
          <View style={{
            paddingVertical: spacing.md,
            alignItems: 'center',
          }}>
            <ActivityIndicator size="small" color={colors.tint} />
          </View>
        )}
        <Text
            style={{
              fontSize: isMobile ? 24 : 32,
              fontWeight: 'bold',
              color: colors.text,
              marginBottom: spacing.xs,
              textAlign: 'center',
            }}
          >
            Explore Styles
          </Text>
        {/* Dance Styles Grid */}
        <DanceStyleGrid
          danceStyles={danceStyles}
          onDanceStylePress={handleDanceStylePress}
          style={{
            flex: 1,
          }}
        />
      </View>
    </Screen>
  )
} 