/**
 * Notification Context
 * 
 * Global state management for notifications
 */

import React, { createContext, useContext, useState, useEffect, useRef } from 'react'
import * as Notifications from 'expo-notifications'
import NotificationManager from '@/services/notifications/NotificationManager'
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
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isInitialized, setIsInitialized] = useState(false)
  
  const notificationListener = useRef<Notifications.Subscription | null>(null)
  const responseListener = useRef<Notifications.Subscription | null>(null)

  // Initialize notifications when user logs in
  useEffect(() => {
    const initializeNotifications = async () => {
      if (!isAuthenticated || !authToken) {
        return
      }

      try {
        console.log('🔔 Initializing notifications...')
        const success = await NotificationManager.initialize(authToken)
        
        if (success) {
          const token = NotificationManager.getPushToken()
          setExpoPushToken(token)
          setIsInitialized(true)
          console.log('✅ Notifications initialized')
          
          // Load notification history
          await refreshHistory()
        }
      } catch (error) {
        console.error('❌ Error initializing notifications:', error)
      }
    }

    initializeNotifications()

    // Cleanup
    return () => {
      notificationListener.current?.remove()
      responseListener.current?.remove()
    }
  }, [isAuthenticated, authToken])

  // Set up notification listeners
  useEffect(() => {
    if (!isInitialized) return

    // Listener for notifications received while app is open
    notificationListener.current = NotificationManager.addNotificationReceivedListener(
      (notification) => {
        console.log('📩 Notification received:', notification)
        // Refresh history to show new notification
        refreshHistory()
      }
    )

    // Listener for notification tapped
    responseListener.current = NotificationManager.addNotificationResponseReceivedListener(
      (response) => {
        console.log('👆 Notification tapped:', response)
        const data = response.notification.request.content.data
        
        // Handle deep links
        if (data?.deep_link && typeof data.deep_link === 'string') {
          handleDeepLink(data.deep_link)
        }
      }
    )

    return () => {
      notificationListener.current?.remove()
      responseListener.current?.remove()
    }
  }, [isInitialized])

  const refreshHistory = async () => {
    if (!authToken) return

    try {
      const history = await NotificationManager.getHistory(
        authToken,
        50,
        0
      )
      
      if (history) {
        setNotifications(history.notifications)
        setUnreadCount(history.unread_count)
        
        // Update badge count
        await NotificationManager.setBadgeCount(history.unread_count)
      }
    } catch (error) {
      console.error('❌ Error refreshing history:', error)
    }
  }

  const markAsRead = async (notificationId: string) => {
    if (!authToken) return

    try {
      const success = await NotificationManager.markAsRead(
        authToken,
        notificationId
      )
      
      if (success) {
        await refreshHistory()
      }
    } catch (error) {
      console.error('❌ Error marking as read:', error)
    }
  }

  const markAllAsRead = async () => {
    if (!authToken) return

    try {
      const success = await NotificationManager.markAllAsRead(
        authToken
      )
      
      if (success) {
        await refreshHistory()
      }
    } catch (error) {
      console.error('❌ Error marking all as read:', error)
    }
  }

  const deleteNotification = async (notificationId: string) => {
    if (!authToken) return

    try {
      const success = await NotificationManager.deleteNotification(
        authToken,
        notificationId
      )
      
      if (success) {
        await refreshHistory()
      }
    } catch (error) {
      console.error('❌ Error deleting notification:', error)
    }
  }

  const updatePreferences = async (preferences: any) => {
    if (!authToken) return

    try {
      await NotificationManager.updatePreferences(
        authToken,
        preferences
      )
    } catch (error) {
      console.error('❌ Error updating preferences:', error)
    }
  }

  const getPreferences = async (): Promise<UserNotificationSettings | null> => {
    if (!authToken) return null

    try {
      return await NotificationManager.getPreferences(authToken)
    } catch (error) {
      console.error('❌ Error getting preferences:', error)
      return null
    }
  }

  const handleDeepLink = (deepLink: string) => {
    console.log('🔗 Handling deep link:', deepLink)
    // TODO: Implement deep link navigation
    // Example: idance://profile/user123 -> Navigate to profile screen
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

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  )
}
