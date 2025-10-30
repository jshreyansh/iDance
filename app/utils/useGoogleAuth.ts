import { useCallback, useRef, useState, useEffect } from "react"
import * as Google from "expo-auth-session/providers/google"
import { ResponseType, exchangeCodeAsync } from "expo-auth-session"
import * as WebBrowser from "expo-web-browser"
import { Platform, Alert } from "react-native"
import Config from "@/config"
import { googleLogin } from "@/infra/api/endpoints/auth.api"
import { useAuth } from "@/context/AuthContext"
import { saveToken, saveUserData } from "@/infra/storage/tokenStorage"
import { getExistingTemporarySessionId } from "@/utils/temporarySessionId"
import { cleanupOnboardingData, shouldCleanupOnboardingData } from "@/utils/onboardingCleanup"
import { useEnhancedOnboarding } from "@/context/EnhancedOnboardingContext"
import { saveOnboardingData } from "@/infra/api/endpoints/onboarding.api"

// For web, we'll use Google Identity Services
declare global {
  interface Window {
    google?: any
  }
}

// This is required for web
if (Platform.OS === "web") {
  WebBrowser.maybeCompleteAuthSession()
}

// Load Google Identity Services for web
const loadGoogleIdentityServices = () => {
  if (Platform.OS !== 'web' || window.google) return Promise.resolve()
  
  return new Promise<void>((resolve) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = () => {
      console.log('✅ Google Identity Services loaded')
      resolve()
    }
    script.onerror = () => {
      console.error('❌ Failed to load Google Identity Services')
      resolve()
    }
    document.head.appendChild(script)
  })
}

// Debug function to check Google configuration
const debugGoogleConfig = () => {
  console.log('🔧 Debug Google Config:', {
    platform: Platform.OS,
    hasGoogle: !!window.google,
    hasAccounts: !!(window.google?.accounts),
    hasOAuth2: !!(window.google?.accounts?.oauth2),
    clientId: Config.googleAuth.webClientId,
  })
}

// Enhanced user interface matching backend response
export interface GoogleUser {
  id: string
  email: string
  name?: string
  picture?: string
  email_verified: boolean
  // Extended data from Google
  gender?: string
  birthYear?: number
  phone?: string
  location?: {
    city?: string
    country?: string
  }
}

export interface GoogleAuthResponse {
  success: boolean
  user?: GoogleUser
  error?: string
}

