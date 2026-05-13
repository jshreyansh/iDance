import { api } from '../api'
import { type AsyncJobResponse, resolveAsyncEndpoint } from '../asyncJobs'

type AsyncAwareResponse<T> = {
  data: T
  status: number
}

export interface DanceBreakdownPayload {
  video_url: string
  mode?: string
  target_difficulty?: string
  create_session_only?: boolean
}

export interface SessionBreakdownNotGeneratedDetail {
  code: 'not_generated'
  message: string
  sessionId?: string
}

export const getSessionBreakdownNotGeneratedDetail = (
  error: any,
): SessionBreakdownNotGeneratedDetail | null => {
  const detail = error?.response?.data?.detail
  if (!detail || typeof detail !== 'object') {
    return null
  }

  if (detail.code !== 'not_generated') {
    return null
  }

  return {
    code: 'not_generated',
    message: typeof detail.message === 'string'
      ? detail.message
      : 'Breakdown has not been generated for this session yet.',
    sessionId: typeof detail.sessionId === 'string' ? detail.sessionId : undefined,
  }
}

export const loginUser = async (payload: { email: string; password: string; temporary_session_id?: string }) => {
  return api.post('/auth/login', payload)
}

export const registerUser = async (payload: { email: string; password: string; temporary_session_id?: string }) => {
  return api.post('/auth/signup', payload)
}

// 🔥 Updated Google Login to match backend response
export const googleLogin = async (payload: { idToken: string; accessToken: string; temporary_session_id?: string }) => {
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

// 🔥 NEW: Apple Sign-In API endpoint
export const appleLogin = async (payload: { 
  idToken: string; 
  nonce?: string; 
  user?: { name?: { firstName?: string; lastName?: string } };
  temporary_session_id?: string;
}) => {
  try {
    const response = await api.post('/auth/apple', payload)
    return response.data // Return the data directly
  } catch (error) {
    console.error('Apple login API error:', error)
    throw error
  }
}

// 🔥 NEW: Test Apple configuration endpoint
export const testAppleConfig = async () => {
  try {
    const response = await api.get('/auth/apple/test')
    return response.data
  } catch (error) {
    console.error('Apple config test error:', error)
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
  payload: DanceBreakdownPayload,
  options?: {
    onStatusChange?: (job: AsyncJobResponse<any>) => void
    timeoutMs?: number
    requestTimeoutMs?: number
  },
) => {
  const requestTimeoutMs = options?.requestTimeoutMs ?? (payload.create_session_only ? 90_000 : 30_000)

  const data = await resolveAsyncEndpoint<any>(() =>
    api.post('/api/ai/dance-breakdown', payload, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      timeout: requestTimeoutMs,
    }),
    {
      onStatusChange: options?.onStatusChange,
      timeoutMs: options?.timeoutMs,
      token,
    },
  )

  return {
    data,
    status: 200,
  } as AsyncAwareResponse<any>
}

// NEW: Session-based breakdown API (unified architecture)
export const getSessionBreakdown = async (token: string, sessionId: string) => {
  return api.get(`/api/sessions/${sessionId}/breakdown`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout: 30000,
  })
}

// NEW: Get breakdown by breakdown ID (for video_type === "breakdown")
export const getBreakdownById = async (token: string, breakdownId: string) => {
  return api.get(`/api/ai/dance-breakdown/${breakdownId}`, {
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
}, options?: {
  onStatusChange?: (job: AsyncJobResponse<any>) => void
  timeoutMs?: number
}) => {
  console.log('🔄 getAnonymousDanceBreakdown called with:', payload)
  console.log('🌐 API base URL:', api.defaults.baseURL)
  
  try {
    const data = await resolveAsyncEndpoint<any>(() =>
      api.post('/api/ai/anonymous-dance-breakdown', payload, {
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 30000,
      }),
      {
        onStatusChange: options?.onStatusChange,
        timeoutMs: options?.timeoutMs,
        requiresAuth: false,
      },
    )
    console.log('✅ Anonymous API response received:', data)
    return {
      data,
      status: 200,
    } as AsyncAwareResponse<any>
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
