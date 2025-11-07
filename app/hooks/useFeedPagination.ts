import { useState, useCallback, useRef } from 'react'
import { getRecommendationFeed, getFeed } from '@/infra/api/endpoints/feed.api'
import { getToken } from '@/infra/storage/tokenStorage'
import { GuestService } from '@/services/guestService'

interface UseFeedPaginationProps {
  limit?: number
  initialData?: any[]
}

/**
 * Normalize recommendation feed items to match FeedCard expected format
 * Converts snake_case fields to camelCase and ensures _id exists
 */
const normalizeRecommendationPost = (post: any): any => {
  return {
    ...post,
    // Ensure _id exists (prefer _id, fallback to video_id or id)
    _id: post._id || post.video_id || post.id,
    // Normalize field names from snake_case to camelCase
    likesCount: post.likesCount ?? post.likes_count ?? 0,
    commentsCount: post.commentsCount ?? post.comments_count ?? 0,
    thumbnailURL: post.thumbnailURL || post.thumbnail_url || post.videoThumbnailUrl,
    videoURL: post.videoURL || post.video_url,
    processedVideoURL: post.processedVideoURL || post.processed_video_url || post.video_url,
    createdAt: post.createdAt || post.created_at,
    updatedAt: post.updatedAt || post.updated_at,
    userId: post.userId || post.creator_id,
    // Map title to highlightText if highlightText is missing
    highlightText: post.highlightText || post.title || '',
    // NEW: Normalize video_type and breakdown_id for breakdown routing
    video_type: post.video_type || post.videoType,
    breakdown_id: post.breakdown_id || post.breakdownId,
    // Keep original fields for backward compatibility
    video_id: post.video_id || post._id || post.id,
    creator_id: post.creator_id || post.userId,
  }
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

      // Use guest feed API if user is a guest, otherwise use recommendation feed for authenticated users
      let response
      let postsArray: any[] = []
      let hasMoreData = false
      
      if (GuestService.isGuestToken(token)) {
        response = await GuestService.getGuestFeed()
        // Transform guest response to match expected format
        postsArray = response.sessions || []
        hasMoreData = false // Guest feed doesn't support pagination
      } else {
        // Try recommendation feed API first, fallback to regular feed API if it fails
        try {
          response = await getRecommendationFeed(token, 0, limit)
          // Recommendation feed returns: { recommendations: [...], has_more: boolean, ... }
          if (response.data?.recommendations && Array.isArray(response.data.recommendations)) {
            postsArray = response.data.recommendations
            hasMoreData = response.data.has_more ?? false
          } else if (response.data && Array.isArray(response.data)) {
            // Fallback: direct array response
            postsArray = response.data
            hasMoreData = response.data.length >= limit
          }
        } catch (error) {
          // Fallback to regular feed API if recommendation API fails
          console.warn('Recommendation feed API failed, falling back to regular feed API:', error)
          try {
            response = await getFeed(token, 0, limit)
            if (response.data && Array.isArray(response.data)) {
              postsArray = response.data
              hasMoreData = response.data.length >= limit
            }
          } catch (fallbackError) {
            // If both fail, rethrow the error to be caught by outer catch
            throw fallbackError
          }
        }
      }
      
      if (postsArray.length > 0) {
        // Transform recommendation items to match feed format
        const transformedPosts = postsArray.map(normalizeRecommendationPost)
        
        setPosts(transformedPosts)
        setSkip(transformedPosts.length)
        
        // Track loaded IDs
        loadedPostIds.current.clear()
        transformedPosts.forEach((post: any) => {
          if (post._id) loadedPostIds.current.add(post._id)
        })
        
        setHasMore(hasMoreData)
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

      // Use recommendation feed API for authenticated users (with fallback to regular feed)
      // Guest users shouldn't reach here as they don't have pagination
      let response
      let postsArray: any[] = []
      let hasMoreData = false
      
      try {
        response = await getRecommendationFeed(token, skip, limit)
        // Recommendation feed returns: { recommendations: [...], has_more: boolean, ... }
        if (response.data?.recommendations && Array.isArray(response.data.recommendations)) {
          postsArray = response.data.recommendations
          hasMoreData = response.data.has_more ?? false
        } else if (response.data && Array.isArray(response.data)) {
          // Fallback: direct array response
          postsArray = response.data
          hasMoreData = response.data.length >= limit
        }
      } catch (error) {
        // Fallback to regular feed API if recommendation API fails
        console.warn('Recommendation feed API failed, falling back to regular feed API:', error)
        try {
          response = await getFeed(token, skip, limit)
          if (response.data && Array.isArray(response.data)) {
            postsArray = response.data
            hasMoreData = response.data.length >= limit
          }
        } catch (fallbackError) {
          // If both fail, rethrow the error to be caught by outer catch
          throw fallbackError
        }
      }
      
      if (postsArray.length > 0) {
        // Transform recommendation items to match feed format
        const transformedPosts = postsArray.map(normalizeRecommendationPost)
        
        // Filter out any duplicates (shouldn't happen with proper backend caching, but safety check)
        const newPosts = transformedPosts.filter(
          (post: any) => post._id && !loadedPostIds.current.has(post._id)
        )
        
        if (newPosts.length > 0) {
          setPosts(prevPosts => [...prevPosts, ...newPosts])
          // Increment skip by the number of items we actually received from backend
          // Backend guarantees pagination, so use actual received count
          setSkip(prevSkip => prevSkip + postsArray.length)
          
          // Track new IDs
          newPosts.forEach((post: any) => {
            if (post._id) loadedPostIds.current.add(post._id)
          })
          
          // Use backend's has_more flag - it's authoritative now
          setHasMore(hasMoreData)
        } else {
          // All posts are duplicates - this shouldn't happen with proper backend caching
          // Stop pagination to prevent infinite loops
          console.warn('All returned posts are duplicates, stopping pagination. Backend may need cache refresh.')
          setHasMore(false)
        }
      } else {
        // If backend returns empty array, no more posts available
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

      // Use guest feed API if user is a guest, otherwise use recommendation feed for authenticated users
      let response
      let postsArray: any[] = []
      let hasMoreData = false
      
      if (GuestService.isGuestToken(token)) {
        response = await GuestService.getGuestFeed()
        // Transform guest response to match expected format
        postsArray = response.sessions || []
        hasMoreData = false // Guest feed doesn't support pagination
      } else {
        // Try recommendation feed API first, fallback to regular feed API if it fails
        try {
          response = await getRecommendationFeed(token, 0, limit)
          // Recommendation feed returns: { recommendations: [...], has_more: boolean, ... }
          if (response.data?.recommendations && Array.isArray(response.data.recommendations)) {
            postsArray = response.data.recommendations
            hasMoreData = response.data.has_more ?? false
          } else if (response.data && Array.isArray(response.data)) {
            // Fallback: direct array response
            postsArray = response.data
            hasMoreData = response.data.length >= limit
          }
        } catch (error) {
          // Fallback to regular feed API if recommendation API fails
          console.warn('Recommendation feed API failed, falling back to regular feed API:', error)
          try {
            response = await getFeed(token, 0, limit)
            if (response.data && Array.isArray(response.data)) {
              postsArray = response.data
              hasMoreData = response.data.length >= limit
            }
          } catch (fallbackError) {
            // If both fail, rethrow the error to be caught by outer catch
            throw fallbackError
          }
        }
      }
      
      if (postsArray.length > 0) {
        // Transform recommendation items to match feed format
        const transformedPosts = postsArray.map(normalizeRecommendationPost)
        
        setPosts(transformedPosts)
        // Reset skip to the number of items received (should be equal to limit for first page)
        setSkip(transformedPosts.length)
        
        // Track loaded IDs
        loadedPostIds.current.clear()
        transformedPosts.forEach((post: any) => {
          if (post._id) loadedPostIds.current.add(post._id)
        })
        
        // Use backend's has_more flag - it's authoritative now
        setHasMore(hasMoreData)
      } else {
        setPosts([])
        setHasMore(false)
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
