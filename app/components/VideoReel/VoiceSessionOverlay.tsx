import React, { useEffect, useRef } from 'react'
import { View, Text, Animated, TouchableOpacity, StyleSheet } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { BlurView } from 'expo-blur'

import type { Theme } from '@/theme/types'
import type { VoiceSessionState } from '@/hooks/usePracticeVoiceAssistant'

interface VoiceSessionOverlayProps {
  sessionState: VoiceSessionState
  isUserSpeaking: boolean
  isAssistantSpeaking: boolean
  onClose: () => void
  theme: Theme
}

/**
 * Full-featured voice session overlay inspired by ChatGPT voice mode
 * 
 * Features:
 * - Clear state visualization
 * - Animated waveform indicators
 * - Interruption capability
 * - Graceful error handling
 */
export function VoiceSessionOverlay({
  sessionState,
  isUserSpeaking,
  isAssistantSpeaking,
  onClose,
  theme,
}: VoiceSessionOverlayProps) {
  // Animated values for waveform
  const waveAnim1 = useRef(new Animated.Value(0.3)).current
  const waveAnim2 = useRef(new Animated.Value(0.5)).current
  const waveAnim3 = useRef(new Animated.Value(0.7)).current
  const waveAnim4 = useRef(new Animated.Value(0.5)).current
  const waveAnim5 = useRef(new Animated.Value(0.3)).current
  
  // Pulsing animation for the main circle
  const pulseAnim = useRef(new Animated.Value(1)).current
  
  // Rotation for connecting state
  const rotateAnim = useRef(new Animated.Value(0)).current

  // Animate waveforms when someone is speaking
  useEffect(() => {
    const isSpeaking = isUserSpeaking || isAssistantSpeaking
    
    if (isSpeaking) {
      // Create natural wave animation
      const createWaveAnimation = (animValue: Animated.Value, baseHeight: number, delay: number) => {
        return Animated.loop(
          Animated.sequence([
            Animated.timing(animValue, {
              toValue: baseHeight + Math.random() * 0.4,
              duration: 150 + Math.random() * 100,
              useNativeDriver: false,
            }),
            Animated.timing(animValue, {
              toValue: baseHeight - Math.random() * 0.3,
              duration: 150 + Math.random() * 100,
              useNativeDriver: false,
            }),
          ])
        )
      }

      const wave1 = createWaveAnimation(waveAnim1, 0.3, 0)
      const wave2 = createWaveAnimation(waveAnim2, 0.5, 50)
      const wave3 = createWaveAnimation(waveAnim3, 0.7, 100)
      const wave4 = createWaveAnimation(waveAnim4, 0.5, 150)
      const wave5 = createWaveAnimation(waveAnim5, 0.3, 200)

      wave1.start()
      wave2.start()
      wave3.start()
      wave4.start()
      wave5.start()

      return () => {
        wave1.stop()
        wave2.stop()
        wave3.stop()
        wave4.stop()
        wave5.stop()
      }
    } else {
      // Reset to baseline
      Animated.parallel([
        Animated.timing(waveAnim1, { toValue: 0.2, duration: 300, useNativeDriver: false }),
        Animated.timing(waveAnim2, { toValue: 0.2, duration: 300, useNativeDriver: false }),
        Animated.timing(waveAnim3, { toValue: 0.3, duration: 300, useNativeDriver: false }),
        Animated.timing(waveAnim4, { toValue: 0.2, duration: 300, useNativeDriver: false }),
        Animated.timing(waveAnim5, { toValue: 0.2, duration: 300, useNativeDriver: false }),
      ]).start()
    }
  }, [isUserSpeaking, isAssistantSpeaking])

  // Pulse animation for active states
  useEffect(() => {
    if (sessionState === 'listening' || sessionState === 'user-speaking' || sessionState === 'ai-speaking') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.1,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1.0,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start()
    } else {
      pulseAnim.setValue(1.0)
    }
  }, [sessionState])

  // Rotation animation for connecting state
  useEffect(() => {
    if (sessionState === 'connecting') {
      Animated.loop(
        Animated.timing(rotateAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        })
      ).start()
    } else {
      rotateAnim.setValue(0)
    }
  }, [sessionState])

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  })

  // Get color based on current state
  const getStateColor = () => {
    switch (sessionState) {
      case 'user-speaking':
        return theme.colors.palette.primary500
      case 'ai-speaking':
      case 'processing':
        return theme.colors.palette.accent500
      case 'listening':
        return theme.colors.tint
      case 'connecting':
        return theme.colors.palette.neutral400
      case 'error':
        return theme.colors.error
      default:
        return theme.colors.palette.neutral600
    }
  }

  // Get state text
  const getStateText = () => {
    switch (sessionState) {
      case 'connecting':
        return 'Connecting...'
      case 'listening':
        return 'Listening'
      case 'user-speaking':
        return 'Listening to you...'
      case 'processing':
        return 'Processing...'
      case 'ai-speaking':
        return 'AI is speaking...'
      case 'error':
        return 'Connection error'
      default:
        return 'Tap to speak'
    }
  }

  const stateColor = getStateColor()
  const stateText = getStateText()

  return (
    <View style={styles.container}>
      <BlurView
        intensity={20}
        tint="dark"
        style={styles.blurContainer}
      >
        {/* Close button */}
        <TouchableOpacity
          onPress={onClose}
          style={styles.closeButton}
          activeOpacity={0.7}
        >
          <MaterialIcons name="close" size={24} color="rgba(255,255,255,0.8)" />
        </TouchableOpacity>

        {/* Main content */}
        <View style={styles.content}>
          {/* Central visualization circle */}
          <View style={styles.visualizationContainer}>
            <Animated.View
              style={[
                styles.mainCircle,
                {
                  backgroundColor: stateColor,
                  transform: [
                    { scale: pulseAnim },
                    { rotate: sessionState === 'connecting' ? spin : '0deg' },
                  ],
                },
              ]}
            >
              {sessionState === 'connecting' && (
                <MaterialIcons name="sync" size={40} color="#FFFFFF" />
              )}
              {sessionState === 'listening' && (
                <MaterialIcons name="mic" size={40} color="#FFFFFF" />
              )}
              {sessionState === 'user-speaking' && (
                <MaterialIcons name="mic" size={40} color="#FFFFFF" />
              )}
              {sessionState === 'processing' && (
                <MaterialIcons name="hourglass-empty" size={40} color="#FFFFFF" />
              )}
              {sessionState === 'ai-speaking' && (
                <MaterialIcons name="auto-awesome" size={40} color="#FFFFFF" />
              )}
              {sessionState === 'error' && (
                <MaterialIcons name="error-outline" size={40} color="#FFFFFF" />
              )}
            </Animated.View>

            {/* Waveform visualization */}
            {(sessionState === 'user-speaking' || sessionState === 'ai-speaking') && (
              <View style={styles.waveformContainer}>
                <Animated.View
                  style={[
                    styles.waveBar,
                    {
                      height: waveAnim1.interpolate({
                        inputRange: [0, 1],
                        outputRange: [8, 40],
                      }),
                      backgroundColor: stateColor,
                    },
                  ]}
                />
                <Animated.View
                  style={[
                    styles.waveBar,
                    {
                      height: waveAnim2.interpolate({
                        inputRange: [0, 1],
                        outputRange: [8, 60],
                      }),
                      backgroundColor: stateColor,
                    },
                  ]}
                />
                <Animated.View
                  style={[
                    styles.waveBar,
                    {
                      height: waveAnim3.interpolate({
                        inputRange: [0, 1],
                        outputRange: [8, 80],
                      }),
                      backgroundColor: stateColor,
                    },
                  ]}
                />
                <Animated.View
                  style={[
                    styles.waveBar,
                    {
                      height: waveAnim4.interpolate({
                        inputRange: [0, 1],
                        outputRange: [8, 60],
                      }),
                      backgroundColor: stateColor,
                    },
                  ]}
                />
                <Animated.View
                  style={[
                    styles.waveBar,
                    {
                      height: waveAnim5.interpolate({
                        inputRange: [0, 1],
                        outputRange: [8, 40],
                      }),
                      backgroundColor: stateColor,
                    },
                  ]}
                />
              </View>
            )}
          </View>

          {/* State text */}
          <Text style={styles.stateText}>{stateText}</Text>

          {/* Helpful hints */}
          <View style={styles.hintsContainer}>
            {sessionState === 'listening' && (
              <Text style={styles.hintText}>
                Ask me anything about this dance, the moves, the style...
              </Text>
            )}
            {sessionState === 'user-speaking' && (
              <Text style={styles.hintText}>
                I'm listening... take your time
              </Text>
            )}
            {sessionState === 'ai-speaking' && (
              <TouchableOpacity 
                onPress={onClose}
                activeOpacity={0.7}
                style={{ paddingVertical: 8 }}
              >
                <Text style={[styles.hintText, { color: theme.colors.palette.accent500, fontWeight: '700' }]}>
                  Tap anywhere to interrupt
                </Text>
              </TouchableOpacity>
            )}
            {sessionState === 'processing' && (
              <Text style={styles.hintText}>
                Understanding your request...
              </Text>
            )}
            {sessionState === 'error' && (
              <Text style={[styles.hintText, { color: theme.colors.error }]}>
                Connection lost. Tap to retry.
              </Text>
            )}
          </View>
        </View>
      </BlurView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 2000,
  },
  blurContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  closeButton: {
    position: 'absolute',
    top: 60,
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  visualizationContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  mainCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  waveformContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 6,
    marginTop: 30,
    height: 80,
  },
  waveBar: {
    width: 6,
    borderRadius: 3,
    opacity: 0.8,
  },
  stateText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 16,
    textAlign: 'center',
  },
  hintsContainer: {
    marginTop: 8,
    paddingHorizontal: 20,
  },
  hintText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    lineHeight: 20,
  },
})

