import React, { useState } from 'react'
import { View, Modal, TouchableOpacity, StyleSheet, TextInput } from 'react-native'
import { Text } from './Text'
import { Button } from './Button'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'

interface CustomLoopModalProps {
  visible: boolean
  onClose: () => void
  onSubmit: (startTime: number, endTime: number) => void
  videoDuration: number
  currentTime: number
}

export const CustomLoopModal: React.FC<CustomLoopModalProps> = ({
  visible,
  onClose,
  onSubmit,
  videoDuration,
  currentTime
}) => {
  const { theme } = useAppTheme()
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')

  // Format seconds to MM:SS.mmm (with decimal precision)
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const wholeSecs = Math.floor(seconds % 60)
    const milliseconds = Math.floor((seconds % 1) * 1000)
    
    // For times less than 1 minute, show seconds with milliseconds
    if (mins === 0) {
      return `${wholeSecs}.${milliseconds.toString().padStart(3, '0')}`
    }
    
    // For longer times, show MM:SS.mmm format
    return `${mins.toString().padStart(2, '0')}:${wholeSecs.toString().padStart(2, '0')}.${milliseconds.toString().padStart(3, '0')}`
  }

  // Parse MM:SS.mmm or SS.mmm to seconds with decimal precision
  const parseTime = (timeString: string): number => {
    if (!timeString.trim()) return 0
    
    // Handle format like "00:04.556" or "4.556"
    if (timeString.includes(':')) {
      const [minutes, secondsPart] = timeString.split(':')
      return parseFloat(minutes) * 60 + parseFloat(secondsPart)
    }
    
    // Handle direct seconds input like "4.556"
    return parseFloat(timeString)
  }

  // Auto-format input as user types
  const handleTimeInputChange = (text: string, isStartTime: boolean) => {
    // Remove any non-numeric characters except : and .
    let cleaned = text.replace(/[^\d:.]/g, '')
    
    // Auto-add colon after 2 digits if no colon exists
    if (cleaned.length === 2 && !cleaned.includes(':')) {
      cleaned = cleaned + ':'
    }
    
    // Limit format to MM:SS.mmm
    const parts = cleaned.split(':')
    if (parts.length > 2) {
      cleaned = parts[0] + ':' + parts[1]
    }
    
    // Limit minutes to 2 digits
    if (parts[0] && parts[0].length > 2) {
      cleaned = parts[0].slice(0, 2) + (parts[1] ? ':' + parts[1] : '')
    }
    
    // Limit seconds part to SS.mmm format
    if (parts[1]) {
      const secondsPart = parts[1]
      const dotParts = secondsPart.split('.')
      if (dotParts[0] && dotParts[0].length > 2) {
        dotParts[0] = dotParts[0].slice(0, 2)
      }
      if (dotParts[1] && dotParts[1].length > 3) {
        dotParts[1] = dotParts[1].slice(0, 3)
      }
      cleaned = parts[0] + ':' + dotParts.join('.')
    }
    
    if (isStartTime) {
      setStartTime(cleaned)
    } else {
      setEndTime(cleaned)
    }
  }

  const handleSubmit = () => {
    const start = parseTime(startTime)
    const end = parseTime(endTime)
    
    if (start >= end) {
      alert('End time must be greater than start time')
      return
    }
    
    if (end > videoDuration) {
      alert(`End time cannot exceed video duration (${formatTime(videoDuration)})`)
      return
    }

    onSubmit(start, end)
    setStartTime('')
    setEndTime('')
  }

  const handleUseCurrentTime = () => {
    setStartTime(formatTime(currentTime))
  }

  const handleUseEndTime = () => {
    setEndTime(formatTime(currentTime))
  }

  const handleClose = () => {
    setStartTime('')
    setEndTime('')
    onClose()
  }

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View style={[styles.overlay, { backgroundColor: 'rgba(0,0,0,0.7)' }]}>
        <View style={[styles.modalContainer, { 
          backgroundColor: theme.colors.background,
          borderColor: theme.colors.border,
          shadowColor: theme.colors.palette.neutral900,
        }]}>
          {/* Header */}
          <View style={styles.header}>
            <Text 
              size="xl" 
              weight="bold" 
              style={[styles.title, { color: theme.colors.text }]}
            >
              Custom Loop
            </Text>
            <TouchableOpacity 
              style={styles.closeButton}
              onPress={handleClose}
            >
              <MaterialIcons name="close" size={24} color={theme.colors.textDim} />
            </TouchableOpacity>
          </View>

          {/* Description */}
          <Text 
            size="sm" 
            style={[styles.description, { color: theme.colors.textDim }]}
          >
            Set custom start and end times to loop a specific section
          </Text>

          {/* Video Info */}
          <View style={[styles.videoInfo, { backgroundColor: `${theme.colors.tint}08` }]}>
            <View style={styles.infoRow}>
              <Text size="xs" style={{ color: theme.colors.textDim }}>Video Duration:</Text>
              <Text size="sm" weight="bold" style={{ color: theme.colors.text }}>
                {formatTime(videoDuration)}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text size="xs" style={{ color: theme.colors.textDim }}>Current Time:</Text>
              <Text size="sm" weight="bold" style={{ color: theme.colors.tint }}>
                {formatTime(currentTime)}
              </Text>
            </View>
          </View>

          {/* Time Inputs */}
          <View style={styles.inputsContainer}>
            {/* Start Time */}
            <View style={styles.inputGroup}>
              <Text size="sm" weight="medium" style={{ color: theme.colors.text, marginBottom: 8 }}>
                Start Time (MM:SS.mmm)
              </Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.timeInput, { 
                    backgroundColor: theme.colors.palette.neutral100,
                    borderColor: theme.colors.border,
                    color: theme.colors.text
                  }]}
                  value={startTime}
                  onChangeText={(text) => handleTimeInputChange(text, true)}
                  placeholder="00:00.000"
                  placeholderTextColor={theme.colors.textDim}
                  keyboardType="numeric"
                />
                <TouchableOpacity 
                  style={[styles.useCurrentButton, { borderColor: theme.colors.tint }]}
                  onPress={handleUseCurrentTime}
                >
                  <Text size="xs" style={{ color: theme.colors.tint }}>Use Current</Text>
                </TouchableOpacity>
              </View>
              {startTime && (
                <Text size="xs" style={[styles.previewText, { color: theme.colors.textDim }]}>
                  Preview: {parseTime(startTime).toFixed(3)}s
                </Text>
              )}
            </View>

            {/* End Time */}
            <View style={styles.inputGroup}>
              <Text size="sm" weight="medium" style={{ color: theme.colors.text, marginBottom: 8 }}>
                End Time (MM:SS.mmm)
              </Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.timeInput, { 
                    backgroundColor: theme.colors.palette.neutral100,
                    borderColor: theme.colors.border,
                    color: theme.colors.text
                  }]}
                  value={endTime}
                  onChangeText={(text) => handleTimeInputChange(text, false)}
                  placeholder="00:00.000"
                  placeholderTextColor={theme.colors.textDim}
                  keyboardType="numeric"
                />
                <TouchableOpacity 
                  style={[styles.useCurrentButton, { borderColor: theme.colors.tint }]}
                  onPress={handleUseEndTime}
                >
                  <Text size="xs" style={{ color: theme.colors.tint }}>Use Current</Text>
                </TouchableOpacity>
              </View>
              {endTime && (
                <Text size="xs" style={[styles.previewText, { color: theme.colors.textDim }]}>
                  Preview: {parseTime(endTime).toFixed(3)}s
                </Text>
              )}
            </View>
          </View>

          {/* Loop Duration Preview */}
          {startTime && endTime && (
            <View style={[styles.durationPreview, { 
              backgroundColor: `${theme.colors.tint}08`,
              borderColor: `${theme.colors.tint}20`
            }]}>
              <Text size="sm" weight="medium" style={{ color: theme.colors.tint }}>
                Loop Duration: {(parseTime(endTime) - parseTime(startTime)).toFixed(3)}s
              </Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.buttonsContainer}>
            <Button
              text="Start Custom Loop"
              preset="filled"
              onPress={handleSubmit}
              disabled={!startTime || !endTime}
              style={[styles.submitButton, { 
                backgroundColor: (!startTime || !endTime) ? theme.colors.palette.neutral300 : theme.colors.tint,
                opacity: (!startTime || !endTime) ? 0.6 : 1
              }]}
              textStyle={{ 
                color: (!startTime || !endTime) ? theme.colors.textDim : theme.colors.palette.neutral100,
                fontWeight: 'bold'
              }}
            />
            
            <Button
              text="Cancel"
              preset="default"
              onPress={handleClose}
              style={[styles.cancelButton, { 
                borderColor: theme.colors.border,
                backgroundColor: 'transparent'
              }]}
              textStyle={{ color: theme.colors.textDim }}
            />
          </View>

          {/* Help Text */}
          <Text 
            size="xs" 
            style={[styles.helpText, { color: theme.colors.textDim }]}
          >
            💡 Format: MM:SS.mmm (e.g., 01:30.500 for 1 minute 30.5 seconds) or SS.mmm (e.g., 4.750)
          </Text>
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
    paddingHorizontal: 20,
  },
  modalContainer: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    maxWidth: 400,
    minWidth: 320,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.3,
    shadowRadius: 24,
    elevation: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 16,
  },
  title: {
    flex: 1,
    textAlign: 'center',
    lineHeight: 28,
  },
  closeButton: {
    padding: 4,
  },
  description: {
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
    paddingHorizontal: 8,
  },
  videoInfo: {
    width: '100%',
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  inputsContainer: {
    width: '100%',
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 20,
  },
  previewText: {
    marginTop: 6,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  timeInput: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
  },
  useCurrentButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
  },
  buttonsContainer: {
    width: '100%',
    gap: 12,
    marginBottom: 16,
  },
  submitButton: {
    minHeight: 48,
    borderRadius: 12,
  },
  cancelButton: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
  },
  durationPreview: {
    width: '100%',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    marginBottom: 20,
  },
  helpText: {
    textAlign: 'center',
    fontStyle: 'italic',
    paddingHorizontal: 12,
  },
})
