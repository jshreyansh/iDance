/**
 * Notification Manager
 * 
 * Service for managing push notifications in the app
 */

import * as Notifications from 'expo-notifications'
import * as Device from 'expo-device'
import { Platform } from 'react-native'
import Constants from 'expo-constants'
import { api } from '@/infra/api/api'
import type {
  RegisterTokenRequest,
  UpdatePreferencesRequest,
  NotificationHistoryResponse,
  UserNotificationSettings,
  ExpoNotificationResponse,
} from './types'

/**
 * Configure how notifications are displayed when app is in foreground
 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
})

export class NotificationManager {
  private static pushToken: string | null = null

  /**
   * Initialize and register for push notifications
   * Call this on app start after user is authenticated
   */
  static async initialize(token: string): Promise<boolean> {
    try {
      console.log('🔔 Initializing notifications...')
      
      // Check if running on physical device
      if (!Device.isDevice) {
        console.warn('⚠️  Notifications only work on physical devices')
        return false
      }

      // Request permission
      const { status: existingStatus } = await Notifications.getPermissionsAsync()
      let finalStatus = existingStatus

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync()
        finalStatus = status
      }

      if (finalStatus !== 'granted') {
        console.warn('⚠️  Notification permission not granted')
        return false
      }

      // Get Expo push token
      try {
        const pushToken = await Notifications.getExpoPushTokenAsync({
          projectId: Constants.expoConfig?.extra?.eas?.projectId,
        })
        
        this.pushToken = pushToken.data
        console.log('✅ Got push token:', this.pushToken)

        // Register token with backend
        await this.registerToken(token)
        
        return true
      } catch (error) {
        console.error('❌ Error getting push token:', error)
        return false
      }
    } catch (error) {
      console.error('❌ Error initializing notifications:', error)
      return false
    }
  }

  /**
   * Register device token with backend
   */
  static async registerToken(authToken: string): Promise<boolean> {
    try {
      if (!this.pushToken) {
        console.error('❌ No push token available')
        return false
      }

      const deviceInfo = {
        model: Device.modelName || 'Unknown',
        os_version: Device.osVersion || 'Unknown',
        app_version: Constants.expoConfig?.version || '1.0.0',
      }

      const request: RegisterTokenRequest = {
        expo_push_token: this.pushToken,
        platform: Platform.OS as 'ios' | 'android' | 'web',
        device_info: deviceInfo,
      }

      const response = await api.post('/api/notifications/register', request, {
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
      })

      if (response.data.success) {
        console.log('✅ Device token registered with backend')
        return true
      } else {
        console.error('❌ Failed to register token:', response.data)
        return false
      }
    } catch (error) {
      console.error('❌ Error registering token:', error)
      return false
    }
  }

  /**
   * Get notification preferences
   */
  static async getPreferences(authToken: string): Promise<UserNotificationSettings | null> {
    try {
      const response = await api.get('/api/notifications/preferences', {
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
      })
      return response.data
    } catch (error) {
      console.error('❌ Error getting preferences:', error)
      return null
    }
  }

  /**
   * Update notification preferences
   */
  static async updatePreferences(
    authToken: string,
    preferences: UpdatePreferencesRequest
  ): Promise<boolean> {
    try {
      const response = await api.put('/api/notifications/preferences', preferences, {
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
      })
      return response.data.success
    } catch (error) {
      console.error('❌ Error updating preferences:', error)
      return false
    }
  }

  /**
   * Get notification history
   */
  static async getHistory(
    authToken: string,
    limit: number = 50,
    offset: number = 0
  ): Promise<NotificationHistoryResponse | null> {
    try {
      const response = await api.get(
        `/api/notifications/history?limit=${limit}&offset=${offset}`,
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
        }
      )
      return response.data
    } catch (error) {
      console.error('❌ Error getting notification history:', error)
      return null
    }
  }

  /**
   * Mark notification as read
   */
  static async markAsRead(authToken: string, notificationId: string): Promise<boolean> {
    try {
      const response = await api.put(
        `/api/notifications/${notificationId}/read`,
        {},
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
        }
      )
      return response.data.success
    } catch (error) {
      console.error('❌ Error marking notification as read:', error)
      return false
    }
  }

  /**
   * Mark all notifications as read
   */
  static async markAllAsRead(authToken: string): Promise<boolean> {
    try {
      const response = await api.put(
        '/api/notifications/read-all',
        {},
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
        }
      )
      return response.data.success
    } catch (error) {
      console.error('❌ Error marking all as read:', error)
      return false
    }
  }

  /**
   * Delete a notification
   */
  static async deleteNotification(authToken: string, notificationId: string): Promise<boolean> {
    try {
      const response = await api.delete(`/api/notifications/${notificationId}`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
      })
      return response.data.success
    } catch (error) {
      console.error('❌ Error deleting notification:', error)
      return false
    }
  }

  /**
   * Add listener for notification received while app is open
   */
  static addNotificationReceivedListener(
    callback: (notification: Notifications.Notification) => void
  ): Notifications.Subscription {
    return Notifications.addNotificationReceivedListener(callback)
  }

  /**
   * Add listener for notification tapped/opened
   */
  static addNotificationResponseReceivedListener(
    callback: (response: Notifications.NotificationResponse) => void
  ): Notifications.Subscription {
    return Notifications.addNotificationResponseReceivedListener(callback)
  }

  /**
   * Get badge count
   */
  static async getBadgeCount(): Promise<number> {
    try {
      return await Notifications.getBadgeCountAsync()
    } catch (error) {
      console.error('❌ Error getting badge count:', error)
      return 0
    }
  }

  /**
   * Set badge count
   */
  static async setBadgeCount(count: number): Promise<void> {
    try {
      await Notifications.setBadgeCountAsync(count)
    } catch (error) {
      console.error('❌ Error setting badge count:', error)
    }
  }

  /**
   * Clear all notifications
   */
  static async clearAllNotifications(): Promise<void> {
    try {
      await Notifications.dismissAllNotificationsAsync()
    } catch (error) {
      console.error('❌ Error clearing notifications:', error)
    }
  }

  /**
   * Schedule a local notification (for testing)
   */
  static async scheduleLocalNotification(
    title: string,
    body: string,
    data?: any,
    seconds: number = 1
  ): Promise<string> {
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data: data || {},
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds,
        },
      })
      console.log('✅ Scheduled local notification:', id)
      return id
    } catch (error) {
      console.error('❌ Error scheduling notification:', error)
      throw error
    }
  }

  /**
   * Cancel a scheduled notification
   */
  static async cancelNotification(notificationId: string): Promise<void> {
    try {
      await Notifications.cancelScheduledNotificationAsync(notificationId)
    } catch (error) {
      console.error('❌ Error canceling notification:', error)
    }
  }

  /**
   * Cancel all scheduled notifications
   */
  static async cancelAllNotifications(): Promise<void> {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync()
    } catch (error) {
      console.error('❌ Error canceling all notifications:', error)
    }
  }

  /**
   * Get current push token
   */
  static getPushToken(): string | null {
    return this.pushToken
  }

  /**
   * Check if notifications are enabled
   */
  static async areNotificationsEnabled(): Promise<boolean> {
    try {
      const { status } = await Notifications.getPermissionsAsync()
      return status === 'granted'
    } catch (error) {
      console.error('❌ Error checking notification status:', error)
      return false
    }
  }

  /**
   * Open device notification settings
   */
  static async openSettings(): Promise<void> {
    try {
      await Notifications.getPermissionsAsync()
      // Note: This will prompt the user but won't directly open settings
      // For direct settings access, you'd need expo-linking
    } catch (error) {
      console.error('❌ Error opening settings:', error)
    }
  }
}

export default NotificationManager
