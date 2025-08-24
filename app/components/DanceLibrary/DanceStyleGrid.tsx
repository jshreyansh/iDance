import React from 'react'
import { View, FlatList, useWindowDimensions, ViewStyle } from 'react-native'
import { DanceStyleCard } from './DanceStyleCard'
import { DanceStyle } from '@/types/danceLibrary.types'
import { useAppTheme } from '@/theme/context'

interface DanceStyleGridProps {
  danceStyles: DanceStyle[]
  onDanceStylePress: (danceStyle: DanceStyle) => void
  style?: ViewStyle
}

export const DanceStyleGrid: React.FC<DanceStyleGridProps> = ({ 
  danceStyles, 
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

  const renderDanceStyleCard = ({ item }: { item: DanceStyle }) => (
    <DanceStyleCard
      danceStyle={item}
      onPress={onDanceStylePress}
      style={{
        flex: 1,
        marginHorizontal: cardSpacing / 2,
      }}
    />
  )

  const keyExtractor = (item: DanceStyle) => item.id

  return (
    <View style={[{ flex: 1 }, style]}>
      <FlatList
        data={danceStyles}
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