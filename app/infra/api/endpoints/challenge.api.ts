import { api } from '../api'
import { AsyncJobResponse, AsyncJobStatus, pollAsyncJob } from '../asyncJobs'
import { ChallengesResponse } from '@/types/challenge.types'

export interface ChallengeAnalysisBreakdown {
  balance?: number | null
  rhythm?: number | null
  smoothness?: number | null
  creativity?: number | null
}

export interface ChallengeSubmissionAnalysis {
  status: AsyncJobStatus
  analysisJobId?: string | null
  score?: number | null
  breakdown?: ChallengeAnalysisBreakdown | null
  feedback?: string | null
  pose_data_url?: string | null
  confidence?: number | null
  error?: string | null
}

export interface ChallengeSubmissionResponse {
  _id: string
  analysis: ChallengeSubmissionAnalysis
  metadata?: Record<string, any>
  video?: Record<string, any>
  [key: string]: any
}

export interface ChallengePublicSubmissionsResponse {
  challengeId: string
  challengeTitle: string
  submissions: ChallengeSubmissionResponse[]
  total: number
  page: number
  limit: number
}

export const isChallengeAnalysisPending = (submission?: ChallengeSubmissionResponse | null) => {
  const status = submission?.analysis?.status
  return !!submission?.analysis?.analysisJobId && (status === 'queued' || status === 'processing')
}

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

  getChallengeUploadUrl: async (
    token: string,
    challengeId: string,
    payload: {
      file_extension: string
      content_type: string
      file_size_mb: number
    },
  ) => {
    const response = await api.post('/api/s3/upload/challenge-video', {
      challenge_id: challengeId,
      ...payload,
    }, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  },

  submitUnifiedChallenge: async (
    token: string,
    challengeId: string,
    payload: {
      video_file: string
      metadata: Record<string, any>
    },
  ) => {
    const response = await api.post<ChallengeSubmissionResponse>(`/api/challenges/${challengeId}/submit-unified`, payload, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
    })

    return response.data
  },

  getPublicSubmissions: async (
    token: string,
    challengeId: string,
  ) => {
    const response = await api.get<ChallengePublicSubmissionsResponse>(`/api/challenges/${challengeId}/public-submissions`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  },

  pollChallengeAnalysis: async (
    token: string,
    analysisJobId: string,
    options?: {
      onStatusChange?: (job: AsyncJobResponse<any>) => void
      timeoutMs?: number
    },
  ) => {
    return pollAsyncJob<any>(analysisJobId, {
      token,
      timeoutMs: options?.timeoutMs,
      onStatusChange: options?.onStatusChange,
    })
  },
}
