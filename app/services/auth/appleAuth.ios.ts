/**
 * Apple Sign-In authentication service
 * Handles Apple ID token generation and backend authentication
 */

import { Alert, Platform } from 'react-native'
import Config from '@/config'
import { appleLogin } from '@/infra/api/endpoints/auth.api'
import { getAppleAuthConfig, validateAppleAuthConfig } from '@/config/appleAuth.config'
import { logAppleAuthDebugInfo, logAppleSignInTestResults } from '@/utils/appleAuthDebugger'

// Import Apple Auth directly since this is iOS-only
import appleAuth from '@invertase/react-native-apple-authentication'

export interface AppleAuthResult {
  identityToken: string | null
  authorizationCode: string | null
  user: {
    name: {
      firstName: string | null
      lastName: string | null
    } | null
  } | null
  nonce: string | null
}

export interface AppleAuthResponse {
  access_token: string
  refresh_token: string
  user: {
    id: string
    email: string
    name: string
    avatar?: string
  }
}

/**
 * Check if Apple Sign-In is available on this device
 */
export const isAppleSignInAvailable = (): boolean => {
  // Apple Sign-In is always available on iOS devices
  return true
}

/**
 * Perform Apple Sign-In authentication
 */
export const performAppleSignIn = async (): Promise<AppleAuthResult | null> => {
  try {
    // Validate configuration first
    const config = getAppleAuthConfig()
    if (!validateAppleAuthConfig(config)) {
      console.error('🍎 Apple Sign-In configuration is invalid')
      Alert.alert(
        'Configuration Error',
        'Apple Sign-In is not properly configured. Please contact support.'
      )
      return null
    }

    // Apple Sign-In is always available on iOS devices
    if (!appleAuth) {
      Alert.alert(
        'Apple Sign-In Unavailable',
        'Apple Sign-In library is not available.'
      )
      return null
    }

    // Check if Apple Auth library is properly loaded
    if (!appleAuth.isSupported) {
      console.log('🍎 Apple Auth library not supported on this device')
      Alert.alert(
        'Apple Sign-In Not Supported',
        'Apple Sign-In is not supported on this device.'
      )
      return null
    }

    console.log('🍎 Apple Auth library is supported, proceeding with request')
    console.log('🍎 Current environment:', __DEV__ ? 'Development' : 'Production')
    console.log('🍎 API URL:', Config.API_URL)
    
    // Additional debugging for TestFlight issues
    console.log('🍎 Apple Auth library details:', {
      isSupported: appleAuth.isSupported,
      hasPerformRequest: typeof appleAuth.performRequest === 'function',
      hasOperation: !!appleAuth.Operation,
      hasScope: !!appleAuth.Scope,
    })

    console.log('🍎 Starting Apple Sign-In...')

    // Perform the authentication request with proper configuration
    // Use a more secure nonce generation for production builds
    const nonce = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
    
    const appleAuthRequestResponse = await appleAuth.performRequest({
      requestedOperation: appleAuth.Operation.LOGIN,
      requestedScopes: [appleAuth.Scope.EMAIL, appleAuth.Scope.FULL_NAME],
      // Add a nonce for security - critical for production builds
      nonce: nonce,
    })

    console.log('🍎 Apple Sign-In response:', {
      identityToken: appleAuthRequestResponse.identityToken ? 'Present' : 'Missing',
      authorizationCode: appleAuthRequestResponse.authorizationCode ? 'Present' : 'Missing',
      user: appleAuthRequestResponse.user ? 'Present' : 'Missing',
      nonce: appleAuthRequestResponse.nonce ? 'Present' : 'Missing',
    })

    const result: AppleAuthResult = {
      identityToken: appleAuthRequestResponse.identityToken || null,
      authorizationCode: appleAuthRequestResponse.authorizationCode || null,
      user: (appleAuthRequestResponse as any).user ? {
        name: (appleAuthRequestResponse as any).user.fullName ? {
          firstName: (appleAuthRequestResponse as any).user.fullName.givenName || null,
          lastName: (appleAuthRequestResponse as any).user.fullName.familyName || null,
        } : null
      } : null,
      nonce: appleAuthRequestResponse.nonce || null,
    }

    if (!result.identityToken) {
      throw new Error('No identity token received from Apple')
    }

    return result
  } catch (error: any) {
    console.error('🍎 Apple Sign-In error:', error)

    // Handle specific Apple Sign-In error codes
    if (error.code === 1000 || error.code === '1000') {
      // User canceled the sign-in flow (ASAuthorizationErrorCanceled)
      console.log('🍎 User canceled Apple Sign-In')
      return null
    }

    if (error.code === 1001 || error.code === '1001') {
      // Invalid response (ASAuthorizationErrorFailed)
      Alert.alert(
        'Sign-In Error',
        'Invalid response from Apple. Please try again.'
      )
      return null
    }

    if (error.code === 1002 || error.code === '1002') {
      // Unknown error (ASAuthorizationErrorUnknown)
      Alert.alert(
        'Sign-In Error',
        'An unknown error occurred. Please try again.'
      )
      return null
    }

    if (error.code === 1003 || error.code === '1003') {
      // Invalid response (ASAuthorizationErrorInvalidResponse)
      Alert.alert(
        'Sign-In Error',
        'Invalid response from Apple. Please try again.'
      )
      return null
    }

    if (error.code === 1004 || error.code === '1004') {
      // Not handled (ASAuthorizationErrorNotHandled)
      Alert.alert(
        'Sign-In Error',
        'Apple Sign-In request was not handled. Please try again.'
      )
      return null
    }

    if (error.code === 1005 || error.code === '1005') {
      // Invalid credentials (ASAuthorizationErrorInvalidCredentials)
      Alert.alert(
        'Sign-In Error',
        'Invalid Apple ID credentials. Please check your Apple ID settings.'
      )
      return null
    }

    if (error.code === 1006 || error.code === '1006') {
      // Not interactive (ASAuthorizationErrorNotInteractive)
      Alert.alert(
        'Sign-In Error',
        'Apple Sign-In is not available. Please try again.'
      )
      return null
    }

    Alert.alert(
      'Sign-In Error',
      error.message || 'Failed to sign in with Apple. Please try again.'
    )
    return null
  }
}

