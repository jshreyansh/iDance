import React from 'react'
import { View, TouchableOpacity, Text, StyleSheet, useWindowDimensions } from 'react-native'
import { useAppTheme } from '@/theme/context'
import { useNavigation } from '@react-navigation/native'
import { DemoTabParamList } from '@/navigators/DemoNavigator'
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs'
import { MaterialIcons } from '@expo/vector-icons'
import { useDesktopNavigation } from '@/context/DesktopNavigationContext'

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
      <TouchableOpacity
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.background,
            borderColor: theme.colors.border,
            shadowColor: theme.colors.shadow,
          }
        ]}
        onPress={handleTryChallenges}
        activeOpacity={0.8}
      >
        <View style={styles.iconContainer}>
          <MaterialIcons name="emoji-events" size={24} color={theme.colors.tint} />
        </View>
        <Text style={[styles.title, { color: theme.colors.text }]}>
          Move
        </Text>
        <Text style={[styles.subtitle, { color: theme.colors.textDim }]}>
          55 people doing challenges
        </Text>
        <View style={[styles.highlight, { backgroundColor: theme.colors.tint }]} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.background,
            borderColor: theme.colors.border,
            shadowColor: theme.colors.shadow,
          }
        ]}
        onPress={handleLearnFromVideos}
        activeOpacity={0.8}
      >
        <View style={styles.iconContainer}>
          <MaterialIcons name="play-circle-outline" size={24} color={theme.colors.tint} />
        </View>
        <Text style={[styles.title, { color: theme.colors.text }]}>
          Learn
        </Text>
        <Text style={[styles.subtitle, { color: theme.colors.textDim }]}>
          100 people learning from videos
        </Text>
        <View style={[styles.highlight, { backgroundColor: theme.colors.tint }]} />
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 20,
    paddingTop: 24,
    gap: 16,
    marginTop: 16,
  },
  card: {
    flex: 1,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 120,
    position: 'relative',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  iconContainer: {
    marginBottom: 12,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(244, 63, 94, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    opacity: 0.8,
  },
  highlight: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
}) 