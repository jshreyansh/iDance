import React, { useState, useRef } from 'react'
import { View, Image, ScrollView, TouchableOpacity, useWindowDimensions, Animated } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { MaterialIcons } from '@expo/vector-icons'
import { Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { DanceStyleTabBar } from '@/components/DanceLibrary/DanceStyleTabBar'
import { DanceStyleTabContent } from '@/components/DanceLibrary/DanceStyleTabContent'
import { DanceStyleDetail } from '@/types/danceLibrary.types'
import { useAppTheme } from '@/theme/context'
import { useDesktopNavigation } from '@/context/DesktopNavigationContext'

interface DanceStyleDetailScreenProps {
  navigation: any
  route: {
    params: {
      danceStyle: DanceStyleDetail
    }
  }
}

export const DanceStyleDetailScreen: React.FC<DanceStyleDetailScreenProps> = ({
  navigation,
  route
}) => {
  const { danceStyle } = route.params
  const [activeTabId, setActiveTabId] = useState(danceStyle.tabs[0]?.id || '')
  const { theme: { colors, spacing, typography } } = useAppTheme()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  
  // Animation values for collapsible header
  const scrollY = useRef(new Animated.Value(0)).current
  const headerHeight = 250
  const headerCollapsedHeight = 80
  
  // Try to get desktop navigation for back button
  let desktopNavigation: any = null
  try {
    desktopNavigation = useDesktopNavigation()
  } catch (error) {
    // Not in desktop context
  }

  const activeTab = danceStyle.tabs.find(tab => tab.id === activeTabId)

  const handleTabPress = (tabId: string) => {
    setActiveTabId(tabId)
  }

  const handleBackPress = () => {
    if (isDesktop && desktopNavigation) {
      desktopNavigation.goBack()
    } else {
      navigation.goBack()
    }
  }

  // Animated values for header
  const headerOpacity = scrollY.interpolate({
    inputRange: [0, headerHeight - headerCollapsedHeight],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  })

  const headerHeightAnimated = scrollY.interpolate({
    inputRange: [0, headerHeight - headerCollapsedHeight],
    outputRange: [headerHeight, headerCollapsedHeight],
    extrapolate: 'clamp',
  })

  const titleOpacity = scrollY.interpolate({
    inputRange: [0, headerHeight - headerCollapsedHeight],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  })

  return (
    <Screen
      preset="fixed"
      contentContainerStyle={{
        flex: 1,
        backgroundColor: colors.background,
      }}
      safeAreaEdges={['top']}
    >
      {/* Collapsible Header with Hero Image */}
      <Animated.View style={{ 
        height: headerHeightAnimated,
        position: 'relative',
        overflow: 'hidden',
      }}>
        <Animated.View style={{ opacity: headerOpacity }}>
          <Image
            source={{ uri: danceStyle.imageUrl }}
            style={{
              width: '100%',
              height: headerHeight,
            }}
            resizeMode="cover"
          />
          
          {/* Back Button for Desktop */}
          {isDesktop && (
            <TouchableOpacity
              style={{
                position: 'absolute',
                top: spacing.lg,
                left: spacing.lg,
                backgroundColor: 'rgba(0,0,0,0.5)',
                borderRadius: 20,
                padding: spacing.sm,
                zIndex: 10,
              }}
              onPress={handleBackPress}
            >
              <MaterialIcons name="arrow-back" size={24} color="white" />
            </TouchableOpacity>
          )}
          
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.7)']}
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: 100,
              justifyContent: 'flex-end',
              paddingHorizontal: spacing.lg,
              paddingBottom: spacing.md,
            }}
          >
            <Text
              style={{
                fontSize: 32,
                fontWeight: 'bold',
                color: 'white',
                marginBottom: spacing.xs,
              }}
            >
              {danceStyle.name}
            </Text>
            <Text
              style={{
                fontSize: 16,
                color: 'rgba(255,255,255,0.9)',
                marginBottom: spacing.sm,
              }}
            >
              {danceStyle.description}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{
                backgroundColor: 'rgba(255,255,255,0.2)',
                paddingHorizontal: spacing.sm,
                paddingVertical: spacing.xs,
                borderRadius: 12,
                marginRight: spacing.sm,
              }}>
                <Text style={{ color: 'white', fontSize: 12, fontWeight: '500' }}>
                  {danceStyle.difficulty}
                </Text>
              </View>
              <View style={{
                backgroundColor: 'rgba(255,255,255,0.2)',
                paddingHorizontal: spacing.sm,
                paddingVertical: spacing.xs,
                borderRadius: 12,
              }}>
                <Text style={{ color: 'white', fontSize: 12, fontWeight: '500' }}>
                  {danceStyle.category}
                </Text>
              </View>
            </View>
          </LinearGradient>
        </Animated.View>
        
        {/* Collapsed Header Title */}
        <Animated.View style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: headerCollapsedHeight,
          backgroundColor: colors.background,
          justifyContent: 'center',
          paddingHorizontal: spacing.lg,
          opacity: titleOpacity,
        }}>
          <Text
            style={{
              fontSize: 20,
              fontWeight: 'bold',
              color: colors.text,
            }}
          >
            {danceStyle.name}
          </Text>
        </Animated.View>
      </Animated.View>

      {/* Tab Bar */}
      <DanceStyleTabBar
        tabs={danceStyle.tabs}
        activeTabId={activeTabId}
        onTabPress={handleTabPress}
      />

      {/* Tab Content with Scroll Handler */}
      <Animated.ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false }
        )}
        scrollEventThrottle={16}
      >
        {activeTab && (
          <DanceStyleTabContent
            content={activeTab.content}
          />
        )}
      </Animated.ScrollView>
    </Screen>
  )
} 