/**
 * Send Apple authentication data to backend
 */
export const authenticateWithBackend = async (
  appleResult: AppleAuthResult
): Promise<AppleAuthResponse | null> => {
  try {
    console.log('🍎 Sending Apple auth to backend...')
    console.log('🍎 Identity token length:', appleResult.identityToken?.length || 0)
    console.log('🍎 Nonce:', appleResult.nonce ? 'Present' : 'Missing')
    console.log('🍎 User data:', appleResult.user ? 'Present' : 'Missing')

    const data = await appleLogin({
      idToken: appleResult.identityToken!,
      nonce: appleResult.nonce || undefined,
      user: appleResult.user ? {
        name: appleResult.user.name ? {
          firstName: appleResult.user.name.firstName || undefined,
          lastName: appleResult.user.name.lastName || undefined,
        } : undefined
      } : undefined,
    })

    console.log('🍎 Backend authentication successful:', {
      userId: data.user.id,
      email: data.user.email,
      name: data.user.name,
    })

    return data
  } catch (error: any) {
    console.error('🍎 Backend authentication error:', error)
    console.error('🍎 Error details:', {
      message: error.message,
      status: error.response?.status,
      data: error.response?.data,
      url: error.config?.url,
    })
    
    // More specific error handling for TestFlight debugging
    if (error.response?.status === 401) {
      Alert.alert(
        'Authentication Error',
        'Invalid Apple ID token. This might be a configuration issue. Please contact support.'
      )
    } else if (error.response?.status >= 500) {
      Alert.alert(
        'Server Error',
        'Server is temporarily unavailable. Please try again later.'
      )
    } else {
      Alert.alert(
        'Authentication Error',
        error.response?.data?.message || error.message || 'Failed to authenticate with server. Please try again.'
      )
    }
    return null
  }
}

/**
 * Complete Apple Sign-In flow
 * Combines Apple authentication and backend verification
 */
export const completeAppleSignIn = async (): Promise<AppleAuthResponse | null> => {
  try {
    // Log debug information for troubleshooting
    logAppleAuthDebugInfo()
    await logAppleSignInTestResults()
    
    // Step 1: Get Apple authentication result
    const appleResult = await performAppleSignIn()
    if (!appleResult) {
      return null
    }

    // Step 2: Authenticate with backend
    const backendResult = await authenticateWithBackend(appleResult)
    return backendResult
  } catch (error: any) {
    console.error('🍎 Complete Apple Sign-In error:', error)
    console.error('🍎 Error stack:', error.stack)
    
    // Log debug info on error for better troubleshooting
    logAppleAuthDebugInfo()
    
    Alert.alert(
      'Sign-In Error',
      'An unexpected error occurred. Please try again.'
    )
    return null
  }
}

/**
 * Check if user is currently signed in with Apple
 */
export const getAppleCredentialState = async (userId: string): Promise<any> => {
  try {
    return await appleAuth.getCredentialStateForUser(userId)
  } catch (error) {
    console.error('🍎 Error checking Apple credential state:', error)
    return 'UNKNOWN'
  }
}

/**
 * Sign out from Apple (if needed)
 * Note: Apple doesn't provide a way to sign out programmatically
 * Users must sign out from Settings > Apple ID > Sign-In & Security
 */
export const signOutFromApple = (): void => {
  console.log('🍎 Apple Sign-In: To sign out, please go to Settings > Apple ID > Sign-In & Security')
  // Apple doesn't provide a programmatic sign-out method
  // The user needs to revoke access from their Apple ID settings
}
