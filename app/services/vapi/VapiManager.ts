/**
 * VapiManager.ts
 * Vapi integration wrapper class for voice AI
 * React Native implementation (for iOS/Android)
 */

import { Platform, AppState, AppStateStatus } from 'react-native'
import Config from '../../config'

// Import React Native SDK only
import VapiNative from '@vapi-ai/react-native'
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

  // Voice activity detection
  private userSpeakingTimeoutRef: NodeJS.Timeout | null = null
  private lastTranscriptTime: number = 0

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
    console.log('Vapi Config (Native):', {
      platform: Platform.OS,
      apiKey: Config.vapi.apiKey ? `${Config.vapi.apiKey.substring(0, 10)}...` : 'MISSING',
      assistantId: Config.vapi.assistantId || 'MISSING'
    })
    this.vapi = new VapiNative(Config.vapi.apiKey)

    // Set up event listeners
    this.setupEventListeners()
  }

  private setupEventListeners() {
    if (!this.vapi) return

    // Call start event
    this.vapi.on('call-start', () => {
      console.log('Call started')
      // Don't update isCallActive here - already set in startCall()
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
      // Only log important messages to reduce noise
      if (message.type === 'transcript' || message.type === 'user-interrupted') {
        console.log('Vapi message:', message)
      }

      // Handle transcript or other messages
      if (message.type === 'transcript') {
        this.lastTranscriptTime = Date.now()
        
        // For user transcripts, show speaking state with smart timeout
        if (message.role === 'user') {
          // Only update state on FINAL transcripts to avoid flickering
          // Partial transcripts come in rapidly and cause UI jitter
          const isFinalTranscript = message.transcriptType === 'final'
          
          if (isFinalTranscript) {
            // Clear any existing timeout
            if (this.userSpeakingTimeoutRef) {
              clearTimeout(this.userSpeakingTimeoutRef)
            }
            
            // Show user speaking
            this.updateState({ isUserSpeaking: true })

            // Use a longer delay to avoid flickering during natural pauses
            // This mimics ChatGPT's VAD behavior - waits 2s to ensure user is really done
            this.userSpeakingTimeoutRef = setTimeout(() => {
              this.updateState({ isUserSpeaking: false })
              this.userSpeakingTimeoutRef = null
            }, 2000) // 2s delay for very patient listening (ChatGPT-style)
          }
        }

        // Notify listeners - but only for FINAL transcripts to avoid spam
        if (message.transcriptType === 'final') {
          this.notifyListeners({
            type: 'transcript',
            transcript: message.transcript || message.text || '',
            role: message.role || 'user',
          })
        }
      }
      
      // Handle interruption events
      if (message.type === 'user-interrupted') {
        // User interrupted AI - immediately stop showing AI as speaking
        this.updateState({ isAssistantSpeaking: false })
      }
      
      // Handle volume level events if available (for better VAD visualization)
      if (message.type === 'volume-level') {
        this.notifyListeners({
          type: 'volume-level',
          volume: message.volume || 0,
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
      // Uncomment if you want to automatically end calls when app goes to background
      // this.deactivateVoiceCompanion()
    } else if (nextAppState === 'active') {
      // App coming to foreground
      // this.activateVoiceCompanion()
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

  /**
   * Subscribe to state changes
   */
  onStateChange(callback: (state: VapiState) => void): () => void {
    this.stateChangeCallbacks.add(callback)
    // Return unsubscribe function
    return () => {
      this.stateChangeCallbacks.delete(callback)
    }
  }

  /**
   * Subscribe to Vapi events
   */
  addEventListener(listener: VapiEventListener): () => void {
    this.eventListeners.add(listener)
    // Return unsubscribe function
    return () => {
      this.eventListeners.delete(listener)
    }
  }

  /**
   * Get current state
   */
  getState(): VapiState {
    return { ...this.state }
  }

  /**
   * Set user ID (call this after authentication)
   */
  setUserId(userId: string) {
    this.userId = userId
  }

  /**
   * Start a voice call
   */
  async startCall(options?: VapiStartOptions): Promise<void> {
    if (this.state.isCallActive || !this.vapi) return

    // Update UI state immediately
    this.updateState({
      isReady: false,
      isConnecting: true,
      isCallActive: true,
    })

    // Add a realistic delay for premium feel
    await new Promise(resolve => setTimeout(resolve, 1500))

    this.updateState({
      isConnecting: false,
      isReady: true,
    })

    console.log('Starting call with options:', {
      platform: Platform.OS,
      assistantId: options?.assistantId || Config.vapi.assistantId,
      userId: this.userId
    })

    // Start the assistant
    try {
      const assistantId = options?.assistantId || Config.vapi.assistantId

      // React Native SDK: vapi.start(assistantId)
      // The React Native SDK just takes assistantId as first parameter
      await this.vapi.start(assistantId)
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

  /**
   * End the current call
   */
  async endCall(): Promise<void> {
    if (!this.vapi) return

    // Update state immediately
    this.updateState({
      isConnecting: false,
      isReady: false,
    })

    try {
      await this.vapi.stop()
      // State will be updated by 'call-end' event
      // But update immediately for UI responsiveness
      this.updateState({
        isCallActive: false,
        isUserSpeaking: false,
        isAssistantSpeaking: false,
      })
    } catch (error) {
      console.error('Failed to end call:', error)
      // Force state update even if stop fails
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

  /**
   * Mute/unmute the microphone
   */
  setMuted(muted: boolean) {
    if (!this.vapi) return
    this.vapi.setMuted(muted)
  }

  /**
   * Send a message to the assistant
   */
  sendMessage(message: any) {
    if (!this.vapi) return
    this.vapi.send(message)
  }

  /**
   * Activate voice companion (prepare for calls)
   * This no longer automatically starts a call
   */
  activateVoiceCompanion() {
    // Prepare the voice companion without starting a call
    console.log('Voice companion activated and ready')
  }

  /**
   * Start voice companion (starts a call)
   */
  async startVoiceCompanion(options?: VapiStartOptions): Promise<void> {
    if (!this.state.isCallActive && !this.state.isConnecting) {
      await this.startCall(options)
    }
  }

  /**
   * Deactivate voice companion (end call if active)
   */
  async deactivateVoiceCompanion(): Promise<void> {
    if (this.state.isCallActive || this.state.isConnecting) {
      await this.endCall()
    }
  }

  /**
   * Cleanup - call when unmounting
   */
  cleanup() {
    if (this.appStateSubscription) {
      this.appStateSubscription.remove()
    }
    if (this.userSpeakingTimeoutRef) {
      clearTimeout(this.userSpeakingTimeoutRef)
    }
    this.eventListeners.clear()
    this.stateChangeCallbacks.clear()
  }
}

// Export singleton instance
export default VapiManager.getInstance()
