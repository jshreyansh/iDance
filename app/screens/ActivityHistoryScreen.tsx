import React, { useEffect, useState, useCallback } from 'react'
import { View, ScrollView, ActivityIndicator, RefreshControl, StyleSheet, Platform } from 'react-native'
import { Text } from '@/components/Text'
import { Header } from '@/components/Header'
import { useAppTheme } from '@/theme/context'
import { getToken } from '@/infra/storage/tokenStorage'
import { getUserHistory } from '@/infra/api/endpoints/feed.api'
import { SessionActivityCard } from '@/components/SessionActivityCard'
import { BreakdownActivityCard } from '@/components/BreakdownActivityCard'
import { ChallengeActivityCard } from '@/components/ChallengeActivityCard'
import { useNavigation } from '@react-navigation/native'
import { MaterialIcons } from '@expo/vector-icons'

interface ActivityHistoryData {
  activities: Array<{
    _id: string
    startTime?: string
    endTime?: string
    durationMinutes?: number
    caloriesBurned?: number
    score?: number | null
    activityType: string
    activityTitle: string
    activitySubtitle: string
    timestamp: string
    previewImage: string
    metadata: any
    // Breakdown specific fields
    videoUrl?: string
    title?: string
    duration?: number
    difficultyLevel?: string
    totalSteps?: number
    success?: boolean
    createdAt?: string
  }>
  total: number
  page: number
  limit: number
  hasMore: boolean
  summary: {
    sessions: number
    challenges: number
    breakdowns: number
    total: number
  }
}

