import React from 'react'
import { Modal, View, TouchableOpacity, StyleSheet, TouchableWithoutFeedback } from 'react-native'
import { Text } from './Text'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'

interface AddContentModalProps {
  visible: boolean
  onClose: () => void
  onVideoPress: () => void
  onLinkPress: () => void
  onAutoCutPress: () => void
  onRhythmSensePress?: () => void
  onAvatarDebugPress?: () => void
}

export const AddContentModal: React.FC<AddContentModalProps> = ({
  visible,
  onClose,
  onVideoPress,
  onLinkPress,
  onAutoCutPress,
  onRhythmSensePress,
  onAvatarDebugPress,
}) => {
  const { theme } = useAppTheme()

  const handleVideoPress = () => {
    onClose()
    setTimeout(onVideoPress, 50)
  }

  const handleLinkPress = () => {
    onClose()
    setTimeout(onLinkPress, 50)
  }

  const handleAutoCutPress = () => {
    onClose()
    setTimeout(onAutoCutPress, 50)
  }

  const handleRhythmSensePress = () => {
    if (!onRhythmSensePress) return
    onClose()
    setTimeout(onRhythmSensePress, 50)
  }

  const handleAvatarDebugPress = () => {
    if (!onAvatarDebugPress) return
    onClose()
    setTimeout(onAvatarDebugPress, 50)
  }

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

              <Text style={[styles.title, { color: theme.colors.text }]}>To add</Text>

              <TouchableOpacity
                style={[styles.row, { borderColor: theme.colors.separator }]}
                onPress={handleVideoPress}
                activeOpacity={0.8}
              >
                <MaterialIcons name="videocam" size={24} color={theme.colors.tint} />
                <View style={styles.rowContent}>
                  <Text style={[styles.rowText, { color: theme.colors.text }]}>Video</Text>
                  <Text style={[styles.rowSubtext, { color: theme.colors.textDim }]}>Upload a video from your device</Text>
                </View>
                <MaterialIcons name="chevron-right" size={20} color={theme.colors.textDim} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.row, { borderColor: theme.colors.separator }]}
                onPress={handleLinkPress}
                activeOpacity={0.8}
              >
                <MaterialIcons name="link" size={24} color={theme.colors.tint} />
                <View style={styles.rowContent}>
                  <Text style={[styles.rowText, { color: theme.colors.text }]}>Link</Text>
                  <Text style={[styles.rowSubtext, { color: theme.colors.textDim }]}>Add Instagram or YouTube link</Text>
                </View>
                <MaterialIcons name="chevron-right" size={20} color={theme.colors.textDim} />
              </TouchableOpacity>

              {onRhythmSensePress && (
                <TouchableOpacity
                  style={[styles.row, { borderColor: theme.colors.separator }]}
                  onPress={handleRhythmSensePress}
                  activeOpacity={0.8}
                >
                  <MaterialIcons name="graphic-eq" size={24} color={theme.colors.tint} />
                  <View style={styles.rowContent}>
                    <Text style={[styles.rowText, { color: theme.colors.text }]}>Rhythm Sense</Text>
                    <Text style={[styles.rowSubtext, { color: theme.colors.textDim }]}>
                      Train your timing with the rhythm mini-game
                    </Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={20} color={theme.colors.textDim} />
                </TouchableOpacity>
              )}

              {onAvatarDebugPress && (
                <TouchableOpacity
                  style={[styles.row, { borderColor: theme.colors.separator }]}
                  onPress={handleAvatarDebugPress}
                  activeOpacity={0.8}
                >
                  <MaterialIcons name="accessibility-new" size={24} color="#63b3ed" />
                  <View style={styles.rowContent}>
                    <Text style={[styles.rowText, { color: theme.colors.text }]}>3D Avatar Lab</Text>
                    <Text style={[styles.rowSubtext, { color: theme.colors.textDim }]}>
                      Debug &amp; tune the avatar pose retargeting
                    </Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={20} color={theme.colors.textDim} />
                </TouchableOpacity>
              )}

              {/* <TouchableOpacity
                style={[styles.row, { borderColor: theme.colors.separator }]}
                onPress={handleAutoCutPress}
                activeOpacity={0.8}
              >
                <MaterialIcons name="auto-fix-high" size={24} color={theme.colors.tint} />
                <View style={styles.rowContent}>
                  <Text style={[styles.rowText, { color: theme.colors.text }]}>Beat Sync</Text>
                  <Text style={[styles.rowSubtext, { color: theme.colors.textDim }]}>Fix your dance clip in one click</Text>
                </View>
                <MaterialIcons name="chevron-right" size={20} color={theme.colors.textDim} />
              </TouchableOpacity> */}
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
    fontSize: 18,
    fontWeight: '600',
    paddingVertical: 20,
    textAlign: 'center'
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 20,
    borderBottomWidth: 1,
  },
  rowContent: {
    flex: 1,
    gap: 4,
  },
  rowText: {
    fontSize: 16,
    fontWeight: '600'
  },
  rowSubtext: {
    fontSize: 13,
    fontWeight: '400'
  },
})

