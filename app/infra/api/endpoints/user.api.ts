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