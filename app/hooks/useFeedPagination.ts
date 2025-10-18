import { useState, useCallback, useRef } from 'react'
import { getFeed } from '@/infra/api/endpoints/feed.api'
import { getToken } from '@/infra/storage/tokenStorage'
import { GuestService } from '@/services/guestService'

interface UseFeedPaginationProps {
  limit?: number
  initialData?: any[]
}

export const useFeedPagination = ({ limit = 8, initialData }: UseFeedPaginationProps = {}) => {
  const [posts, setPosts] = useState<any[]>(initialData || [])
  const [loading, setLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const [skip, setSkip] = useState(0)
  
  // Track loaded post IDs to prevent duplicates
  const loadedPostIds = useRef<Set<string>>(new Set())
  
  // Track if we're currently fetching to prevent duplicate requests
  const isFetching = useRef(false)

  /**
   * Load initial batch of posts
   */
  const loadInitialPosts = useCallback(async () => {
    if (isFetching.current) return
    
    try {
      isFetching.current = true
      setInitialLoading(true)
      
      const token = await getToken()
      if (!token) {
        setInitialLoading(false)
        setHasMore(false)
        return
      }

      // Use guest feed API if user is a guest
      let response
      if (GuestService.isGuestToken(token)) {
        response = await GuestService.getGuestFeed()
        // Transform guest response to match expected format
        response = { data: response.sessions || [] }
      } else {
        response = await getFeed(token, 0, limit)
      }
      
      if (response.data && Array.isArray(response.data)) {
        setPosts(response.data)
        setSkip(limit)
        
        // Track loaded IDs
        loadedPostIds.current.clear()
        response.data.forEach((post: any) => {
          if (post._id) loadedPostIds.current.add(post._id)
        })
        
        // Check if there are more posts
        if (response.data.length < limit) {
          setHasMore(false)
        } else {
          setHasMore(true)
        }
      } else {
        setPosts([])
        setHasMore(false)
      }
    } catch (error) {
      console.error('useFeedPagination: Error loading initial posts:', error)
      setPosts([])
      setHasMore(false)
    } finally {
      setInitialLoading(false)
      isFetching.current = false
    }
  }, [limit])

  /**
   * Load next batch of posts (for infinite scroll)
   */
  const loadMorePosts = useCallback(async () => {
    // Don't load if already loading, no more posts, or still in initial load
    if (isFetching.current || !hasMore || loading || initialLoading) return
    
    try {
      isFetching.current = true
      setLoading(true)
      
      const token = await getToken()
      if (!token) {
        setLoading(false)
        setHasMore(false)
        return
      }

      const response = await getFeed(token, skip, limit)
      
      if (response.data && Array.isArray(response.data)) {
        // Filter out any duplicates
        const newPosts = response.data.filter(
          (post: any) => post._id && !loadedPostIds.current.has(post._id)
        )
        
        if (newPosts.length > 0) {
          setPosts(prevPosts => [...prevPosts, ...newPosts])
          setSkip(prevSkip => prevSkip + newPosts.length)
          
          // Track new IDs
          newPosts.forEach((post: any) => {
            if (post._id) loadedPostIds.current.add(post._id)
          })
        }
        
        // Check if there are more posts
        if (response.data.length < limit) {
          setHasMore(false)
        }
      } else {
        setHasMore(false)
      }
    } catch (error) {
      console.error('useFeedPagination: Error loading more posts:', error)
      // Don't set hasMore to false on error, allow retry
    } finally {
      setLoading(false)
      isFetching.current = false
    }
  }, [skip, limit, hasMore, loading, initialLoading])

  /**
   * Refresh feed (pull-to-refresh)
   */
  const refresh = useCallback(async () => {
    if (isFetching.current) return
    
    try {
      isFetching.current = true
      setRefreshing(true)
      
      const token = await getToken()
      if (!token) {
        setRefreshing(false)
        return
      }

      // Use guest feed API if user is a guest
      let response
      if (GuestService.isGuestToken(token)) {
        response = await GuestService.getGuestFeed()
        // Transform guest response to match expected format
        response = { data: response.sessions || [] }
      } else {
        response = await getFeed(token, 0, limit)
      }
      
      if (response.data && Array.isArray(response.data)) {
        setPosts(response.data)
        setSkip(limit)
        setHasMore(response.data.length >= limit)
        
        // Reset loaded IDs
        loadedPostIds.current.clear()
        response.data.forEach((post: any) => {
          if (post._id) loadedPostIds.current.add(post._id)
        })
      }
    } catch (error) {
      console.error('useFeedPagination: Error refreshing posts:', error)
    } finally {
      setRefreshing(false)
      isFetching.current = false
    }
  }, [limit])

  return {
    posts,
    loading,
    initialLoading,
    refreshing,
    hasMore,
    loadInitialPosts,
    loadMorePosts,
    refresh,
  }
}
