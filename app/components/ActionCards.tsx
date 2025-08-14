import React from 'react'
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native'
import { useAppTheme } from '@/theme/context'
import { useNavigation } from '@react-navigation/native'
import { DemoTabParamList } from '@/navigators/DemoNavigator'
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs'

type ActionCardsProps = {}

export const ActionCards: React.FC<ActionCardsProps> = () => {
  const { theme } = useAppTheme()
  const navigation = useNavigation<BottomTabNavigationProp<DemoTabParamList>>()

  const handleTryChallenges = () => {
    navigation.navigate('DemoCommunity')
  }

  const handleLearnFromVideos = () => {
    navigation.navigate('DemoPodcastList')
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <TouchableOpacity
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.background,
            borderColor: theme.colors.border,
          }
        ]}
        onPress={handleTryChallenges}
        activeOpacity={0.7}
      >
        <Text style={[styles.title, { color: theme.colors.text }]}>
          Try Challenges
        </Text>
        <Text style={[styles.subtitle, { color: theme.colors.textDim }]}>
          55 people doing challenges
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.background,
            borderColor: theme.colors.border,
          }
        ]}
        onPress={handleLearnFromVideos}
        activeOpacity={0.7}
      >
        <Text style={[styles.title, { color: theme.colors.text }]}>
          Learn from Videos
        </Text>
        <Text style={[styles.subtitle, { color: theme.colors.textDim }]}>
          100 people learning from videos
        </Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  card: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 80,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 16,
  },
}) 