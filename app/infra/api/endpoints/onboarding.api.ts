import { api } from '../api'
import { EnhancedOnboardingData, MusicGenreType } from '@/types/onboarding.types'
import { getToken } from '@/infra/storage/tokenStorage'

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
 * Supports partial data - all fields are optional except temporary_session_id
 * @param onboardingData - Partial or complete onboarding data object
 * @param temporarySessionId - UUID for linking data before/after auth
 * @param isPartial - Whether this is a partial save (skip scenario)
 */
export const saveOnboardingData = async (
  onboardingData: EnhancedOnboardingData,
  temporarySessionId: string,
  isPartial: boolean = false
) => {
  try {
    // Filter out invalid music preferences
    const validMusicPreferences = filterValidMusicPreferences(onboardingData.musicPreferences || [])
    
    if (validMusicPreferences.length === 0 && (onboardingData.musicPreferences?.length || 0) > 0) {
      console.warn('⚠️ All music preferences were invalid, using empty array')
    } else if (validMusicPreferences.length < (onboardingData.musicPreferences?.length || 0)) {
      console.warn('⚠️ Some music preferences were filtered out:', {
        original: onboardingData.musicPreferences,
        valid: validMusicPreferences
      })
    }

    // Build payload with only provided fields (null for missing fields in partial saves)
    const payload: any = {
      temporary_session_id: temporarySessionId,
    }

    // Only include fields that have values, or null if partial save
    if (isPartial) {
      // Partial save: include all fields, use null for missing ones
      payload.name = onboardingData.name?.trim() || null
      payload.goals = onboardingData.goals?.length > 0 ? onboardingData.goals : null
      payload.obstacles = onboardingData.obstacles?.length > 0 ? onboardingData.obstacles : null
      payload.comfortLevel = onboardingData.comfortLevel || null
      payload.musicPreferences = validMusicPreferences.length > 0 ? validMusicPreferences : null
      payload.timeCommitment = onboardingData.timeCommitment || null
      payload.hasCommitted = onboardingData.hasCommitted || false
      payload.personalizedPlan = onboardingData.personalizedPlan || null
      payload.dynamicValueProps = onboardingData.dynamicValueProps || null
    } else {
      // Complete save: only include fields that have values
      if (onboardingData.name?.trim()) {
        payload.name = onboardingData.name.trim()
      }
      if (onboardingData.goals?.length > 0) {
        payload.goals = onboardingData.goals
      }
      if (onboardingData.obstacles?.length > 0) {
        payload.obstacles = onboardingData.obstacles
      }
      if (onboardingData.comfortLevel) {
        payload.comfortLevel = onboardingData.comfortLevel
      }
      if (validMusicPreferences.length > 0) {
        payload.musicPreferences = validMusicPreferences
      }
      if (onboardingData.timeCommitment) {
        payload.timeCommitment = onboardingData.timeCommitment
      }
      if (onboardingData.hasCommitted !== undefined) {
        payload.hasCommitted = onboardingData.hasCommitted
      }
      if (onboardingData.personalizedPlan) {
        payload.personalizedPlan = onboardingData.personalizedPlan
      }
      if (onboardingData.dynamicValueProps) {
        payload.dynamicValueProps = onboardingData.dynamicValueProps
      }
    }

    const response = await api.post('/api/onboarding/save', payload)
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

/**
 * Update onboarding data for authenticated users
 * Uses JWT token for authentication (no temporary_session_id needed)
 * Supports partial updates - only provided fields are updated
 * @param onboardingData - Partial or complete onboarding data object
 * @param isPartial - Whether this is a partial update (skip scenario)
 */
export const updateOnboardingData = async (
  onboardingData: EnhancedOnboardingData,
  isPartial: boolean = false
) => {
  try {
    // Get authentication token
    const token = await getToken()
    if (!token) {
      throw new Error('Authentication token not found. Please log in again.')
    }

    // Filter out invalid music preferences
    const validMusicPreferences = filterValidMusicPreferences(onboardingData.musicPreferences || [])
    
    if (validMusicPreferences.length === 0 && (onboardingData.musicPreferences?.length || 0) > 0) {
      console.warn('⚠️ All music preferences were invalid, using empty array')
    } else if (validMusicPreferences.length < (onboardingData.musicPreferences?.length || 0)) {
      console.warn('⚠️ Some music preferences were filtered out:', {
        original: onboardingData.musicPreferences,
        valid: validMusicPreferences
      })
    }

    // Build payload with only provided fields (null for missing fields in partial updates)
    const payload: any = {}

    // Only include fields that have values, or null if partial update
    if (isPartial) {
      // Partial update: include all fields, use null for missing ones
      payload.name = onboardingData.name?.trim() || null
      payload.goals = onboardingData.goals?.length > 0 ? onboardingData.goals : null
      payload.obstacles = onboardingData.obstacles?.length > 0 ? onboardingData.obstacles : null
      payload.comfortLevel = onboardingData.comfortLevel || null
      payload.musicPreferences = validMusicPreferences.length > 0 ? validMusicPreferences : null
      payload.timeCommitment = onboardingData.timeCommitment || null
      payload.hasCommitted = onboardingData.hasCommitted || false
      payload.personalizedPlan = onboardingData.personalizedPlan || null
      payload.dynamicValueProps = onboardingData.dynamicValueProps || null
    } else {
      // Complete update: only include fields that have values
      if (onboardingData.name?.trim()) {
        payload.name = onboardingData.name.trim()
      }
      if (onboardingData.goals?.length > 0) {
        payload.goals = onboardingData.goals
      }
      if (onboardingData.obstacles?.length > 0) {
        payload.obstacles = onboardingData.obstacles
      }
      if (onboardingData.comfortLevel) {
        payload.comfortLevel = onboardingData.comfortLevel
      }
      if (validMusicPreferences.length > 0) {
        payload.musicPreferences = validMusicPreferences
      }
      if (onboardingData.timeCommitment) {
        payload.timeCommitment = onboardingData.timeCommitment
      }
      if (onboardingData.hasCommitted !== undefined) {
        payload.hasCommitted = onboardingData.hasCommitted
      }
      if (onboardingData.personalizedPlan) {
        payload.personalizedPlan = onboardingData.personalizedPlan
      }
      if (onboardingData.dynamicValueProps) {
        payload.dynamicValueProps = onboardingData.dynamicValueProps
      }
    }

    const response = await api.put('/api/user/onboarding/update', payload, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    })
    return response.data
  } catch (error: any) {
    console.error('Update onboarding data error:', error)
    throw error
  }
}

