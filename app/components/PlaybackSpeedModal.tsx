import React, { useRef, useEffect, useState } from 'react'
import { Modal, View, TouchableOpacity, TouchableWithoutFeedback, Pressable, Platform, Animated, Dimensions } from 'react-native'
import { BlurView } from 'expo-blur'
import { PanGestureHandler, State } from 'react-native-gesture-handler'
import { useAppTheme } from '@/theme/context'
import { Text } from './Text'

const { height: SCREEN_HEIGHT } = Dimensions.get('window')

interface PlaybackSpeedModalProps {
  visible: boolean
  onClose: () => void
  currentSpeed: number
  onSpeedChange: (speed: number) => void
}

const SPEEDS = [0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0]

export const PlaybackSpeedModal: React.FC<PlaybackSpeedModalProps> = ({
  visible,
  onClose,
  currentSpeed,
  onSpeedChange,
}) => {
  const { theme } = useAppTheme()
  const translateY = useRef(new Animated.Value(0)).current
  const opacity = useRef(new Animated.Value(0)).current
  const [internalVisible, setInternalVisible] = useState(false)

  useEffect(() => {
    if (visible && !internalVisible) {
      // Opening - show modal and animate in
      setInternalVisible(true)
      translateY.setValue(SCREEN_HEIGHT * 0.5)
      opacity.setValue(0)
      
      // Small delay to ensure modal is mounted
      setTimeout(() => {
        Animated.parallel([
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: true,
            damping: 20,
            stiffness: 300,
          }),
          Animated.timing(opacity, {
            toValue: 1,
            duration: 200,
            useNativeDriver: true,
          }),
        ]).start()
      }, 10)
    } else if (!visible && internalVisible) {
      // Closing - animate out then hide modal
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: SCREEN_HEIGHT * 0.5,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setInternalVisible(false)
        translateY.setValue(0)
        opacity.setValue(0)
      })
    }
  }, [visible, internalVisible])

  const handleClose = () => {
    // Trigger parent's onClose, which will set visible to false
    onClose()
  }

  const handleSpeedSelect = (speed: number) => {
    onSpeedChange(speed)
    handleClose()
  }

  const handleGestureEvent = (event: any) => {
    const { translationY } = event.nativeEvent
    // Only allow downward swipes (positive Y)
    if (translationY > 0) {
      translateY.setValue(translationY)
    }
  }

  const handleGestureStateChange = (event: any) => {
    const { translationY, state, velocityY } = event.nativeEvent

    if (state === State.END) {
      // Threshold: 50px or 30% of screen height, or if velocity is high enough
      const threshold = Math.min(50, SCREEN_HEIGHT * 0.3)
      const velocityThreshold = 500

      // Close if swiped down enough OR if downward velocity is high
      if (translationY > threshold || velocityY > velocityThreshold) {
        // Trigger close via parent
        onClose()
      } else {
        // Snap back to original position
        Animated.parallel([
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: true,
            damping: 20,
            stiffness: 300,
          }),
          Animated.timing(opacity, {
            toValue: 1,
            duration: 200,
            useNativeDriver: true,
          }),
        ]).start()
      }
    } else if (state === State.CANCELLED || state === State.FAILED) {
      // Reset position if gesture was cancelled
      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
          damping: 20,
          stiffness: 300,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start()
    }
  }

  if (!internalVisible) return null

  return (
    <Modal
      visible={internalVisible}
      transparent={true}
      animationType="none"
      onRequestClose={handleClose}
    >
      <TouchableWithoutFeedback onPress={handleClose}>
        <Animated.View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.5)',
            justifyContent: 'flex-end',
            opacity: opacity,
          }}
        >
          <PanGestureHandler
            activeOffsetY={10}
            failOffsetX={[-10, 10]}
            onGestureEvent={handleGestureEvent}
            onHandlerStateChange={handleGestureStateChange}
          >
            <Animated.View
              style={{
                transform: [{ translateY: translateY }],
              }}
            >
              <Pressable onPress={(e) => {}}>
                <View
                  style={{
                    borderTopLeftRadius: 20,
                    borderTopRightRadius: 20,
                    padding: 20,
                    paddingBottom: 40,
                    overflow: 'hidden',
                  }}
                >
                  {/* Blur Background */}
                  {Platform.OS === 'ios' ? (
                    <BlurView
                      tint={theme.dark ? "dark" : "light"}
                      intensity={theme.dark ? 30 : 40}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                      }}
                    />
                  ) : (
                    <View
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: theme.dark
                          ? 'rgba(0,0,0,0.9)'
                          : 'rgba(255,255,255,0.9)',
                      }}
                    />
                  )}

                  <Text
                    style={{
                      color: theme.colors.text,
                      fontSize: 18,
                      fontWeight: 'bold',
                      textAlign: 'center',
                      marginBottom: 20,
                    }}
                  >
                    Playback Speed
                  </Text>

                  {SPEEDS.map((speed) => (
                    <TouchableOpacity
                      key={speed}
                      onPress={() => handleSpeedSelect(speed)}
                      style={{
                        padding: 16,
                        backgroundColor:
                          currentSpeed === speed
                            ? theme.colors.tint
                            : 'transparent',
                        borderRadius: 8,
                        marginBottom: 8,
                        alignItems: 'center',
                      }}
                    >
                      <Text
                        style={{
                          color:
                            currentSpeed === speed ? 'white' : theme.colors.text,
                          fontSize: 16,
                          fontWeight: currentSpeed === speed ? 'bold' : 'normal',
                        }}
                      >
                        {speed}x
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </Pressable>
            </Animated.View>
          </PanGestureHandler>
        </Animated.View>
      </TouchableWithoutFeedback>
    </Modal>
  )
}

