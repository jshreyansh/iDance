import React, { useRef, useEffect, useState } from 'react'
import { Modal, View, TouchableOpacity, ScrollView, StyleSheet, Platform, Animated, Dimensions, TouchableWithoutFeedback, Pressable } from 'react-native'
import { BlurView } from 'expo-blur'
import { PanGestureHandler, State } from 'react-native-gesture-handler'
import { Text } from './Text'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'

const { height: SCREEN_HEIGHT } = Dimensions.get('window')

interface Step {
  step_number: number
  step_name: string
  global_description: string
  description: {
    head: string
    hands: string
    shoulders: string
    torso: string
    legs: string
    bodyAngle: string
  }
  start_timestamp: string
  end_timestamp: string
  start_time?: number
  end_time?: number
}

interface StepsListModalProps {
  visible: boolean
  onClose: () => void
  steps: Step[]
  onSelectStep: (step: Step) => void
  currentStepIndex?: number
  selectedSteps?: number[] // Array of selected step numbers
  onStepsSelect?: (stepNumbers: number[]) => void // Callback when selection changes
}

export const StepsListModal: React.FC<StepsListModalProps> = ({
  visible,
  onClose,
  steps,
  onSelectStep,
  currentStepIndex,
  selectedSteps = [],
  onStepsSelect,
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
      // Threshold: 100px or 30% of screen height, or if velocity is high enough
      const threshold = Math.min(100, SCREEN_HEIGHT * 0.3)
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

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    if (mins === 0) {
      return `${secs}s`
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const parseTimestamp = (timestamp: string): number => {
    // Parse timestamp like "00:04.500" to seconds
    const parts = timestamp.split(':')
    if (parts.length === 2) {
      const mins = parseInt(parts[0])
      const secs = parseFloat(parts[1])
      return mins * 60 + secs
    }
    return parseFloat(timestamp)
  }

  // Check if adding/removing a step would keep selection consecutive
  const isConsecutiveSelection = (stepNumbers: number[]): boolean => {
    if (stepNumbers.length === 0) return true
    const sorted = [...stepNumbers].sort((a, b) => a - b)
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] !== sorted[i - 1] + 1) {
        return false
      }
    }
    return true
  }

  // Handle checkbox toggle
  const handleStepToggle = (stepNumber: number) => {
    if (!onStepsSelect) return

    const isSelected = selectedSteps.includes(stepNumber)
    let newSelection: number[]

    if (isSelected) {
      // Unselect the step
      newSelection = selectedSteps.filter(s => s !== stepNumber)
    } else {
      // Try to add the step
      newSelection = [...selectedSteps, stepNumber]
    }

    // Validate consecutive selection
    if (isConsecutiveSelection(newSelection)) {
      onStepsSelect(newSelection)
    } else {
      // Show a brief feedback that non-consecutive selection is not allowed
      console.log('⚠️ Steps must be consecutive')
    }
  }

  if (!internalVisible) return null

  return (
    <Modal visible={internalVisible} transparent animationType="none" onRequestClose={handleClose}>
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
                <View style={[styles.container, { borderTopColor: theme.colors.separator }]}>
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
                    <View style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      backgroundColor: theme.dark ? 'rgba(0,0,0,0.9)' : 'rgba(255,255,255,0.9)',
                    }} />
                  )}

                  {/* Header */}
                  <View style={[styles.header, { borderBottomColor: theme.colors.separator }]}>
                    <Text style={[styles.title, { color: theme.colors.text }]}>
                      Dance Steps ({steps?.length || 0})
                    </Text>
                    <TouchableOpacity onPress={handleClose}>
                      <MaterialIcons name="close" size={24} color={theme.colors.text} />
                    </TouchableOpacity>
                  </View>

                  {/* Steps List */}
                  <ScrollView style={styles.stepsList} showsVerticalScrollIndicator={false}>
            {steps?.map((step, index) => {
              const startTime = step.start_time ?? parseTimestamp(step.start_timestamp)
              const endTime = step.end_time ?? parseTimestamp(step.end_timestamp)
              const isSelected = selectedSteps.includes(step.step_number)
              const isCurrentlyPlaying = currentStepIndex === index
              
              return (
                <View key={index} style={styles.stepItemContainer}>
                  <TouchableOpacity
                    style={[
                      styles.stepItem,
                      {
                        backgroundColor: isCurrentlyPlaying ? theme.colors.tint : 'transparent',
                        borderColor: isSelected ? theme.colors.tint : theme.colors.separator,
                        borderWidth: isSelected ? 1.5 : 0.5,
                      },
                    ]}
                    onPress={() => {
                      // Add start_time and end_time to step if not present
                      const stepWithTimes = {
                        ...step,
                        start_time: startTime,
                        end_time: endTime,
                      }
                      onSelectStep(stepWithTimes)
                      handleClose()
                    }}
                    activeOpacity={0.7}
                  >
                    {/* Checkbox */}
                    <TouchableOpacity
                      style={[
                        styles.checkbox,
                        {
                          backgroundColor: isSelected ? theme.colors.tint : 'transparent',
                          borderColor: isSelected ? theme.colors.tint : theme.colors.separator,
                        }
                      ]}
                      onPress={(e) => {
                        e.stopPropagation()
                        handleStepToggle(step.step_number)
                      }}
                      activeOpacity={0.7}
                    >
                      {isSelected && (
                        <MaterialIcons
                          name="check"
                          size={16}
                          color={theme.colors.background}
                        />
                      )}
                    </TouchableOpacity>

                    <View style={styles.stepNumber}>
                      <Text style={[
                        styles.stepNumberText,
                        { color: isCurrentlyPlaying ? theme.colors.background : theme.colors.text }
                      ]}>
                        {step.step_number}
                      </Text>
                    </View>

                    <View style={styles.stepContent}>
                      <Text style={[
                        styles.stepDescription,
                        { color: isCurrentlyPlaying ? theme.colors.background : theme.colors.text }
                      ]}>
                        {step.step_name && step.step_name !== 'Error in analysis' 
                          ? step.step_name 
                          : `Step ${step.step_number}`}
                      </Text>
                      <Text style={[
                        styles.stepTime,
                        { color: isCurrentlyPlaying ? theme.colors.background : theme.colors.textDim }
                      ]}>
                        {formatTime(startTime)} - {formatTime(endTime)}
                      </Text>
                    </View>

                    <MaterialIcons
                      name="play-circle-outline"
                      size={24}
                      color={isCurrentlyPlaying ? theme.colors.background : theme.colors.tint}
                    />
                  </TouchableOpacity>
                </View>
              )
            })}
          </ScrollView>

                  {/* Footer */}
                  <View style={[styles.footer, { borderTopColor: theme.colors.separator }]}>
                    <Text style={[styles.footerText, { color: theme.colors.textDim }]}>
                      {selectedSteps.length > 0 
                        ? `${selectedSteps.length} step${selectedSteps.length > 1 ? 's' : ''} selected • Tap step to play`
                        : 'Select consecutive steps or tap any step to play'}
                    </Text>
                  </View>
                </View>
              </Pressable>
            </Animated.View>
          </PanGestureHandler>
        </Animated.View>
      </TouchableWithoutFeedback>
    </Modal>
  )
}

const styles = StyleSheet.create({
  container: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 0,
    maxHeight: SCREEN_HEIGHT * 0.8,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 0,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  stepsList: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  stepItemContainer: {
    marginBottom: 12,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  stepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  stepNumberText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  stepContent: {
    flex: 1,
  },
  stepDescription: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  stepTime: {
    fontSize: 12,
  },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 0,
    alignItems: 'center',
    marginBottom:10,
  },
  footerText: {
    fontSize: 14,
    textAlign: 'center',
  },
})
