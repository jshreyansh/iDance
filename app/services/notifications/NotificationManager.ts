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
 * This MUST be set before any notifications are sent
 */
Notifications.setNotificationHandler({
  handleNotification: async () => {
    console.log('📬 Notification handler called - displaying notification')
    return {
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }
  },
})

export class NotificationManager {
  private static pushToken: string | null = null
  private static tokenRegistrationRetries = 0
  private static readonly MAX_RETRIES = 3
  private static readonly RETRY_DELAY = 2000 // 2 seconds
  private static readonly TOKEN_TIMEOUT_MS = 30000 // 30 seconds for physical devices (increased from 20s)
  private static readonly MAX_TOKEN_ATTEMPTS = 3 // retry token fetch up to 3 times

  /**
   * Validate Expo Push Token format
   */
  private static isValidTokenFormat(token: string): boolean {
    return token.startsWith('ExponentPushToken[') && token.endsWith(']')
  }

  /**
   * Attempt to get the Expo push token with retry + timeout logic
   */
  private static async fetchExpoPushToken(projectId?: string): Promise<string> {
    let lastError: any = null

    const attempts = Device.isDevice ? this.MAX_TOKEN_ATTEMPTS : 1

    // Log network status for diagnostics (if available)
    // Note: expo-network is optional - check network status if package is available
    try {
      // Try to import and use expo-network if available
      const Network = require('expo-network')
      if (Network && Network.getNetworkStateAsync) {
        const networkState = await Network.getNetworkStateAsync()
        console.log('🌐 Network status:', {
          isConnected: networkState.isConnected,
          isInternetReachable: networkState.isInternetReachable,
          type: networkState.type,
        })
      }
    } catch (networkError) {
      // expo-network not available or failed - skip network check
      console.log('ℹ️  Network status check skipped (expo-network not available)')
    }

    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        console.log(`🔑 Fetching Expo push token (attempt ${attempt}/${attempts})...`)
        console.log(`🔍 Project ID: ${projectId || 'NOT PROVIDED'}`)
        console.log(`⏱️  Timeout: ${this.TOKEN_TIMEOUT_MS / 1000} seconds`)
        
        const tokenPromise = Notifications.getExpoPushTokenAsync({ projectId })
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(
            () => reject(new Error(`Token retrieval timeout after ${this.TOKEN_TIMEOUT_MS / 1000} seconds`)),
            this.TOKEN_TIMEOUT_MS
          )
        )

