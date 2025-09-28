import React from 'react'
import { View, TouchableOpacity, StyleSheet, Dimensions } from 'react-native'
import { Text } from './Text'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import { AutoImage } from './AutoImage'

const { width: SCREEN_WIDTH } = Dimensions.get('window')

interface ChallengeActivityCardProps {
  activity: {
    _id: string
    activityType: string
    activityTitle: string
    activitySubtitle: string
    timestamp: string
    previewImage: string
    videoUrl?: string
    challenge?: {
      _id: string
      title: string
      difficulty?: string
      description?: string
    }
    metadata: {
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

  // Calculate grade based on score (similar to PublicUserProfileScreen)
  const calculateGrade = (score: number | undefined) => {
    if (!score) return 'C'
    if (score >= 90) return 'S'
    if (score >= 80) return 'A'
    if (score >= 70) return 'B'
    return 'C'
  }

  const getGradeColor = (grade: string) => {
    switch (grade) {
      case 'S': return '#FFD700' // Gold
      case 'A': return '#00FF00' // Green
      case 'B': return '#FFA500' // Orange
      default: return '#FF6B6B' // Red
    }
  }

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

  const grade = calculateGrade(activity.metadata.score)
  const gradeColor = getGradeColor(grade)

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

      {/* Video Preview - Simple Image Preview like PublicUserProfileScreen */}
      {activity.previewImage && (
        <View style={styles.videoPreview}>
          <View style={styles.videoContainer}>
            <AutoImage
              source={{ uri: activity.previewImage }}
              fallbackSource={{ uri: 'https://placehold.co/400x300?text=Challenge+Video' }}
              style={styles.previewImage}
            />
            
            {/* Grade Badge */}
            <View style={{
              position: 'absolute',
              top: 8,
              right: 8,
              width: 28,
              height: 28,
              borderRadius: 14,
              backgroundColor: gradeColor,
              justifyContent: 'center',
              alignItems: 'center',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.3,
              shadowRadius: 4,
              elevation: 4
            }}>
              <Text style={{ 
                color: '#fff', 
                fontSize: 12, 
                fontWeight: 'bold' 
              }}>
                {grade}
              </Text>
            </View>
            
            {/* Play Button Overlay */}
            <View style={styles.videoOverlay}>
              <MaterialIcons name="play-circle-outline" size={40} color="#fff" />
            </View>
          </View>
        </View>
      )}

      {/* Challenge Stats */}
      <View style={styles.statsRow}>
        {activity.metadata.difficulty && (
          <View style={styles.statItem}>
            <MaterialIcons name="trending-up" size={16} color={theme.colors.textDim} />
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{activity.metadata.difficulty}</Text>
          </View>
        )}
        
        {activity.metadata.participants && (
          <View style={styles.statItem}>
            <MaterialIcons name="people" size={16} color={theme.colors.textDim} />
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{activity.metadata.participants} participants</Text>
          </View>
        )}
        
        {activity.metadata.rank && (
          <View style={styles.statItem}>
            <MaterialIcons name="emoji-events" size={16} color={theme.colors.textDim} />
            <Text style={[styles.statValue, { color: theme.colors.text }]}>Rank #{activity.metadata.rank}</Text>
          </View>
        )}
        
        {activity.metadata.score && (
          <View style={styles.statItem}>
            <MaterialIcons name="star" size={16} color={theme.colors.textDim} />
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{activity.metadata.score}</Text>
          </View>
        )}
      </View>

      {/* Challenge Status */}
      {activity.metadata.completed !== undefined && (
        <View style={styles.statusContainer}>
          <View style={[
            styles.statusBadge, 
            { backgroundColor: activity.metadata.completed ? theme.colors.success + '20' : theme.colors.warning + '20' }
          ]}>
            <MaterialIcons 
              name={activity.metadata.completed ? "check-circle" : "pending"} 
              size={16} 
              color={activity.metadata.completed ? theme.colors.success : theme.colors.warning} 
            />
            <Text style={[
              styles.statusText, 
              { color: activity.metadata.completed ? theme.colors.success : theme.colors.warning }
            ]}>
              {activity.metadata.completed ? 'Completed' : 'In Progress'}
            </Text>
          </View>
        </View>
      )}

      {/* Challenge Description */}
      {activity.challenge?.description && (
        <View style={styles.descriptionContainer}>
          <Text style={[styles.descriptionText, { color: theme.colors.textDim }]}>
            {activity.challenge.description}
          </Text>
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
    marginBottom: 24,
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
    marginBottom: 16,
    borderRadius: 12,
    overflow: 'hidden',
    aspectRatio: 1,
    backgroundColor: '#000',
  },
  videoContainer: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: '100%',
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
    flexWrap: 'wrap',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  statValue: {
    fontSize: 14,
    fontWeight: '500',
  },
  statusContainer: {
    marginBottom: 8,
  },
  statusBadge: {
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
  descriptionContainer: {
    marginTop: 8,
  },
  descriptionText: {
    fontSize: 14,
    lineHeight: 20,
  },
})