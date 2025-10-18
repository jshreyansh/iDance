import { useState, useEffect, useCallback } from 'react'
import { GuestService } from '@/services/guestService'

export const useGuestFeed = () => {
  const [posts, setPosts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadGuestFeed = useCallback(async () => {
    try {
      setError(null)
      const response = await GuestService.getGuestFeed()
      setPosts(response.sessions || [])
    } catch (err) {
      console.error('Failed to load guest feed:', err)
      setError('Failed to load feed')
    } finally {
      setLoading(false)
    }
  }, [])

  const refresh = useCallback(async () => {
    setRefreshing(true)
    try {
      const response = await GuestService.getGuestFeed()
      setPosts(response.sessions || [])
    } catch (err) {
      console.error('Failed to refresh guest feed:', err)
      setError('Failed to refresh feed')
    } finally {
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadGuestFeed()
  }, [loadGuestFeed])

  return {
    posts,
    loading,
    refreshing,
    error,
    refresh,
    hasMore: false, // Guest feed is limited, no pagination
    loadMorePosts: () => {}, // No pagination for guest
  }
}
