/**
 * NotificationListScreen
 * 
 * Displays a list of user notifications with ability to:
 * - View all notifications
 * - Mark as read
 * - Delete notifications
 * - Navigate to related content via deep links
 */

import React, { useEffect, useState } from 'react'
import {
  View,
  FlatList,
  TouchableOpacity,
  Text,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
} from 'react-native'
import { Screen } from '../components/Screen'
import { useNotifications } from '@/context/NotificationContext'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import { useNavigation } from '@react-navigation/native'
import type { Notification, NotificationStatus } from '@/services/notifications/types'
import type { AppStackScreenProps } from '@/navigators/AppNavigator'

export const NotificationListScreen = () => {
  const { theme } = useAppTheme()
  const navigation = useNavigation()
  const { 
    notifications, 
    unreadCount,
    refreshHistory, 
    markAsRead, 
    markAllAsRead,
    deleteNotification,
    isInitialized 
  } = useNotifications()
  
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    // Load notifications when screen opens
    refreshHistory()
  }, [])

  const handleRefresh = async () => {
    setRefreshing(true)
    await refreshHistory()
    setRefreshing(false)
  }

  const handleNotificationPress = async (notification: Notification) => {
    // Mark as read (if read_at is null, it's unread)
    if (!notification.read_at) {
      await markAsRead(notification.id)
    }

    // Handle deep link navigation
    if (notification.data?.deep_link) {
      const deepLink = notification.data.deep_link as string
      
      // Parse deep link and navigate
      // Examples: 
      // - idance://profile/user123
      // - idance://challenge/456
      // - idance://post/789
      
      if (deepLink.includes('profile')) {
        const userId = deepLink.split('/').pop()
        ;(navigation as any).navigate('PublicUserProfile', { userId })
      } else if (deepLink.includes('challenge')) {
        const challengeId = deepLink.split('/').pop()
        // Navigate to challenge details (you may need to add this route)
        console.log('Navigate to challenge:', challengeId)
      } else if (deepLink.includes('post')) {
        const postId = deepLink.split('/').pop()
        ;(navigation as any).navigate('VideoReel', { initialPostId: postId })
      }
    }
  }

  const handleDelete = async (notificationId: string) => {
    await deleteNotification(notificationId)
  }

  const renderNotificationItem = ({ item }: { item: Notification }) => {
    const isUnread = !item.read_at
    const iconName = getIconForType(item.type)
    
    return (
      <TouchableOpacity
        style={[
          styles.notificationItem,
          { 
            backgroundColor: isUnread 
              ? theme.isDark ? '#1a1a1a' : '#f0f0f0'
              : theme.colors.background 
          }
        ]}
        onPress={() => handleNotificationPress(item)}
      >
        <View style={styles.iconContainer}>
          <MaterialIcons 
            name={iconName} 
            size={24} 
            color={theme.colors.tint} 
          />
          {isUnread && (
            <View style={[styles.unreadDot, { backgroundColor: theme.colors.error }]} />
          )}
        </View>
        
        <View style={styles.contentContainer}>
          <Text style={[styles.title, { color: theme.colors.text }]}>
            {item.title}
          </Text>
          <Text style={[styles.body, { color: theme.colors.textDim }]}>
            {item.body}
          </Text>
          <Text style={[styles.timestamp, { color: theme.colors.textDim }]}>
            {formatTimestamp(item.sent_at || new Date().toISOString())}
          </Text>
        </View>
        
        <TouchableOpacity 
          onPress={() => handleDelete(item.id)}
          style={styles.deleteButton}
        >
          <MaterialIcons name="close" size={20} color={theme.colors.textDim} />
        </TouchableOpacity>
      </TouchableOpacity>
    )
  }

  if (!isInitialized) {
    return (
      <Screen preset="fixed" contentContainerStyle={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.tint} />
      </Screen>
    )
  }

  return (
    <Screen preset="fixed" safeAreaEdges={['top']}>
      <View style={[styles.header, { backgroundColor: theme.colors.background }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <MaterialIcons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
          Notifications
        </Text>
        
        {unreadCount > 0 && (
          <TouchableOpacity onPress={markAllAsRead} style={styles.markAllButton}>
            <Text style={[styles.markAllText, { color: theme.colors.tint }]}>
              Mark all read
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {notifications.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialIcons name="notifications-none" size={64} color={theme.colors.textDim} />
          <Text style={[styles.emptyText, { color: theme.colors.textDim }]}>
            No notifications yet
          </Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          renderItem={renderNotificationItem}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={theme.colors.tint}
            />
          }
          contentContainerStyle={styles.listContainer}
        />
      )}
    </Screen>
  )
}

// Helper function to get icon based on notification type
function getIconForType(type: string): any {
  const iconMap: Record<string, any> = {
    like: 'favorite',
    comment: 'chat-bubble',
    follow_request: 'person-add',
    follow_accept: 'person',
    challenge_result: 'emoji-events',
    trending_challenge: 'trending-up',
    recommendation: 'lightbulb',
    system: 'info',
  }
  return iconMap[type] || 'notifications'
}

// Helper function to format timestamp
function formatTimestamp(timestamp: string): string {
  const date = new Date(timestamp)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  
  return date.toLocaleDateString()
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginLeft: 8,
    flex: 1,
  },
  markAllButton: {
    padding: 8,
  },
  markAllText: {
    fontSize: 14,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyText: {
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
  },
  listContainer: {
    paddingBottom: 20,
  },
  notificationItem: {
    flexDirection: 'row',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
    alignItems: 'flex-start',
  },
  iconContainer: {
    position: 'relative',
    marginRight: 12,
  },
  unreadDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  contentContainer: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  body: {
    fontSize: 14,
    marginBottom: 4,
  },
  timestamp: {
    fontSize: 12,
  },
  deleteButton: {
    padding: 8,
    marginLeft: 8,
  },
})
