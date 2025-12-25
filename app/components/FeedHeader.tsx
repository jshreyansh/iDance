import React, { useState } from 'react'
import { View, StyleSheet, Platform, TouchableOpacity } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAppTheme } from '@/theme/context'
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg'
import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useNavigation } from '@react-navigation/native'
import { AppStackParamList } from '@/navigators/AppNavigator'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { FeedProfileSection } from './FeedProfileSection'
import { Switch } from '@/components/Toggle/Switch'
import { Text } from '@/components/Text'
import { NotificationBell } from './NotificationBell'
import { useAuth } from '@/context/AuthContext'

type NavigationProp = NativeStackNavigationProp<AppStackParamList>

interface FeedHeaderProps {
  feed?: any[]
}

export const FeedHeader: React.FC<FeedHeaderProps> = ({ feed = [] }) => {
  const { theme } = useAppTheme()
  const navigation = useNavigation<NavigationProp>()
  const { isAuthenticated } = useAuth()
  const primary = theme.colors.tint
  const background = theme.colors.background
  const insets = useSafeAreaInsets()
  const topPadding = insets.top || (Platform.OS === 'android' ? 24 : 10)
  // Platform-specific height: mobile needs more space, web is fine
  const headerContentHeight = Platform.OS === 'web' ? 80 : 90
  const totalHeight = topPadding + headerContentHeight

  // View toggle state
  const [isReelView, setIsReelView] = useState(false)

  // Get first video from feed for reel view
  const firstVideo = feed.find(item => item.videoURL || item.processedVideoURL)

  const handleViewToggle = (value: boolean) => {
    setIsReelView(value)
    if (value) {
      if (!firstVideo) {
        // No videos available in feed
        console.log('No videos available in feed for reel view')
        setIsReelView(false) // Reset toggle
        return
      }
      
      // Only navigate to reel view on native platforms
      if (Platform.OS !== 'web') {
        navigation.navigate('VideoReel', { 
          initialPostId: firstVideo._id 
        })
      } else {
        // On web, show a message that reels are not available
        console.log('Reels view is not available on web platform')
        setIsReelView(false) // Reset toggle
      }
    }
  }



  return (
    <View style={{ position: 'relative' }}>
      <Svg 
        height={totalHeight} 
        width="100%" 
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
      >
        <Defs>
          <LinearGradient id="headerGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={primary} stopOpacity="1" />
            <Stop offset="100%" stopColor={background} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect 
          x="0"
          y="0"
          width="100%" 
          height={totalHeight} 
          fill="url(#headerGradient)" 
        />
      </Svg>
      <View style={[styles.headerContainer, { paddingTop: topPadding }]}> 
        {/* Profile Section with Add Button */}
        <View style={styles.profileRow}>
          <View style={styles.profileSection}>
            <FeedProfileSection />
          </View>
          
          {/* View Toggle */}
          {Platform.OS !== 'web' && (
            <View style={styles.toggleSection}>
              <Text style={[styles.toggleLabel, { color: theme.colors.text }]}>Reel View</Text>
              <Switch 
                value={isReelView} 
                onValueChange={handleViewToggle}
                accessibilityMode="text"
              />
            </View>
          )}
          
          <View style={styles.buttonSection}>
            {/* Notification Bell */}
            {/* {isAuthenticated && (
              <NotificationBell 
                onPress={() => navigation.navigate('NotificationList')}
                size={28}
                color={theme.colors.text}
              />
            )} */}
            {/* <TouchableOpacity 
              style={styles.iconButton}
              onPress={() => navigation.navigate('AdminPost')}
            >
              <MaterialIcons name="add" size={32} color={theme.colors.text} />
            </TouchableOpacity> */}
            {/* <TouchableOpacity 
              style={styles.iconButton}
              onPress={() => navigation.navigate('AdminPost')}
            >
              <MaterialIcons name="add" size={32} color={theme.colors.text} />
            </TouchableOpacity> */}
          </View>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  headerContainer: {
    width: '100%',
    flexDirection: 'column',
    paddingBottom: Platform.OS === 'web' ? 0 : 16, // Increased bottom padding on mobile
    paddingHorizontal: Platform.OS === 'web' ? 20 : 16, // Slightly less padding on mobile
    position: 'relative',
    overflow: 'visible', // Changed from 'hidden' to 'visible' to prevent button cutoff
  },
  profileRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: Platform.OS === 'web' ? 60 : 100, // Increased minimum height on mobile
    paddingVertical: Platform.OS === 'web' ? 0 : 8, // Add vertical padding on mobile
  },
  profileSection: {
    flex: 1, // Take up available space
  },
  toggleSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Platform.OS === 'web' ? 8 : 6,
    marginHorizontal: Platform.OS === 'web' ? 16 : 12,
  },
  toggleLabel: {
    fontSize: Platform.OS === 'web' ? 14 : 12,
    fontWeight: '500',
  },
  buttonSection: {
    flexShrink: 0, // Don't shrink the button section
    flexDirection: 'row',
    gap: Platform.OS === 'web' ? 8 : 4,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: 2,
  },
  iconButton: {
    padding: Platform.OS === 'web' ? 1 : 8, // Increased padding on mobile for better touch target
    borderRadius: 24, // Increased border radius for better mobile appearance
    minWidth: Platform.OS === 'web' ? 32 : 48, // Increased minimum touch target on mobile
    minHeight: Platform.OS === 'web' ? 32 : 48,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Platform.OS === 'web' ? 'transparent' : 'rgba(255, 255, 255, 0.1)', // Subtle background on mobile
  },
}) 