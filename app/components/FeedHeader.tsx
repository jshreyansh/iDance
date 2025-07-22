import React from 'react'
import { View, Text, StyleSheet, Platform } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAppTheme } from '@/theme/context'
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg'

export const FeedHeader: React.FC = () => {
  const { theme } = useAppTheme()
  const primary = theme.colors.tint
  const background = theme.colors.background
  const insets = useSafeAreaInsets()
  const topPadding = insets.top || (Platform.OS === 'android' ? 24 : 44)
  const totalHeight = topPadding + 60 // Header content height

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
        <Text style={[styles.title, { color: theme.colors.text }]}>iMove</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  headerContainer: {
    width: '100%',
    justifyContent: 'flex-end',
    paddingBottom: 16,
    paddingHorizontal: 20,
    position: 'relative',
    overflow: 'hidden',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    letterSpacing: 1,
    position: 'relative',
    zIndex: 2,
  },
}) 