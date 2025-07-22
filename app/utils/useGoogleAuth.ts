import { useCallback, useRef } from "react"
import * as Google from "expo-auth-session/providers/google"
import * as WebBrowser from "expo-web-browser"
import * as Crypto from "expo-crypto"
import { Platform, Alert } from "react-native"
import Config from "@/config"
import { googleLogin } from "@/infra/api/endpoints/auth.api"
import { useAuth } from "@/context/AuthContext"
import { saveToken, saveUserData } from "@/infra/storage/tokenStorage"

// This is required for web
if (Platform.OS === "web") {
  WebBrowser.maybeCompleteAuthSession()
}

// PKCE helper functions
const generateRandomString = (length: number): string => {
  const array = new Uint8Array(length)
  const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~'
  for (let i = 0; i < length; i++) {
    array[i] = Math.floor(Math.random() * charset.length)
  }
  return Array.from(array, byte => charset[byte]).join('')
}

const base64URLEncode = (str: string): string => {
  return str.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}

const generateCodeChallenge = async (codeVerifier: string): Promise<string> => {
  const digest = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    codeVerifier,
    { encoding: Crypto.CryptoEncoding.BASE64 }
  )
  // Convert base64 to base64URL (replace + with -, / with _, remove =)
  return digest.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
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
  const codeVerifierRef = useRef<string>('')
  const codeChallengeRef = useRef<string>('')

  // Generate PKCE parameters once when hook initializes
  const initializePKCE = useCallback(async () => {
    if (!codeVerifierRef.current) {
      const codeVerifier = generateRandomString(128)
      const codeChallenge = await generateCodeChallenge(codeVerifier)
      codeVerifierRef.current = codeVerifier
      codeChallengeRef.current = codeChallenge
      console.log('🔐 Initialized PKCE parameters')
    }
  }, [])

  // Use custom PKCE configuration
  const [request, response, promptAsync] = Google.useAuthRequest({
    iosClientId: Config.googleAuth.iosClientId,
    androidClientId: Config.googleAuth.androidClientId,
    webClientId: Config.googleAuth.webClientId,
    scopes: [
      "openid",
      "profile", 
      "email",
    ],
    // Disable automatic PKCE to use our own
    additionalParameters: {
      code_challenge_method: 'S256',
    },
    // Extended scopes (add back after adding test users):
    // "https://www.googleapis.com/auth/user.birthday.read",
    // "https://www.googleapis.com/auth/user.gender.read", 
    // "https://www.googleapis.com/auth/user.phonenumbers.read",
  })

  const handleGoogleSignIn = useCallback(async (): Promise<GoogleAuthResponse> => {
    try {
      console.log('🚀 Starting Google Sign-In...')
      
      // Initialize PKCE parameters
      await initializePKCE()
      
      // Create custom auth request with our PKCE params
      const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
        client_id: Config.googleAuth.webClientId,
        redirect_uri: 'com.idance:/oauthredirect',
        response_type: 'code',
        scope: 'openid profile email',
        code_challenge: codeChallengeRef.current,
        code_challenge_method: 'S256',
        state: Math.random().toString(36).substring(7),
      }).toString()}`
      
      console.log('🔐 Using custom PKCE flow with generated code_challenge')
      
      const result = await WebBrowser.openAuthSessionAsync(authUrl, 'com.idance:/oauthredirect')
      
      console.log('🔍 Auth session result:', JSON.stringify(result, null, 2))
      
      if (result.type === 'success' && result.url) {
        const urlParams = new URLSearchParams(result.url.split('?')[1])
        const code = urlParams.get('code')
        
        if (!code) {
          return { 
            success: false, 
            error: 'No authorization code received' 
          }
        }
        
        console.log('🔄 Got authorization code, exchanging with matching PKCE verifier...')
        
        try {
          // Token exchange with our matching code_verifier
          const tokenExchangeResponse = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
              client_id: Config.googleAuth.webClientId,
              code: code,
              grant_type: 'authorization_code',
              redirect_uri: 'com.idance:/oauthredirect',
              code_verifier: codeVerifierRef.current, // Matching code_verifier
            }).toString(),
          })
          
          const tokenData = await tokenExchangeResponse.json()
          console.log('🔍 Token exchange response:', JSON.stringify(tokenData, null, 2))
          
          if (tokenData.access_token) {
            const access_token = tokenData.access_token
            const id_token = tokenData.id_token
            console.log('✅ Successfully exchanged authorization code with matching PKCE')
            
            console.log('🔥 Sending tokens to backend...')
            console.log('🔍 Tokens being sent:', {
              hasIdToken: !!id_token,
              hasAccessToken: !!access_token
            })

            // 🔥 Send to backend matching new API structure
            const response = await googleLogin({
              idToken: id_token || access_token,
              accessToken: access_token || "",
            })
            
            console.log('🔍 Backend response:', JSON.stringify(response, null, 2))
            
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
              
              console.log('✅ Google Sign-In successful!')
              return { 
                success: true, 
                user: userData 
              }
            }
            
            return { 
              success: false, 
              error: 'Invalid response from server' 
            }
          } else {
            console.error('❌ Token exchange failed:', tokenData)
            return { 
              success: false, 
              error: `Token exchange failed: ${tokenData.error_description || tokenData.error || 'Unknown error'}` 
            }
          }
        } catch (exchangeError: any) {
          console.error('❌ Token exchange error:', exchangeError)
          return { 
            success: false, 
            error: `Token exchange failed: ${exchangeError.message || 'Unknown error'}` 
          }
        }
        
      } else if (result.type === 'cancel') {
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
  }, [initializePKCE, setAuthToken, setAuthEmail, setIsGoogleUser, setUser])

  return {
    handleGoogleSignIn,
    isLoading: !request,
  }
} 