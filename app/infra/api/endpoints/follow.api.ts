import { api } from '../api'

// GET /api/follow/status/{user_id}
// Returns: { isFollowing: boolean, isFollower: boolean }
export const getFollowStatus = async (userId: string, token: string) => {
  return api.get(`/api/follow/status/${userId}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

// POST /api/follow/{user_id} - follow a user
export const followUser = async (userId: string, token: string) => {
  return api.post(`/api/follow/${userId}`, undefined, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

// DELETE /api/follow/{user_id} - unfollow a user
export const unfollowUser = async (userId: string, token: string) => {
  return api.delete(`/api/follow/${userId}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

// GET /api/follow/followers — list followers
export const getFollowers = async (token: string) => {
  return api.get(`/api/follow/followers`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

// GET /api/follow/following — list following
export const getFollowing = async (token: string) => {
  return api.get(`/api/follow/following`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

// GET /api/follow/stats/{user_id} — follower/following counts for a user
export const getFollowStats = async (userId: string, token: string) => {
  return api.get(`/api/follow/stats/${userId}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}


