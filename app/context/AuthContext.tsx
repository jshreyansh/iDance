import { createContext, FC, PropsWithChildren, useCallback, useContext, useMemo, useEffect } from "react"
import { useMMKVString, useMMKVObject } from "react-native-mmkv"
import { removeUserData } from '@/infra/storage/tokenStorage'
import { authEventEmitter } from '@/infra/api/api'
import { identifyUser, resetUser } from '@/services/analytics/amplitude'

// Enhanced user interface matching backend
export interface User {
  id: string
  email: string
  name?: string
  picture?: string
  email_verified: boolean
  // Extended data
  gender?: string
  birthYear?: number
  phone?: string
  location?: {
    city?: string
    country?: string
  }
}

export type AuthContextType = {
  isAuthenticated: boolean
  authToken?: string
  authEmail?: string
  user?: User
  setAuthToken: (token?: string) => void
  setAuthEmail: (email: string) => void
  setUser: (user: User) => void
  logout: () => void
  validationError: string
  isGoogleUser: boolean
  setIsGoogleUser: (isGoogle: boolean) => void
}

export const AuthContext = createContext<AuthContextType | null>(null)

export interface AuthProviderProps {}

export const AuthProvider: FC<PropsWithChildren<AuthProviderProps>> = ({ children }) => {
  const [authToken, setAuthToken] = useMMKVString("AuthProvider.authToken")
  const [authEmail, setAuthEmail] = useMMKVString("AuthProvider.authEmail")
  const [isGoogleUser, setIsGoogleUser] = useMMKVString("AuthProvider.isGoogleUser")
  const [user, setUser] = useMMKVObject<User>("AuthProvider.user")

  const logout = useCallback(() => {
    setAuthToken(undefined)
    setAuthEmail("")
    setIsGoogleUser("false")
    setUser(undefined)
    removeUserData()
    // Reset Amplitude user identity on logout
    resetUser()
    // Note: Navigation will be handled automatically by the Stack Navigator
    // based on the isAuthenticated value changing to false
  }, [setAuthToken, setAuthEmail, setIsGoogleUser, setUser])

  // Listen for global logout event
  useEffect(() => {
    const handler = () => logout()
    authEventEmitter.on('logout', handler)
    return () => {
      authEventEmitter.off('logout', handler)
    }
  }, [logout])

  // Identify user in Amplitude when they log in
  useEffect(() => {
    if (user && user.id) {
      // Build properties object with only defined values
      const properties: Record<string, any> = {
        email: user.email,
        email_verified: user.email_verified,
        isGoogleUser: isGoogleUser === "true",
      }

      // Add optional properties only if they exist
      if (user.name) properties.name = user.name
      if (user.gender) properties.gender = user.gender
      if (user.birthYear) properties.birthYear = user.birthYear
      if (user.phone) properties.phone = user.phone
      if (user.location?.city) properties.city = user.location.city
      if (user.location?.country) properties.country = user.location.country

      identifyUser(user.id, properties)
    }
  }, [user, isGoogleUser])

  const validationError = useMemo(() => {
    if (!authEmail || authEmail.length === 0) return "can't be blank"
    if (authEmail.length < 6) return "must be at least 6 characters"
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authEmail)) return "must be a valid email address"
    return ""
  }, [authEmail])

  const setIsGoogleUserHelper = useCallback((isGoogle: boolean) => {
    setIsGoogleUser(isGoogle ? "true" : "false")
  }, [setIsGoogleUser])

  const value = {
    isAuthenticated: !!authToken,
    authToken,
    authEmail,
    user,
    setAuthToken,
    setAuthEmail,
    setUser,
    logout,
    validationError,
    isGoogleUser: isGoogleUser === "true",
    setIsGoogleUser: setIsGoogleUserHelper,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) throw new Error("useAuth must be used within an AuthProvider")
  return context
}
