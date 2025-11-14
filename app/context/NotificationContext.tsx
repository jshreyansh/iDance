/**
 * Notification Context
 * 
 * Global state management for notifications
 */

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react'
// COMMENTED OUT - Notification code causing crashes
// import { AppState, AppStateStatus } from 'react-native'
// import * as Notifications from 'expo-notifications'
// import NotificationManager from '@/services/notifications/NotificationManager'
// import { navigationRef } from '@/navigators/navigationUtilities'
import type {
  Notification,
  NotificationHistoryResponse,
  UserNotificationSettings,
} from '@/services/notifications/types'

// TODO: Replace with your actual auth store/context
// For now, we'll accept auth token as prop or from AsyncStorage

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
  updatePreferences: (preferences: any) => Promise<void>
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
  authToken?: string | null  // Pass auth token from your auth system
  isAuthenticated?: boolean
}

export const NotificationProvider: React.FC<NotificationProviderProps> = ({ 
  children, 
  authToken, 
  isAuthenticated 
}) => {
  // COMMENTED OUT - Notification code causing crashes
  // Return safe defaults to prevent crashes
  const [expoPushToken] = useState<string | null>(null)
  const [notifications] = useState<Notification[]>([])
  const [unreadCount] = useState(0)
  const [isInitialized] = useState(true) // Set to true so components don't wait indefinitely
  
  // const notificationListener = useRef<Notifications.Subscription | null>(null)
  // const responseListener = useRef<Notifications.Subscription | null>(null)

  // COMMENTED OUT - Notification code causing crashes
  // Define refreshHistory with useCallback to avoid stale closures
  const refreshHistory = useCallback(async () => {
    // No-op - notifications disabled
    return
    // if (!authToken) return
    // 
    // // Skip for guest users
    // if (authToken === 'guest_token') return
    // 
    // try {
    //   const history = await NotificationManager.getHistory(
    //     authToken,
    //     50,
    //     0
    //   )
    //   
    //   if (history) {
    //     setNotifications(history.notifications)
    //     setUnreadCount(history.unread_count)
    //     
    //     // Update badge count
    //     await NotificationManager.setBadgeCount(history.unread_count)
    //   }
    // } catch (error) {
    //   console.error('❌ Error refreshing history:', error)
    //   // Don't throw - allow app to continue
    // }
  }, [])

  // COMMENTED OUT - Notification code causing crashes
  // Initialize notifications when user logs in
  // useEffect(() => {
  //   const initializeNotifications = async () => {
  //     if (!isAuthenticated || !authToken) {
  //       return
  //     }
  // 
  //     // Skip notifications for guest users
  //     if (authToken === 'guest_token') {
  //       console.log('👤 Guest user - skipping notification initialization')
  //       return
  //     }
  // 
  //     try {
  //       console.log('🔔 Initializing notifications...')
  //       const success = await NotificationManager.initialize(authToken)
  //       
  //       if (success) {
  //         const token = NotificationManager.getPushToken()
  //         setExpoPushToken(token)
  //         setIsInitialized(true)
  //         console.log('✅ Notifications initialized successfully')
  //         console.log('✅ Push token:', token)
  //         
  //         // Load notification history - wrap in try-catch to prevent crashes
  //         try {
  //           await refreshHistory()
  //         } catch (historyError) {
  //           console.error('❌ Error loading notification history:', historyError)
  //           // Don't crash - history loading is non-critical
  //           // Still mark as initialized so the app can continue
  //         }
  //       } else {
  //         console.warn('⚠️  Notification initialization returned false - check logs above for details')
  //         // Still mark as initialized to prevent infinite retries
  //         setIsInitialized(true)
  //       }
  //     } catch (error) {
  //       console.error('❌ Error initializing notifications:', error)
  //       console.error('❌ Error details:', JSON.stringify(error, null, 2))
  //       // CRITICAL: Don't crash the app - mark as initialized anyway
  //       // This allows the app to continue even if notifications fail
  //       setIsInitialized(true)
  //     }
  //   }
  // 
  //   initializeNotifications()
  // 
  //   // Cleanup
  //   return () => {
  //     notificationListener.current?.remove()
  //     responseListener.current?.remove()
  //   }
  // }, [isAuthenticated, authToken, refreshHistory])

  // COMMENTED OUT - Notification code causing crashes
  // Set up notification listeners
  // useEffect(() => {
  //   if (!isInitialized) return
  // 
  //   // Listener for notifications received while app is open
  //   notificationListener.current = NotificationManager.addNotificationReceivedListener(
  //     (notification) => {
  //       console.log('📩 Notification received:', notification)
  //       // Refresh history to show new notification
  //       refreshHistory().catch(err => {
  //         console.error('❌ Error refreshing history on notification:', err)
  //       })
  //     }
  //   )
  // 
  //   // Listener for notification tapped
  //   responseListener.current = NotificationManager.addNotificationResponseReceivedListener(
  //     (response) => {
  //       console.log('👆 Notification tapped:', response)
  //       const data = response.notification.request.content.data
  //       
  //       // Handle deep links
  //       if (data?.deep_link && typeof data.deep_link === 'string') {
  //         handleDeepLink(data.deep_link)
  //       }
  //     }
  //   )
  // 
  //   return () => {
  //     notificationListener.current?.remove()
  //     responseListener.current?.remove()
  //   }
  // }, [isInitialized, refreshHistory])

  // COMMENTED OUT - Notification code causing crashes
  // Refresh token when app comes to foreground
  // useEffect(() => {
  //   if (!isInitialized || !authToken) return
  // 
  //   const handleAppStateChange = async (nextAppState: AppStateStatus) => {
  //     if (nextAppState === 'active') {
  //       console.log('🔄 App came to foreground, checking token...')
  //       try {
  //         await NotificationManager.refreshTokenIfNeeded(authToken)
  //         // Also refresh notification history
  //         await refreshHistory()
  //       } catch (error) {
  //         console.error('❌ Error refreshing on foreground:', error)
  //         // Don't crash - this is non-critical
  //       }
  //     }
  //   }
  // 
  //   const subscription = AppState.addEventListener('change', handleAppStateChange)
  // 
  //   return () => {
  //     subscription.remove()
  //   }
  // }, [isInitialized, authToken, refreshHistory])

  // COMMENTED OUT - Notification code causing crashes
  const markAsRead = async (notificationId: string) => {
    // No-op - notifications disabled
    return
    // if (!authToken || authToken === 'guest_token') return
    // 
    // try {
    //   const success = await NotificationManager.markAsRead(
    //     authToken,
    //     notificationId
    //   )
    //   
    //   if (success) {
    //     await refreshHistory()
    //   }
    // } catch (error) {
    //   console.error('❌ Error marking as read:', error)
    // }
  }

  const markAllAsRead = async () => {
    // No-op - notifications disabled
    return
    // if (!authToken || authToken === 'guest_token') return
    // 
    // try {
    //   const success = await NotificationManager.markAllAsRead(
    //     authToken
    //   )
    //   
    //   if (success) {
    //     await refreshHistory()
    //   }
    // } catch (error) {
    //   console.error('❌ Error marking all as read:', error)
    // }
  }

  const deleteNotification = async (notificationId: string) => {
    // No-op - notifications disabled
    return
    // if (!authToken || authToken === 'guest_token') return
    // 
    // try {
    //   const success = await NotificationManager.deleteNotification(
    //     authToken,
    //     notificationId
    //   )
    //   
    //   if (success) {
    //     await refreshHistory()
    //   }
    // } catch (error) {
    //   console.error('❌ Error deleting notification:', error)
    // }
  }

  const updatePreferences = async (preferences: any) => {
    // No-op - notifications disabled
    return
    // if (!authToken || authToken === 'guest_token') return
    // 
    // try {
    //   await NotificationManager.updatePreferences(
    //     authToken,
    //     preferences
    //   )
    // } catch (error) {
    //   console.error('❌ Error updating preferences:', error)
    // }
  }

  const getPreferences = async (): Promise<UserNotificationSettings | null> => {
    // No-op - notifications disabled
      return null
    // if (!authToken || authToken === 'guest_token') return null
    // 
    // try {
    //   return await NotificationManager.getPreferences(authToken)
    // } catch (error) {
    //   console.error('❌ Error getting preferences:', error)
    //   return null
    // }
  }

  // COMMENTED OUT - Notification code causing crashes
  // const handleDeepLink = (deepLink: string) => {
  //   console.log('🔗 Handling deep link:', deepLink)
  //   
  //   try {
  //     // Parse deep link format: idance://profile/user123, dansync://challenge/456, etc.
  //     // Also support full URLs
  //     let path = deepLink
  //     
  //     // Extract path from full URL if needed
  //     if (deepLink.includes('://')) {
  //       const urlParts = deepLink.split('://')
  //       if (urlParts.length > 1) {
  //         path = urlParts[1]
  //       }
  //     }
  //     
  //     // Remove leading slash if present
  //     path = path.replace(/^\//, '')
  //     
  //     const parts = path.split('/')
  //     const route = parts[0]
  //     const param = parts[1]
  //     
  //     // Use navigationRef to navigate (works outside component context)
  //     if (!navigationRef.isReady()) {
  //       console.warn('⚠️ Navigation not ready, cannot handle deep link')
  //       return
  //     }
  //     
  //     switch (route) {
  //       case 'profile':
  //         if (param) {
  //           navigationRef.navigate('PublicUserProfile', { userId: param })
  //           console.log('✅ Navigated to profile:', param)
  //         }
  //         break
  //         
  //       case 'challenge':
  //         if (param) {
  //           // Navigate to challenge details - you may need to add this route
  //           console.log('📍 Navigate to challenge:', param)
  //           // navigationRef.navigate('ChallengeDetails', { challengeId: param })
  //         }
  //         break
  //         
  //       case 'post':
  //       case 'video':
  //         if (param) {
  //           navigationRef.navigate('VideoReel', { initialPostId: param })
  //           console.log('✅ Navigated to video reel:', param)
  //         }
  //         break
  //         
  //       case 'notifications':
  //         navigationRef.navigate('NotificationList')
  //         console.log('✅ Navigated to notifications')
  //         break
  //         
  //       default:
  //         console.log('⚠️ Unknown deep link route:', route)
  //     }
  //   } catch (error) {
  //     console.error('❌ Error handling deep link:', error)
  //   }
  // }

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

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  )
}
