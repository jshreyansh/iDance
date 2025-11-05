import axios from 'axios'
import { Platform } from 'react-native'

// Cross-platform event emitter for auth events
class CrossPlatformEventEmitter {
  private listeners: { [key: string]: Function[] } = {}

  on(event: string, callback: Function) {
    if (!this.listeners[event]) {
      this.listeners[event] = []
    }
    this.listeners[event].push(callback)
  }

  off(event: string, callback: Function) {
    if (!this.listeners[event]) return
    this.listeners[event] = this.listeners[event].filter(cb => cb !== callback)
  }

  emit(event: string, ...args: any[]) {
    if (!this.listeners[event]) return
    this.listeners[event].forEach(callback => {
      try {
        callback(...args)
      } catch (error) {
        console.error('Event emitter error:', error)
      }
    })
  }
}

// Global event emitter for auth events
export const authEventEmitter = new CrossPlatformEventEmitter()

// ===== CONFIGURATION =====
const IS_LIVE = false  // Change this to switch between live and test - SET TO FALSE FOR DEVELOPMENT

// URLs
const LIVE_URL = 'https://movesai.club'
const TEST_URL = 'http://10.26.1.144:8001'  // Updated to match your local backend IP and port

// Get API URL based on config
const getApiUrl = () => {
  if (IS_LIVE) {
    return LIVE_URL
  } else {
    return TEST_URL
  }
}

// Get the base URL
const BASE_URL = getApiUrl()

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
    
    return config
  },
  error => {
    return Promise.reject(error)
  }
)

api.interceptors.response.use(
  response => {
    return response
  },
  error => {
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