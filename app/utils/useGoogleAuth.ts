import { useCallback, useRef, useState, useEffect } from "react"
import * as Google from "expo-auth-session/providers/google"
import * as WebBrowser from "expo-web-browser"
import { Platform, Alert } from "react-native"
import Config from "@/config"
import { googleLogin } from "@/infra/api/endpoints/auth.api"
import { useAuth } from "@/context/AuthContext"
import { saveToken, saveUserData } from "@/infra/storage/tokenStorage"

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
  const [isLoading, setIsLoading] = useState(false)

  // Use standard Google auth configuration
  const [request, response, promptAsync] = Google.useAuthRequest({
    iosClientId: Config.googleAuth.iosClientId,
    androidClientId: Config.googleAuth.androidClientId,
    webClientId: Config.googleAuth.webClientId,
    scopes: [
      "openid",
      "profile", 
      "email",
    ],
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
    if (request) {
      console.log('✅ Google auth request is ready')
      console.log('🔍 Request object:', {
        type: typeof request,
        hasPromptAsync: typeof request.promptAsync === 'function',
      })
    } else {
      console.log('⏳ Google auth request is loading...')
    }
  }, [request])

  const handleGoogleSignIn = useCallback(async (): Promise<GoogleAuthResponse> => {
    setIsLoading(true)
    try {
      console.log('🚀 Starting Google Sign-In...')
      
      // Skip request validation for now and try direct approach
      console.log('🔍 Attempting Google auth without request validation...')
      
      console.log('🔍 Request is ready, proceeding with auth...')
      
      if (Platform.OS === 'web') {
        // Use Google Identity Services for web
        console.log('🌐 Using Google Identity Services for web')
        try {
          // Load Google Identity Services
          await loadGoogleIdentityServices()
          
          if (!window.google) {
            return { success: false, error: 'Google Identity Services not available' }
          }
          
          // Use OAuth2 with ID token request
          const client = window.google.accounts.oauth2.initTokenClient({
            client_id: Config.googleAuth.webClientId,
            scope: 'openid profile email',
            response_type: 'token id_token',
            callback: async (response: any) => {
              console.log('✅ Google Identity Services callback:', response)
              console.log('🔍 Token types:', {
                hasIdToken: !!response.id_token,
                hasAccessToken: !!response.access_token,
                idTokenStarts: response.id_token?.substring(0, 20),
                accessTokenStarts: response.access_token?.substring(0, 20),
              })
              
              if (response.id_token) {
                try {
                  // ✅ CORRECT: Send the ID token
                  const backendResponse = await googleLogin({
                    idToken: response.id_token,        // ✅ ID token (JWT)
                    accessToken: response.access_token || response.id_token,
                  })
                  
                  if (backendResponse.access_token) {
                    await saveToken(backendResponse.access_token)
                    setAuthToken(backendResponse.access_token)
                    setIsGoogleUser(true)
                    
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
                    
                    // Resolve the promise with success
                    if ((window as any).googleAuthResolve) {
                      (window as any).googleAuthResolve({ success: true, user: userData })
                    }
                  } else {
                    if ((window as any).googleAuthResolve) {
                      (window as any).googleAuthResolve({ success: false, error: 'Backend authentication failed' })
                    }
                  }
                } catch (error: any) {
                  console.error('❌ Backend auth error:', error)
                  if ((window as any).googleAuthResolve) {
                    (window as any).googleAuthResolve({ success: false, error: `Backend auth failed: ${error.message}` })
                  }
                }
                              } else {
                  console.error('❌ Missing ID token:', {
                    hasIdToken: !!response.id_token,
                    hasAccessToken: !!response.access_token,
                  })
                  if ((window as any).googleAuthResolve) {
                    (window as any).googleAuthResolve({ 
                      success: false, 
                      error: 'Missing ID token. Please try again.' 
                    })
                  }
                }
            },
          })
          
          // Request tokens
          client.requestAccessToken()
          
          // Return a promise that will be resolved by the callback
          return new Promise<GoogleAuthResponse>((resolve) => {
            // Store the resolve function to be called by the callback
            ;(window as any).googleAuthResolve = resolve
          })
        } catch (error: any) {
          console.error('❌ Google Identity Services error:', error)
          return { success: false, error: `Google Identity Services failed: ${error.message}` }
        }
      } else {
        // Mobile flow (use standard Expo Google auth)
        console.log('📱 Using Expo Google auth for mobile')
        try {
          const result = await promptAsync()
          console.log('🔍 Mobile auth result:', result)
          
          if (result.type === 'success' && result.authentication) {
            const { authentication } = result
            console.log('✅ Mobile Google Sign-In successful!')
            
            // Send tokens to backend
            console.log('🔍 Mobile tokens:', {
              hasIdToken: !!authentication.idToken,
              hasAccessToken: !!authentication.accessToken,
              idTokenStarts: authentication.idToken?.substring(0, 20),
              accessTokenStarts: authentication.accessToken?.substring(0, 20),
            })
            
            const response = await googleLogin({
              idToken: authentication.idToken || authentication.accessToken,
              accessToken: authentication.accessToken || "",
            })
            
            if (response.access_token) {
              await saveToken(response.access_token)
              setAuthToken(response.access_token)
              setIsGoogleUser(true)
              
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
      }, [setAuthToken, setAuthEmail, setIsGoogleUser, setUser])

  return {
    handleGoogleSignIn,
    isLoading: isLoading || !request,
  }
} 