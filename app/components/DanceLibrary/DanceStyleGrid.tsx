import React from 'react'
import { View, FlatList, useWindowDimensions, ViewStyle } from 'react-native'
import { DanceStyleCard } from './DanceStyleCard'
import { DanceStyle, LibraryCategory } from '@/types/danceLibrary.types'
import { useAppTheme } from '@/theme/context'

interface DanceStyleGridProps {
  categories: LibraryCategory[]
  onDanceStylePress: (category: LibraryCategory) => void
  style?: ViewStyle
}

// Helper function to generate gradient colors based on category name/slug
const generateGradientColors = (slug: string): [string, string] => {
  // Generate consistent colors based on slug hash
  const hash = slug.split('').reduce((acc, char) => {
    return char.charCodeAt(0) + ((acc << 5) - acc)
  }, 0)
  
  // Color palettes for dance styles
  const colorPalettes: [string, string][] = [
    ['#FF6B35', '#F7931E'], // Orange
    ['#4ECDC4', '#44A08D'], // Teal
    ['#FF4757', '#C44569'], // Red
    ['#FFA502', '#FF6348'], // Orange-Red
    ['#A55EEA', '#8B5CF6'], // Purple
    ['#F8BBD9', '#E91E63'], // Pink
    ['#FF9FF3', '#F368E0'], // Magenta
    ['#54A0FF', '#2E86DE'], // Blue
    ['#FF6B6B', '#EE5A24'], // Coral
    ['#26DE81', '#20BF6B'], // Green
    ['#778CA3', '#4B6584'], // Gray-Blue
    ['#FD79A8', '#E84393'], // Pink-Red
    ['#00B894', '#00A085'], // Teal-Green
    ['#6C5CE7', '#5F3DC4'], // Purple-Blue
    ['#E17055', '#D63031'], // Orange-Red
    ['#FDCB6E', '#E17055'], // Yellow-Orange
    ['#A29BFE', '#6C5CE7'], // Light Purple
    ['#FF7675', '#D63031'], // Red-Pink
    ['#74B9FF', '#0984E3'], // Blue
  ]
  
  return colorPalettes[Math.abs(hash) % colorPalettes.length]
}

// Map LibraryCategory to DanceStyle format for compatibility with DanceStyleCard
const mapCategoryToDanceStyle = (category: LibraryCategory): DanceStyle => {
  const [primaryColor, secondaryColor] = generateGradientColors(category.slug)
  
  return {
    id: category.id,
    name: category.name,
    description: category.description,
    backgroundColor: primaryColor,
    gradientColors: [primaryColor, secondaryColor],
    imageUrl: category.iconUrl,
    category: category.type,
    difficulty: 'Intermediate', // Default since API doesn't provide this
    popularity: 0, // Default since API doesn't provide this
  }
}

export const DanceStyleGrid: React.FC<DanceStyleGridProps> = ({ 
  categories, 
  onDanceStylePress, 
  style 
}) => {
  const { width } = useWindowDimensions()
  const { theme: { spacing } } = useAppTheme()

  // Responsive column calculation
  const getGridColumns = (screenWidth: number): number => {
    if (screenWidth < 768) return 2      // Mobile
    if (screenWidth < 1024) return 3     // Tablet
    if (screenWidth < 1440) return 4     // Desktop
    return 5                             // Large Desktop
  }

  const numColumns = getGridColumns(width)
  const isMobile = width < 768
  const cardSpacing = isMobile ? spacing.xs : spacing.sm

  // Filter only active categories and sort by sortOrder
  const activeCategories = categories
    .filter(category => category.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder)

  const renderDanceStyleCard = ({ item }: { item: LibraryCategory }) => {
    const danceStyle = mapCategoryToDanceStyle(item)
    
    return (
      <DanceStyleCard
        danceStyle={danceStyle}
        onPress={() => onDanceStylePress(item)}
        style={{
          flex: 1,
          marginHorizontal: cardSpacing / 2,
        }}
      />
    )
  }

  const keyExtractor = (item: LibraryCategory) => item.id

  return (
    <View style={[{ flex: 1 }, style]}>
      <FlatList
        data={activeCategories}
        renderItem={renderDanceStyleCard}
        keyExtractor={keyExtractor}
        numColumns={numColumns}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: cardSpacing,
          paddingTop: isMobile ? spacing.sm : spacing.md,
          paddingBottom: isMobile ? spacing.lg : spacing.xl,
        }}
        columnWrapperStyle={{
          justifyContent: 'space-between',
        }}
        key={numColumns} // Force re-render when columns change
      />
    </View>
  )
} 