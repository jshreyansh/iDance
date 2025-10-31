import { api } from '../api'

export const loginUser = async (payload: { email: string; password: string }) => {
  return api.post('/auth/login', payload)
}

export const registerUser = async (payload: { email: string; password: string }) => {
  return api.post('/auth/signup', payload)
}

// 🔥 Updated Google Login to match backend response
export const googleLogin = async (payload: { idToken: string; accessToken: string }) => {
  try {
    const response = await api.post('/auth/google', payload)
    return response.data // Return the data directly
  } catch (error) {
    console.error('Google login API error:', error)
    throw error
  }
}

// 🔥 NEW: Test configuration endpoint
export const testGoogleConfig = async () => {
  try {
    const response = await api.get('/auth/google/test')
    return response.data
  } catch (error) {
    console.error('Google config test error:', error)
    throw error
  }
}

export const getUserInfo = async (token: string) => {
  return api.get('/user/me', {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

export const getUserStats = async (token: string) => {
  return api.get('/api/stats/me', {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

export const getHeatmapData = async (token: string, days: number = 7) => {
  return api.get(`/api/stats/heatmap?days=${days}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

export const getDanceBreakdown = async (
  token: string,
  payload: {
    video_url: string;
    mode?: string;
    target_difficulty?: string;
    create_session_only?: boolean;
    difficulty?: string;
    customInstructions?: string;
  }
) => {
  return api.post('/api/ai/dance-breakdown', payload, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout: 300000, // 5 minutes timeout specifically for dance breakdown API
  })
}

export const getDanceBreakdowns = async (token: string) => {
  return api.get('/api/ai/dance-breakdowns/videos', {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

// Fetch (or trigger) breakdown for an existing session
export const getSessionBreakdown = async (
  token: string,
  sessionId: string,
) => {
  return api.get(`/api/sessions/${sessionId}/breakdown`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout: 300000,
  })
}

// S3 Upload API for dance breakdown videos
export const getS3UploadUrl = async (
  token: string,
  payload: {
    file_extension: string;
    content_type: string;
    file_size_mb: number;
    original_filename: string;
  }
) => {
  return api.post('/api/s3/upload/dance-breakdown-video', payload, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

// Anonymous dance breakdown API for YouTube/Instagram links (no authentication required)
export const getAnonymousDanceBreakdown = async (payload: {
  video_url: string;
  mode?: string;
  target_difficulty?: string
}) => {
  console.log('🔄 getAnonymousDanceBreakdown called with:', payload)
  console.log('🌐 API base URL:', api.defaults.baseURL)
  
  try {
    const response = await api.post('/api/ai/anonymous-dance-breakdown', payload, {
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 300000, // 5 minutes timeout specifically for dance breakdown API
    })
    console.log('✅ Anonymous API response received:', response)
    return response
  } catch (error) {
    console.error('❌ Anonymous API error:', error)
    throw error
  }
}

// Anonymous S3 upload URL for video breakdown (no authentication required)
export const getAnonymousS3UploadUrl = async (payload: {
  file_extension: string;
  content_type: string;
  file_size_mb: number;
  original_filename: string;
  device_id: string;
}) => {
  console.log('🔄 getAnonymousS3UploadUrl called with:', payload)
  console.log('🌐 API base URL:', api.defaults.baseURL)
  
  try {
    const response = await api.post('/api/s3/upload/anonymous-dance-breakdown-video', payload, {
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 120000, // 2 minutes timeout for upload URL generation
    })
    console.log('✅ Anonymous S3 upload URL response received:', response)
    return response
  } catch (error) {
    console.error('❌ Anonymous S3 upload URL error:', error)
    throw error
  }
}

// Upload video file to S3
export const uploadVideoToS3 = async (uploadUrl: string, videoBlob: Blob, contentType: string) => {
  return fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
    },
    body: videoBlob,
  })
} 

// Sessions-first flow for user-uploaded videos
export const startSession = async (
  token: string,
  body: {
    style: string
    sessionType: 'solo' | 'duo' | 'group'
    isPublic: boolean
    sharedToFeed: boolean
  }
) => {
  return api.post('/api/sessions/start', body, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

export const getVideoUploadPresign = async (
  token: string,
  body: { session_id: string; content_type: string; file_extension: string }
) => {
  return api.post('/api/s3/upload/video', body, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

export const getThumbnailUploadPresign = async (
  token: string,
  body: { session_id: string; content_type: string; file_extension: string }
) => {
  return api.post('/api/s3/upload/thumbnail', body, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

export const completeSession = async (
  token: string,
  body: {
    sessionId: string
    videoURL: string
    videoFileKey: string
    thumbnailURL?: string
    durationMinutes: number
    caloriesBurned: number
    endTime: string
  }
) => {
  return api.post('/api/sessions/complete', body, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}