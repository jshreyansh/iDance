import React from 'react'
import { Modal, View, TouchableOpacity, ScrollView, StyleSheet } from 'react-native'
import { Text } from './Text'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'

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
}

export const StepsListModal: React.FC<StepsListModalProps> = ({
  visible,
  onClose,
  steps,
  onSelectStep,
  currentStepIndex,
}) => {
  const { theme } = useAppTheme()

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

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.container, { backgroundColor: theme.colors.background, borderTopColor: theme.colors.separator }]}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: theme.colors.separator }]}>
            <Text style={[styles.title, { color: theme.colors.text }]}>
              Dance Steps ({steps?.length || 0})
            </Text>
            <TouchableOpacity onPress={onClose}>
              <MaterialIcons name="close" size={24} color={theme.colors.text} />
            </TouchableOpacity>
          </View>

          {/* Steps List */}
          <ScrollView style={styles.stepsList} showsVerticalScrollIndicator={false}>
            {steps?.map((step, index) => {
              const startTime = step.start_time ?? parseTimestamp(step.start_timestamp)
              const endTime = step.end_time ?? parseTimestamp(step.end_timestamp)
              
              return (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.stepItem,
                    {
                      backgroundColor: currentStepIndex === index ? theme.colors.tint : 'transparent',
                      borderColor: theme.colors.separator,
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
                    onClose()
                  }}
                  activeOpacity={0.7}
                >
                  <View style={styles.stepNumber}>
                    <Text style={[
                      styles.stepNumberText,
                      { color: currentStepIndex === index ? theme.colors.background : theme.colors.tint }
                    ]}>
                      {step.step_number}
                    </Text>
                  </View>

                  <View style={styles.stepContent}>
                    <Text style={[
                      styles.stepDescription,
                      { color: currentStepIndex === index ? theme.colors.background : theme.colors.text }
                    ]}>
                      {step.step_name}
                    </Text>
                    <Text style={[
                      styles.stepTime,
                      { color: currentStepIndex === index ? theme.colors.background : theme.colors.textDim }
                    ]}>
                      {formatTime(startTime)} - {formatTime(endTime)}
                    </Text>
                  </View>

                  <MaterialIcons
                    name="play-circle-outline"
                    size={24}
                    color={currentStepIndex === index ? theme.colors.background : theme.colors.tint}
                  />
                </TouchableOpacity>
              )
            })}
          </ScrollView>

          {/* Footer */}
          <View style={[styles.footer, { borderTopColor: theme.colors.separator }]}>
            <Text style={[styles.footerText, { color: theme.colors.textDim }]}>
              Tap any step to practice it
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  container: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  stepsList: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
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
    borderTopWidth: 1,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 14,
  },
})

