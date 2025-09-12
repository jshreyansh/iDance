import React, { useEffect, useState } from 'react'
import { View, Text, StyleSheet, Platform, TouchableOpacity, ViewStyle, TextStyle, ImageStyle } from 'react-native'
import { useAppTheme } from '@/theme/context'
import { AutoImage } from '@/components/AutoImage'
import { MaterialIcons } from '@expo/vector-icons'
import { useNavigation } from '@react-navigation/native'
import { getToken } from '@/infra/storage/tokenStorage'
import { getUserInfo } from '@/infra/api/endpoints/auth.api'
import type { ThemedStyle } from '@/theme/types'

export const FeedProfileSection: React.FC = () => {
  const { theme, themed } = useAppTheme()
  const navigation = useNavigation()
  const [userData, setUserData] = useState<any | null>(null)
  const [loading, setLoading] = useState(true)

  // Load user profile data
  const loadUserProfile = async () => {
    try {
      setLoading(true)
      const token = await getToken()
      if (token) {
        const userRes = await getUserInfo(token)
        setUserData(userRes.data)
      }
    } catch (err: any) {
      console.log('Failed to load user profile for feed header:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadUserProfile()
  }, [])



  if (loading) {
    return (
      <View style={themed($profileContainer)}>
        <View style={themed($avatarPlaceholder)} />
        <View style={themed($textContainer)}>
          <View style={themed($namePlaceholder)} />
          <View style={themed($usernamePlaceholder)} />
        </View>
      </View>
    )
  }

  return (
    <View style={themed($profileContainer)}>
      <AutoImage
        source={{ 
          uri: userData?.profile?.avatarUrl || 
               userData?.avatarUrl || 
               'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' 
        }}
        fallbackSource={{ 
          uri: 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' 
        }}
        style={themed($avatar)}
      />
      <View style={themed($textContainer)}>
        <Text style={themed($displayName)}>
          {userData?.profile?.displayName || userData?.name || 'You'}
        </Text>
        <Text style={themed($username)}>
          @{userData?.profile?.username || userData?.username || 'username'}
        </Text>
      </View>

    </View>
  )
}

// Styles
const $profileContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  paddingVertical: Platform.OS === 'web' ? spacing.sm : spacing.md, // More padding on mobile
})

const $avatar: ThemedStyle<ImageStyle> = ({ colors, spacing }) => ({
  width: 48,
  height: 48,
  borderRadius: 24,
  borderWidth: 2,
  borderColor: colors.tint,
  marginRight: spacing.md,
})

const $avatarPlaceholder: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  width: 48,
  height: 48,
  borderRadius: 24,
  backgroundColor: colors.palette.neutral300,
  marginRight: spacing.md,
})

const $textContainer: ThemedStyle<ViewStyle> = () => ({
  flex: 1,
})

const $displayName: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontSize: 16,
  fontWeight: 'bold',
  marginBottom: 2,
})

const $username: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 14,
})

const $namePlaceholder: ThemedStyle<ViewStyle> = ({ colors }) => ({
  width: 120,
  height: 16,
  backgroundColor: colors.palette.neutral300,
  borderRadius: 4,
  marginBottom: 4,
})

const $usernamePlaceholder: ThemedStyle<ViewStyle> = ({ colors }) => ({
  width: 80,
  height: 12,
  backgroundColor: colors.palette.neutral300,
  borderRadius: 4,
})

 