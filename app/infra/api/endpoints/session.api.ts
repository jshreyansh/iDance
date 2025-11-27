import { api } from '../api'

export const startSession = async (token: string, sessionData: {
  style: string
  sessionType: string
  isPublic: boolean
  sharedToFeed: boolean
  remixable: boolean
  promptUsed: string
  inspirationSessionId: string | null
  location: string
  highlightText: string
  tags: string[]
}) => {
  const response = await api.post('/api/sessions/start', sessionData, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
  return response.data
}

export const completeSession = async (token: string, sessionId: string, completionData: {
  sessionId: string
  endTime: string
  durationMinutes: number
  caloriesBurned: number
  videoURL: string
  score: number
  stars: number
  rating: number
  highlightText: string
  tags: string[]
  cropData?: {
    aspectRatio: number
    videoDimensions: { width: number; height: number }
    cropTemplate: string
  }
}) => {
  const response = await api.post('/api/sessions/complete', completionData, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
  return response.data
}

export const getVideoUploadUrl = async (token: string, data: {
  session_id: string
  file_extension: string
  content_type: string
  file_size_mb: number
}) => {
  const response = await api.post('/api/s3/upload/video', data, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
  return response.data
}

export const getThumbnailUploadUrl = async (token: string, data: {
  sessionId: string
  fileName: string
  fileSize: number
  fileType: string
}) => {
  const response = await api.post('/api/s3/upload/thumbnail', data, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
  return response.data
}

export const updateSession = async (token: string, sessionId: string, updateData: {
  style?: string
  sessionType?: string
  isPublic?: boolean
  sharedToFeed?: boolean
  remixable?: boolean
  promptUsed?: string
  inspirationSessionId?: string
  location?: string
  highlightText?: string
  tags?: string[]
}) => {
  const response = await api.put(`/api/sessions/${sessionId}/update`, updateData, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
  return response.data
}

// POST /api/sessions/{session_id}/bpm - Get BPM for a session
export const getSessionBPM = async (token: string, sessionId: string) => {
  const response = await api.post(`/api/sessions/${sessionId}/bpm`, {}, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
  return response.data
} 