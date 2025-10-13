import React from 'react'
import { Modal, View, TouchableOpacity, StyleSheet } from 'react-native'
import { Text } from './Text'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'

interface ContentActionsModalProps {
  visible: boolean
  onClose: () => void
  onReport: () => void
  onBlock: () => void
}

export const ContentActionsModal: React.FC<ContentActionsModalProps> = ({ visible, onClose, onReport, onBlock }) => {
  const { theme } = useAppTheme()

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.container, { backgroundColor: theme.colors.background, borderTopColor: theme.colors.separator }]}> 
          <Text style={[styles.title, { color: theme.colors.text }]}>Choose an action</Text>

          <TouchableOpacity
            style={[styles.row, { borderColor: theme.colors.separator }]}
            onPress={() => { onClose(); setTimeout(onReport, 50) }}
            activeOpacity={0.8}
          >
            <MaterialIcons name="flag" size={22} color={theme.colors.text} />
            <Text style={[styles.rowText, { color: theme.colors.text }]}>Report this video</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.row, { borderColor: theme.colors.separator }]}
            onPress={() => { onClose(); setTimeout(onBlock, 50) }}
            activeOpacity={0.8}
          >
            <MaterialIcons name="block" size={22} color={theme.colors.error} />
            <Text style={[styles.rowText, { color: theme.colors.error }]}>Block this user</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.cancel} onPress={onClose}>
            <Text style={[styles.cancelText, { color: theme.colors.textDim }]}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)'
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center'
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  rowText: {
    fontSize: 16,
    fontWeight: '500'
  },
  cancel: {
    marginTop: 12,
    alignItems: 'center'
  },
  cancelText: {
    fontSize: 14
  }
})


