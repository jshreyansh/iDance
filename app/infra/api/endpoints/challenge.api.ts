import { api } from '../api'
import { ChallengesResponse } from '@/types/challenge.types'

export const challengeAPI = {
  getChallenges: async (
    token: string, 
    page: number = 1, 
    limit: number = 10, 
    activeOnly: boolean = true
  ): Promise<ChallengesResponse> => {
    const response = await api.get(`/api/challenges?page=${page}&limit=${limit}&active_only=${activeOnly}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    })
    return response.data
  },

  // New endpoints for enhanced recording flow
  submitRecording: async (
    token: string,
    challengeId: string,
    videoFile: FormData
  ) => {
    const response = await api.post(`/api/challenges/${challengeId}/submit-recording`, videoFile, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'multipart/form-data',
      },
    })
    return response.data
  },

  generateComparisonVideo: async (
    token: string,
    data: {
      user_video_url: string
      challenge_video_url: string
      score: number
      breakdown: any
    }
  ) => {
    const response = await api.post('/api/videos/generate-comparison', data, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    })
    return response.data
  },

  getRecordingStatus: async (
    token: string,
    sessionId: string
  ) => {
    const response = await api.get(`/api/recordings/${sessionId}/status`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    })
    return response.data
  },
} 