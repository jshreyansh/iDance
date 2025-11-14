import { useCallback, useEffect, useRef, useState } from 'react'

import { useVapi } from '@/context/VapiContext'
import type { VapiEvent } from '@/types/vapi.types'

/**
 * Voice session states mirroring ChatGPT/Grok voice mode UX
 */
export type VoiceSessionState = 
  | 'idle'           // No active session
  | 'connecting'     // Establishing connection
  | 'listening'      // Ready and listening for user input
  | 'user-speaking'  // User is actively speaking
  | 'processing'     // AI is processing user's speech
  | 'ai-speaking'    // AI is responding
  | 'error'          // Error state

interface UsePracticeVoiceAssistantOptions {
  enabled: boolean
  paused: boolean
  muted: boolean
  onTogglePause: () => void
  onToggleMute: () => void
  videoVolume?: number
  onVideoVolumeChange?: (volume: number) => void
}

interface UsePracticeVoiceAssistantResult {
  // Core VAPI state
  isCallActive: boolean
  isConnecting: boolean
  isUserSpeaking: boolean
  isAssistantSpeaking: boolean
  
  // Enhanced session state
  sessionState: VoiceSessionState
  
  // Controls
  toggleVoiceAssistant: () => Promise<void>
  stopVoiceAssistant: () => Promise<void>
  
  // Video audio ducking
  shouldDuckVideoAudio: boolean
  duckingLevel: number // 0-1, where 1 is full volume
}

/**
 * Enhanced voice assistant hook with ChatGPT/Grok-level UX
 * 
 * Features:
 * - Proper state machine for voice interaction
 * - Audio ducking when AI speaks (lowers video to 10% when AI responds)
 * - Smart VAD (Voice Activity Detection) with 1.5s patience buffer
 * - Natural conversation without accidental command triggers
 * - Interruption support
 * - Graceful error recovery
 * 
 * Note: Video control commands are DISABLED by default to prevent accidental
 * triggers during conversation. Users should ask the AI questions about dance.
 * To enable video commands, set ENABLE_VIDEO_COMMANDS = true in the hook.
 */
