import React from 'react'
import { View, TouchableOpacity, StyleSheet } from 'react-native'
import { Text } from './Text'
import { Icon } from './Icon'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'

interface ChallengeActivityCardProps {
  activity: {
    _id: string
    activityType: string
    activityTitle: string
    activitySubtitle: string
    timestamp: string
    previewImage: string
    metadata: {
      // Challenge specific metadata
      challengeType?: string
      difficulty?: string
      participants?: number
      rank?: number
      score?: number
      completed?: boolean
    }
  }
  onPress?: () => void
}

export const ChallengeActivityCard: React.FC<ChallengeActivityCardProps> = ({ activity, onPress }) => {
  const { theme } = useAppTheme()

  // Format timestamp
  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp)
    const now = new Date()
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60))
    
    if (diffInHours < 1) return 'Just now'
    if (diffInHours < 24) return `${diffInHours}h ago`
    if (diffInHours < 168) return `${Math.floor(diffInHours / 24)}d ago`
    return date.toLocaleDateString()
  }

  return (
    <TouchableOpacity 
      style={[styles.container, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]} 
      onPress={onPress}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.iconContainer, { backgroundColor: theme.colors.tint + '20' }]}>
            <MaterialIcons name="emoji-events" size={24} color={theme.colors.tint} />
          </View>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: theme.colors.text }]}>{activity.activityTitle}</Text>
            <Text style={[styles.subtitle, { color: theme.colors.textDim }]}>{activity.activitySubtitle}</Text>
          </View>
        </View>
        <Text style={[styles.timeAgo, { color: theme.colors.textDim }]}>{formatTime(activity.timestamp)}</Text>
      </View>

      {/* Challenge Stats */}
      <View style={styles.statsRow}>
        {activity.metadata.challengeType && (
          <View style={styles.statItem}>
            <MaterialIcons name="category" size={16} color={theme.colors.textDim} />
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{activity.metadata.challengeType}</Text>
          </View>
        )}
        
        {activity.metadata.difficulty && (
          <View style={styles.statItem}>
            <MaterialIcons name="trending-up" size={16} color={theme.colors.textDim} />
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{activity.metadata.difficulty}</Text>
          </View>
        )}
        
        {activity.metadata.participants && (
          <View style={styles.statItem}>
            <MaterialIcons name="group" size={16} color={theme.colors.textDim} />
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{activity.metadata.participants} participants</Text>
          </View>
        )}
        
        {activity.metadata.rank && (
          <View style={styles.statItem}>
            <MaterialIcons name="leaderboard" size={16} color={theme.colors.tint} />
            <Text style={[styles.statValue, { color: theme.colors.tint }]}>#{activity.metadata.rank}</Text>
          </View>
        )}
      </View>

      {/* Status Badge */}
      {activity.metadata.completed !== undefined && (
        <View style={[
          styles.statusContainer, 
          { backgroundColor: activity.metadata.completed ? '#4CAF50' + '20' : '#F44336' + '20' }
        ]}>
          <MaterialIcons 
            name={activity.metadata.completed ? "check-circle" : "cancel"} 
            size={16} 
            color={activity.metadata.completed ? '#4CAF50' : '#F44336'} 
          />
          <Text style={[
            styles.statusText, 
            { color: activity.metadata.completed ? '#4CAF50' : '#F44336' }
          ]}>
            {activity.metadata.completed ? 'Completed' : 'Failed'}
          </Text>
        </View>
      )}

      {/* Score Display */}
      {activity.metadata.score && (
        <View style={styles.scoreContainer}>
          <Text style={[styles.scoreText, { color: theme.colors.tint }]}>{activity.metadata.score} pts</Text>
        </View>
      )}
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 14,
  },
  timeAgo: {
    fontSize: 12,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: 14,
    fontWeight: '500',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
  },
  scoreContainer: {
    alignSelf: 'flex-end',
    marginTop: 8,
  },
  scoreText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
}) 