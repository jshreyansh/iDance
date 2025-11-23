/**
 * Notification Context
 *
 * Global state management for notifications
 */

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react'
import { AppState, AppStateStatus } from 'react-native'
import * as Notifications from 'expo-notifications'
import NotificationManager from '@/services/notifications/NotificationManager'
import { navigationRef } from '@/navigators/navigationUtilities'
import type {
  Notification,
  NotificationHistoryResponse,
  UpdatePreferencesRequest,
  UserNotificationSettings,
} from '@/services/notifications/types'

interface NotificationContextValue {
  // State
  expoPushToken: string | null
  notifications: Notification[]
  unreadCount: number
  isInitialized: boolean

  // Actions
  refreshHistory: () => Promise<void>
  markAsRead: (notificationId: string) => Promise<void>
  markAllAsRead: () => Promise<void>
  deleteNotification: (notificationId: string) => Promise<void>
  updatePreferences: (preferences: UpdatePreferencesRequest) => Promise<void>
  getPreferences: () => Promise<UserNotificationSettings | null>
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined)

export const useNotifications = () => {
  const context = useContext(NotificationContext)
  if (!context) {
    throw new Error('useNotifications must be used within NotificationProvider')
  }
  return context
}

interface NotificationProviderProps {
  children: React.ReactNode
  authToken?: string | null // Pass auth token from your auth system
  isAuthenticated?: boolean
}

const isGuest = (token?: string | null) => !token || token === 'guest_token'

