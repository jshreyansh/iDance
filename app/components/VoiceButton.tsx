/**
 * VoiceButton.tsx
 * Floating voice assistant button with status indicator
 */

import React from 'react'
import { TouchableOpacity, View, StyleSheet, ActivityIndicator } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { useVapi } from '@/context/VapiContext'
import { colors } from '@/theme/colors'
import { spacing } from '@/theme/spacing'

export interface VoiceButtonProps {
  /**
   * Position of the button
   */
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'

  /**
   * Custom styling
   */
  style?: any
}

export const VoiceButton = ({ position = 'bottom-right', style }: VoiceButtonProps) => {
  const {
    isCallActive,
    isUserSpeaking,
    isAssistantSpeaking,
    isConnecting,
    isReady,
    startCall,
    endCall,
  } = useVapi()

  const handlePress = async () => {
    try {
      if (isCallActive) {
        await endCall()
      } else {
        await startCall()
      }
    } catch (error) {
      console.error('Voice button error:', error)
    }
  }

  const getButtonColor = () => {
    if (isAssistantSpeaking) return colors.palette.secondary500
    if (isUserSpeaking) return colors.palette.primary500
    if (isReady) return colors.palette.accent500
    if (isConnecting) return colors.palette.neutral400
    return colors.palette.neutral600
  }

  const getPositionStyle = () => {
    switch (position) {
      case 'top-left':
        return { top: spacing.lg, left: spacing.lg }
      case 'top-right':
        return { top: spacing.lg, right: spacing.lg }
      case 'bottom-left':
        return { bottom: spacing.xxl, left: spacing.lg }
      case 'bottom-right':
      default:
        return { bottom: spacing.xxl, right: spacing.lg }
    }
  }

  return (
    <TouchableOpacity
      onPress={handlePress}
      style={[styles.container, getPositionStyle(), style]}
      activeOpacity={0.8}
    >
      <View style={[styles.button, { backgroundColor: getButtonColor() }]}>
        {isConnecting ? (
          <ActivityIndicator color="white" size="small" />
        ) : (
          <MaterialIcons
            name={isCallActive ? 'mic' : 'mic-none'}
            size={28}
            color="white"
          />
        )}
      </View>

      {/* Status Indicator */}
      {isCallActive && (
        <View style={[styles.statusIndicator, { opacity: isUserSpeaking || isAssistantSpeaking ? 1 : 0.3 }]} />
      )}
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    zIndex: 999,
  },
  button: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  statusIndicator: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.palette.angry500,
    borderWidth: 2,
    borderColor: 'white',
  },
})
