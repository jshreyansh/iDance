import { testGoogleConfig } from '@/infra/api/endpoints/auth.api'

export const testBackendConfiguration = async () => {
  try {
    const config = await testGoogleConfig()
    console.log('Backend Configuration Test:', config)
    
    return {
      success: true,
      config: config,
      message: 'Backend is properly configured'
    }
  } catch (error: any) {
    console.error('Backend configuration test failed:', error)
    
    return {
      success: false,
      error: error.response?.data?.detail || error.message,
      message: 'Backend configuration needs attention'
    }
  }
}

// Usage example:
// const testResult = await testBackendConfiguration()
// console.log(testResult)

// Manual curl test command for backend:
// curl http://localhost:8000/auth/google/test 