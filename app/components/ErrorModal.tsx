import React from 'react'
import { Modal, View, ViewStyle, TextStyle, TouchableOpacity } from 'react-native'
import { Text } from './Text'
import { Button } from './Button'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'

interface ErrorModalProps {
  visible: boolean
  title?: string
  message: string
  onClose: () => void
  onRetry?: () => void
}

export const ErrorModal: React.FC<ErrorModalProps> = ({
  visible,
  title = "Error",
  message,
  onClose,
  onRetry
}) => {
  const { themed, theme } = useAppTheme()

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={themed($modalOverlay)}>
        <View style={themed($modalContent)}>
          {/* Header */}
          <View style={themed($modalHeader)}>
            <View style={themed($iconContainer)}>
              <MaterialIcons name="error-outline" size={32} color={theme.colors.error} />
            </View>
            <Text text={title} preset="heading" style={themed($modalTitle)} />
          </View>

          {/* Message */}
          <View style={themed($messageContainer)}>
            <Text text={message} style={themed($messageText)} />
          </View>

          {/* Actions */}
          <View style={themed($actionsContainer)}>
            {onRetry && (
              <Button
                text="Try Again"
                style={themed($retryButton)}
                preset="default"
                onPress={onRetry}
              />
            )}
            <Button
              text="Close"
              style={themed($closeButton)}
              preset="reversed"
              onPress={onClose}
            />
          </View>
        </View>
      </View>
    </Modal>
  )
}

const $modalOverlay: ThemedStyle<ViewStyle> = ({ colors }) => ({
  flex: 1,
  backgroundColor: 'rgba(0, 0, 0, 0.5)',
  justifyContent: 'center',
  alignItems: 'center',
  paddingHorizontal: 20,
})

const $modalContent: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.background,
  borderRadius: 16,
  padding: spacing.xl,
  width: '100%',
  maxWidth: 400,
  shadowColor: colors.shadow,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 8,
  elevation: 8,
})

const $modalHeader: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'center',
  marginBottom: spacing.lg,
})

const $iconContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.sm,
})

const $modalTitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  textAlign: 'center',
})

const $messageContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.xl,
})

const $messageText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.textDim,
  textAlign: 'center',
  lineHeight: 22,
  fontSize: 16,
})

const $actionsContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  justifyContent: 'center',
  gap: spacing.md,
})

const $retryButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  flex: 1,
  backgroundColor: colors.palette.neutral200,
  borderWidth: 1,
  borderColor: colors.border,
  paddingVertical: spacing.md,
  borderRadius: 12,
})

const $closeButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  flex: 1,
  backgroundColor: colors.tint,
  paddingVertical: spacing.md,
  borderRadius: 12,
}) 