/**
 * NotificationBell Component
 * 
 * A bell icon with badge showing unread notification count
 * Similar to Instagram's notification icon
 */

import React from 'react'
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { useNotifications } from '@/context/NotificationContext'
import { useAppTheme } from '@/theme/context'

interface NotificationBellProps {
  onPress: () => void
  size?: number
  color?: string
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ 
  onPress, 
  size = 24,
  color 
}) => {
  const { unreadCount } = useNotifications()
  const { theme } = useAppTheme()
  
  const iconColor = color || theme.colors.text

  return (
    <TouchableOpacity onPress={onPress} style={styles.container}>
      <View>
        <MaterialIcons 
          name="notifications" 
          size={size} 
          color={iconColor}
        />
        {unreadCount > 0 && (
          <View style={[styles.badge, { backgroundColor: theme.colors.error }]}>
            <Text style={styles.badgeText}>
              {unreadCount > 99 ? '99+' : unreadCount}
            </Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  container: {
    padding: 8,
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
})
