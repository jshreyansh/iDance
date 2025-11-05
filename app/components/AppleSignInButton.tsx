/**
 * AppleSignInButton.tsx
 * Apple Sign-In button component with proper styling and theming
 * Note: Not rendered on web platform
 */

import React from 'react'
import { TouchableOpacity, View, Text, StyleSheet, Platform } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { useAppTheme } from '@/theme/context'
import { isAppleSignInAvailable } from '@/services/auth/appleAuth'
import { LoadingSpinner } from '@/components/LoadingSpinner'

export interface AppleSignInButtonProps {
  /**
   * Button text to display
   */
  text?: string
  
  /**
   * Loading state
   */
  loading?: boolean
  
  /**
   * Disabled state
   */
  disabled?: boolean
  
  /**
   * Button style variant
   */
  variant?: 'primary' | 'secondary'
  
  /**
   * Custom onPress handler
   */
  onPress: () => void
  
  /**
   * Custom styling
   */
  style?: any
  
  /**
   * Test ID for testing
   */
  testID?: string
}

export const AppleSignInButton: React.FC<AppleSignInButtonProps> = ({
  text = 'Continue with Apple',
  loading = false,
  disabled = false,
  variant = 'primary',
  onPress,
  style,
  testID,
}) => {
  const { theme } = useAppTheme()

  // Skip rendering on web platform
  if (Platform.OS === 'web') {
    return null
  }

  // Apple Sign-In is always available on iOS devices

  const isDisabled = disabled || loading

  const getButtonStyle = () => {
    const baseStyle = [
      styles.button,
      {
        backgroundColor: variant === 'primary' ? '#000000' : 'transparent',
        borderColor: '#000000',
        borderWidth: variant === 'secondary' ? 1 : 0,
      }
    ]

    if (isDisabled) {
      baseStyle.push({
        backgroundColor: variant === 'primary' ? '#666666' : 'transparent',
        borderColor: '#666666',
        borderWidth: variant === 'secondary' ? 1 : 0,
      })
      // Apply opacity separately
      return [...baseStyle, { opacity: 0.6 }]
    }

    return baseStyle
  }

  const getTextStyle = () => [
    styles.text,
    {
      color: variant === 'primary' ? '#FFFFFF' : '#000000',
    },
    isDisabled && { color: '#999999' }
  ]

  return (
    <TouchableOpacity
      testID={testID}
      style={[getButtonStyle(), style]}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.8}
    >
      <View style={styles.content}>
        {loading ? (
          <LoadingSpinner 
            size="small" 
            color={variant === 'primary' ? '#FFFFFF' : '#000000'}
            showRing={false}
            style={styles.icon}
          />
        ) : (
          <MaterialIcons 
            name="apple" 
            size={20} 
            color={variant === 'primary' ? '#FFFFFF' : '#000000'} 
            style={styles.icon}
          />
        )}
        
        <Text style={getTextStyle()}>
          {text}
        </Text>
      </View>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  button: {
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    marginRight: 12,
  },
  text: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'System',
  },
})
