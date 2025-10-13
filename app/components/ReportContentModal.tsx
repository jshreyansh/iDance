import React, { useState } from 'react'
import { View, Modal, TouchableOpacity, StyleSheet, ScrollView, Alert } from 'react-native'
import { Text } from './Text'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'

interface ReportContentModalProps {
  visible: boolean
  onClose: () => void
  contentType: 'post' | 'user'
  contentId: string
  contentOwner?: string
}

const REPORT_REASONS = [
  { id: 'spam', label: 'Spam or misleading', icon: 'report' },
  { id: 'inappropriate', label: 'Inappropriate content', icon: 'block' },
  { id: 'harassment', label: 'Harassment or bullying', icon: 'person-off' },
  { id: 'violence', label: 'Violence or dangerous organizations', icon: 'dangerous' },
  { id: 'hate', label: 'Hate speech or symbols', icon: 'report-problem' },
  { id: 'copyright', label: 'Intellectual property violation', icon: 'copyright' },
  { id: 'other', label: 'Something else', icon: 'more-horiz' },
]

export const ReportContentModal: React.FC<ReportContentModalProps> = ({
  visible,
  onClose,
  contentType,
  contentId,
  contentOwner,
}) => {
  const { theme } = useAppTheme()
  const [selectedReason, setSelectedReason] = useState<string | null>(null)

  const handleSubmit = () => {
    if (!selectedReason) {
      Alert.alert('Please select a reason', 'Choose why you\'re reporting this content')
      return
    }

    // Fake success - in production, this would call a backend API
    console.log('Report submitted:', {
      contentType,
      contentId,
      reason: selectedReason,
      timestamp: new Date().toISOString(),
    })

    // Show success message
    Alert.alert(
      'Report Submitted',
      'Your request is under review and will be answered within 24 hours. Thank you for helping keep our community safe.',
      [
        {
          text: 'OK',
          onPress: () => {
            setSelectedReason(null)
            onClose()
          },
        },
      ]
    )
  }

  const handleClose = () => {
    setSelectedReason(null)
    onClose()
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <View style={[styles.overlay, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
        <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: theme.colors.separator }]}>
            <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
              Report {contentType === 'post' ? 'Post' : 'User'}
            </Text>
            <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
              <MaterialIcons name="close" size={24} color={theme.colors.text} />
            </TouchableOpacity>
          </View>

          {/* Content owner info */}
          {contentOwner && (
            <View style={styles.infoSection}>
              <Text style={[styles.infoText, { color: theme.colors.textDim }]}>
                Reporting content from: {contentOwner}
              </Text>
            </View>
          )}

          {/* Reasons list */}
          <ScrollView style={styles.reasonsList} showsVerticalScrollIndicator={false}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Why are you reporting this?
            </Text>
            
            {REPORT_REASONS.map((reason) => (
              <TouchableOpacity
                key={reason.id}
                style={[
                  styles.reasonItem,
                  {
                    backgroundColor:
                      selectedReason === reason.id
                        ? theme.colors.palette.neutral200
                        : 'transparent',
                    borderColor: theme.colors.separator,
                  },
                ]}
                onPress={() => setSelectedReason(reason.id)}
              >
                <MaterialIcons
                  name={reason.icon as any}
                  size={24}
                  color={
                    selectedReason === reason.id ? theme.colors.tint : theme.colors.textDim
                  }
                />
                <Text
                  style={[
                    styles.reasonText,
                    {
                      color:
                        selectedReason === reason.id ? theme.colors.text : theme.colors.textDim,
                    },
                  ]}
                >
                  {reason.label}
                </Text>
                {selectedReason === reason.id && (
                  <MaterialIcons name="check-circle" size={24} color={theme.colors.tint} />
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Actions */}
          <View style={[styles.actions, { borderTopColor: theme.colors.separator }]}>
            <TouchableOpacity
              style={[styles.cancelButton, { borderColor: theme.colors.separator }]}
              onPress={handleClose}
            >
              <Text style={[styles.cancelText, { color: theme.colors.text }]}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.submitButton,
                {
                  backgroundColor: selectedReason ? theme.colors.error : theme.colors.palette.neutral300,
                },
              ]}
              onPress={handleSubmit}
              disabled={!selectedReason}
            >
              <Text
                style={[
                  styles.submitText,
                  { color: selectedReason ? '#fff' : theme.colors.textDim },
                ]}
              >
                Submit Report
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
    justifyContent: 'flex-end',
  },
  container: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  closeButton: {
    padding: 4,
  },
  infoSection: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  infoText: {
    fontSize: 14,
  },
  reasonsList: {
    paddingHorizontal: 20,
    paddingTop: 16,
    maxHeight: 400,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 16,
  },
  reasonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
  },
  reasonText: {
    flex: 1,
    fontSize: 16,
    marginLeft: 12,
  },
  actions: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '600',
  },
  submitButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  submitText: {
    fontSize: 16,
    fontWeight: '600',
  },
})

