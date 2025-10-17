/**
 * Apple Sign-In Debugging Utilities
 * Helps diagnose Apple Sign-In issues in TestFlight and production builds
 */

// Platform checks removed since this is iOS-only
import { getAppleAuthConfig } from '@/config/appleAuth.config'
import Config from '@/config'

export interface AppleAuthDebugInfo {
  platform: string
  isDevelopment: boolean
  apiUrl: string
  bundleId: string
  config: any
  timestamp: string
}

/**
 * Collect comprehensive debugging information for Apple Sign-In
 */
export const collectAppleAuthDebugInfo = (): AppleAuthDebugInfo => {
  const config = getAppleAuthConfig()
  
  return {
    platform: 'ios',
    isDevelopment: __DEV__,
    apiUrl: Config.API_URL,
    bundleId: 'com.shreyansh.imove',
    config: {
      enabled: config.enabled,
      serviceId: config.serviceId,
      hasTeamId: !!config.teamId,
      hasKeyId: !!config.keyId,
    },
    timestamp: new Date().toISOString(),
  }
}

/**
 * Log comprehensive Apple Sign-In debug information
 */
export const logAppleAuthDebugInfo = (): void => {
  const debugInfo = collectAppleAuthDebugInfo()
  
  console.log('🍎 ===== APPLE SIGN-IN DEBUG INFO =====')
  console.log('🍎 Platform:', debugInfo.platform)
  console.log('🍎 Environment:', debugInfo.isDevelopment ? 'Development' : 'Production')
  console.log('🍎 API URL:', debugInfo.apiUrl)
  console.log('🍎 Bundle ID:', debugInfo.bundleId)
  console.log('🍎 Config Enabled:', debugInfo.config.enabled)
  console.log('🍎 Service ID:', debugInfo.config.serviceId)
  console.log('🍎 Has Team ID:', debugInfo.config.hasTeamId)
  console.log('🍎 Has Key ID:', debugInfo.config.hasKeyId)
  console.log('🍎 Timestamp:', debugInfo.timestamp)
  console.log('🍎 ======================================')
}

/**
 * Test Apple Sign-In availability and configuration
 */
export const testAppleSignInAvailability = async (): Promise<{
  available: boolean
  errors: string[]
  warnings: string[]
}> => {
  const errors: string[] = []
  const warnings: string[] = []
  
  // Apple Sign-In is always available on iOS devices
  
  // Check configuration
  const config = getAppleAuthConfig()
  if (!config.enabled) {
    errors.push('Apple Sign-In is disabled in configuration')
  }
  
  if (!config.serviceId) {
    errors.push('Service ID is not configured')
  }
  
  // Check API URL
  if (!Config.API_URL) {
    errors.push('API URL is not configured')
  } else if (!Config.API_URL.startsWith('https://')) {
    warnings.push('API URL is not using HTTPS')
  }
  
  // Check environment variables for production
  if (!__DEV__) {
    if (!config.teamId) {
      warnings.push('Apple Team ID is not configured for production')
    }
    if (!config.keyId) {
      warnings.push('Apple Key ID is not configured for production')
    }
  }
  
  return {
    available: errors.length === 0,
    errors,
    warnings,
  }
}

/**
 * Log test results
 */
export const logAppleSignInTestResults = async (): Promise<void> => {
  console.log('🍎 ===== APPLE SIGN-IN AVAILABILITY TEST =====')
  
  const testResults = await testAppleSignInAvailability()
  
  console.log('🍎 Available:', testResults.available)
  
  if (testResults.errors.length > 0) {
    console.log('🍎 Errors:')
    testResults.errors.forEach(error => {
      console.log('🍎   ❌', error)
    })
  }
  
  if (testResults.warnings.length > 0) {
    console.log('🍎 Warnings:')
    testResults.warnings.forEach(warning => {
      console.log('🍎   ⚠️', warning)
    })
  }
  
  console.log('🍎 ===========================================')
}
