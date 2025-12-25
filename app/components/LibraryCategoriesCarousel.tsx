import React, { useState, useEffect } from 'react'
import { View, ScrollView, TouchableOpacity, Image, ActivityIndicator, useWindowDimensions } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { Text } from '@/components/Text'
import { useAppTheme } from '@/theme/context'
import { LibraryCategory } from '@/types/danceLibrary.types'
import { getLibraryCategories } from '@/infra/api/endpoints/library.api'
import { getToken } from '@/infra/storage/tokenStorage'
import { useNavigation } from '@react-navigation/native'
import { useDesktopNavigation } from '@/context/DesktopNavigationContext'

// Helper function to generate gradient colors based on category name/slug
const generateGradientColors = (slug: string): [string, string] => {
  const hash = slug.split('').reduce((acc, char) => {
    return char.charCodeAt(0) + ((acc << 5) - acc)
  }, 0)
  
  const colorPalettes: [string, string][] = [
    ['#FF6B35', '#F7931E'],
    ['#4ECDC4', '#44A08D'],
    ['#FF4757', '#C44569'],
    ['#FFA502', '#FF6348'],
    ['#A55EEA', '#8B5CF6'],
    ['#F8BBD9', '#E91E63'],
    ['#FF9FF3', '#F368E0'],
    ['#54A0FF', '#2E86DE'],
    ['#FF6B6B', '#EE5A24'],
    ['#26DE81', '#20BF6B'],
    ['#778CA3', '#4B6584'],
    ['#FD79A8', '#E84393'],
    ['#00B894', '#00A085'],
    ['#6C5CE7', '#5F3DC4'],
    ['#E17055', '#D63031'],
    ['#FDCB6E', '#E17055'],
    ['#A29BFE', '#6C5CE7'],
    ['#FF7675', '#D63031'],
    ['#74B9FF', '#0984E3'],
  ]
  
  return colorPalettes[Math.abs(hash) % colorPalettes.length]
}

export const LibraryCategoriesCarousel: React.FC = () => {
  const { theme } = useAppTheme()
  const { width } = useWindowDimensions()
  const navigation = useNavigation()
  const isDesktop = width >= 1024
  const isMobile = width < 768
  
  const [categories, setCategories] = useState<LibraryCategory[]>([])
  const [loading, setLoading] = useState(true)
  
  // Try to get desktop navigation
  let desktopNavigation: any = null
  try {
    desktopNavigation = useDesktopNavigation()
  } catch (error) {
    // Not in desktop context
  }

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        setLoading(true)
        const token = await getToken()
        if (!token) {
          setLoading(false)
          return
        }
        
        const response = await getLibraryCategories(token)
        if (response.data?.items) {
          // Filter active categories and sort by sortOrder
          const activeCategories = response.data.items
            .filter((cat: LibraryCategory) => cat.isActive)
            .sort((a: LibraryCategory, b: LibraryCategory) => a.sortOrder - b.sortOrder)
          setCategories(activeCategories)
        }
      } catch (err: any) {
        console.error('Error fetching library categories:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchCategories()
  }, [])

  const handleCategoryPress = (category: LibraryCategory) => {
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

  // Calculate card dimensions for carousel
  const CARD_WIDTH = isMobile ? width * 0.4 : width * 0.3
  const CARD_HEIGHT = isMobile ? 160 : 160
  const CARD_SPACING = theme.spacing.md

  if (loading) {
    return (
      <View style={{ 
        paddingVertical: theme.spacing.md,
        alignItems: 'center',
        justifyContent: 'center',
        height: CARD_HEIGHT + theme.spacing.lg,
      }}>
        <ActivityIndicator size="small" color={theme.colors.tint} />
      </View>
    )
  }

  if (categories.length === 0) {
    return null
  }

  return (
    <View style={{ marginBottom: theme.spacing.lg }}>
      <Text style={{
        fontSize: 24,
        fontWeight: '600',
        color: theme.colors.text,
        paddingHorizontal: isMobile ? theme.spacing.md : theme.spacing.lg,
        marginBottom: theme.spacing.sm,
      }}>
        Dance Library
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: isMobile ? theme.spacing.sm : theme.spacing.sm,
          paddingRight: theme.spacing.xs,
        }}
        style={{ flexGrow: 0 }}
      >
        {categories.map((category, index) => {
          const [primaryColor, secondaryColor] = generateGradientColors(category.slug)
          
          return (
            <TouchableOpacity
              key={category.id}
              onPress={() => handleCategoryPress(category)}
              activeOpacity={0.8}
              style={{
                width: CARD_WIDTH,
                height: CARD_HEIGHT,
                marginRight: CARD_SPACING,
                borderRadius: 12,
                overflow: 'hidden',
                shadowColor: theme.colors.text,
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.1,
                shadowRadius: 6,
                elevation: 3,
              }}
            >
              <LinearGradient
                colors={[primaryColor, secondaryColor]}
                style={{
                  flex: 1,
                  padding: theme.spacing.md,
                  justifyContent: 'space-between',
                }}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                {/* Category Name */}
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: 'white',
                      fontSize: isMobile ? 16 : 18,
                      fontWeight: 'bold',
                      marginBottom: theme.spacing.xs,
                      textShadowColor: 'rgba(0, 0, 0, 0.3)',
                      textShadowOffset: { width: 0, height: 1 },
                      textShadowRadius: 2,
                    }}
                    numberOfLines={2}
                    adjustsFontSizeToFit={true}
                    minimumFontScale={0.8}
                  >
                    {category.name}
                  </Text>
                  
                  <Text
                    style={{
                      color: 'rgba(255, 255, 255, 0.9)',
                      fontSize: isMobile ? 10 : 12,
                      fontWeight: '500',
                      textShadowColor: 'rgba(0, 0, 0, 0.3)',
                      textShadowOffset: { width: 0, height: 1 },
                      textShadowRadius: 2,
                    }}
                    numberOfLines={2}
                    adjustsFontSizeToFit={true}
                    minimumFontScale={0.8}
                  >
                    {category.description}
                  </Text>
                </View>

                {/* Icon/Image */}
                {category.iconUrl && (
                  <View style={{ 
                    alignSelf: 'flex-end', 
                    marginTop: theme.spacing.xs,
                    transform: [{ rotate: '15deg' }],
                    shadowColor: 'rgba(0, 0, 0, 0.3)',
                    shadowOffset: { width: 2, height: 2 },
                    shadowOpacity: 0.5,
                    shadowRadius: 4,
                  }}>
                    <Image
                      source={{ uri: category.iconUrl }}
                      style={{
                        width: isMobile ? 40 : 50,
                        height: isMobile ? 40 : 50,
                        borderRadius: 8,
                        borderWidth: 1.5,
                        borderColor: 'rgba(255, 255, 255, 0.3)',
                      }}
                      resizeMode="cover"
                    />
                  </View>
                )}
              </LinearGradient>
            </TouchableOpacity>
          )
        })}
      </ScrollView>
    </View>
  )
}

