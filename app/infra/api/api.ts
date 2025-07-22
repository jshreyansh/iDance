import axios from 'axios'

// Define base URLs for test and live environments
const BASE_URLS = {
  test: 'http://127.0.0.1:8000',
  live: 'https://your-live-api-url.com', // Replace with your live URL
}

// Set the current environment ('test' or 'live')
const ENV = 'test'

export const api = axios.create({
  baseURL: BASE_URLS[ENV],
  timeout: 10000,
})

// Example: Test the health endpoint
export const testHealth = async () => {
  try {
    const response = await api.get('/user/health')
    return response.data
  } catch (error: any) {
    return { error: error?.message || 'Unknown error' }
  }
} 