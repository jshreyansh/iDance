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
  
  // Fallback to hardcoded URL
  return 'https://movesai.club'
}

// Dynamic base URL for different platforms
const getBaseURL = () => {
  // Use environment variable if available
  const envUrl = getApiUrlFromEnv()
  if (envUrl && envUrl !== 'https://your-api-domain.com') {
    return envUrl
  }
  
  if (Platform.OS === 'web') {
    // For web development, use localhost to avoid CORS issues
    return 'http://localhost:8000'
  }
  
  return Platform.OS === 'android'
    ? 'http://10.0.2.2:8000' // Android emulator
    : 'http://127.0.0.1:8000' // iOS simulator
}

// Define base URLs for test and live environments
const BASE_URLS = {
  test: getBaseURL(),
  live: 'https://movesai.club', // Live backend URL
}

// Set the current environment ('test' or 'live')
const ENV = 'live' // Changed to 'live' for production

export const api = axios.create({
  baseURL: BASE_URLS[ENV],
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