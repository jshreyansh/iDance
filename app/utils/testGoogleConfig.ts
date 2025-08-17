import { Platform } from 'react-native'
import Config from '@/config'

// Debug function to check Google configuration
export const debugGoogleConfig = () => {
  console.log('🔧 Debug Google Config:', {
    platform: Platform.OS,
    hasGoogle: !!(typeof window !== 'undefined' && window.google),
    hasAccounts: !!(typeof window !== 'undefined' && window.google?.accounts),
    hasOAuth2: !!(typeof window !== 'undefined' && window.google?.accounts?.oauth2),
    clientId: Config.googleAuth.webClientId,
    iosClientId: Config.googleAuth.iosClientId,
    androidClientId: Config.googleAuth.androidClientId,
  })
}

// Test Google Identity Services loading
export const testGoogleIdentityServices = async () => {
  if (Platform.OS !== 'web') {
    return { success: false, error: 'Not on web platform' }
  }

  try {
    // Check if already loaded
    if (window.google) {
      console.log('✅ Google Identity Services already loaded')
      return { success: true, google: window.google }
    }

    // Load Google Identity Services
    return new Promise<{ success: boolean; google?: any; error?: string }>((resolve) => {
      const script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.defer = true
      script.onload = () => {
        console.log('✅ Google Identity Services loaded successfully')
        resolve({ success: true, google: window.google })
      }
      script.onerror = () => {
        console.error('❌ Failed to load Google Identity Services')
        resolve({ success: false, error: 'Failed to load Google Identity Services' })
      }
      document.head.appendChild(script)
    })
  } catch (error: any) {
    console.error('❌ Error testing Google Identity Services:', error)
    return { success: false, error: error.message }
  }
}

// Test OAuth2 client initialization
export const testOAuth2Client = async () => {
  const googleTest = await testGoogleIdentityServices()
  
  if (!googleTest.success || !googleTest.google) {
    return { success: false, error: 'Google Identity Services not available' }
  }

  try {
    const client = googleTest.google.accounts.oauth2.initTokenClient({
      client_id: Config.googleAuth.webClientId,
      scope: 'openid profile email',
      response_type: 'token id_token',
      callback: (response: any) => {
        console.log('✅ OAuth2 client test callback:', response)
      },
    })

    console.log('✅ OAuth2 client initialized successfully')
    return { success: true, client }
  } catch (error: any) {
    console.error('❌ Error initializing OAuth2 client:', error)
    return { success: false, error: error.message }
  }
}

// Run all tests
export const runGoogleAuthTests = async () => {
  console.log('🧪 Running Google Auth Tests...')
  
  const results = {
    config: debugGoogleConfig(),
    identityServices: await testGoogleIdentityServices(),
    oauth2Client: await testOAuth2Client(),
  }
  
  console.log('📊 Test Results:', results)
  return results
} 