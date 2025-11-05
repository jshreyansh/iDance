/**
 * Apple Sign-In authentication service - Web implementation
 * Provides no-op implementations for web platform where Apple Sign-In is not supported
 */

import { Alert, Platform } from 'react-native'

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
  // Apple Sign-In is not available on web
  return false
}

/**
 * Perform Apple Sign-In authentication
 */
export const performAppleSignIn = async (): Promise<AppleAuthResult | null> => {
  console.log('🍎 Apple Sign-In not available on web platform')
  Alert.alert(
    'Not Available',
    'Apple Sign-In is not available on web. Please use the mobile app.'
  )
  return null
}

/**
 * Send Apple authentication data to backend
 */
export const authenticateWithBackend = async (
  appleResult: AppleAuthResult,
  onboardingData?: any,
  isComplete?: boolean
): Promise<AppleAuthResponse | null> => {
  console.log('🍎 Apple authentication not available on web platform')
  return null
}

/**
 * Complete Apple Sign-In flow
 * Combines Apple authentication and backend verification
 */
export const completeAppleSignIn = async (
  onboardingData?: any,
  isComplete?: boolean
): Promise<AppleAuthResponse | null> => {
  console.log('🍎 Apple Sign-In not available on web platform')
  Alert.alert(
    'Not Available',
    'Apple Sign-In is not available on web. Please use the mobile app.'
  )
  return null
}

/**
 * Check if user is currently signed in with Apple
 */
export const getAppleCredentialState = async (userId: string): Promise<any> => {
  console.log('🍎 Apple credential state check not available on web')
  return 'UNKNOWN'
}

/**
 * Sign out from Apple (if needed)
 */
export const signOutFromApple = (): void => {
  console.log('🍎 Apple Sign-In not available on web platform')
}
