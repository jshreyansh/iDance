import React from 'react'
import { View, TouchableOpacity, StyleSheet } from 'react-native'
import { Text } from './Text'
import { Icon } from './Icon'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import { AutoImage } from './AutoImage'

interface BreakdownActivityCardProps {
  activity: {
    _id: string
    videoUrl: string
    title: string
    duration: number
    difficultyLevel: string
    totalSteps: number
    success: boolean
    createdAt: string
    activityType: string
    activityTitle: string
    activitySubtitle: string
    timestamp: string
    previewImage: string
    metadata: {
      totalSteps: number
      duration: number
      difficulty: string
      originalUrl: string
      playableUrl: string
    }
  }
  onPress?: () => void
}

export const BreakdownActivityCard: React.FC<BreakdownActivityCardProps> = ({ activity, onPress }) => {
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

  // Format duration
  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  // Get difficulty color
  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty.toLowerCase()) {
      case 'beginner':
        return '#4CAF50'
      case 'intermediate':
        return '#FF9800'
      case 'advanced':
        return '#F44336'
      default:
        return theme.colors.tint
    }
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
            <MaterialIcons name="video-library" size={24} color={theme.colors.tint} />
          </View>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: theme.colors.text }]}>{activity.activityTitle}</Text>
            <Text style={[styles.subtitle, { color: theme.colors.textDim }]}>{activity.activitySubtitle}</Text>
          </View>
        </View>
        <Text style={[styles.timeAgo, { color: theme.colors.textDim }]}>{formatTime(activity.timestamp)}</Text>
      </View>

      {/* Video Preview */}
      {activity.previewImage && (
        <View style={styles.videoPreview}>
          <AutoImage
            source={{ uri: activity.previewImage }}
            fallbackSource={{ uri: 'https://placehold.co/400x200?text=Video+Analysis' }}
            style={styles.previewImage}
          />
          <View style={styles.videoOverlay}>
            <MaterialIcons name="play-circle-outline" size={32} color="#fff" />
          </View>
        </View>
      )}

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <MaterialIcons name="access-time" size={16} color={theme.colors.textDim} />
          <Text style={[styles.statValue, { color: theme.colors.text }]}>{formatDuration(activity.duration)}</Text>
        </View>
        
        <View style={styles.statItem}>
          <MaterialIcons name="list" size={16} color={theme.colors.textDim} />
          <Text style={[styles.statValue, { color: theme.colors.text }]}>{activity.totalSteps} steps</Text>
        </View>
        
        <View style={styles.statItem}>
          <MaterialIcons name="trending-up" size={16} color={getDifficultyColor(activity.difficultyLevel)} />
          <Text style={[styles.statValue, { color: theme.colors.text }]}>{activity.difficultyLevel}</Text>
        </View>
        
        <View style={styles.statItem}>
          <MaterialIcons 
            name={activity.success ? "check-circle" : "error"} 
            size={16} 
            color={activity.success ? '#4CAF50' : '#F44336'} 
          />
          <Text style={[styles.statValue, { color: activity.success ? '#4CAF50' : '#F44336' }]}>
            {activity.success ? 'Success' : 'Failed'}
          </Text>
        </View>
      </View>

      {/* Difficulty Badge */}
      <View style={[styles.difficultyContainer, { backgroundColor: getDifficultyColor(activity.difficultyLevel) + '20' }]}>
        <Text style={[styles.difficultyText, { color: getDifficultyColor(activity.difficultyLevel) }]}>
          {activity.difficultyLevel}
        </Text>
      </View>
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
  videoPreview: {
    position: 'relative',
    marginBottom: 12,
    borderRadius: 8,
    overflow: 'hidden',
  },
  previewImage: {
    width: '100%',
    height: 120,
    borderRadius: 8,
  },
  videoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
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
  difficultyContainer: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  difficultyText: {
    fontSize: 12,
    fontWeight: '500',
    textTransform: 'uppercase',
  },
}) 