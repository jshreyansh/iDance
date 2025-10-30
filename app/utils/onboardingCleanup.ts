import { remove } from './storage'
import { removeTemporarySessionId } from './temporarySessionId'

const ONBOARDING_DATA_KEY = 'enhanced_onboarding.data'
const ONBOARDING_COMPLETE_KEY = 'enhanced_onboarding.complete'

/**
 * Cleans up temporary onboarding data from storage
 * Should be called after successful migration or when data is no longer needed
 */
export function cleanupOnboardingData(): void {
  try {
    // Remove temporary session ID
    removeTemporarySessionId()
    
    // Note: We don't remove onboarding data from MMKV here because
    // the EnhancedOnboardingContext manages that separately
    // If needed, you can call resetOnboarding() from the context
    console.log('✅ Temporary onboarding data cleaned up')
  } catch (error) {
    console.error('❌ Error cleaning up onboarding data:', error)
  }
}

/**
 * Checks if cleanup is needed based on migration status
 * @param status - Migration status from API response
 * @returns true if cleanup should be performed
 */
export function shouldCleanupOnboardingData(status: string): boolean {
  return ['migrated', 'already_exists', 'not_found'].includes(status)
}

