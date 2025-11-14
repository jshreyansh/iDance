/**
 * VapiContext.tsx
 * React Context for Vapi Voice AI state management
 */

import React, { createContext, FC, PropsWithChildren, useContext, useEffect, useState } from 'react'
import VapiManager from '../services/vapi/VapiManager'
import type { VapiState, VapiStartOptions } from '../types/vapi.types'
import { useAuth } from './AuthContext'

export interface VapiContextType extends VapiState {
  startCall: (options?: VapiStartOptions) => Promise<void>
  endCall: () => Promise<void>
  setMuted: (muted: boolean) => void
  sendMessage: (message: any) => void
  activateVoiceCompanion: () => void
  deactivateVoiceCompanion: () => Promise<void>
  startVoiceCompanion: (options?: VapiStartOptions) => Promise<void>
  addEventListener: (listener: (event: import('../types/vapi.types').VapiEvent) => void) => () => void
}

const VapiContext = createContext<VapiContextType | null>(null)

export interface VapiProviderProps {
  /**
   * Auto-activate voice companion when user is authenticated
   * Default: false
   */
  autoActivate?: boolean
}

export const VapiProvider: FC<PropsWithChildren<VapiProviderProps>> = ({
  children,
  autoActivate = false,
}) => {
  const { user, isAuthenticated } = useAuth()

  // Local state synced with VapiManager
  const [state, setState] = useState<VapiState>({
    isCallActive: false,
    isUserSpeaking: false,
    isAssistantSpeaking: false,
    isConnecting: false,
    isReady: false,
  })

  // Subscribe to VapiManager state changes
  useEffect(() => {
    const unsubscribe = VapiManager.onStateChange((newState) => {
      setState(newState)
    })

    // Initialize state
    setState(VapiManager.getState())

    return unsubscribe
  }, [])

  // Update VapiManager with user ID when authenticated
  useEffect(() => {
    if (isAuthenticated && user?.id) {
      VapiManager.setUserId(user.id)

      // Optionally auto-activate voice companion
      if (autoActivate) {
        VapiManager.activateVoiceCompanion()
      }
    }
  }, [isAuthenticated, user?.id, autoActivate])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      VapiManager.cleanup()
    }
  }, [])

  const value: VapiContextType = {
    ...state,
    startCall: VapiManager.startCall.bind(VapiManager),
    endCall: VapiManager.endCall.bind(VapiManager),
    setMuted: VapiManager.setMuted.bind(VapiManager),
    sendMessage: VapiManager.sendMessage.bind(VapiManager),
    activateVoiceCompanion: VapiManager.activateVoiceCompanion.bind(VapiManager),
    deactivateVoiceCompanion: VapiManager.deactivateVoiceCompanion.bind(VapiManager),
    startVoiceCompanion: VapiManager.startVoiceCompanion.bind(VapiManager),
    addEventListener: VapiManager.addEventListener.bind(VapiManager),
  }

  return <VapiContext.Provider value={value}>{children}</VapiContext.Provider>
}

/**
 * Hook to access Vapi context
 */
export const useVapi = () => {
  const context = useContext(VapiContext)
  if (!context) {
    throw new Error('useVapi must be used within a VapiProvider')
  }
  return context
}
