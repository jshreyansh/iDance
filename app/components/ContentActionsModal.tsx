import React from 'react'
import { Modal, View, TouchableOpacity, StyleSheet, TouchableWithoutFeedback } from 'react-native'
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
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View style={[styles.container, { backgroundColor: theme.colors.background, borderTopColor: theme.colors.separator }]}> 
              {/* Floating Close Button */}
              <TouchableOpacity
                style={styles.closeButton}
                onPress={onClose}
                activeOpacity={0.8}
              >
                <MaterialIcons name="close" size={20} color="white" />
              </TouchableOpacity>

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

              
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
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
    paddingBottom: 58,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 0,
    position: 'relative',
  },
  closeButton: {
    position: 'absolute',
    top: -52,
    alignSelf: 'center',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    paddingVertical: 16,
    textAlign: 'center'
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 16,
    borderBottomWidth: 0,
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


