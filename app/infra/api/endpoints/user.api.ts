import { api } from '../api'

// GET /user/me - fetch current user profile
export const getCurrentUser = async (token: string) => {
  return api.get('/user/me', {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

// PATCH /user/profile - update user profile
// Body: { username, displayName, avatarUrl, bio, gender, birthYear, location: { city, country, geo } }
export const updateUserProfile = async (profileData: any, token: string) => {
  return api.patch('/user/profile', profileData, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

// GET /api/users/{userId}/public-profile - fetch public user profile
export const getPublicProfile = async (userId: string, token: string, page: number = 1, limit: number = 18) => {
  return api.get(`/api/users/${userId}/public-profile`, {
    params: { page, limit },
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
} 

// GET /api/users/search?query=john&page=1&limit=20
export const searchUsers = async (
  token: string,
  query: string,
  page: number = 1,
  limit: number = 20,
) => {
  return api.get(`/api/users/search`, {
    params: { query, page, limit },
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}