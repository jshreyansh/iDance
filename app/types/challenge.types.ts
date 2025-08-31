import { VideoDimensions } from '@/utils/videoHelpers'

export interface Challenge {
  _id: string
  title: string
  description: string
  type: 'freestyle' | 'static' | 'spin' | 'choreography'
  difficulty: 'beginner' | 'intermediate' | 'advanced'
  startTime: string
  endTime: string
  demoVideoURL: string
  demoVideoFileKey: string
  thumbnailURL: string | null
  demoDimensions?: VideoDimensions
  points: number
  badgeName: string
  badgeIconURL: string
  scoringCriteria: {
    balance: number
    rhythm: number
    smoothness: number
    creativity: number
  }
  isActive: boolean
  totalSubmissions: number
  averageScore: number
  topScore: number
  categories?: string[]
}

export interface ChallengesResponse {
  challenges: Challenge[]
  total: number
  page: number
  limit: number
} 