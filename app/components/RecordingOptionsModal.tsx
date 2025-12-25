import React, { useEffect, useRef } from 'react'
import { Modal, View, Text, TouchableOpacity, StyleSheet, Animated } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { BlurView } from 'expo-blur'
import { Platform } from 'react-native'
import type { Theme } from '@/theme/types'

interface RecordingOptionsModalProps {
  visible: boolean
  onClose: () => void
  onSelectJustRecord: () => void
  onSelectWithAIFeedback: () => void
  aiFeedbackLoading?: boolean
  theme: Theme
}

export const RecordingOptionsModal: React.FC<RecordingOptionsModalProps> = ({
  visible,
  onClose,
  onSelectJustRecord,
  onSelectWithAIFeedback,
  aiFeedbackLoading = false,
  theme,
}) => {
  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />
        <View style={styles.modalContainer}>
          {/* Blur Background */}
          {Platform.OS === 'ios' ? (
            <BlurView
              tint={theme.dark ? "dark" : "light"}
              intensity={theme.dark ? 60 : 60}
              style={StyleSheet.absoluteFill}
            />
          ) : (
            <View style={[StyleSheet.absoluteFill, {
              backgroundColor: theme.dark ? 'rgba(0,0,0,0.9)' : 'rgba(255,255,255,0.9)',
            }]} />
          )}

          <View style={styles.content}>
            {/* Title */}
            <Text style={[styles.title, { color: theme.colors.text }]}>
              Choose Recording Mode
            </Text>
            <Text style={[styles.subtitle, { color: theme.colors.textDim }]}>
              Select how you want to record your practice
            </Text>

            {/* Just Record Option */}
            <TouchableOpacity
              onPress={() => {
                onSelectJustRecord()
                onClose()
              }}
              activeOpacity={0.8}
              style={[styles.optionButton, {
                backgroundColor: theme.dark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
                borderColor: theme.colors.border,
              }]}
            >
              <View style={styles.optionIconContainer}>
                <MaterialIcons name="videocam" size={24} color={theme.colors.tint} />
              </View>
              <View style={styles.optionContent}>
                <Text style={[styles.optionTitle, { color: theme.colors.text }]}>
                  Just Record
                </Text>
                <Text style={[styles.optionDescription, { color: theme.colors.textDim }]}>
                  Record your practice without real-time feedback
                </Text>
              </View>
              <MaterialIcons name="chevron-right" size={24} color={theme.colors.textDim} />
            </TouchableOpacity>

            {/* Record with AI Feedback Option */}
            <TouchableOpacity
              onPress={() => {
                if (!aiFeedbackLoading) {
                  onSelectWithAIFeedback()
                  // Don't close immediately - let the loading state show
                }
              }}
              disabled={aiFeedbackLoading}
              activeOpacity={0.8}
              style={[
                styles.optionButton,
                {
                  backgroundColor: theme.dark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
                  borderColor: theme.colors.border,
                  opacity: aiFeedbackLoading ? 0.7 : 1,
                }
              ]}
            >
              <View style={styles.optionIconContainer}>
                {aiFeedbackLoading ? (
                  <MaterialIcons name="hourglass-empty" size={24} color={theme.colors.tint} />
                ) : (
                  <MaterialIcons name="auto-awesome" size={24} color={theme.colors.tint} />
                )}
              </View>
              <View style={styles.optionContent}>
                <Text style={[styles.optionTitle, { color: theme.colors.text }]}>
                  Record with AI Feedback
                </Text>
                <Text style={[styles.optionDescription, { color: theme.colors.textDim }]}>
                  {aiFeedbackLoading 
                    ? 'Preparing AI feedback...' 
                    : 'Get real-time visual feedback while recording'}
                </Text>
              </View>
              {aiFeedbackLoading ? (
                <View style={styles.loadingContainer}>
                  <LoadingSpinner color={theme.colors.tint} />
                </View>
              ) : (
                <MaterialIcons name="chevron-right" size={24} color={theme.colors.textDim} />
              )}
            </TouchableOpacity>

            {/* Cancel Button */}
            <TouchableOpacity
              onPress={onClose}
              activeOpacity={0.8}
              style={[styles.cancelButton, {
                backgroundColor: theme.dark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
                borderColor: theme.colors.border,
              }]}
            >
              <Text style={[styles.cancelText, { color: theme.colors.text }]}>
                Cancel
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContainer: {
    width: '90%',
    maxWidth: 400,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 12,
  },
  content: {
    padding: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  optionIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0,0,0,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  optionContent: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  optionDescription: {
    fontSize: 13,
  },
  loadingContainer: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingSpinner: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderTopColor: 'transparent',
  },
  cancelButton: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    marginTop: 8,
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '600',
  },
})

// Loading Spinner Component
const LoadingSpinner = ({ color }: { color: string }) => {
  const rotateAnim = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      })
    ).start()
  }, [rotateAnim])

  const rotation = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  })

  return (
    <Animated.View
      style={[
        styles.loadingSpinner,
        {
          borderColor: color,
          borderTopColor: 'transparent',
          transform: [{ rotate: rotation }],
        },
      ]}
    />
  )
}

