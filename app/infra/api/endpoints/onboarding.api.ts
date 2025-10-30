import { api } from '../api'
import { EnhancedOnboardingData, MusicGenreType } from '@/types/onboarding.types'

// Valid music genre types that match backend enum
const VALID_MUSIC_GENRES: MusicGenreType[] = [
  'bollywood',
  'hip_hop',
  'house',
  'afro',
  'latin',
  'kpop',
  'mix_everything'
]

/**
 * Filters out invalid music preferences before sending to backend
 */
function filterValidMusicPreferences(preferences: string[]): MusicGenreType[] {
  return preferences.filter((pref): pref is MusicGenreType => 
    VALID_MUSIC_GENRES.includes(pref as MusicGenreType)
  )
}

/**
 * Save onboarding data to backend before authentication
 * @param onboardingData - Complete onboarding data object
 * @param temporarySessionId - UUID for linking data before/after auth
 */
export const saveOnboardingData = async (
  onboardingData: EnhancedOnboardingData,
  temporarySessionId: string
) => {
  try {
    // Validate name is not empty
    if (!onboardingData.name || onboardingData.name.trim().length === 0) {
      throw new Error('Name is required and must not be empty')
    }

    // Filter out invalid music preferences
    const validMusicPreferences = filterValidMusicPreferences(onboardingData.musicPreferences)
    
    if (validMusicPreferences.length === 0 && onboardingData.musicPreferences.length > 0) {
      console.warn('⚠️ All music preferences were invalid, using empty array')
    } else if (validMusicPreferences.length < onboardingData.musicPreferences.length) {
      console.warn('⚠️ Some music preferences were filtered out:', {
        original: onboardingData.musicPreferences,
        valid: validMusicPreferences
      })
    }

    const response = await api.post('/api/onboarding/save', {
      temporary_session_id: temporarySessionId,
      name: onboardingData.name.trim(), // Trim whitespace
      goals: onboardingData.goals,
      obstacles: onboardingData.obstacles,
      comfortLevel: onboardingData.comfortLevel,
      musicPreferences: validMusicPreferences, // Use filtered valid preferences
      timeCommitment: onboardingData.timeCommitment,
      hasCommitted: onboardingData.hasCommitted,
      personalizedPlan: onboardingData.personalizedPlan,
      dynamicValueProps: onboardingData.dynamicValueProps,
    })
    return response.data
  } catch (error: any) {
    console.error('Save onboarding data error:', error)
    throw error
  }
}

/**
 * Get saved onboarding data by temporary session ID (optional, for verification)
 * @param temporarySessionId - UUID to retrieve data for
 */
export const getOnboardingData = async (temporarySessionId: string) => {
  try {
    const response = await api.get(`/api/onboarding/${temporarySessionId}`)
    return response.data
  } catch (error: any) {
    console.error('Get onboarding data error:', error)
    throw error
  }
}

