import axios from 'axios'
import { Platform } from 'react-native'
import { EventEmitter } from 'events'

// Global event emitter for auth events
export const authEventEmitter = new EventEmitter()

// ===== CONFIGURATION =====
const IS_LIVE = false  // Change this to switch between live and test

// URLs
const LIVE_URL = 'https://movesai.club'
const TEST_URL = 'http://localhost:8000'  // Your localhost test URL

// Get API URL based on config
const getApiUrl = () => {
  if (IS_LIVE) {
    console.log('🔗 Using LIVE URL:', LIVE_URL)
    return LIVE_URL
  } else {
    console.log('🔗 Using TEST URL:', TEST_URL)
    return TEST_URL
  }
}

// Get the base URL
const BASE_URL = getApiUrl()

console.log('🚀 API Configuration:', {
  baseURL: BASE_URL,
  platform: Platform.OS,
  env: process.env.NODE_ENV,
  isLive: IS_LIVE
})

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 120000, // 2 minutes timeout for dance breakdown API
  headers: {
    'Content-Type': 'application/json',
    ...(Platform.OS === 'web' && {
      'Accept': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    }),
  },
  // Enable credentials for CORS
  withCredentials: Platform.OS === 'web',
})

// Axios interceptor for logging and 401 errors
api.interceptors.request.use(
  config => {
    // Add CORS headers for web platform
    if (Platform.OS === 'web') {
      config.headers.set('Access-Control-Allow-Origin', '*')
      config.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
      config.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization')
    }
    
    console.log('📤 API Request:', {
      method: config.method?.toUpperCase(),
      url: config.url,
      baseURL: config.baseURL,
      fullURL: `${config.baseURL}${config.url}`,
      headers: config.headers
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