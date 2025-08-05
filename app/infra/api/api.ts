import axios from 'axios'
import { Platform } from 'react-native'
import { EventEmitter } from 'events'

// Global event emitter for auth events
export const authEventEmitter = new EventEmitter()

// Get API URL from environment variable or use default
const getApiUrlFromEnv = () => {
  // Check for environment variable first
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL
  }
  
  // Default to live URL
  return 'https://movesai.club'
}



// Get the base URL (prioritizes environment variable, then defaults to live URL)
const BASE_URL = getApiUrlFromEnv()

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    ...(Platform.OS === 'web' && {
      // Additional headers for web requests
      'Accept': 'application/json',
    }),
  },
})

// Axios interceptor for 401 errors
api.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 401) {
      // Emit a global logout event
      authEventEmitter.emit('logout')
    }
    return Promise.reject(error)
  }
)

// Example: Test the health endpoint
export const testHealth = async () => {
  try {
    const response = await api.get('/user/health')
    return response.data
  } catch (error: any) {
    return { error: error?.message || 'Unknown error' }
  }
} 