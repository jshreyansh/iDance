import React, { useState, useEffect } from 'react'
import { View, ActivityIndicator, Text } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { useAppTheme } from '@/theme/context'
import { DanceStyleGrid } from '@/components/DanceLibrary/DanceStyleGrid'
import { LibraryCategory } from '@/types/danceLibrary.types'
import { useDesktopNavigation } from '@/context/DesktopNavigationContext'
import { useWindowDimensions } from 'react-native'
import { getLibraryCategories } from '@/infra/api/endpoints/library.api'
import { getToken } from '@/infra/storage/tokenStorage'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

export const DanceLibraryProScreen: React.FC = () => {
  const { theme } = useAppTheme()
  const navigation = useNavigation()
  const { width } = useWindowDimensions()
  const { top } = useSafeAreaInsets()
  const isDesktop = width >= 1024
  
  // State for library categories
  const [categories, setCategories] = useState<LibraryCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  // Try to get desktop navigation, fallback to mobile navigation
  let desktopNavigation: any = null
  try {
    desktopNavigation = useDesktopNavigation()
  } catch (error) {
    // Not in desktop context, use mobile navigation
  }

  // Fetch library categories on mount
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        setLoading(true)
        setError(null)
        const token = await getToken()
        if (!token) {
          setError('Please log in to view the library')
          setLoading(false)
          return
        }
        
        const response = await getLibraryCategories(token)
        if (response.data?.items) {
          setCategories(response.data.items)
        } else {
          setError('Failed to load categories')
        }
      } catch (err: any) {
        console.error('Error fetching library categories:', err)
        setError(err?.response?.data?.message || err?.message || 'Failed to load library categories')
      } finally {
        setLoading(false)
      }
    }

    fetchCategories()
  }, [])

  const handleCategoryPress = (category: LibraryCategory) => {
    // Navigate to LibraryDetailsScreen with category info
    if (isDesktop && desktopNavigation) {
      desktopNavigation.navigate('LibraryDetails', {
        categoryId: category.id,
        categoryName: category.name,
      })
    } else {
      (navigation as any).navigate('LibraryDetails', {
        categoryId: category.id,
        categoryName: category.name,
      })
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <View style={{ 
        paddingTop: top + theme.spacing.lg, 
        paddingHorizontal: theme.spacing.lg,
        paddingBottom: theme.spacing.md,
      }}>
        <Text style={{
          fontSize: 32, // xxl size
          fontWeight: 'bold',
          color: theme.colors.text,
          textAlign: 'left',
          fontFamily: theme.typography.primary.bold,
        }}>
          Dance Library
        </Text>
      </View>
      <View style={{ flex: 1, paddingHorizontal: theme.spacing.lg }}>
        {loading ? (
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
          <DanceStyleGrid
            categories={categories}
            onDanceStylePress={handleCategoryPress}
            style={{ flex: 1 }}
          />
        )}
      </View>
    </View>
  )
}

