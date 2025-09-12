import React from 'react'
import { View, Alert, useWindowDimensions } from 'react-native'
import { Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { DanceStyleGrid } from '@/components/DanceLibrary/DanceStyleGrid'
import { danceStyles } from '@/data/danceStyles'
import { hipHopDetail } from '@/data/danceStyleDetails'
import { DanceStyle } from '@/types/danceLibrary.types'
import { useAppTheme } from '@/theme/context'
import { useDesktopNavigation } from '@/context/DesktopNavigationContext'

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
  
  // Try to get desktop navigation, fallback to mobile navigation
  let desktopNavigation: any = null
  try {
    desktopNavigation = useDesktopNavigation()
  } catch (error) {
    // Not in desktop context, use mobile navigation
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
          <Text
            style={{
              fontSize: isMobile ? 24 : 32,
              fontWeight: 'bold',
              color: colors.text,
              marginBottom: spacing.xs,
            }}
          >
            Dance Library
          </Text>
          <Text
            style={{
              fontSize: isMobile ? 14 : 16,
              color: colors.textDim,
              marginBottom: spacing.md,
            }}
          >
            Explore different dance styles and find your rhythm
          </Text>
        </View>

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