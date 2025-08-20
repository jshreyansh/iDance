import React from 'react'
import { View, TouchableOpacity, Text, StyleSheet, useWindowDimensions, Animated } from 'react-native'
import { useAppTheme } from '@/theme/context'
import { useNavigation } from '@react-navigation/native'
import { DemoTabParamList } from '@/navigators/DemoNavigator'
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs'
import { MaterialIcons } from '@expo/vector-icons'
import { useDesktopNavigation } from '@/context/DesktopNavigationContext'
import { LinearGradient } from 'expo-linear-gradient'

type ActionCardsProps = {}

export const ActionCards: React.FC<ActionCardsProps> = () => {
  const { theme } = useAppTheme()
  const navigation = useNavigation<BottomTabNavigationProp<DemoTabParamList>>()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  
  // Try to use desktop navigation context (will throw error if not in desktop mode)
  let setActiveTab: ((tab: string) => void) | null = null
  try {
    const desktopNav = useDesktopNavigation()
    setActiveTab = desktopNav.setActiveTab
  } catch (error) {
    // Not in desktop mode, use regular navigation
  }

  const handleTryChallenges = () => {
    if (isDesktop && setActiveTab) {
      setActiveTab('DemoCommunity')
    } else {
      navigation.navigate('DemoCommunity')
    }
  }

  const handleLearnFromVideos = () => {
    if (isDesktop && setActiveTab) {
      setActiveTab('DemoPodcastList')
    } else {
      navigation.navigate('DemoPodcastList')
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Move Card */}
      <TouchableOpacity
        style={[styles.card, { backgroundColor: theme.colors.background }]}
        onPress={handleTryChallenges}
        activeOpacity={0.9}
      >
        {/* Glowing Background Effect */}
        <LinearGradient
          colors={['rgba(244, 63, 94, 0.08)', 'rgba(244, 63, 94, 0.02)', 'transparent']}
          style={styles.gradientBackground}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
        
        {/* Icon with Glow Effect */}
        <View style={styles.iconWrapper}>
          <View style={[styles.iconGlow, { backgroundColor: 'rgba(244, 63, 94, 0.3)' }]} />
          <View style={[styles.iconContainer, { backgroundColor: 'rgba(244, 63, 94, 0.15)' }]}>
            <MaterialIcons name="emoji-events" size={28} color="#F43F5E" />
          </View>
        </View>
        
        {/* Content */}
        <View style={styles.contentContainer}>
          <Text style={[styles.title, { color: theme.colors.text }]}>
            Compete & Win
          </Text>
          <Text style={[styles.subtitle, { color: theme.colors.textDim }]}>
            Join 2.4K+ dancers in daily challenges
          </Text>
          
          {/* Stats Row */}
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: '#F43F5E' }]}>55</Text>
              <Text style={[styles.statLabel, { color: theme.colors.textDim }]}>Active</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: '#F43F5E' }]}>12</Text>
              <Text style={[styles.statLabel, { color: theme.colors.textDim }]}>Live</Text>
            </View>
          </View>
        </View>
        
        {/* Shimmer Effect */}
        <View style={[styles.shimmer, { backgroundColor: 'rgba(244, 63, 94, 0.1)' }]} />
        
        {/* Bottom Accent */}
        <View style={[styles.bottomAccent, { backgroundColor: '#F43F5E' }]} />
      </TouchableOpacity>

      {/* Learn Card */}
      <TouchableOpacity
        style={[styles.card, { backgroundColor: theme.colors.background }]}
        onPress={handleLearnFromVideos}
        activeOpacity={0.9}
      >
        {/* Glowing Background Effect */}
        <LinearGradient
          colors={['rgba(99, 102, 241, 0.08)', 'rgba(99, 102, 241, 0.02)', 'transparent']}
          style={styles.gradientBackground}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
        
        {/* Icon with Glow Effect */}
        <View style={styles.iconWrapper}>
          <View style={[styles.iconGlow, { backgroundColor: 'rgba(99, 102, 241, 0.3)' }]} />
          <View style={[styles.iconContainer, { backgroundColor: 'rgba(99, 102, 241, 0.15)' }]}>
            <MaterialIcons name="school" size={28} color="#6366F1" />
          </View>
        </View>
        
        {/* Content */}
        <View style={styles.contentContainer}>
          <Text style={[styles.title, { color: theme.colors.text }]}>
            Learn & Master
          </Text>
          <Text style={[styles.subtitle, { color: theme.colors.textDim }]}>
            AI-powered dance breakdowns
          </Text>
          
          {/* Stats Row */}
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: '#6366F1' }]}>Any</Text>
              <Text style={[styles.statLabel, { color: theme.colors.textDim }]}>Video</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: '#6366F1' }]}>500+</Text>
              <Text style={[styles.statLabel, { color: theme.colors.textDim }]}>Step Breakdowns</Text>
            </View>
          </View>
        </View>
        
        {/* Shimmer Effect */}
        <View style={[styles.shimmer, { backgroundColor: 'rgba(99, 102, 241, 0.1)' }]} />
        
        {/* Bottom Accent */}
        <View style={[styles.bottomAccent, { backgroundColor: '#6366F1' }]} />
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
    marginTop: 28,
    marginBottom :20
  },
  card: {
    flex: 1,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 140,
    position: 'relative',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
    overflow: 'hidden',
  },
  gradientBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 20,
  },
  iconWrapper: {
    position: 'relative',
    marginBottom: 12,
  },
  iconGlow: {
    position: 'absolute',
    top: -8,
    left: -8,
    right: -8,
    bottom: -8,
    borderRadius: 32,
    opacity: 0.6,
  },
  iconContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  contentContainer: {
    alignItems: 'center',
    width: '100%',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 4,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 16,
    opacity: 0.8,
    marginBottom: 12,
    fontWeight: '500',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 18,
    fontWeight: '900',
    lineHeight: 20,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    opacity: 0.7,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  shimmer: {
    position: 'absolute',
    top: 0,
    left: -100,
    width: 50,
    height: '100%',
    opacity: 0.3,
    transform: [{ skewX: '-20deg' }],
  },
  bottomAccent: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
}) 