import { useAuth } from '@/context/AuthContext'
import { GuestService } from '@/services/guestService'

export const useGuestAuth = () => {
  const { authToken, isAuthenticated } = useAuth()
  
  const isGuest = GuestService.isGuestToken(authToken)
  
  return {
    isGuest,
    isAuthenticated: isAuthenticated || isGuest,
    isRegularUser: isAuthenticated && !isGuest,
    authToken,
  }
}
