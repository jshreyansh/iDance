import axios from 'axios'
import { Platform } from 'react-native'
import { EventEmitter } from 'events'

// Global event emitter for auth events
export const authEventEmitter = new EventEmitter()

// Get API URL from environment variable or use default
const getApiUrlFromEnv = () => {
  // Check for environment variable first
  if (process.env.EXPO_PUBLIC_API_URL) {
    console.log('🔗 Using environment variable API URL:', process.env.EXPO_PUBLIC_API_URL)
    return process.env.EXPO_PUBLIC_API_URL
  }
  
  // Default to live URL
  console.log('🔗 Using default API URL: https://movesai.club')
  return 'https://movesai.club'
}



// Get the base URL (prioritizes environment variable, then defaults to live URL)
const BASE_URL = getApiUrlFromEnv()

console.log('🚀 API Configuration:', {
  baseURL: BASE_URL,
  platform: Platform.OS,
  env: process.env.NODE_ENV
})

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

// Axios interceptor for logging and 401 errors
api.interceptors.request.use(
  config => {
    console.log('📤 API Request:', {
      method: config.method?.toUpperCase(),
      url: config.url,
      baseURL: config.baseURL,
      fullURL: `${config.baseURL}${config.url}`
    })
    return config
  },
  error => {
    console.error('❌ API Request Error:', error)
    return Promise.reject(error)
  }
)

api.interceptors.response.use(
  response => {
    console.log('📥 API Response:', {
      status: response.status,
      url: response.config.url,
      data: response.data
    })
    return response
  },
  error => {
    console.error('❌ API Response Error:', {
      status: error.response?.status,
      url: error.config?.url,
      message: error.message,
      data: error.response?.data
    })
    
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