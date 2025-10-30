/**
 * Apple Sign-In authentication service
 * Handles Apple ID token generation and backend authentication
 */

import appleAuth from '@invertase/react-native-apple-authentication'
import { Alert, Platform } from 'react-native'
import Config from '@/config'
import { appleLogin } from '@/infra/api/endpoints/auth.api'
import { getExistingTemporarySessionId } from '@/utils/temporarySessionId'
import { cleanupOnboardingData, shouldCleanupOnboardingData } from '@/utils/onboardingCleanup'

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
  onboarding_migrated?: boolean
  onboarding_status?: string
  onboarding_message?: string
}

/**
 * Check if Apple Sign-In is available on this device
 */
export const isAppleSignInAvailable = (): boolean => {
  // Apple Sign-In is available on iOS devices
  // The actual functionality will be checked when user tries to sign in
  return Platform.OS === 'ios'
}

/**
 * Perform Apple Sign-In authentication
 */
export const performAppleSignIn = async (): Promise<AppleAuthResult | null> => {
  try {
    if (!isAppleSignInAvailable()) {
      Alert.alert(
        'Apple Sign-In Unavailable',
        'Apple Sign-In is only available on iOS devices.'
      )
      return null
    }

    // Check if Apple Auth library is properly loaded
    if (!appleAuth.isSupported) {
      console.log('🍎 Apple Auth library not supported on this device')
      Alert.alert(
        'Apple Sign-In Not Supported',
        'Apple Sign-In is not supported on this device. Please try a different sign-in method.'
      )
      return null
    }

    console.log('🍎 Apple Auth library is supported, proceeding with request')

    console.log('🍎 Starting Apple Sign-In...')

    // Perform the authentication request with proper configuration
    const appleAuthRequestResponse = await appleAuth.performRequest({
      requestedOperation: appleAuth.Operation.LOGIN,
      requestedScopes: [appleAuth.Scope.EMAIL, appleAuth.Scope.FULL_NAME],
      // Add a nonce for security (optional but recommended)
      nonce: Math.random().toString(36).substring(2, 15),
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
  appleResult: AppleAuthResult,
  onboardingData?: any,
  isComplete?: boolean
): Promise<AppleAuthResponse | null> => {
  try {
    console.log('🍎 Sending Apple auth to backend...')

    // Get temporary session ID if user completed onboarding
    const temporarySessionId = getExistingTemporarySessionId()
    
    // If user completed onboarding but save failed, retry saving now
    if (isComplete && temporarySessionId && onboardingData) {
      try {
        const { saveOnboardingData } = await import('@/infra/api/endpoints/onboarding.api')
        await saveOnboardingData(onboardingData, temporarySessionId)
        console.log('✅ Onboarding data saved before Apple sign-in')
      } catch (saveError) {
        console.error('⚠️ Failed to save onboarding data before Apple sign-in, will retry on backend:', saveError)
      }
    }

    const appleLoginPayload: { 
      idToken: string; 
      nonce?: string; 
      user?: { name?: { firstName?: string; lastName?: string } };
      temporary_session_id?: string;
    } = {
      idToken: appleResult.identityToken!,
      nonce: appleResult.nonce || undefined,
      user: appleResult.user,
    }
    
    // Include temporary_session_id if available
    if (temporarySessionId) {
      appleLoginPayload.temporary_session_id = temporarySessionId
    }

    const data = await appleLogin(appleLoginPayload)

    // Handle onboarding migration response
    const migrationStatus = data.onboarding_status
    if (migrationStatus && shouldCleanupOnboardingData(migrationStatus)) {
      cleanupOnboardingData()
      console.log(`✅ Onboarding data migration: ${migrationStatus}`)
    }

    console.log('🍎 Backend authentication successful:', {
      userId: data.user.id,
      email: data.user.email,
      name: data.user.name,
    })

    return data
  } catch (error: any) {
    console.error('🍎 Backend authentication error:', error)
    
    Alert.alert(
      'Authentication Error',
      error.message || 'Failed to authenticate with server. Please try again.'
    )
    return null
  }
}

/**
 * Complete Apple Sign-In flow
 * Combines Apple authentication and backend verification
 */
export const completeAppleSignIn = async (
  onboardingData?: any,
  isComplete?: boolean
): Promise<AppleAuthResponse | null> => {
  try {
    // Step 1: Get Apple authentication result
    const appleResult = await performAppleSignIn()
    if (!appleResult) {
      return null
    }

    // Step 2: Authenticate with backend (pass onboarding data if available)
    const backendResult = await authenticateWithBackend(appleResult, onboardingData, isComplete)
    return backendResult
  } catch (error: any) {
    console.error('🍎 Complete Apple Sign-In error:', error)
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