export const useGoogleAuth = () => {
  const { setAuthToken, setAuthEmail, setIsGoogleUser, setUser } = useAuth()
  const { onboardingData, isComplete } = useEnhancedOnboarding()
  const [isLoading, setIsLoading] = useState(false)

  // Use IdToken auth request for iOS (gets tokens directly)
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    iosClientId: Config.googleAuth.iosClientId,
    androidClientId: Config.googleAuth.androidClientId,
    webClientId: Config.googleAuth.webClientId,
    // Extended scopes (add back after adding test users):
    // "https://www.googleapis.com/auth/user.birthday.read",
    // "https://www.googleapis.com/auth/user.gender.read", 
    // "https://www.googleapis.com/auth/user.phonenumbers.read",
  })

  // Debug: Log configuration
  useEffect(() => {
    console.log('🔧 Google Auth Config:', {
      iosClientId: Config.googleAuth.iosClientId,
      androidClientId: Config.googleAuth.androidClientId,
      webClientId: Config.googleAuth.webClientId,
      platform: Platform.OS,
    })
  }, [])

  // Log when request is ready
  useEffect(() => {
    if (request && promptAsync) {
      console.log('✅ Google auth request is ready')
      console.log('🔍 Request object:', {
        hasRequest: !!request,
        hasPromptAsync: typeof promptAsync === 'function',
      })
    } else {
      console.log('⏳ Google auth request is loading...', {
        hasRequest: !!request,
        hasPromptAsync: !!promptAsync
      })
    }
  }, [request, promptAsync])

  const handleGoogleSignIn = useCallback(async (): Promise<GoogleAuthResponse> => {
    setIsLoading(true)
    try {
      console.log('🚀 Starting Google Sign-In...')
      
      if (Platform.OS === 'web') {
        // Use Google Identity Services for web
        console.log('🌐 Using Google Identity Services for web')
        try {
          // Load Google Identity Services
          await loadGoogleIdentityServices()
          
          // Debug configuration
          debugGoogleConfig()
          
          if (!window.google) {
            return { success: false, error: 'Google Identity Services not available' }
          }
          
          if (!window.google.accounts?.oauth2) {
            return { success: false, error: 'Google OAuth2 not available' }
          }
          
          // Use OAuth2 flow with better error handling
          return new Promise<GoogleAuthResponse>((resolve) => {
            // Add timeout to prevent hanging
            const timeout = setTimeout(() => {
              resolve({ success: false, error: 'Authentication timeout. Please try again.' })
            }, 30000) // 30 seconds timeout
            
            const client = window.google.accounts.oauth2.initTokenClient({
              client_id: Config.googleAuth.webClientId,
              scope: 'openid profile email',
              response_type: 'token id_token',
              prompt: 'select_account',
              callback: async (response: any) => {
                clearTimeout(timeout)
                console.log('✅ Google Identity Services callback:', response)
                
                // Check if we have either id_token or access_token
                if (response.id_token || response.access_token) {
                  try {
                    // Use id_token if available, otherwise use access_token
                    const tokenToSend = response.id_token || response.access_token
                    
                    // Get temporary session ID if user completed onboarding
                    const temporarySessionId = getExistingTemporarySessionId()
                    
                    // If user completed onboarding but save failed, retry saving now
                    if (isComplete && temporarySessionId && onboardingData) {
                      try {
                        await saveOnboardingData(onboardingData, temporarySessionId)
                        console.log('✅ Onboarding data saved before Google sign-in')
                      } catch (saveError) {
                        console.error('⚠️ Failed to save onboarding data before Google sign-in, will retry on backend:', saveError)
                      }
                    }
                    
                    const googleLoginPayload: { idToken: string; accessToken: string; temporary_session_id?: string } = {
                      idToken: tokenToSend,
                      accessToken: response.access_token || tokenToSend,
                    }
                    
                    // Include temporary_session_id if available
                    if (temporarySessionId) {
                      googleLoginPayload.temporary_session_id = temporarySessionId
                    }
                    
                    const backendResponse = await googleLogin(googleLoginPayload)
                    
                    if (backendResponse.access_token) {
                      await saveToken(backendResponse.access_token)
                      setAuthToken(backendResponse.access_token)
                      setIsGoogleUser(true)
                      
                      // Handle onboarding migration response
                      const migrationStatus = backendResponse.onboarding_status
                      if (migrationStatus && shouldCleanupOnboardingData(migrationStatus)) {
                        cleanupOnboardingData()
                        console.log(`✅ Onboarding data migration: ${migrationStatus}`)
                      }
                      
                      const userData = {
                        id: backendResponse.user_id,
                        email: backendResponse.user.email,
                        name: backendResponse.user.name,
                        picture: backendResponse.user.picture,
                        email_verified: backendResponse.user.email_verified,
                        gender: backendResponse.user.gender,
                        birthYear: backendResponse.user.birthYear,
                        phone: backendResponse.user.phone,
                        location: backendResponse.user.location,
                      }
                      
                      await saveUserData(userData)
                      setAuthEmail(backendResponse.user.email)
                      setUser(userData)

                      resolve({ success: true, user: userData })
                    } else {
                      resolve({ success: false, error: 'Backend authentication failed' })
                    }
                  } catch (error: any) {
                    console.error('❌ Backend auth error:', error)
                    resolve({ success: false, error: `Backend auth failed: ${error.message}` })
                  }
                } else {
                  console.error('❌ Missing both ID token and access token')
                  resolve({ success: false, error: 'Missing authentication tokens. Please try again.' })
                }
              },
            })
            
            // Request tokens
            client.requestAccessToken()
          })
        } catch (error: any) {
          console.error('❌ Google Identity Services error:', error)
          return { success: false, error: `Google Identity Services failed: ${error.message}` }
        }
      } else {
        // Mobile flow (use standard Expo Google auth)
        console.log('📱 Using Expo Google auth for mobile')
        
        // Check if request and promptAsync are ready
        if (!request || !promptAsync) {
          console.log('⚠️ Google auth not ready yet:', {
            hasRequest: !!request,
            hasPromptAsync: !!promptAsync
          })
          return { success: false, error: 'Google authentication is loading. Please wait a moment and try again.' }
        }
        
        try {
          console.log('📲 Calling promptAsync...')
          const result = await promptAsync()
          console.log('🔍 Mobile auth result:', result)
          
          if (result.type === 'success') {
            console.log('✅ Mobile Google Sign-In successful!')
            console.log('🔍 Result params:', result.params)
            
            // Check if we got id_token directly
            let idToken = result.params?.id_token
            
            // If no id_token, we got a code - exchange it for tokens using Expo's helper
            if (!idToken && result.params?.code && request) {
              const code = result.params.code
              console.log('🔄 Got authorization code, exchanging for tokens...')
              console.log('📝 Code:', code.substring(0, 20) + '...')
              
              try {
                // Use Expo's exchangeCodeAsync which handles PKCE automatically
                const tokenResponse = await exchangeCodeAsync(
                  {
                    clientId: Config.googleAuth.iosClientId,
                    code: code,
                    redirectUri: 'com.shreyansh.imove:/oauthredirect',
                    extraParams: {
                      code_verifier: request.codeVerifier || '',
                    },
                  },
                  {
                    tokenEndpoint: 'https://oauth2.googleapis.com/token',
                  }
                )
                
                console.log('✅ Token exchange response:', {
                  hasIdToken: !!tokenResponse.idToken,
                  hasAccessToken: !!tokenResponse.accessToken,
                })
                
                if (tokenResponse.idToken) {
                  idToken = tokenResponse.idToken
                  console.log('✅ Got ID token from code exchange')
                } else {
                  console.error('❌ No ID token in exchange response')
                  return { success: false, error: 'Failed to get ID token from code exchange' }
                }
              } catch (exchangeError: any) {
                console.error('❌ Code exchange error:', exchangeError)
                return { success: false, error: `Failed to exchange authorization code: ${exchangeError.message}` }
              }
            }
            
            if (!idToken) {
              console.error('❌ No ID token available')
              return { success: false, error: 'No ID token received from Google' }
            }
            
            console.log('✅ Got ID token:', idToken.substring(0, 20) + '...')
            
            // Get temporary session ID if user completed onboarding
            const temporarySessionId = getExistingTemporarySessionId()
            
            // If user completed onboarding but save failed, retry saving now
            if (isComplete && temporarySessionId && onboardingData) {
              try {
                await saveOnboardingData(onboardingData, temporarySessionId)
                console.log('✅ Onboarding data saved before Google sign-in')
              } catch (saveError) {
                console.error('⚠️ Failed to save onboarding data before Google sign-in, will retry on backend:', saveError)
              }
            }
            
            const googleLoginPayload: { idToken: string; accessToken: string; temporary_session_id?: string } = {
              idToken: idToken,
              accessToken: result.params?.access_token || "",
            }
            
            // Include temporary_session_id if available
            if (temporarySessionId) {
              googleLoginPayload.temporary_session_id = temporarySessionId
            }
            
            // Send ID token to backend
            const response = await googleLogin(googleLoginPayload)
            
            if (response.access_token) {
              await saveToken(response.access_token)
              setAuthToken(response.access_token)
              setIsGoogleUser(true)
              
              // Handle onboarding migration response
              const migrationStatus = response.onboarding_status
              if (migrationStatus && shouldCleanupOnboardingData(migrationStatus)) {
                cleanupOnboardingData()
                console.log(`✅ Onboarding data migration: ${migrationStatus}`)
              }
              
              const userData = {
                id: response.user_id,
                email: response.user.email,
                name: response.user.name,
                picture: response.user.picture,
                email_verified: response.user.email_verified,
                gender: response.user.gender,
                birthYear: response.user.birthYear,
                phone: response.user.phone,
                location: response.user.location,
              }
              
              await saveUserData(userData)
              setAuthEmail(response.user.email)
              setUser(userData)
              
              return { success: true, user: userData }
            } else {
              return { success: false, error: 'Backend authentication failed' }
            }
          } else {
            return { success: false, error: 'Google Sign-In cancelled or failed' }
          }
        } catch (error: any) {
          console.error('❌ Mobile Google auth error:', error)
          return { success: false, error: `Google auth failed: ${error.message}` }
        }
      }
      
    } catch (error: any) {
      console.error('Google Sign-In Error:', error)
      
      // Enhanced error handling matching backend responses
      let errorMessage = 'Sign-in failed'
      
      if (error.response?.status === 401) {
        errorMessage = 'Invalid Google token'
      } else if (error.response?.status === 500) {
        errorMessage = 'Server configuration error'
      } else if (error.response?.status === 422) {
        errorMessage = 'Missing required fields'
      } else if (error.response?.data?.detail) {
        errorMessage = error.response.data.detail
      }
      
      return { 
        success: false, 
        error: errorMessage 
      }
    } finally {
      setIsLoading(false)
    }
  }, [request, promptAsync, setAuthToken, setAuthEmail, setIsGoogleUser, setUser, isComplete, onboardingData])

  // Test function to debug Google configuration
  const testGoogleConfig = useCallback(async () => {
    console.log('🧪 Testing Google Configuration...')
    debugGoogleConfig()
    
    if (Platform.OS === 'web') {
      await loadGoogleIdentityServices()
      debugGoogleConfig()
    }
    
    return {
      platform: Platform.OS,
      hasGoogle: !!window.google,
      hasAccounts: !!(window.google?.accounts),
      hasOAuth2: !!(window.google?.accounts?.oauth2),
      clientId: Config.googleAuth.webClientId,
    }
  }, [])

  return {
    handleGoogleSignIn,
    testGoogleConfig,
    isLoading: isLoading || !request,
  }
} 