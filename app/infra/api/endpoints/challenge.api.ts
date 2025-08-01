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
} 