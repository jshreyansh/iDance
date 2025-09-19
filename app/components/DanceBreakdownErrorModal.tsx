import React from 'react'
import { View, Modal, TouchableOpacity, StyleSheet } from 'react-native'
import { Text } from './Text'
import { Button } from './Button'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'

interface DanceBreakdownErrorModalProps {
  visible: boolean
  onClose: () => void
  onTryUpload?: () => void
  errorMessage?: string
}

export const DanceBreakdownErrorModal: React.FC<DanceBreakdownErrorModalProps> = ({
  visible,
  onClose,
  onTryUpload,
  errorMessage = "We couldn't analyze this video"
}) => {
  const { theme } = useAppTheme()

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      statusBarTranslucent={true}
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, { backgroundColor: 'rgba(0,0,0,0.7)' }]}>
        <View style={[styles.modalContainer, { 
          backgroundColor: theme.colors.background,
          borderColor: theme.colors.border,
          shadowColor: theme.colors.palette.neutral900,
        }]}>
          {/* Close Button */}
          <TouchableOpacity 
            style={styles.closeButton}
            onPress={onClose}
          >
            <MaterialIcons name="close" size={24} color={theme.colors.textDim} />
          </TouchableOpacity>

          {/* Error Icon */}
          <View style={[styles.iconContainer, { backgroundColor: `${theme.colors.palette.angry500}15` }]}>
            <MaterialIcons name="error-outline" size={48} color={theme.colors.palette.angry500} />
          </View>

          {/* Title */}
          <Text 
            size="xl" 
            weight="bold" 
            style={[styles.title, { color: theme.colors.text }]}
          >
            Oops! Something went wrong
          </Text>

          {/* Error Message */}
          <Text 
            size="sm" 
            style={[styles.errorMessage, { color: theme.colors.textDim }]}
          >
            {errorMessage}
          </Text>

          {/* No Stress Message */}
          <View style={[styles.noStressContainer, { backgroundColor: `${theme.colors.tint}08` }]}>
            <Text 
              size="lg" 
              style={[styles.noStressEmoji]}
            >
              😌
            </Text>
            <Text 
              size="md" 
              weight="bold" 
              style={[styles.noStressTitle, { color: theme.colors.tint }]}
            >
              No Stress!
            </Text>
            <Text 
              size="sm" 
              style={[styles.noStressText, { color: theme.colors.text }]}
            >
              You can download the video and upload it to get the breakdown and assistance
            </Text>
          </View>

          {/* Action Buttons */}
          <View style={styles.buttonsContainer}>
            {onTryUpload && (
              <Button
                text="Try Upload Instead"
                preset="filled"
                onPress={() => {
                  onClose()
                  onTryUpload()
                }}
                style={[styles.primaryButton, { backgroundColor: theme.colors.tint }]}
                textStyle={{ color: theme.colors.palette.neutral100, fontWeight: 'bold' }}
              />
            )}
            
            <Button
              text="Got It"
              preset="default"
              onPress={onClose}
              style={[styles.secondaryButton, { 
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
            💡 Tip: Downloaded videos usually work better for analysis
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
    maxWidth: '95%',
    minWidth: 300,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.3,
    shadowRadius: 24,
    elevation: 16,
    position: 'relative',
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    padding: 8,
    zIndex: 10,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 28,
  },
  errorMessage: {
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
    paddingHorizontal: 8,
  },
  noStressContainer: {
    width: '100%',
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 24,
  },
  noStressEmoji: {
    fontSize: 32,
    marginBottom: 8,
  },
  noStressTitle: {
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 24,
  },
  noStressText: {
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 8,
  },
  buttonsContainer: {
    width: '100%',
    gap: 12,
    marginBottom: 16,
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: 12,
  },
  secondaryButton: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
  },
  helpText: {
    textAlign: 'center',
    fontStyle: 'italic',
    paddingHorizontal: 12,
  },
})
