/**
 * Apple Sign-In Configuration
 * Environment-specific settings for Apple Sign-In
 */

import Config from '@/config'

export interface AppleAuthConfig {
  /** Enable Apple Sign-In for this environment */
  enabled: boolean
  /** Service identifier for Apple Sign-In */
  serviceId: string
  /** Team ID for Apple Sign-In */
  teamId?: string
  /** Key ID for Apple Sign-In */
  keyId?: string
  /** Private key for Apple Sign-In (should be loaded from secure storage) */
  privateKey?: string
}

/**
 * Get Apple Sign-In configuration for current environment
 */
export const getAppleAuthConfig = (): AppleAuthConfig => {
  const isDevelopment = __DEV__
  const isProduction = Config.API_URL.includes('api.centraiq.ai')

  if (isProduction) {
    // Production configuration
    return {
      enabled: true,
      serviceId: 'com.shreyansh.imove.signin', // Use Service ID for Apple Sign-In
      // Add your production Apple Developer Team ID and Key ID here
      // These should be stored securely and not hardcoded in production
      teamId: process.env.EXPO_PUBLIC_APPLE_TEAM_ID,
      keyId: process.env.EXPO_PUBLIC_APPLE_KEY_ID,
    }
  } else if (isDevelopment) {
    // Development configuration
    return {
      enabled: true,
      serviceId: 'com.shreyansh.imove.signin', // Use Service ID for Apple Sign-In
      teamId: process.env.EXPO_PUBLIC_APPLE_TEAM_ID,
      keyId: process.env.EXPO_PUBLIC_APPLE_KEY_ID,
    }
  } else {
    // Fallback configuration
    return {
      enabled: true,
      serviceId: 'com.shreyansh.imove.signin', // Use Service ID for Apple Sign-In
    }
  }
}

/**
 * Validate Apple Sign-In configuration
 */
export const validateAppleAuthConfig = (config: AppleAuthConfig): boolean => {
  if (!config.enabled) {
    console.warn('🍎 Apple Sign-In is disabled in configuration')
    return false
  }

  if (!config.serviceId) {
    console.error('🍎 Apple Sign-In service ID is missing')
    return false
  }

  return true
}
