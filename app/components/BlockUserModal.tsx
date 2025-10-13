import React, { useState } from 'react'
import { Modal, View, TouchableOpacity, StyleSheet, Alert } from 'react-native'
import { Text } from './Text'
import { TextField } from './TextField'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'

interface BlockUserModalProps {
  visible: boolean
  onClose: () => void
  userName?: string
}

export const BlockUserModal: React.FC<BlockUserModalProps> = ({ visible, onClose, userName }) => {
  const { theme } = useAppTheme()
  const [reason, setReason] = useState('')

  const submit = () => {
    // Fake success
    console.log('Block user submitted', { userName, reason })
    Alert.alert(
      'Block Request Submitted', 
      `Your request is under review and will be answered within 24 hours.`, 
      [
        { 
          text: 'OK', 
          onPress: () => {
            setReason('')
            onClose()
          }
        }
      ]
    )
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.container, { backgroundColor: theme.colors.background, borderTopColor: theme.colors.separator }]}> 
          <View style={[styles.header, { borderBottomColor: theme.colors.separator }]}>
            <Text style={[styles.title, { color: theme.colors.text }]}>Block {userName || 'User'}</Text>
            <TouchableOpacity onPress={onClose}>
              <MaterialIcons name="close" size={24} color={theme.colors.text} />
            </TouchableOpacity>
          </View>

          <Text style={{ color: theme.colors.textDim, marginTop: 12, marginBottom: 8 }}>
            Why do you want to block this user? (optional)
          </Text>
          <TextField
            value={reason}
            onChangeText={setReason}
            placeholder="Add a note..."
            multiline
            style={{ minHeight: 84 }}
          />

          <TouchableOpacity 
            onPress={submit}
            style={[styles.submit, { backgroundColor: theme.colors.error }]}
            activeOpacity={0.8}
          >
            <Text style={styles.submitText}>Confirm Block</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            onPress={onClose}
            style={styles.cancel}
          >
            <Text style={{ color: theme.colors.textDim }}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  container: { padding: 20, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderTopWidth: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 12, borderBottomWidth: 1 },
  title: { fontSize: 18, fontWeight: '700' },
  submit: { marginTop: 16, paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
  submitText: { color: '#fff', fontWeight: '700' },
  cancel: { marginTop: 10, alignItems: 'center' }
})


