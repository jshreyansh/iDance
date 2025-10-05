/**
 * Vapi Voice AI Type Definitions
 */

export interface VapiConfig {
  apiKey: string
  assistantId: string
}

export interface VapiState {
  isCallActive: boolean
  isUserSpeaking: boolean
  isAssistantSpeaking: boolean
  isConnecting: boolean
  isReady: boolean
}

export interface VapiAssistantOverrides {
  variableValues?: {
    user_id?: string
    [key: string]: any
  }
  [key: string]: any
}

export interface VapiAssistant {
  id?: string
  variableValues?: {
    user_id?: string
    [key: string]: any
  }
  [key: string]: any
}

export interface VapiStartOptions {
  assistantId?: string
  assistantOverrides?: VapiAssistantOverrides
  assistant?: VapiAssistant
}

export interface VapiTranscriptEvent {
  type: 'transcript'
  transcript: string
  role: 'user' | 'assistant'
}

export interface VapiSpeechUpdateEvent {
  type: 'speech-update'
  status: 'started' | 'stopped'
}

export interface VapiVolumeEvent {
  type: 'volume-level'
  volume: number
}

export interface VapiErrorEvent {
  type: 'error'
  error: Error
}

export type VapiEvent =
  | VapiTranscriptEvent
  | VapiSpeechUpdateEvent
  | VapiVolumeEvent
  | VapiErrorEvent
  | { type: 'call-start' }
  | { type: 'call-end' }
  | { type: 'speech-start' }
  | { type: 'speech-end' }
  | { type: 'message' }

export interface IVapiManager {
  startCall: () => Promise<void>
  endCall: () => Promise<void>
  activateVoiceCompanion: () => void
  deactivateVoiceCompanion: () => void
  setMuted: (muted: boolean) => void
  sendMessage: (message: any) => void
}
