import { api } from '../api'

// Get recommendation feed for authenticated users
export const getRecommendationFeed = async (token: string, skip: number = 0, limit: number = 8) => {
  return api.get(`/api/recommendations/feed?skip=${skip}&limit=${limit}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

// Get feed for guest users (kept for backward compatibility)
export const getFeed = async (token: string, skip: number = 0, limit: number = 8) => {
  return api.get(`/api/sessions/feed?skip=${skip}&limit=${limit}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

export const getUserSessions = async (token: string) => {
  return api.get('/api/sessions/me', {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

// Get user activity history with section filtering
export const getUserHistory = async (
  token: string, 
  page: number = 1, 
  limit: number = 20,
  activityType: 'all' | 'session' | 'challenge' | 'breakdown' = 'all'
) => {
  return api.get(`/api/user/history?activity_type=${activityType}&page=${page}&limit=${limit}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

// Get activity counts for summary cards
export const getActivityCounts = async (token: string) => {
  return api.get('/api/user/activity-counts', {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

// Like a session
export const likeSession = async (sessionId: string, token: string) => {
  try {
    return await api.post(`/api/sessions/${sessionId}/like`, {}, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    })
  } catch (error: any) {
    return { error: error?.response?.data?.message || error?.message || 'Unknown error' }
  }
}

// Unlike a session
export const unlikeSession = async (sessionId: string, token: string) => {
  try {
    return await api.post(`/api/sessions/${sessionId}/unlike`, {}, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    })
  } catch (error: any) {
    return { error: error?.response?.data?.message || error?.message || 'Unknown error' }
  }
}

// Get list of users who liked a session
export const getSessionLikes = async (
  sessionId: string,
  token: string,
  skip: number = 0,
  limit: number = 20
) => {
  try {
    return await api.get(`/api/sessions/${sessionId}/likes?skip=${skip}&limit=${limit}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    })
  } catch (error: any) {
    return { error: error?.response?.data?.message || error?.message || 'Unknown error' }
  }
} 