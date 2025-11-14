import { api } from '../api'
import { getToken } from '@/infra/storage/tokenStorage'

export interface AutoCutJobRequest {
  video_url: string
  cut_style?: 'dynamic' | 'smooth'
  processing_mode?: 'fast' | 'balanced' | 'cinema'
  max_duration?: number
}

export interface AutoCutJobResponse {
  task_id: string
  status: 'queued' | 'processing' | 'completed' | 'failed'
  message?: string
  result_url?: string
  file_key?: string
  metadata?: Record<string, any>
  processing_time?: number
  cut_style?: string
  processing_mode?: string
  video_url: string
  max_duration?: number
  created_at?: string
  updated_at?: string
  started_at?: string | null
  completed_at?: string | null
}

export const queueAutoCutJob = async (payload: AutoCutJobRequest) => {
  const token = await getToken()
  if (!token) throw new Error('Authentication token not found. Please log in again.')

  const response = await api.post<AutoCutJobResponse>('/api/v1/autocut', payload, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })

  return response.data
}

export const getAutoCutJob = async (taskId: string) => {
  const token = await getToken()
  if (!token) throw new Error('Authentication token not found. Please log in again.')

  const response = await api.get<AutoCutJobResponse>(`/api/v1/autocut/${taskId}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  return response.data
}

export const listAutoCutJobs = async (params?: {
  status?: 'queued' | 'processing' | 'completed' | 'failed'
  skip?: number
  limit?: number
}) => {
  const token = await getToken()
  if (!token) throw new Error('Authentication token not found. Please log in again.')

  const { status, skip = 0, limit = 20 } = params || {}
  const queryParts: string[] = []
  if (status) queryParts.push(`status=${encodeURIComponent(status)}`)
  if (typeof skip === 'number') queryParts.push(`skip=${encodeURIComponent(skip.toString())}`)
  if (typeof limit === 'number') queryParts.push(`limit=${encodeURIComponent(limit.toString())}`)
  const queryString = queryParts.length ? `?${queryParts.join('&')}` : ''

  const response = await api.get<{
    jobs: AutoCutJobResponse[]
    total: number
  }>(`/api/v1/autocut${queryString}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  return response.data
}

