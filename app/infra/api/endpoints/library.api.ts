import { api } from '../api'

// GET /api/library/categories - fetch library categories
export const getLibraryCategories = async (token: string) => {
  return api.get('/api/library/categories', {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

// GET /api/library/sessions - fetch library sessions by category
export const getLibrarySessions = async (token: string, styleCategoryId: string, page: number = 1, limit: number = 20) => {
  return api.get('/api/library/sessions', {
    params: { styleCategoryId, page, limit },
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
}