        const pushToken = await Promise.race([tokenPromise, timeoutPromise]) as Notifications.ExpoPushToken
        console.log('🔑 Raw token received:', pushToken.data)
        return pushToken.data
      } catch (error) {
        lastError = error
        console.error(`❌ Token retrieval attempt ${attempt} failed:`, error)
        
        // Provide diagnostic information on timeout
        if (error instanceof Error && error.message.includes('timeout')) {
          console.warn('💡 Token fetch timeout - possible causes:')
          console.warn('   1. Network/firewall blocking Expo services (exp.host)')
          console.warn('   2. VPN or corporate network restrictions')
          console.warn('   3. Poor internet connection')
          console.warn('   4. Expo service outage (check https://status.expo.dev/)')
          console.warn('   5. Expo account not logged in (run: expo login)')
        }

        if (attempt < attempts) {
          console.log('⏳ Waiting before retrying token fetch...')
          await new Promise(resolve => setTimeout(resolve, 1500 * attempt))
        }
      }
    }

    throw lastError || new Error('Failed to retrieve Expo push token')
  }

  /**
   * Initialize and register for push notifications
   * Call this on app start after user is authenticated
   */
  static async initialize(token: string): Promise<boolean> {
    try {
      console.log('🔔 Initializing notifications...')
      
      // Allow emulator testing in development mode
      if (!Device.isDevice) {
        if (__DEV__) {
          console.warn('⚠️  Running on emulator - notifications may be limited, but continuing for testing...')
        } else {
          console.warn('⚠️  Notifications only work on physical devices')
          return false
        }
      }

      // Check permission status (don't request again - should be requested during onboarding)
      console.log('📋 Checking notification permissions...')
      const { status: existingStatus } = await Notifications.getPermissionsAsync()
      console.log('📋 Current permission status:', existingStatus)

      // Only request if status is 'undetermined' (never asked before)
      // If user already granted/denied during onboarding, respect that decision
      let finalStatus = existingStatus
      
      if (existingStatus === 'undetermined') {
        console.log('📋 Permission never requested - requesting now...')
        const { status } = await Notifications.requestPermissionsAsync()
        finalStatus = status
        console.log('📋 Permission request result:', status)
      } else if (existingStatus === 'granted') {
        console.log('✅ Notification permissions already granted (from onboarding)')
      } else {
        console.warn('⚠️  Notification permission was denied. Status:', existingStatus)
        console.warn('ℹ️  User can enable in Settings. Continuing without push notifications...')
        // Don't return false - allow app to continue, just won't have push notifications
      }

      if (finalStatus !== 'granted') {
        console.warn('⚠️  Notification permission not granted. Status:', finalStatus)
        console.warn('ℹ️  Local notifications may still work, but push notifications require permission')
        // Continue anyway - don't block app initialization
        // Push token registration will fail gracefully
      } else {
        console.log('✅ Notification permissions granted')
      }

      // Get Expo push token (non-blocking - local notifications work without it)
      try {
        console.log('🔑 Getting Expo push token...')
        const projectId = Constants.expoConfig?.extra?.eas?.projectId
        console.log('🔑 Project ID:', projectId || 'NOT FOUND')
        
        let tokenString: string | null = null
        
        // On simulator, use a mock token for testing
        if (!Device.isDevice && __DEV__) {
          console.log('📱 Simulator detected - using mock token for testing')
          tokenString = `ExponentPushToken[MOCK_SIMULATOR_TOKEN_${Date.now()}]`
          console.log('🔑 Mock token created:', tokenString)
          console.log('ℹ️  Note: Push notifications won\'t work on simulator, but local notifications will')
        } else {
          // Try to get token, but don't block if it fails
          // Local notifications work without push token
          try {
            tokenString = await this.fetchExpoPushToken(projectId)
          } catch (tokenError) {
            console.warn('⚠️  Could not fetch Expo push token:', tokenError)
            console.warn('ℹ️  Will retry token fetch in background, but continuing initialization...')
            // Don't return early - continue to registration attempt
            // We'll try to register later when token is available
            tokenString = null
          }
        }
        
        // Only proceed with registration if we have a valid token
        if (tokenString) {
          // Validate token format
          if (!this.isValidTokenFormat(tokenString)) {
            console.error('❌ Invalid token format:', tokenString)
            console.warn('ℹ️  Continuing anyway - local notifications don\'t need push token')
            // Don't register invalid token, but continue initialization
            tokenString = null
          } else {
            // Check if token changed
            const tokenChanged = this.pushToken !== null && this.pushToken !== tokenString
            if (tokenChanged) {
              console.log('🔄 Token changed, re-registering...')
              this.tokenRegistrationRetries = 0 // Reset retries for new token
            }
            
            this.pushToken = tokenString
            console.log('✅ Got push token:', this.pushToken)

            // Register token with backend (skip on simulator)
            if (!Device.isDevice && __DEV__) {
              console.log('⚠️  Skipping backend registration on simulator (mock token)')
              console.log('✅ Notification system initialized for simulator testing')
              console.log('ℹ️  Local notifications will work, but push notifications require a physical device')
              return true // Return true so the system initializes
            } else {
              // Register token with backend (with retry logic) - don't block if this fails
              // Pass authToken (not tokenString) to registerTokenWithRetry
              try {
                const registered = await this.registerTokenWithRetry(token)
                if (!registered) {
                  console.warn('⚠️  Token registration failed, but local notifications will still work')
                  console.warn('ℹ️  Will retry registration when token becomes available')
                } else {
                  console.log('✅ Device token successfully registered with backend')
                }
                return true // Always return true - local notifications work regardless
              } catch (regError) {
                console.warn('⚠️  Error registering token with backend:', regError)
                console.warn('ℹ️  Local notifications will still work')
                console.warn('ℹ️  Will retry registration when token becomes available')
                return true // Don't block - local notifications work without backend registration
              }
            }
          }
        }
        
        // If we don't have a token yet, still return true and schedule a retry
        if (!tokenString) {
          console.warn('ℹ️  No push token available yet, but continuing initialization')
          console.warn('ℹ️  Will attempt to fetch token in background...')
          
          // Schedule a background retry to fetch token and register
          // Capture token and projectId in closure for background retry
          const authTokenForRetry = token
          const projectIdForRetry = projectId
          setTimeout(async () => {
            try {
              console.log('🔄 Retrying token fetch in background...')
              const retryToken = await this.fetchExpoPushToken(projectIdForRetry)
              if (retryToken && this.isValidTokenFormat(retryToken)) {
                this.pushToken = retryToken
                console.log('✅ Got push token in background:', retryToken)
                // Try to register now
                try {
                  await this.registerTokenWithRetry(authTokenForRetry)
                  console.log('✅ Device token registered after background retry')
                } catch (regError) {
                  console.warn('⚠️  Background registration failed:', regError)
                }
              }
            } catch (retryError) {
              console.warn('⚠️  Background token fetch failed:', retryError)
            }
          }, 5000) // Retry after 5 seconds
          
          return true // Return true so initialization succeeds
        }
        
        return true
      } catch (error: any) {
        console.error('❌ Error getting push token:', error)
        console.error('❌ Error message:', error?.message || 'Unknown error')
        
        // CRITICAL: Always return true and schedule background retry, even on error
        // This ensures the app continues working and token registration happens eventually
        console.warn('ℹ️  Token fetch failed, but scheduling background retry...')
        
        // Schedule background retry even if there was an unexpected error
        const authTokenForRetry = token
        const projectIdForRetry = Constants.expoConfig?.extra?.eas?.projectId
        setTimeout(async () => {
          try {
            console.log('🔄 Retrying token fetch in background (after error)...')
            const retryToken = await this.fetchExpoPushToken(projectIdForRetry)
            if (retryToken && this.isValidTokenFormat(retryToken)) {
              this.pushToken = retryToken
              console.log('✅ Got push token in background:', retryToken)
              // Try to register now
              try {
                await this.registerTokenWithRetry(authTokenForRetry)
                console.log('✅ Device token registered after background retry')
              } catch (regError) {
                console.warn('⚠️  Background registration failed:', regError)
              }
            }
          } catch (retryError) {
            console.warn('⚠️  Background token fetch failed:', retryError)
          }
        }, 5000) // Retry after 5 seconds
        
        // Provide actionable guidance for physical device testing
        if (Device.isDevice) {
          console.warn('⚠️  Push token retrieval failed on physical device. Make sure:')
          console.warn('   • The device has an active internet connection')
          console.warn('   • You are logged into Expo (expo login) and the app.json has a valid projectId')
          console.warn('   • You are not behind a restrictive firewall/VPN blocking Expo push services')
          console.warn('ℹ️  Continuing without push token - local notifications will still work')
          console.warn('ℹ️  Background retry scheduled - token will be registered when available')
          // ALWAYS return true - don't block initialization
          return true
        }
        
        // On simulator, fallback to mock token for testing
        if (!Device.isDevice && __DEV__) {
          console.warn('⚠️  Push token retrieval failed, using mock token for simulator testing')
          const mockToken = `ExponentPushToken[MOCK_SIMULATOR_TOKEN_${Date.now()}]`
          this.pushToken = mockToken
          console.log('✅ Mock token set for simulator:', mockToken)
          console.log('ℹ️  Local notifications will work, push notifications require physical device')
          return true // Return true so the system initializes
        }
        
        // Fallback: Always return true to ensure initialization succeeds
        console.warn('ℹ️  Continuing without push token - local notifications will still work')
        console.warn('ℹ️  Background retry scheduled - token will be registered when available')
        return true
      }
    } catch (error) {
      console.error('❌ Error initializing notifications:', error)
      
      // CRITICAL: Even if there's an unexpected error, schedule background retry
      // This ensures token registration happens eventually
      console.warn('ℹ️  Unexpected error during initialization, but scheduling background retry...')
      
      // Schedule background retry
      const authTokenForRetry = token
      const projectIdForRetry = Constants.expoConfig?.extra?.eas?.projectId
      setTimeout(async () => {
        try {
          console.log('🔄 Retrying token fetch in background (after unexpected error)...')
          const retryToken = await this.fetchExpoPushToken(projectIdForRetry)
          if (retryToken && this.isValidTokenFormat(retryToken)) {
            this.pushToken = retryToken
            console.log('✅ Got push token in background:', retryToken)
            // Try to register now
            try {
              await this.registerTokenWithRetry(authTokenForRetry)
              console.log('✅ Device token registered after background retry')
            } catch (regError) {
              console.warn('⚠️  Background registration failed:', regError)
            }
          }
        } catch (retryError) {
          console.warn('⚠️  Background token fetch failed:', retryError)
        }
      }, 5000) // Retry after 5 seconds
      
      // ALWAYS return true - don't block app initialization
      console.warn('ℹ️  Returning true to allow app to continue - background retry scheduled')
      return true
    }
  }

  /**
   * Register device token with backend (with retry logic)
   */
  private static async registerTokenWithRetry(authToken: string): Promise<boolean> {
    for (let attempt = 0; attempt <= this.MAX_RETRIES; attempt++) {
      try {
        const success = await this.registerToken(authToken)
        if (success) {
          this.tokenRegistrationRetries = 0 // Reset on success
          return true
        }
        
        // If not last attempt, wait before retrying
        if (attempt < this.MAX_RETRIES) {
          console.log(`⏳ Retrying token registration (attempt ${attempt + 1}/${this.MAX_RETRIES})...`)
          await new Promise(resolve => setTimeout(resolve, this.RETRY_DELAY * (attempt + 1))) // Exponential backoff
        }
      } catch (error) {
        console.error(`❌ Token registration attempt ${attempt + 1} failed:`, error)
        if (attempt < this.MAX_RETRIES) {
          await new Promise(resolve => setTimeout(resolve, this.RETRY_DELAY * (attempt + 1)))
        }
      }
    }
    
    console.error(`❌ Failed to register token after ${this.MAX_RETRIES + 1} attempts`)
    return false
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

      // Skip registration for mock tokens (simulator)
      if (this.pushToken.includes('MOCK_SIMULATOR_TOKEN')) {
        console.log('⚠️  Skipping backend registration for mock token (simulator)')
        return true
      }

      // Validate token format before sending
      if (!this.isValidTokenFormat(this.pushToken)) {
        console.error('❌ Invalid token format:', this.pushToken)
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
   * Refresh token if it has changed
   * Call this periodically or when app comes to foreground
   */
  static async refreshTokenIfNeeded(authToken: string): Promise<boolean> {
    try {
      if (!authToken) {
        return false
      }

      // Get current token
      const currentToken = await Notifications.getExpoPushTokenAsync({
        projectId: Constants.expoConfig?.extra?.eas?.projectId,
      })

      const tokenString = currentToken.data

      // Check if token changed
      if (this.pushToken !== tokenString) {
        console.log('🔄 Token changed, refreshing registration...')
        this.pushToken = tokenString
        
        // Validate format
        if (!this.isValidTokenFormat(tokenString)) {
          console.error('❌ Invalid token format after refresh:', tokenString)
          return false
        }

        // Re-register with backend
        return await this.registerTokenWithRetry(authToken)
      }

      return true
    } catch (error) {
      console.error('❌ Error refreshing token:', error)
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
