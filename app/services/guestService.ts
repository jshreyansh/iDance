import { api } from '@/infra/api/api'

export interface GuestUser {
  id: string
  userType: 'guest'
  sessionId: string
  expiresAt: string
}

export interface GuestFeedResponse {
  sessions: any[]
  total: number
  hasMore: boolean
}

export class GuestService {
  /**
   * Create a guest session
   */
  static async createGuestSession(): Promise<GuestUser> {
    try {
      const response = await api.post('/auth/guest/login')
      return response.data
    } catch (error) {
      console.error('Failed to create guest session:', error)
      throw new Error('Failed to create guest session')
    }
  }

  /**
   * Get guest feed data
   */
  static async getGuestFeed(): Promise<GuestFeedResponse> {
    try {
      const response = await api.get('/api/sessions/feed/guest')
      return response.data
    } catch (error) {
      console.error('Failed to fetch guest feed:', error)
      throw new Error('Failed to fetch guest feed')
    }
  }

  /**
   * Check if current token is a guest token
   */
  static isGuestToken(token?: string): boolean {
    return token === 'guest_token'
  }
}
