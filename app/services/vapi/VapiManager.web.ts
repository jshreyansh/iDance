/**
 * VapiManager.web.ts
 * Vapi integration wrapper class for voice AI - Web implementation
 */

import { Platform, AppState, AppStateStatus } from 'react-native'
import Config from '../../config'

// Import Web SDK only
import VapiWeb from '@vapi-ai/web'

import type {
  VapiState,
  VapiStartOptions,
  VapiEvent,
  IVapiManager,
} from '../../types/vapi.types'

type VapiEventListener = (event: VapiEvent) => void

class VapiManager implements IVapiManager {
  private static instance: VapiManager
  private vapi: any = null
  private eventListeners: Set<VapiEventListener> = new Set()
  private appStateSubscription: any = null

  // UI state
  private state: VapiState = {
    isCallActive: false,
    isUserSpeaking: false,
    isAssistantSpeaking: false,
    isConnecting: false,
    isReady: false,
  }

  // State change callbacks
  private stateChangeCallbacks: Set<(state: VapiState) => void> = new Set()

  // User ID from auth context
  private userId: string = ''

  private constructor() {
    this.setupVapiInstance()
    this.setupAppStateListener()
  }

  static getInstance(): VapiManager {
    if (!VapiManager.instance) {
      VapiManager.instance = new VapiManager()
    }
    return VapiManager.instance
  }

  private setupVapiInstance() {
    // Create Vapi instance with API key
    console.log('Vapi Config (Web):', {
      platform: Platform.OS,
      apiKey: Config.vapi.apiKey ? `${Config.vapi.apiKey.substring(0, 10)}...` : 'MISSING',
      assistantId: Config.vapi.assistantId || 'MISSING'
    })
    this.vapi = new VapiWeb(Config.vapi.apiKey)

    // Set up event listeners
    this.setupEventListeners()
  }

  private setupEventListeners() {
    if (!this.vapi) return

    // Call start event
    this.vapi.on('call-start', () => {
      console.log('Call started')
    })

    // Call end event
    this.vapi.on('call-end', () => {
      console.log('Call ended')
      this.updateState({
        isCallActive: false,
        isUserSpeaking: false,
        isAssistantSpeaking: false,
        isConnecting: false,
        isReady: false,
      })
    })

    // Speech start event (assistant speaking)
    this.vapi.on('speech-start', () => {
      this.updateState({ isAssistantSpeaking: true })
    })

    // Speech end event (assistant stopped speaking)
    this.vapi.on('speech-end', () => {
      this.updateState({ isAssistantSpeaking: false })
    })

    // Error handling
    this.vapi.on('error', (error: any) => {
      console.error('Vapi error:', error)
      this.updateState({
        isConnecting: false,
        isCallActive: false,
        isReady: false,
      })
    })

    // Message/transcript events
    this.vapi.on('message', (message: any) => {
      console.log('Vapi message:', message)

      // Handle transcript or other messages
      if (message.type === 'transcript') {
        // Show user speaking animation
        this.updateState({ isUserSpeaking: true })

        // Add a natural delay before ending user speaking state
        setTimeout(() => {
          this.updateState({ isUserSpeaking: false })
        }, 1000)

        // Notify listeners
        this.notifyListeners({
          type: 'transcript',
          transcript: message.transcript || message.text || '',
          role: message.role || 'user',
        })
      }
    })
  }

  private setupAppStateListener() {
    // Listen to app state changes
    this.appStateSubscription = AppState.addEventListener(
      'change',
      this.handleAppStateChange,
    )
  }

  private handleAppStateChange = (nextAppState: AppStateStatus) => {
    if (nextAppState === 'background' || nextAppState === 'inactive') {
      // App going to background - optionally end call
    } else if (nextAppState === 'active') {
      // App coming to foreground
    }
  }

  private updateState(updates: Partial<VapiState>) {
    this.state = { ...this.state, ...updates }
    this.notifyStateChange()
  }

  private notifyStateChange() {
    this.stateChangeCallbacks.forEach((callback) => {
      callback({ ...this.state })
    })
  }

  private notifyListeners(event: VapiEvent) {
    this.eventListeners.forEach((listener) => {
      listener(event)
    })
  }

  // Public API

  onStateChange(callback: (state: VapiState) => void): () => void {
    this.stateChangeCallbacks.add(callback)
    return () => {
      this.stateChangeCallbacks.delete(callback)
    }
  }

  addEventListener(listener: VapiEventListener): () => void {
    this.eventListeners.add(listener)
    return () => {
      this.eventListeners.delete(listener)
    }
  }

  getState(): VapiState {
    return { ...this.state }
  }

  setUserId(userId: string) {
    this.userId = userId
  }

  async startCall(options?: VapiStartOptions): Promise<void> {
    if (this.state.isCallActive || !this.vapi) return

    this.updateState({
      isReady: false,
      isConnecting: true,
      isCallActive: true,
    })

    await new Promise(resolve => setTimeout(resolve, 1500))

    this.updateState({
      isConnecting: false,
      isReady: true,
    })

    console.log('Starting call with options:', {
      platform: 'web',
      assistantId: options?.assistantId || Config.vapi.assistantId,
      userId: this.userId
    })

    try {
      const assistantId = options?.assistantId || Config.vapi.assistantId

      // Web SDK: vapi.start(assistantId, assistantOverrides)
      const assistantOverrides = {
        ...options?.assistantOverrides,
        variableValues: {
          user_id: this.userId,
          ...options?.assistantOverrides?.variableValues,
        },
      }
      await this.vapi.start(assistantId, assistantOverrides)
    } catch (error) {
      console.error('Failed to start call:', error)
      this.updateState({
        isConnecting: false,
        isCallActive: false,
        isReady: false,
      })
      throw error
    }
  }

  async endCall(): Promise<void> {
    if (!this.vapi) return

    this.updateState({
      isConnecting: false,
      isReady: false,
    })

    try {
      await this.vapi.stop()
      this.updateState({
        isCallActive: false,
        isUserSpeaking: false,
        isAssistantSpeaking: false,
      })
    } catch (error) {
      console.error('Failed to end call:', error)
      this.updateState({
        isCallActive: false,
        isUserSpeaking: false,
        isAssistantSpeaking: false,
        isConnecting: false,
        isReady: false,
      })
      throw error
    }
  }

  setMuted(muted: boolean) {
    if (!this.vapi) return
    this.vapi.setMuted(muted)
  }

  sendMessage(message: any) {
    if (!this.vapi) return
    this.vapi.send(message)
  }

  activateVoiceCompanion() {
    console.log('Voice companion activated and ready (Web)')
  }

  async startVoiceCompanion(options?: VapiStartOptions): Promise<void> {
    if (!this.state.isCallActive && !this.state.isConnecting) {
      await this.startCall(options)
    }
  }

  async deactivateVoiceCompanion(): Promise<void> {
    if (this.state.isCallActive || this.state.isConnecting) {
      await this.endCall()
    }
  }

  cleanup() {
    if (this.appStateSubscription) {
      this.appStateSubscription.remove()
    }
    this.eventListeners.clear()
    this.stateChangeCallbacks.clear()
  }
}

// Export singleton instance
export default VapiManager.getInstance()
