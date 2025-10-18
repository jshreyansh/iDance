import React from 'react'
import { View, ViewStyle } from 'react-native'
import { Modal } from 'react-native'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { useAppTheme } from '@/theme/context'
import { useNavigation, CommonActions } from '@react-navigation/native'
import { useAuth } from '@/context/AuthContext'

interface GuestSignupModalProps {
  visible: boolean
  onClose: () => void
  title?: string
  message?: string
}

export const GuestSignupModal: React.FC<GuestSignupModalProps> = ({
  visible,
  onClose,
  title = "Sign Up to Access",
  message = "Create an account to access this feature and unlock the full dance experience!"
}) => {
  const { theme } = useAppTheme()
  const navigation = useNavigation()
  const { setAuthToken } = useAuth()

  const handleSignUp = () => {
    onClose()
    // Clear guest token to switch to unauthenticated flow
    setAuthToken(undefined)
    // Navigate to SignUp screen after clearing token
    setTimeout(() => {
      navigation.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{ name: 'SignUp' as never }],
        })
      )
    }, 100)
  }

  const handleSignIn = () => {
    onClose()
    // Clear guest token to switch to unauthenticated flow
    setAuthToken(undefined)
    // Navigate to Login screen after clearing token
    setTimeout(() => {
      navigation.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{ name: 'Login' as never }],
        })
      )
    }, 100)
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={$overlay}>
        <View style={[$modal, { backgroundColor: theme.colors.background }]}>
          <Text 
            text={title}
            style={[$title, { color: theme.colors.text }]}
            weight="bold"
          />
          
          <Text 
            text={message}
            style={[$message, { color: theme.colors.textDim }]}
          />
          
          <View style={$buttonContainer}>
            <Button
              text="Sign Up"
              preset="filled"
              onPress={handleSignUp}
              style={[$button, { backgroundColor: theme.colors.tint }]}
              textStyle={{ color: theme.colors.background }}
            />
            
            <Button
              text="Sign In"
              preset="default"
              onPress={handleSignIn}
              style={[$button, { borderColor: theme.colors.border }]}
              textStyle={{ color: theme.colors.text }}
            />
            
            <Button
              text="Cancel"
              preset="default"
              onPress={onClose}
              style={[$button, { backgroundColor: 'transparent' }]}
              textStyle={{ color: theme.colors.textDim }}
            />
          </View>
        </View>
      </View>
    </Modal>
  )
}

const $overlay: ViewStyle = {
  flex: 1,
  backgroundColor: 'rgba(0, 0, 0, 0.5)',
  justifyContent: 'center',
  alignItems: 'center',
  padding: 20,
}

const $modal: ViewStyle = {
  borderRadius: 16,
  padding: 24,
  width: '100%',
  maxWidth: 400,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.25,
  shadowRadius: 8,
  elevation: 8,
}

const $title: ViewStyle = {
  fontSize: 20,
  textAlign: 'center',
  marginBottom: 12,
}

const $message: ViewStyle = {
  fontSize: 16,
  textAlign: 'center',
  marginBottom: 24,
  lineHeight: 22,
}

const $buttonContainer: ViewStyle = {
  gap: 12,
}

const $button: ViewStyle = {
  paddingVertical: 12,
  borderRadius: 8,
}