export const ActivityHistoryScreen = () => {
  const [historyData, setHistoryData] = useState<ActivityHistoryData | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)

  const { theme } = useAppTheme()
  const navigation = useNavigation()

  const loadHistory = useCallback(async (page: number = 1, isRefresh: boolean = false) => {
    try {
      const token = await getToken()
      if (!token) {
        setError('Please login again')
        return
      }

      if (isRefresh) {
        setRefreshing(true)
        setCurrentPage(1)
      } else if (page === 1) {
        setLoading(true)
      }

      setError(null)
      const response = await getUserHistory(token, page, 20)
      const data = response.data

      if (isRefresh || page === 1) {
        setHistoryData(data)
      } else {
        // Append new activities to existing ones
        setHistoryData(prev => prev ? {
          ...data,
          activities: [...prev.activities, ...data.activities]
        } : data)
      }

      setHasMore(data.hasMore)
      setCurrentPage(page)
    } catch (err: any) {
      console.error('Failed to load activity history:', err)
      setError('Failed to load activity history')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadHistory(1)
  }, [loadHistory])

  const handleRefresh = useCallback(() => {
    loadHistory(1, true)
  }, [loadHistory])

  const handleLoadMore = useCallback(() => {
    if (hasMore && !loading) {
      loadHistory(currentPage + 1)
    }
  }, [hasMore, loading, currentPage, loadHistory])

  const handleActivityPress = useCallback((activity: any) => {
    if (activity.videoUrl) {
      if (Platform.OS === 'web') {
        // For web, we could show a modal or handle differently
        console.log('Web video press:', activity)
        // TODO: Implement web video modal if needed
      } else {
        // Navigate to VideoReel with user's activities
        const currentIndex = historyData?.activities.findIndex((item: any) => item._id === activity._id) || 0
        
        ;(navigation as any).navigate('VideoReel', {
          initialPostId: activity._id,
          userContent: historyData?.activities.map((item: any) => ({
            id: item._id,
            videoUrl: item.playableVideoUrl || item.metadata?.playableUrl || item.videoUrl || item.previewImage,
            previewImage: item.previewImage,
            title: item.activityTitle,
            subtitle: item.activitySubtitle,
            metadata: item.metadata
          })) || [],
          currentIndex: currentIndex,
          userId: 'current-user',
          userName: 'You',
          fromScreen: 'Activities'
        })
      }
    }
  }, [historyData, navigation])

  const renderActivityCard = (activity: any) => {
    switch (activity.activityType) {
      case 'session':
        return (
          <SessionActivityCard
            key={activity._id}
            activity={activity}
            onPress={() => handleActivityPress(activity)}
          />
        )
      case 'breakdown':
        return (
          <BreakdownActivityCard
            key={activity._id}
            activity={activity}
            onPress={() => handleActivityPress(activity)}
          />
        )
      case 'challenge':
        return (
          <ChallengeActivityCard
            key={activity._id}
            activity={activity}
            onPress={() => handleActivityPress(activity)}
          />
        )
      default:
        return null
    }
  }

  const renderSummaryCards = () => {
    if (!historyData?.summary) return null

    const { summary } = historyData

    return (
      <View style={styles.summaryContainer}>
        <Text style={[styles.summaryTitle, { color: theme.colors.text }]}>Activity Summary</Text>
        <View style={styles.summaryCards}>
          <View style={[styles.summaryCard, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
            <MaterialIcons name="emoji-people" size={24} color={theme.colors.tint} />
            <Text style={[styles.summaryNumber, { color: theme.colors.text }]}>{summary.sessions}</Text>
            <Text style={[styles.summaryLabel, { color: theme.colors.textDim }]}>Sessions</Text>
          </View>
          
          <View style={[styles.summaryCard, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
            <MaterialIcons name="video-library" size={24} color={theme.colors.tint} />
            <Text style={[styles.summaryNumber, { color: theme.colors.text }]}>{summary.breakdowns}</Text>
            <Text style={[styles.summaryLabel, { color: theme.colors.textDim }]}>Breakdowns</Text>
          </View>
          
          <View style={[styles.summaryCard, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
            <MaterialIcons name="emoji-events" size={24} color={theme.colors.tint} />
            <Text style={[styles.summaryNumber, { color: theme.colors.text }]}>{summary.challenges}</Text>
            <Text style={[styles.summaryLabel, { color: theme.colors.textDim }]}>Challenges</Text>
          </View>
        </View>
      </View>
    )
  }

  if (loading && !refreshing) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <Header title="Activity History" leftIcon="back" onLeftPress={() => navigation.goBack()} />
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.colors.tint} />
          <Text style={[styles.loadingText, { color: theme.colors.text }]}>Loading your activities...</Text>
        </View>
      </View>
    )
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Header title="Activity History" leftIcon="back" onLeftPress={() => navigation.goBack()} />
      
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[theme.colors.tint]}
            tintColor={theme.colors.tint}
          />
        }
        onScroll={({ nativeEvent }) => {
          const { layoutMeasurement, contentOffset, contentSize } = nativeEvent
          const paddingToBottom = 20
          if (layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom) {
            handleLoadMore()
          }
        }}
        scrollEventThrottle={400}
      >
        {error && (
          <View style={styles.errorContainer}>
            <Text style={[styles.errorText, { color: theme.colors.error }]}>{error}</Text>
          </View>
        )}

        {renderSummaryCards()}

        <View style={styles.activitiesContainer}>
          {historyData?.activities && historyData.activities.length > 0 ? (
            historyData.activities.map(renderActivityCard)
          ) : (
            <View style={styles.emptyContainer}>
              <MaterialIcons name="history" size={48} color={theme.colors.textDim} />
              <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>No Activities Yet</Text>
              <Text style={[styles.emptySubtitle, { color: theme.colors.textDim }]}>
                Start dancing to see your activity history here
              </Text>
            </View>
          )}
        </View>

        {loading && !refreshing && historyData?.activities && historyData.activities.length > 0 && (
          <View style={styles.loadingMoreContainer}>
            <ActivityIndicator size="small" color={theme.colors.tint} />
            <Text style={[styles.loadingMoreText, { color: theme.colors.textDim }]}>Loading more...</Text>
          </View>
        )}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  errorContainer: {
    padding: 16,
    marginBottom: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(244, 67, 54, 0.1)',
  },
  errorText: {
    textAlign: 'center',
    fontSize: 14,
  },
  summaryContainer: {
    marginBottom: 24,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  summaryCards: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryCard: {
    flex: 1,
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginHorizontal: 4,
  },
  summaryNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 8,
    marginBottom: 4,
  },
  summaryLabel: {
    fontSize: 12,
  },
  activitiesContainer: {
    marginBottom: 16,
  },
  emptyContainer: {
    alignItems: 'center',
    padding: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
  },
  loadingMoreContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
    gap: 8,
  },
  loadingMoreText: {
    fontSize: 14,
  },
}) 