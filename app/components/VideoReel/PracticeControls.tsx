import React from 'react'
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'

import type { Theme } from '@/theme/types'
import type { VoiceSessionState } from '@/hooks/usePracticeVoiceAssistant'

interface PracticeControlsProps {
  muted: boolean
  onToggleMute: () => void
  isMirrored: boolean
  onToggleMirror: () => void
  showTrimMode: boolean
  onToggleTrimMode: () => void
  playbackSpeed: number
  onToggleSpeedModal: () => void
  onToggleVoiceAssistant: () => void | Promise<void>
  isVoiceActive: boolean
  isVoiceConnecting: boolean
  isUserSpeaking: boolean
  isAssistantSpeaking: boolean
  sessionState: VoiceSessionState
  onStepsPress: () => void | Promise<void>
  loadingSteps: boolean
  hasBreakdownData: boolean
  onAIRecordPress?: () => void | Promise<void>
  aiRecordLoading?: boolean
  onRecordPress?: () => void | Promise<void>
  theme: Theme
}

export function PracticeControls({
  muted,
  onToggleMute,
  isMirrored,
  onToggleMirror,
  showTrimMode,
  onToggleTrimMode,
  playbackSpeed,
  onToggleSpeedModal,
  onToggleVoiceAssistant,
  isVoiceActive,
  isVoiceConnecting,
  isUserSpeaking,
  isAssistantSpeaking,
  sessionState,
  onStepsPress,
  loadingSteps,
  hasBreakdownData,
  onAIRecordPress,
  aiRecordLoading = false,
  onRecordPress,
  theme,
}: PracticeControlsProps) {
  const primaryColor = theme.colors.palette.primary500
  const accentColor = theme.colors.palette.accent500
  const BUTTON_SIZE = 48
  const BUTTON_GAP = 12
  const baseButtonStyle = {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: BUTTON_GAP,
  } as const
  
  // Get voice button color based on session state
  const getVoiceButtonColor = () => {
    switch (sessionState) {
      case 'ai-speaking':
        return accentColor
      case 'user-speaking':
      case 'listening':
        return theme.colors.tint
      case 'processing':
        return theme.colors.palette.neutral400
      case 'error':
        return theme.colors.error
      default:
        return 'rgba(0,0,0,0.6)'
    }
  }
  
  const getVoiceStatusText = () => {
    switch (sessionState) {
      case 'connecting':
        return 'Connecting...'
      case 'listening':
        return 'Listening'
      case 'user-speaking':
        return 'You'
      case 'processing':
        return 'Thinking...'
      case 'ai-speaking':
        return 'AI'
      case 'error':
        return 'Error'
      default:
        return null
    }
  }

  return (
    <View style={{ position: 'absolute', right: 16, bottom: 360, alignItems: 'center' }}>
      <TouchableOpacity
        onPress={onToggleMute}
        activeOpacity={0.8}
        style={baseButtonStyle}
      >
        <MaterialIcons
          name={muted ? 'volume-off' : 'volume-up'}
          size={24}
          color={muted ? 'rgba(255,255,255,0.8)' : theme.colors.tint}
        />
      </TouchableOpacity>

      <TouchableOpacity
        onPress={onToggleMirror}
        activeOpacity={0.8}
        style={baseButtonStyle}
      >
        <MaterialIcons
          name="flip"
          size={24}
          color={isMirrored ? theme.colors.tint : 'rgba(255,255,255,0.8)'}
        />
      </TouchableOpacity>

      <TouchableOpacity
        onPress={onToggleTrimMode}
        activeOpacity={0.8}
        style={baseButtonStyle}
      >
        <MaterialIcons
          name="content-cut"
          size={24}
          color={showTrimMode ? theme.colors.tint : 'rgba(255,255,255,0.8)'}
        />
      </TouchableOpacity>

      <TouchableOpacity
        onPress={onToggleSpeedModal}
        activeOpacity={0.8}
        style={baseButtonStyle}
      >
        <Text
          style={{
            color: playbackSpeed !== 1.0 ? theme.colors.tint : 'white',
            fontSize: 11,
            fontWeight: '600',
          }}
        >
          {playbackSpeed}x
        </Text>
      </TouchableOpacity>

      {/* Voice AI Button - Enhanced with session state */}
      {/* <View style={{ alignItems: 'center', marginBottom: 16 }}>
        <TouchableOpacity
          onPress={onToggleVoiceAssistant}
          activeOpacity={0.8}
          disabled={isVoiceConnecting}
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: getVoiceButtonColor(),
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: isVoiceActive ? 2 : 0,
            borderColor: isUserSpeaking ? primaryColor : 'transparent',
            shadowColor: isVoiceActive ? getVoiceButtonColor() : '#000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: isVoiceActive ? 0.4 : 0.2,
            shadowRadius: 4,
            elevation: isVoiceActive ? 4 : 2,
          }}
        >
          {isVoiceConnecting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <MaterialIcons
              name="auto-awesome"
              size={24}
              color={isVoiceActive ? '#FFFFFF' : 'rgba(255,255,255,0.8)'}
            />
          )}
        </TouchableOpacity>

        {getVoiceStatusText() && (
          <Text
            style={{
              color: sessionState === 'user-speaking' 
                ? primaryColor 
                : sessionState === 'ai-speaking' || sessionState === 'processing'
                ? accentColor 
                : isVoiceActive
                ? theme.colors.tint
                : 'rgba(255,255,255,0.6)',
              fontSize: 9,
              fontWeight: '600',
              marginTop: 6,
              textAlign: 'center',
            }}
          >
            {getVoiceStatusText()}
          </Text>
        )}
      </View> */}

      <TouchableOpacity
        onPress={onRecordPress}
        activeOpacity={0.85}
        disabled={!onRecordPress}
        style={[
          baseButtonStyle,
          {
            backgroundColor: theme.colors.tint,
            shadowColor: theme.colors.tint,
            shadowOpacity: 0.35,
            shadowRadius: 6,
            shadowOffset: { width: 0, height: 4 },
            elevation: 4,
            opacity: onRecordPress ? 1 : 0.5,
          },
        ]}
      >
        <MaterialIcons name="fiber-manual-record" size={22} color="#fff" />
      </TouchableOpacity>

      <TouchableOpacity
        onPress={onStepsPress}
        activeOpacity={0.8}
        disabled={loadingSteps}
        style={{
          width: BUTTON_SIZE,
          alignItems: 'center',
          justifyContent: 'center',
          paddingVertical: 8,
          paddingHorizontal: 4,
          borderRadius: BUTTON_SIZE / 2,
          backgroundColor: 'rgba(0,0,0,0.6)',
          marginBottom: BUTTON_GAP,
        }}
      >
        {loadingSteps ? (
          <>
            <ActivityIndicator size="small" color={theme.colors.tint} />
            <Text
              style={{
                color: theme.colors.tint,
                fontSize: 9,
                fontWeight: '600',
                marginTop: 2,
              }}
            >
              Loading
            </Text>
          </>
        ) : (
          <>
            <MaterialIcons
              name="format-list-numbered"
              size={20}
              color={hasBreakdownData ? theme.colors.tint : 'rgba(255,255,255,0.8)'}
            />
            <Text
              style={{
                color: hasBreakdownData ? theme.colors.tint : 'rgba(255,255,255,0.8)',
                fontSize: 9,
                fontWeight: '600',
                marginTop: 2,
              }}
            >
              Steps
            </Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  )
}

