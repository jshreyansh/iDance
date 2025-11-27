import { api } from '../api'

/**
 * Upload a song (file or link)
 * 
 * Option A: File upload (multipart/form-data)
 * Option B: Link upload (JSON with url field)
 */
export const uploadSong = async (
  token: string,
  payload: { url?: string } | FormData
) => {
  // Check if it's FormData (file upload) or JSON (link upload)
  const isFileUpload = payload instanceof FormData
  
  if (isFileUpload) {
    // File upload - multipart/form-data
    return api.post('/api/songs/upload', payload, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'multipart/form-data',
      },
      timeout: 120000, // 2 minutes timeout for file uploads
    })
  } else {
    // Link upload - JSON
    return api.post('/api/songs/upload', payload, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      timeout: 60000, // 1 minute timeout for link uploads
    })
  }
}

/**
 * Check song processing status
 * Poll this endpoint every 2-3 seconds until processing_status is "completed" or "failed"
 */
export const checkSongStatus = async (
  token: string,
  songId: string
) => {
  return api.get(`/api/songs/${songId}/status`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

/**
 * Get matching dance sessions for a song
 * 
 * @param token - User authentication token
 * @param songId - Song ID from upload
 * @param bpmTolerance - Optional BPM tolerance (default 5.0)
 * @param limit - Optional result limit (default 20, max 50)
 */
export const getMatchingSessions = async (
  token: string,
  songId: string,
  bpmTolerance: number = 5.0,
  limit: number = 20
) => {
  return api.get(`/api/match/sessions`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    params: {
      songId,
      bpmTolerance,
      limit,
    },
  })
}

/**
 * Get full session data for JustDance experience
 * 
 * @param token - User authentication token
 * @param sessionId - Session ID from matches list
 */
export const getSessionPlayData = async (
  token: string,
  sessionId: string
) => {
  return api.get(`/api/justdance/sessions/${sessionId}/play`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout: 60000, // 1 minute timeout
  })
}