export function usePracticeVoiceAssistant({
  enabled,
  paused,
  muted,
  onTogglePause,
  onToggleMute,
  videoVolume = 1.0,
  onVideoVolumeChange,
}: UsePracticeVoiceAssistantOptions): UsePracticeVoiceAssistantResult {
  const {
    isCallActive,
    isConnecting,
    isUserSpeaking,
    isAssistantSpeaking,
    startCall,
    endCall,
    addEventListener,
    setMuted: setVapiMuted,
  } = useVapi()

  // Refs for stable access in callbacks
  const pausedRef = useRef(paused)
  const mutedRef = useRef(muted)
  const onTogglePauseRef = useRef(onTogglePause)
  const onToggleMuteRef = useRef(onToggleMute)
  const videoVolumeRef = useRef(videoVolume)
  const onVideoVolumeChangeRef = useRef(onVideoVolumeChange)
  
  // Track last user speech end for VAD
  const lastUserSpeechEndRef = useRef<number>(0)
  const processingTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  
  // Enhanced session state
  const [sessionState, setSessionState] = useState<VoiceSessionState>('idle')
  
  // Audio ducking state
  const [shouldDuckVideoAudio, setShouldDuckVideoAudio] = useState(false)
  const [duckingLevel, setDuckingLevel] = useState(1.0)

  // Sync refs
  useEffect(() => {
    pausedRef.current = paused
    mutedRef.current = muted
    onTogglePauseRef.current = onTogglePause
    onToggleMuteRef.current = onToggleMute
    videoVolumeRef.current = videoVolume
    onVideoVolumeChangeRef.current = onVideoVolumeChange
  }, [paused, muted, onTogglePause, onToggleMute, videoVolume, onVideoVolumeChange])

  // State machine: Update session state based on VAPI events
  // Uses refs to prevent re-render loops
  const sessionStateRef = useRef(sessionState)
  useEffect(() => {
    sessionStateRef.current = sessionState
  }, [sessionState])
  
  useEffect(() => {
    if (!isCallActive) {
      setSessionState('idle')
      setShouldDuckVideoAudio(false)
      setDuckingLevel(1.0)
      return
    }

    if (isConnecting) {
      if (sessionStateRef.current !== 'connecting') {
        setSessionState('connecting')
      }
      return
    }

    // When AI is speaking, duck the video audio
    // This is the key to ChatGPT-like experience - AI voice is clear
    if (isAssistantSpeaking) {
      if (sessionStateRef.current !== 'ai-speaking') {
        setSessionState('ai-speaking')
        setShouldDuckVideoAudio(true)
        setDuckingLevel(0.15) // Lower video to 15% when AI speaks (not too quiet)
      }
      
      // Clear any processing timeout
      if (processingTimeoutRef.current) {
        clearTimeout(processingTimeoutRef.current)
        processingTimeoutRef.current = null
      }
      return
    }

    // When user is speaking
    if (isUserSpeaking) {
      if (sessionStateRef.current !== 'user-speaking') {
        setSessionState('user-speaking')
        // Keep video audio at full volume when user speaks
        setShouldDuckVideoAudio(false)
        setDuckingLevel(1.0)
        lastUserSpeechEndRef.current = Date.now()
      }
      
      // Clear any processing timeout
      if (processingTimeoutRef.current) {
        clearTimeout(processingTimeoutRef.current)
        processingTimeoutRef.current = null
      }
      return
    }

    // When neither is speaking, check if we're processing or listening
    const currentState = sessionStateRef.current
    if (currentState === 'user-speaking' || currentState === 'processing') {
      // User just finished speaking, enter processing state briefly
      if (currentState !== 'processing') {
        setSessionState('processing')
        setShouldDuckVideoAudio(false)
        setDuckingLevel(1.0)
      }
      
      // After a brief delay, if AI hasn't started speaking, return to listening
      if (!processingTimeoutRef.current) {
        processingTimeoutRef.current = setTimeout(() => {
          if (!isAssistantSpeaking && isCallActive) {
            setSessionState('listening')
          }
          processingTimeoutRef.current = null
        }, 1000) // Wait 1s before returning to listening state
      }
      return
    }

    // Default listening state when call is active but nobody is speaking
    if (currentState !== 'listening' && !isConnecting) {
      setSessionState('listening')
      setShouldDuckVideoAudio(false)
      setDuckingLevel(1.0)
    }
  }, [isCallActive, isConnecting, isUserSpeaking, isAssistantSpeaking])

  // Cleanup processing timeout
  useEffect(() => {
    return () => {
      if (processingTimeoutRef.current) {
        clearTimeout(processingTimeoutRef.current)
      }
    }
  }, [])

  // Auto-stop when practice mode is disabled
  useEffect(() => {
    if (!enabled && isCallActive) {
      endCall().catch(console.error)
    }
  }, [enabled, isCallActive, endCall])

  // Voice command parsing from transcripts
  // DISABLED BY DEFAULT to prevent accidental triggers during natural conversation
  // Users should use the AI to ask questions about dance, not control video
  // If you want to enable video control commands, set ENABLE_VIDEO_COMMANDS to true
  const ENABLE_VIDEO_COMMANDS = false
  
  useEffect(() => {
    if (!enabled || !isCallActive || !ENABLE_VIDEO_COMMANDS) return

    const unsubscribe = addEventListener((event: VapiEvent) => {
      if (event.type !== 'transcript' || event.role !== 'user') return
      
      // CRITICAL: Only process FINAL transcripts to avoid partial matches
      // VAPI sends both partial and final - we only want final
      const message = event as any
      if (message.transcriptType && message.transcriptType !== 'final') {
        return // Skip partial transcripts
      }

      const transcript = event.transcript.toLowerCase().trim()
      console.log('🎙️ User said (final):', transcript)
      
      // Use word boundary matching to avoid false positives
      // \b ensures we match whole words only
      const hasCommand = (pattern: RegExp) => pattern.test(transcript)

      // Video playback commands - strict matching
      if (hasCommand(/\b(play|resume|start)\s+(the\s+)?(video|playback)\b/)) {
        if (pausedRef.current && onTogglePauseRef.current) {
          console.log('▶️ Voice command: play video')
          onTogglePauseRef.current()
        }
      } else if (hasCommand(/\b(pause|stop)\s+(the\s+)?(video|playback)\b/)) {
        if (!pausedRef.current && onTogglePauseRef.current) {
          console.log('⏸️ Voice command: pause video')
          onTogglePauseRef.current()
        }
      }
      
      // Audio commands - strict matching
      else if (hasCommand(/\b(mute|silence)\s+(the\s+)?(video|audio|sound)\b/)) {
        if (!mutedRef.current && onToggleMuteRef.current) {
          console.log('🔇 Voice command: mute video')
          onToggleMuteRef.current()
        }
      } else if (hasCommand(/\b(unmute|turn on sound|enable audio)\b/)) {
        if (mutedRef.current && onToggleMuteRef.current) {
          console.log('🔊 Voice command: unmute video')
          onToggleMuteRef.current()
        }
      }
    })

    return unsubscribe
  }, [enabled, isCallActive, addEventListener])

  // Apply audio ducking to video - REMOVED
  // Audio ducking now happens directly via the Video component's volume prop
  // This prevents extra state updates and re-renders
  // The volume is controlled in VideoReelScreen: volume={shouldDuckVideoAudio ? duckingLevel : 1.0}

  const toggleVoiceAssistant = useCallback(async () => {
    if (!enabled && !isCallActive) return

    try {
      if (isCallActive || isConnecting) {
        // End the call
        await endCall()
        setSessionState('idle')
      } else {
        // Start the call
        setSessionState('connecting')
        await startCall()
        // State will transition to 'listening' via the state machine
      }
    } catch (error) {
      console.error('Voice assistant toggle failed', error)
      setSessionState('error')
      
      // Auto-recover from error after 2s
      setTimeout(() => {
        if (!isCallActive) {
          setSessionState('idle')
        }
      }, 2000)
    }
  }, [enabled, isCallActive, isConnecting, startCall, endCall])

  const stopVoiceAssistant = useCallback(async () => {
    if (isCallActive || isConnecting) {
      try {
        await endCall()
        setSessionState('idle')
      } catch (error) {
        console.error('Voice assistant stop failed', error)
        setSessionState('error')
        setTimeout(() => setSessionState('idle'), 2000)
      }
    }
  }, [isCallActive, isConnecting, endCall])

  return {
    // Core VAPI state
    isCallActive,
    isConnecting,
    isUserSpeaking,
    isAssistantSpeaking,
    
    // Enhanced state
    sessionState,
    
    // Controls
    toggleVoiceAssistant,
    stopVoiceAssistant,
    
    // Audio ducking
    shouldDuckVideoAudio,
    duckingLevel,
  }
}
