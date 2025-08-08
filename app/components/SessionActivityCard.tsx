import React, { useState, useRef } from 'react'
import { View, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native'
import { Text } from './Text'
import { Icon } from './Icon'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import { Video, ResizeMode } from 'expo-av'

interface SessionActivityCardProps {
  activity: {
    _id: string
    startTime: string
    endTime: string
    durationMinutes: number
    caloriesBurned: number
    score: number | null
    activityType: string
    activityTitle: string
    activitySubtitle: string
    timestamp: string
    previewImage: string
    videoUrl?: string
    thumbnailUrl?: string
    metadata: {
      duration: number
      calories: number
      style: string
      score: number | null
      level: number
    }
  }
  onPress?: () => void
}

export const SessionActivityCard: React.FC<SessionActivityCardProps> = ({ activity, onPress }) => {
  const { theme } = useAppTheme()
  const [videoError, setVideoError] = useState(false)
  const [videoLoading, setVideoLoading] = useState(true)
  const videoRef = useRef<Video>(null)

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
  const formatDuration = (minutes: number) => {
    if (minutes < 60) return `${minutes}m`
    const hours = Math.floor(minutes / 60)
    const remainingMinutes = minutes % 60
    return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`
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
            <MaterialIcons name="emoji-people" size={24} color={theme.colors.tint} />
          </View>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: theme.colors.text }]}>{activity.activityTitle}</Text>
            <Text style={[styles.subtitle, { color: theme.colors.textDim }]}>{activity.activitySubtitle}</Text>
          </View>
        </View>
        <Text style={[styles.timeAgo, { color: theme.colors.textDim }]}>{formatTime(activity.timestamp)}</Text>
      </View>

      {/* Video Preview */}
      {(activity.videoUrl || activity.previewImage) && (
        <View style={styles.videoPreview}>
          {activity.videoUrl && !videoError ? (
            <>
              <Video
                ref={videoRef}
                source={{ uri: activity.videoUrl }}
                style={styles.previewVideo}
                resizeMode={ResizeMode.COVER}
                shouldPlay={false}
                isMuted={true}
                isLooping={true}
                onError={() => setVideoError(true)}
                onLoadStart={() => setVideoLoading(true)}
                onLoad={() => setVideoLoading(false)}
                useNativeControls={false}
              />
              {videoLoading && (
                <View style={styles.videoLoadingContainer}>
                  <ActivityIndicator size="small" color={theme.colors.tint} />
                </View>
              )}
              <View style={styles.videoOverlay}>
                <MaterialIcons name="play-circle-outline" size={32} color="#fff" />
              </View>
            </>
          ) : (
            <View style={[styles.videoPlaceholder, { backgroundColor: theme.colors.palette.neutral200 }]}>
              <MaterialIcons name="videocam" size={32} color={theme.colors.textDim} />
              <Text style={[styles.placeholderText, { color: theme.colors.textDim }]}>Session Video</Text>
            </View>
          )}
        </View>
      )}

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <MaterialIcons name="access-time" size={16} color={theme.colors.textDim} />
          <Text style={[styles.statValue, { color: theme.colors.text }]}>{formatDuration(activity.durationMinutes)}</Text>
        </View>
        
        <View style={styles.statItem}>
          <MaterialIcons name="local-fire-department" size={16} color={theme.colors.textDim} />
          <Text style={[styles.statValue, { color: theme.colors.text }]}>{activity.caloriesBurned} cal</Text>
        </View>
        
        {activity.score !== null && (
          <View style={styles.statItem}>
            <MaterialIcons name="star" size={16} color={theme.colors.textDim} />
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{activity.score}</Text>
          </View>
        )}
        
        <View style={styles.statItem}>
          <MaterialIcons name="fitness-center" size={16} color={theme.colors.textDim} />
          <Text style={[styles.statValue, { color: theme.colors.text }]}>Level {activity.metadata.level}</Text>
        </View>
      </View>

      {/* Style Badge */}
      {activity.metadata.style !== 'Unknown' && (
        <View style={styles.styleContainer}>
          <Text style={[styles.styleText, { color: theme.colors.tint }]}>{activity.metadata.style}</Text>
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
  styleContainer: {
    alignSelf: 'flex-start',
  },
  styleText: {
    fontSize: 12,
    fontWeight: '500',
    textTransform: 'uppercase',
  },
  videoPreview: {
    position: 'relative',
    marginBottom: 12,
    borderRadius: 8,
    overflow: 'hidden',
    height: 120,
    backgroundColor: '#000',
  },
  previewVideo: {
    width: '100%',
    height: '100%',
  },
  videoLoadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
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
  videoPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 12,
    marginTop: 8,
  },
}) 