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
    target_difficulty?: string
  }
) => {
  return api.post('/api/ai/dance-breakdown', payload, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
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