export const NotificationProvider: React.FC<NotificationProviderProps> = ({
  children,
  authToken,
  isAuthenticated,
}) => {
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isInitialized, setIsInitialized] = useState(false)

  const notificationListener = useRef<Notifications.Subscription | null>(null)
  const responseListener = useRef<Notifications.Subscription | null>(null)

  // COMMENTED OUT - Notification code disabled temporarily
  const refreshHistory = useCallback(async () => {
    // No-op - notifications disabled
    return
    // if (isGuest(authToken)) return
    //
    // try {
    //   const history: NotificationHistoryResponse | null = await NotificationManager.getHistory(
    //     authToken as string,
    //     50,
    //     0,
    //   )
    //
    //   if (history) {
    //     setNotifications(history.notifications)
    //     setUnreadCount(history.unread_count)
    //     await NotificationManager.setBadgeCount(history.unread_count)
    //   }
    // } catch (error) {
    //   console.error('❌ Error refreshing notification history:', error)
    // }
  }, [authToken])

  // COMMENTED OUT - Notification code disabled temporarily
  // Initialize notifications when user logs in
  // useEffect(() => {
  //   let isMounted = true
  //
  //   if (!isAuthenticated || isGuest(authToken)) {
  //     setNotifications([])
  //     setUnreadCount(0)
  //     setExpoPushToken(null)
  //     setIsInitialized(true)
  //     return () => {
  //       isMounted = false
  //     }
  //   }
  //
  //   setIsInitialized(false)
  //
  //   const initializeNotifications = async () => {
  //     try {
  //       console.log('🔔 Initializing notifications...')
  //       const success = await NotificationManager.initialize(authToken as string)
  //
  //       if (!isMounted) return
  //
  //       const token = NotificationManager.getPushToken()
  //       setExpoPushToken(token)
  //       setIsInitialized(true)
  //       if (success) {
  //         await refreshHistory()
  //       }
  //     } catch (error) {
  //       if (!isMounted) return
  //       console.error('❌ Error initializing notifications:', error)
  //       setIsInitialized(true)
  //     }
  //   }
  //
  //   initializeNotifications()
  //
  //   return () => {
  //     isMounted = false
  //   }
  // }, [authToken, isAuthenticated, refreshHistory])

  // Return safe defaults - no initialization
  useEffect(() => {
    setNotifications([])
    setUnreadCount(0)
    setExpoPushToken(null)
    setIsInitialized(true)
  }, [authToken, isAuthenticated])

  // COMMENTED OUT - Notification code disabled temporarily
  // Set up notification listeners
  // useEffect(() => {
  //   if (!isInitialized || isGuest(authToken)) {
  //     notificationListener.current?.remove()
  //     notificationListener.current = null
  //     responseListener.current?.remove()
  //     responseListener.current = null
  //     return () => undefined
  //   }
  //
  //   notificationListener.current = NotificationManager.addNotificationReceivedListener((notification) => {
  //     console.log('📩 Notification received:', notification)
  //     refreshHistory().catch((err) => console.error('❌ Error refreshing on receive:', err))
  //   })
  //
  //   responseListener.current = NotificationManager.addNotificationResponseReceivedListener((response) => {
  //     console.log('👆 Notification tapped:', response)
  //     const data = response.notification.request.content.data
  //     if (data?.deep_link && typeof data.deep_link === 'string') {
  //       handleDeepLink(data.deep_link)
  //     }
  //   })
  //
  //   return () => {
  //     notificationListener.current?.remove()
  //     notificationListener.current = null
  //     responseListener.current?.remove()
  //     responseListener.current = null
  //   }
  // }, [authToken, isInitialized, refreshHistory])

  // COMMENTED OUT - Notification code disabled temporarily
  // Refresh token when app comes to foreground
  // useEffect(() => {
  //   if (!isInitialized || isGuest(authToken)) return
  //
  //   const handleAppStateChange = async (nextAppState: AppStateStatus) => {
  //     if (nextAppState === 'active') {
  //       console.log('🔄 App came to foreground, refreshing notification state')
  //       try {
  //         await NotificationManager.refreshTokenIfNeeded(authToken as string)
  //         await refreshHistory()
  //       } catch (error) {
  //         console.error('❌ Error refreshing notification state on foreground:', error)
  //       }
  //     }
  //   }
  //
  //   const subscription = AppState.addEventListener('change', handleAppStateChange)
  //   return () => subscription.remove()
  // }, [authToken, isInitialized, refreshHistory])

  // COMMENTED OUT - Notification code disabled temporarily
  const markAsRead = async (notificationId: string) => {
    // No-op - notifications disabled
    return
    // if (isGuest(authToken)) return
    // try {
    //   const success = await NotificationManager.markAsRead(authToken as string, notificationId)
    //   if (success) {
    //     await refreshHistory()
    //   }
    // } catch (error) {
    //   console.error('❌ Error marking notification as read:', error)
    // }
  }

  const markAllAsRead = async () => {
    // No-op - notifications disabled
    return
    // if (isGuest(authToken)) return
    // try {
    //   const success = await NotificationManager.markAllAsRead(authToken as string)
    //   if (success) {
    //     await refreshHistory()
    //   }
    // } catch (error) {
    //   console.error('❌ Error marking all notifications as read:', error)
    // }
  }

  const deleteNotification = async (notificationId: string) => {
    // No-op - notifications disabled
    return
    // if (isGuest(authToken)) return
    // try {
    //   const success = await NotificationManager.deleteNotification(authToken as string, notificationId)
    //   if (success) {
    //     await refreshHistory()
    //   }
    // } catch (error) {
    //   console.error('❌ Error deleting notification:', error)
    // }
  }

  const updatePreferences = async (preferences: UpdatePreferencesRequest) => {
    // No-op - notifications disabled
    return
    // if (isGuest(authToken)) return
    // try {
    //   await NotificationManager.updatePreferences(authToken as string, preferences)
    //   await refreshHistory()
    // } catch (error) {
    //   console.error('❌ Error updating notification preferences:', error)
    // }
  }

  const getPreferences = async (): Promise<UserNotificationSettings | null> => {
    // No-op - notifications disabled
    return null
    // if (isGuest(authToken)) return null
    // try {
    //   return await NotificationManager.getPreferences(authToken as string)
    // } catch (error) {
    //   console.error('❌ Error fetching notification preferences:', error)
    //   return null
    // }
  }

  const handleDeepLink = (deepLink: string) => {
    console.log('🔗 Handling deep link:', deepLink)
    try {
      let path = deepLink
      if (deepLink.includes('://')) {
        const parts = deepLink.split('://')
        if (parts.length > 1) {
          path = parts[1]
        }
      }

      path = path.replace(/^\//, '')
      const [route, param] = path.split('/')

      if (!navigationRef.isReady()) {
        console.warn('⚠️ Navigation not ready, cannot handle deep link yet')
        return
      }

      switch (route) {
        case 'profile':
          if (param) {
            navigationRef.navigate('PublicUserProfile', { userId: param })
          }
          break
        case 'challenge':
          if (param) {
            navigationRef.navigate('ChallengeDetails', { challengeId: param })
          }
          break
        case 'post':
        case 'video':
          if (param) {
            navigationRef.navigate('VideoReel', { initialPostId: param })
          }
          break
        case 'notifications':
          navigationRef.navigate('NotificationList')
          break
        default:
          console.log('⚠️ Unknown deep link route:', route)
      }
    } catch (error) {
      console.error('❌ Error handling deep link:', error)
    }
  }

  const value: NotificationContextValue = {
    expoPushToken,
    notifications,
    unreadCount,
    isInitialized,
    refreshHistory,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    updatePreferences,
    getPreferences,
  }

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
}
