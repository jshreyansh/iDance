import React from 'react'
import { Modal, View, ViewStyle, TextStyle, TouchableOpacity } from 'react-native'
import { Text } from './Text'
import { Button } from './Button'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import type { ThemedStyle } from '@/theme/types'

interface AICoachInviteModalProps {
  visible: boolean
  onClose: () => void
  onRequestAccess: () => void
}

export const AICoachInviteModal: React.FC<AICoachInviteModalProps> = ({
  visible,
  onClose,
  onRequestAccess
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
          {/* Close Button */}
          <TouchableOpacity style={themed($closeButton)} onPress={onClose}>
            <MaterialIcons name="close" size={24} color={theme.colors.textDim} />
          </TouchableOpacity>

          {/* Header */}
          <View style={themed($modalHeader)}>
            <View style={themed($iconContainer)}>
              <MaterialIcons name="psychology" size={48} color={theme.colors.tint} />
            </View>
            <Text text="AI Coach" preset="heading" style={themed($modalTitle)} />
            <Text text="Invite Only Feature" preset="subheading" style={themed($modalSubtitle)} />
          </View>

          {/* Content */}
          <View style={themed($contentContainer)}>
            <Text 
              text="Transform your device into a personal movement coach with AI-powered form analysis and real-time feedback."
              style={themed($descriptionText)} 
            />
            
            {/* User Count Card */}
            <View style={themed($userCountCard)}>
              <View style={themed($userCountContent)}>
                <Text text="373" style={themed($userCountNumber)} />
                <Text text="users currently using AI Coach to fix their form" style={themed($userCountText)} />
              </View>
              <MaterialIcons name="trending-up" size={24} color={theme.colors.success} />
            </View>

            <Text 
              text="Join the exclusive beta and be among the first to experience the future of movement coaching."
              style={themed($betaText)} 
            />
          </View>

          {/* Actions */}
          <View style={themed($actionsContainer)}>
            <Button
              text="Request Early Access"
              style={themed($requestButton)}
              preset="reversed"
              onPress={onRequestAccess}
            />
            <TouchableOpacity style={themed($laterButton)} onPress={onClose}>
              <Text text="Maybe Later" style={themed($laterButtonText)} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  )
}

const $modalOverlay: ThemedStyle<ViewStyle> = ({ colors }) => ({
  flex: 1,
  backgroundColor: 'rgba(0, 0, 0, 0.6)',
  justifyContent: 'center',
  alignItems: 'center',
  paddingHorizontal: 20,
})

const $modalContent: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.background,
  borderRadius: 20,
  padding: spacing.xl,
  width: '100%',
  maxWidth: 400,
  shadowColor: colors.shadow,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.3,
  shadowRadius: 16,
  elevation: 12,
  position: 'relative',
})

const $closeButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  position: 'absolute',
  top: spacing.md,
  right: spacing.md,
  zIndex: 1,
  padding: spacing.xs,
})

const $modalHeader: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'center',
  marginBottom: spacing.xl,
  marginTop: spacing.sm,
})

const $iconContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.md,
  width: 80,
  height: 80,
  borderRadius: 40,
  backgroundColor: 'rgba(0, 122, 255, 0.1)',
  justifyContent: 'center',
  alignItems: 'center',
})

const $modalTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  textAlign: 'center',
  marginBottom: spacing.xs,
})

const $modalSubtitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.tint,
  textAlign: 'center',
  fontWeight: '600',
})

const $contentContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.xl,
  gap: spacing.lg,
})

const $descriptionText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.textDim,
  textAlign: 'center',
  lineHeight: 24,
  fontSize: 16,
})

const $userCountCard: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.palette.neutral100,
  borderRadius: 12,
  padding: spacing.lg,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  borderWidth: 1,
  borderColor: colors.border,
})

const $userCountContent: ThemedStyle<ViewStyle> = () => ({
  flex: 1,
})

const $userCountNumber: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  fontSize: 28,
  fontWeight: 'bold',
  marginBottom: spacing.xs,
})

const $userCountText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 14,
  lineHeight: 18,
})

const $betaText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  textAlign: 'center',
  lineHeight: 20,
  fontSize: 14,
  fontStyle: 'italic',
})

const $actionsContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  gap: spacing.md,
})

const $requestButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.xs,
})

const $laterButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingVertical: spacing.sm,
  alignItems: 'center',
})

const $laterButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 16,
  fontWeight: '500',
}) 