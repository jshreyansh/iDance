import { useCallback } from "react"
import * as Google from "expo-auth-session/providers/google"
import * as WebBrowser from "expo-web-browser"
import { Platform, Alert } from "react-native"
import Config from "@/config"
import { googleLogin } from "@/infra/api/endpoints/auth.api"
import { useAuth } from "@/context/AuthContext"
import { saveToken, saveUserData } from "@/infra/storage/tokenStorage"

// This is required for web
if (Platform.OS === "web") {
  WebBrowser.maybeCompleteAuthSession()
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

  // Use iOS-specific configuration for native authentication
  const [request, response, promptAsync] = Google.useAuthRequest({
    iosClientId: Config.googleAuth.iosClientId,
    androidClientId: Config.googleAuth.androidClientId,
    // For iOS clients, we primarily use iosClientId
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

  const handleGoogleSignIn = useCallback(async (): Promise<GoogleAuthResponse> => {
    try {
      // Trigger Google OAuth
      const result = await promptAsync()
      
      if (result?.type === 'success') {
        // Debug: Log the full OAuth response
        console.log('🔍 Full OAuth result:', JSON.stringify(result, null, 2))
        
        // Extract tokens from various possible locations in the response
        const authentication = result.authentication || {}
        const params = result.params || {}
        
                        // For iOS OAuth clients, check for direct tokens first (no manual exchange needed)
        console.log('🔍 Checking for direct tokens from iOS OAuth client...')
        
        // iOS clients should provide tokens directly in authentication object
        if (result.authentication) {
          console.log('✅ Found authentication object from iOS client')
          
          const id_token = result.authentication.idToken || result.authentication.id_token
          const access_token = result.authentication.accessToken || result.authentication.access_token
          
          if (id_token) {
            console.log('✅ Found ID token from iOS authentication')
            
            // Send tokens to backend
            const response = await googleLogin({
              idToken: id_token,
              accessToken: access_token || "",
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
              }
              
              await saveUserData(userData)
              setAuthEmail(userData.email)
              setUser(userData)
              
              return { 
                success: true, 
                user: userData 
              }
            }
          }
        }
        
        // If we got a code but no direct tokens, iOS client might need refresh
        if (result.params?.code && !result.authentication) {
          console.log('⚠️ Got authorization code but no direct tokens. iOS client may need app rebuild.')
        }
        
        // Try multiple property names for ID token (direct token flow)
        const id_token = 
          authentication.idToken || 
          authentication.id_token ||
          params.id_token ||
          params.idToken ||
          result.id_token ||
          result.idToken
          
        // Try multiple property names for access token  
        const access_token = 
          authentication.accessToken ||
          authentication.access_token ||
          params.access_token ||
          params.accessToken ||
          result.access_token ||
          result.accessToken
        
        console.log('🔍 Extracted tokens:', { 
          id_token: id_token ? 'Found' : 'Missing',
          access_token: access_token ? 'Found' : 'Missing'
        })
        
        // If no ID token but we have access token, try to get user info from Google
        if (!id_token && access_token) {
          console.log('⚠️ No ID token, but access token available. Fetching user info from Google API...')
          
          try {
            const userInfoResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
              headers: {
                'Authorization': `Bearer ${access_token}`
              }
            })
            
            if (userInfoResponse.ok) {
              const userInfo = await userInfoResponse.json()
              console.log('✅ Got user info from Google API:', userInfo)
              
              // Create a mock ID token payload for backend
              const mockIdTokenData = {
                email: userInfo.email,
                name: userInfo.name,
                picture: userInfo.picture,
                email_verified: userInfo.verified_email
              }
              
              // Send to backend using access token as ID token
              const response = await googleLogin({
                idToken: access_token, // Use access token as fallback
                accessToken: access_token,
              })
              
              if (response.access_token) {
                await saveToken(response.access_token)
                setAuthToken(response.access_token)
                setIsGoogleUser(true)
                
                const userData = {
                  id: response.user_id || userInfo.id,
                  email: response.user.email || userInfo.email,
                  name: response.user.name || userInfo.name,
                  picture: response.user.picture || userInfo.picture,
                  email_verified: response.user.email_verified || userInfo.verified_email,
                }
                
                await saveUserData(userData)
                setAuthEmail(userData.email)
                setUser(userData)
                
                return { 
                  success: true, 
                  user: userData 
                }
              }
            }
          } catch (apiError) {
            console.error('❌ Error fetching user info from Google API:', apiError)
          }
        }
        
        if (!id_token) {
          console.error('❌ Available properties:', {
            authentication: Object.keys(authentication),
            params: Object.keys(params),
            result: Object.keys(result)
          })
          
          return { 
            success: false, 
            error: 'No ID token received from Google' 
          }
        }

        // 🔥 Send to backend matching new API structure
        const response = await googleLogin({
          idToken: id_token,
          accessToken: access_token || "",
        })
        
        // 🔥 Handle new backend response structure
        if (response.access_token) {
          // Save the JWT token from backend
          await saveToken(response.access_token)
          setAuthToken(response.access_token)
          setIsGoogleUser(true)
          
          // Save enhanced user data from backend response
          const userData = {
            id: response.user_id,
            email: response.user.email,
            name: response.user.name,
            picture: response.user.picture,
            email_verified: response.user.email_verified,
            // Extended data
            gender: response.user.gender,
            birthYear: response.user.birthYear,
            phone: response.user.phone,
            location: response.user.location,
          }
          
          await saveUserData(userData)
          setAuthEmail(response.user.email)
          setUser(userData)
          
          return { 
            success: true, 
            user: userData 
          }
        }
        
        return { 
          success: false, 
          error: 'Invalid response from server' 
        }
        
      } else if (result?.type === 'cancel') {
        return { 
          success: false, 
          error: 'User cancelled sign-in' 
        }
      }
      
      return { 
        success: false, 
        error: 'Unknown error occurred' 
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
    }
  }, [promptAsync, setAuthToken, setAuthEmail, setIsGoogleUser, setUser])

  return {
    handleGoogleSignIn,
    isLoading: !request,
  }
} 